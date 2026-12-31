import http from 'http';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import express from 'express';
import { WebSocketServer, WebSocket } from 'ws';
import dotenv from 'dotenv';
import { GoogleGenAI } from '@google/genai';

dotenv.config();

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const ALLOWED_DURATIONS = new Set([60, 90, 120]);
const ALLOWED_WEAPONS = new Set([
  'pistol',
  'revolver',
  'shotgun',
  'pump_shotgun',
  'carbine',
  'lever_rifle',
  'sniper',
  'semi_sniper',
]);

type MatchPhase = 'waiting' | 'countdown' | 'playing' | 'finished';

interface FinalStatsPayload {
  score: number;
  shots: number;
  hits: number;
  accuracy: number;
  maxCombo: number;
  birdsHit: number;
  penalties: number;
  topWeapon: string;
  speciesCounts: Record<string, number>;
}

interface RoomPlayer {
  id: string;
  name: string;
  ready: boolean;
  connected: boolean;
  score: number;
  combo: number;
  hits: number;
  shots: number;
  penalties: number;
  accuracy: number;
  activeWeapon: string;
  rematch: boolean;
  finishedStats: FinalStatsPayload | null;
  ws: WebSocket | null;
}

interface Room {
  code: string;
  hostId: string;
  durationSec: number;
  phase: MatchPhase;
  seed: number;
  countdownEnd: number;
  matchEnd: number;
  players: RoomPlayer[];
  interval: ReturnType<typeof setInterval> | null;
  countdownTimer: ReturnType<typeof setTimeout> | null;
  createdAt: number;
}

const rooms = new Map<string, Room>();

function randomCode(): string {
  for (let attempt = 0; attempt < 100; attempt++) {
    let code = '';
    for (let i = 0; i < 4; i++) {
      code += CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)];
    }
    if (!rooms.has(code)) return code;
  }
  return String(Date.now()).slice(-4);
}

function randomId(prefix: string): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}`;
}

function sanitizeName(raw: unknown): string {
  if (typeof raw !== 'string') return 'Avcı';
  const cleaned = raw.replace(/\s+/g, ' ').trim().slice(0, 18);
  return cleaned.length > 0 ? cleaned : 'Avcı';
}

function clampNumber(val: unknown, min: number, max: number, fallback = 0): number {
  const num = Number(val);
  if (!Number.isFinite(num)) return fallback;
  return Math.max(min, Math.min(max, Math.round(num)));
}

function serializeRoom(room: Room) {
  return {
    code: room.code,
    hostId: room.hostId,
    durationSec: room.durationSec,
    phase: room.phase,
    seed: room.seed,
    countdownEnd: room.countdownEnd,
    matchEnd: room.matchEnd,
    serverNow: Date.now(),
    players: room.players.map((p) => ({
      id: p.id,
      name: p.name,
      ready: p.ready,
      connected: p.connected,
      score: p.score,
      combo: p.combo,
      hits: p.hits,
      shots: p.shots,
      penalties: p.penalties,
      accuracy: p.accuracy,
      activeWeapon: p.activeWeapon,
      rematch: p.rematch,
      finishedStats: p.finishedStats,
    })),
  };
}

function sendJson(ws: WebSocket | null, payload: Record<string, unknown>) {
  if (ws && ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(payload));
  }
}

function broadcast(room: Room, payload: Record<string, unknown>) {
  const msg = JSON.stringify(payload);
  for (const player of room.players) {
    if (player.ws && player.ws.readyState === WebSocket.OPEN) {
      player.ws.send(msg);
    }
  }
}

function clearRoomTimers(room: Room) {
  if (room.interval) {
    clearInterval(room.interval);
    room.interval = null;
  }
  if (room.countdownTimer) {
    clearTimeout(room.countdownTimer);
    room.countdownTimer = null;
  }
}

function computeWinnerId(room: Room): string | 'draw' {
  if (room.players.length < 2) return room.players[0]?.id || 'draw';
  const [a, b] = room.players;
  if (a.score > b.score) return a.id;
  if (b.score > a.score) return b.id;
  if (a.accuracy > b.accuracy) return a.id;
  if (b.accuracy > a.accuracy) return b.id;
  return 'draw';
}

function startMatchFlow(room: Room) {
  clearRoomTimers(room);
  room.phase = 'countdown';
  room.seed = Math.floor(Math.random() * 2147483647);
  const now = Date.now();
  room.countdownEnd = now + 3200;
  room.matchEnd = room.countdownEnd + room.durationSec * 1000;

  for (const p of room.players) {
    p.score = 0;
    p.combo = 0;
    p.hits = 0;
    p.shots = 0;
    p.penalties = 0;
    p.accuracy = 0;
    p.rematch = false;
    p.finishedStats = null;
  }

  broadcast(room, { type: 'room:state', room: serializeRoom(room) });
  broadcast(room, {
    type: 'match:countdown',
    seed: room.seed,
    durationSec: room.durationSec,
    countdownEnd: room.countdownEnd,
    matchEnd: room.matchEnd,
    serverNow: now,
  });

  room.countdownTimer = setTimeout(() => {
    room.phase = 'playing';
    broadcast(room, {
      type: 'match:start',
      seed: room.seed,
      durationSec: room.durationSec,
      matchEnd: room.matchEnd,
      serverNow: Date.now(),
      room: serializeRoom(room),
    });

    room.interval = setInterval(() => {
      const remainingMs = Math.max(0, room.matchEnd - Date.now());
      broadcast(room, { type: 'match:tick', remainingMs, serverNow: Date.now() });
      if (remainingMs <= 0) {
        clearRoomTimers(room);
        room.phase = 'finished';
        const winnerId = computeWinnerId(room);
        broadcast(room, {
          type: 'match:finish',
          winnerId,
          room: serializeRoom(room),
        });
      }
    }, 500);
  }, 3200);
}

// Cleanup stale rooms periodically
setInterval(() => {
  const cutoff = Date.now() - 1000 * 60 * 30;
  for (const [code, room] of rooms.entries()) {
    const anyConnected = room.players.some((p) => p.connected);
    if (!anyConnected && room.createdAt < cutoff) {
      clearRoomTimers(room);
      rooms.delete(code);
    }
  }
}, 60_000);

async function bootstrap() {
  const app = express();
  app.use(express.json({ limit: '4mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, activeRooms: rooms.size });
  });

  const RECOGNITION_SYSTEM_PROMPT = `Sen "Günbatımı Avı" adlı gerçek zamanlı AR av ve doğa tanıma oyununun görsel analiz motorusun.
Verilen kamera karesindeki gerçek hayattaki belirgin nesneleri ve/veya kuşları tespit et.
Öncelikle karede gerçek bir kuş (veya kuş fotoğrafı/ekran görüntüsü/maketi) varsa türünü dikkatle belirle ve şu oyun türlerinden en yakın olanına eşle:
- "duck": ördek, yeşilbaş, kaz, su kuşu
- "partridge": keklik, bıldırcın, sülün, tavuk, güvercin, kumru, serçe benzeri yer/av kuşları
- "hawk": atmaca, şahin, doğan, kerkenez (yırtıcı kuş)
- "golden": sarı asma, kanarya, saka, sarı ötücü kuş
- "endangered_blue": mavi turna, turna, leylek, balıkçıl (koruma altındaki uzun bacaklı kuşlar)
- "endangered_rose": flamingo, pembe kuş (koruma altında)
- "other_bird": diğer kuşlar (baykuş, kartal, pelikan, papağan, martı, karga vb.). Eğer nesli tükenmekte olan veya koruma altındaki bir kuş ise (baykuş, kartal, akbaba, pelikan, leylek, turna, flamingo, kelaynak) isProtected=true yap.
Kuş dışındaki günlük nesneleri (fincan, bardak, şişe, telefon, klavye, fare, kitap, kalem, lamba, saksı, bitki, meyve, sandalye, masa, monitör, kulaklık, kutu, oyuncak vb.) category="object", matchedSpecies="none", isProtected=false olarak etiketle.
Her zaman insan yüzlerini veya kişisel vücut bölümlerini hedef olarak işaretleme.
En fazla 5 belirgin ve en net nesne/kuş döndür. Her biri için Türkçe ad (label), 1 kısa cümlelik tanıtım/bilgi (description) ve 0-1000 arası normalize koordinat kutusu [ymin, xmin, ymax, xmax] üret.
Eğer belirgin bir nesne yoksa boş dizi [] döndür.`;

  const RECOGNITION_SCHEMA = {
    type: 'object',
    properties: {
      objects: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            label: { type: 'string', description: 'Turkish short name of the detected object or bird species.' },
            category: { type: 'string', enum: ['bird', 'object'] },
            matchedSpecies: {
              type: 'string',
              enum: [
                'duck',
                'partridge',
                'hawk',
                'golden',
                'endangered_blue',
                'endangered_rose',
                'other_bird',
                'none',
              ],
            },
            isProtected: { type: 'boolean' },
            description: { type: 'string', description: 'One short Turkish sentence introducing the object or bird.' },
            ymin: { type: 'number' },
            xmin: { type: 'number' },
            ymax: { type: 'number' },
            xmax: { type: 'number' },
            confidence: { type: 'number' },
          },
          required: ['label', 'category', 'matchedSpecies', 'isProtected', 'description', 'ymin', 'xmin', 'ymax', 'xmax', 'confidence'],
        },
      },
    },
    required: ['objects'],
  };

  let lastRecognizeAt = 0;
  let recognizeInFlight = false;

  app.post('/api/recognize', async (req, res) => {
    if (!process.env.GEMINI_API_KEY) {
      res.status(500).json({
        error: 'Görsel tanıma servisi yapılandırılmadı. Settings > Secrets bölümünden API anahtarını kontrol edin.',
      });
      return;
    }

    const now = Date.now();
    if (recognizeInFlight || now - lastRecognizeAt < 750) {
      res.status(429).json({ error: 'Önceki kare hâlâ analiz ediliyor, lütfen biraz bekleyin.', busy: true });
      return;
    }

    const rawImage = typeof req.body?.imageBase64 === 'string' ? req.body.imageBase64.trim() : '';
    const rawMime = typeof req.body?.mimeType === 'string' ? req.body.mimeType.trim() : 'image/jpeg';
    const focusX = Number.isFinite(Number(req.body?.focusX)) ? Math.max(0, Math.min(1, Number(req.body.focusX))) : null;
    const focusY = Number.isFinite(Number(req.body?.focusY)) ? Math.max(0, Math.min(1, Number(req.body.focusY))) : null;

    if (!rawImage || rawImage.length < 100 || rawImage.length > 2_800_000) {
      res.status(400).json({ error: 'Geçersiz kamera görüntüsü gönderildi.' });
      return;
    }

    const allowedMimes = new Set(['image/jpeg', 'image/png', 'image/webp']);
    const mimeType = allowedMimes.has(rawMime) ? rawMime : 'image/jpeg';
    const cleanBase64 = rawImage.includes(',') ? rawImage.split(',')[1] || '' : rawImage;

    if (!/^[A-Za-z0-9+/=]+$/.test(cleanBase64)) {
      res.status(400).json({ error: 'Görüntü verisi bozuk.' });
      return;
    }

    const promptText =
      focusX !== null && focusY !== null
        ? `Oyuncu şu anda görüntünün yaklaşık x=${Math.round(focusX * 100)}%, y=${Math.round(focusY * 100)}% noktasına ateş etti. Öncelikle bu noktadaki nesneyi veya kuşu kesinlikle tespit et ve karedeki diğer belirgin nesneleri de listele.`
        : 'Bu canlı kamera karesindeki belirgin nesneleri ve varsa kuş türlerini tespit edip Türkçe olarak tanıt.';

    recognizeInFlight = true;
    lastRecognizeAt = now;
    try {
      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        system_instruction: RECOGNITION_SYSTEM_PROMPT,
        input: [
          {
            type: 'image',
            mime_type: mimeType,
            data: cleanBase64,
          },
          {
            type: 'text',
            text: promptText,
          },
        ],
        generation_config: {
          thinking_level: 'minimal',
        },
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: RECOGNITION_SCHEMA,
        },
        store: false,
      });

      const rawText = interaction.output_text?.trim() || '{"objects":[]}';
      let parsed: { objects?: unknown[] } = { objects: [] };
      try {
        parsed = JSON.parse(rawText);
      } catch {
        parsed = { objects: [] };
      }

      const validSpecies = new Set([
        'duck',
        'partridge',
        'hawk',
        'golden',
        'endangered_blue',
        'endangered_rose',
        'other_bird',
        'none',
      ]);

      const rawList = Array.isArray(parsed.objects) ? parsed.objects.slice(0, 6) : [];
      const objects = rawList
        .map((item, idx) => {
          const obj = (item || {}) as Record<string, unknown>;
          const ymin = Math.max(0, Math.min(1000, Number(obj.ymin ?? 0)));
          const xmin = Math.max(0, Math.min(1000, Number(obj.xmin ?? 0)));
          const ymax = Math.max(0, Math.min(1000, Number(obj.ymax ?? 0)));
          const xmax = Math.max(0, Math.min(1000, Number(obj.xmax ?? 0)));
          const w = Math.max(40, xmax - xmin) / 1000;
          const h = Math.max(40, ymax - ymin) / 1000;
          const cx = (xmin + xmax) / 2000;
          const cy = (ymin + ymax) / 2000;
          const label = String(obj.label || '').trim().slice(0, 42);
          const category = obj.category === 'bird' ? 'bird' : 'object';
          const sp = String(obj.matchedSpecies || 'none');
          const matchedSpecies = validSpecies.has(sp) ? sp : 'none';
          const isProtected = Boolean(obj.isProtected) || matchedSpecies === 'endangered_blue' || matchedSpecies === 'endangered_rose';
          const description = String(obj.description || '').trim().slice(0, 140);
          const confidence = Math.max(0, Math.min(1, Number(obj.confidence ?? 0.7)));
          if (!label || xmax <= xmin || ymax <= ymin) return null;
          return {
            id: `cam_${now}_${idx}`,
            label,
            category,
            matchedSpecies,
            isProtected,
            description: description || `${label} kamera üzerinden tespit edildi.`,
            box: { x: cx, y: cy, w: Math.min(0.92, w), h: Math.min(0.92, h) },
            confidence,
          };
        })
        .filter((x): x is NonNullable<typeof x> => x !== null);

      res.json({ objects });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Bilinmeyen hata';
      console.error('Vision recognition error:', msg);
      if (/403|PERMISSION_DENIED|API_KEY_INVALID/i.test(msg)) {
        res.status(403).json({
          error: 'API anahtarı geçersiz veya yetkisiz. Settings > Secrets bölümünden kontrol edin.',
        });
      } else if (/429|RESOURCE_EXHAUSTED/i.test(msg)) {
        res.status(429).json({
          error: 'İstek limiti aşıldı. Birkaç saniye sonra tekrar deneyin.',
        });
      } else {
        res.status(502).json({
          error: 'Kamera görüntüsü analiz edilemedi. Lütfen tekrar deneyin.',
        });
      }
    } finally {
      recognizeInFlight = false;
    }
  });

  const server = http.createServer(app);
  const wss = new WebSocketServer({ noServer: true });

  server.on('upgrade', (request, socket, head) => {
    try {
      const url = new URL(request.url || '/', `http://${request.headers.host || 'localhost'}`);
      if (url.pathname === '/ws') {
        wss.handleUpgrade(request, socket, head, (ws) => {
          wss.emit('connection', ws, request);
        });
        return;
      }
    } catch {
      socket.destroy();
    }
  });

  wss.on('connection', (ws) => {
    let currentRoomCode: string | null = null;
    let currentPlayerId: string | null = null;

    const detachPlayer = () => {
      if (!currentRoomCode || !currentPlayerId) return;
      const room = rooms.get(currentRoomCode);
      if (!room) {
        currentRoomCode = null;
        currentPlayerId = null;
        return;
      }
      const player = room.players.find((p) => p.id === currentPlayerId);
      if (player) {
        player.connected = false;
        player.ws = null;
        player.ready = false;
      }
      if (room.players.every((p) => !p.connected)) {
        clearRoomTimers(room);
        rooms.delete(room.code);
      } else {
        broadcast(room, {
          type: 'room:state',
          room: serializeRoom(room),
          notice: player ? `${player.name} ayrıldı.` : undefined,
        });
      }
      currentRoomCode = null;
      currentPlayerId = null;
    };

    ws.on('message', (raw) => {
      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(String(raw));
      } catch {
        sendJson(ws, { type: 'error', message: 'Geçersiz veri formatı.' });
        return;
      }

      const type = String(msg.type || '');

      if (type === 'room:create') {
        detachPlayer();
        const duration = ALLOWED_DURATIONS.has(Number(msg.durationSec)) ? Number(msg.durationSec) : 60;
        const code = randomCode();
        const playerId = randomId('p');
        const player: RoomPlayer = {
          id: playerId,
          name: sanitizeName(msg.name),
          ready: false,
          connected: true,
          score: 0,
          combo: 0,
          hits: 0,
          shots: 0,
          penalties: 0,
          accuracy: 0,
          activeWeapon: 'pistol',
          rematch: false,
          finishedStats: null,
          ws,
        };
        const room: Room = {
          code,
          hostId: playerId,
          durationSec: duration,
          phase: 'waiting',
          seed: Math.floor(Math.random() * 2147483647),
          countdownEnd: 0,
          matchEnd: 0,
          players: [player],
          interval: null,
          countdownTimer: null,
          createdAt: Date.now(),
        };
        rooms.set(code, room);
        currentRoomCode = code;
        currentPlayerId = playerId;
        sendJson(ws, { type: 'room:joined', playerId, room: serializeRoom(room) });
        return;
      }

      if (type === 'room:join') {
        detachPlayer();
        const code = String(msg.code || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
        const room = rooms.get(code);
        if (!room) {
          sendJson(ws, { type: 'error', message: 'Bu kodla eşleşen oda bulunamadı.' });
          return;
        }
        const reconnectId = typeof msg.playerId === 'string' ? msg.playerId : null;
        if (reconnectId) {
          const existing = room.players.find((p) => p.id === reconnectId);
          if (existing) {
            existing.ws = ws;
            existing.connected = true;
            existing.name = sanitizeName(msg.name || existing.name);
            currentRoomCode = code;
            currentPlayerId = existing.id;
            sendJson(ws, { type: 'room:joined', playerId: existing.id, room: serializeRoom(room) });
            broadcast(room, { type: 'room:state', room: serializeRoom(room) });
            return;
          }
        }
        const activeCount = room.players.filter((p) => p.connected).length;
        if (activeCount >= 2) {
          sendJson(ws, { type: 'error', message: 'Oda dolu (en fazla 2 oyuncu).' });
          return;
        }
        // Replace disconnected slot if any
        const deadIdx = room.players.findIndex((p) => !p.connected);
        if (deadIdx !== -1 && room.phase === 'waiting') {
          room.players.splice(deadIdx, 1);
        }
        if (room.phase !== 'waiting') {
          sendJson(ws, { type: 'error', message: 'Bu odadaki maç zaten başladı.' });
          return;
        }
        const playerId = randomId('p');
        const player: RoomPlayer = {
          id: playerId,
          name: sanitizeName(msg.name),
          ready: false,
          connected: true,
          score: 0,
          combo: 0,
          hits: 0,
          shots: 0,
          penalties: 0,
          accuracy: 0,
          activeWeapon: 'pistol',
          rematch: false,
          finishedStats: null,
          ws,
        };
        room.players.push(player);
        currentRoomCode = code;
        currentPlayerId = playerId;
        sendJson(ws, { type: 'room:joined', playerId, room: serializeRoom(room) });
        broadcast(room, {
          type: 'room:state',
          room: serializeRoom(room),
          notice: `${player.name} odaya katıldı!`,
        });
        return;
      }

      if (type === 'room:duration') {
        if (!currentRoomCode || !currentPlayerId) return;
        const room = rooms.get(currentRoomCode);
        if (!room || room.hostId !== currentPlayerId || room.phase !== 'waiting') return;
        const duration = Number(msg.durationSec);
        if (!ALLOWED_DURATIONS.has(duration)) return;
        room.durationSec = duration;
        broadcast(room, { type: 'room:state', room: serializeRoom(room) });
        return;
      }

      if (type === 'player:ready') {
        if (!currentRoomCode || !currentPlayerId) return;
        const room = rooms.get(currentRoomCode);
        if (!room || room.phase !== 'waiting') return;
        const player = room.players.find((p) => p.id === currentPlayerId);
        if (!player) return;
        player.ready = Boolean(msg.ready);
        broadcast(room, { type: 'room:state', room: serializeRoom(room) });

        if (
          room.players.length === 2 &&
          room.players.every((p) => p.connected && p.ready)
        ) {
          startMatchFlow(room);
        }
        return;
      }

      if (type === 'player:state') {
        if (!currentRoomCode || !currentPlayerId) return;
        const room = rooms.get(currentRoomCode);
        if (!room || (room.phase !== 'playing' && room.phase !== 'finished')) return;
        const player = room.players.find((p) => p.id === currentPlayerId);
        if (!player) return;
        player.score = clampNumber(msg.score, -50000, 500000, player.score);
        player.combo = clampNumber(msg.combo, 0, 500, player.combo);
        player.hits = clampNumber(msg.hits, 0, 5000, player.hits);
        player.shots = clampNumber(msg.shots, 0, 20000, player.shots);
        player.penalties = clampNumber(msg.penalties, 0, 1000, player.penalties);
        player.accuracy = clampNumber(msg.accuracy, 0, 100, player.accuracy);
        const w = String(msg.activeWeapon || 'pistol');
        if (ALLOWED_WEAPONS.has(w)) {
          player.activeWeapon = w;
        }
        broadcast(room, { type: 'room:state', room: serializeRoom(room) });
        return;
      }

      if (type === 'player:finish') {
        if (!currentRoomCode || !currentPlayerId) return;
        const room = rooms.get(currentRoomCode);
        if (!room) return;
        const player = room.players.find((p) => p.id === currentPlayerId);
        if (!player) return;
        const rawStats = (msg.stats || {}) as Record<string, unknown>;
        const rawSpecies = (rawStats.speciesCounts || {}) as Record<string, unknown>;
        const speciesCounts: Record<string, number> = {};
        for (const key of ['duck', 'partridge', 'hawk', 'golden', 'endangered_blue', 'endangered_rose']) {
          speciesCounts[key] = clampNumber(rawSpecies[key], 0, 5000, 0);
        }
        const topWeapon = ALLOWED_WEAPONS.has(String(rawStats.topWeapon))
          ? String(rawStats.topWeapon)
          : 'pistol';
        player.score = clampNumber(rawStats.score, -50000, 500000, player.score);
        player.hits = clampNumber(rawStats.hits, 0, 5000, player.hits);
        player.shots = clampNumber(rawStats.shots, 0, 20000, player.shots);
        player.penalties = clampNumber(rawStats.penalties, 0, 1000, player.penalties);
        player.accuracy = clampNumber(rawStats.accuracy, 0, 100, player.accuracy);
        player.finishedStats = {
          score: player.score,
          shots: player.shots,
          hits: player.hits,
          accuracy: player.accuracy,
          maxCombo: clampNumber(rawStats.maxCombo, 0, 500, 0),
          birdsHit: clampNumber(rawStats.birdsHit, 0, 5000, 0),
          penalties: player.penalties,
          topWeapon,
          speciesCounts,
        };
        const winnerId = room.phase === 'finished' ? computeWinnerId(room) : null;
        broadcast(room, {
          type: 'room:state',
          room: serializeRoom(room),
          winnerId,
        });
        return;
      }

      if (type === 'room:rematch') {
        if (!currentRoomCode || !currentPlayerId) return;
        const room = rooms.get(currentRoomCode);
        if (!room || room.phase !== 'finished') return;
        const player = room.players.find((p) => p.id === currentPlayerId);
        if (!player) return;
        player.rematch = true;
        broadcast(room, { type: 'room:state', room: serializeRoom(room) });
        if (room.players.length === 2 && room.players.every((p) => p.connected && p.rematch)) {
          startMatchFlow(room);
        }
        return;
      }

      if (type === 'room:leave') {
        detachPlayer();
        sendJson(ws, { type: 'room:left' });
        return;
      }
    });

    ws.on('close', () => {
      detachPlayer();
    });
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false, ws: false },
      appType: 'spa',
    });
    // Neutralize any stale service worker cached from earlier dev sessions
    const unregisterSwScript = `
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    try {
      const keys = await caches.keys();
      await Promise.all(keys.map((k) => caches.delete(k)));
    } catch {}
    try {
      await self.registration.unregister();
    } catch {}
    const clients = await self.clients.matchAll({ type: 'window' });
    for (const client of clients) {
      if ('navigate' in client) client.navigate(client.url).catch(() => {});
    }
  })());
});
`;
    app.get(['/sw.js', '/dev-sw.js'], (_req, res) => {
      res
        .status(200)
        .set('Cache-Control', 'no-store, no-cache, must-revalidate')
        .set('Service-Worker-Allowed', '/')
        .type('application/javascript; charset=utf-8')
        .send(unregisterSwScript);
    });
    // Prevent Vite 8's @vite/client from opening a dead vite-hmr WebSocket when HMR is disabled
    app.get('/@vite/client', async (_req, res, next) => {
      try {
        const transformed = await vite.transformRequest('/@vite/client');
        if (transformed?.code) {
          const patched = transformed.code
            .replace(
              'await wsTransport.connect(handlers);',
              'return;'
            )
            .replace(
              'else throw new SendBeforeConnectError("send was called before connect");',
              'else return;'
            )
            .replace(
              'transport.connect(createHMRHandler(handleMessage));',
              '/* HMR WebSocket disabled */'
            );
          res.status(200).type('application/javascript').send(patched);
          return;
        }
      } catch {
        // Fallback to Vite's default middleware
      }
      next();
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Günbatımı Avı server listening on http://localhost:${PORT}`);
  });
}

bootstrap().catch((err) => {
  console.error('Server failed to start:', err);
  process.exit(1);
});
