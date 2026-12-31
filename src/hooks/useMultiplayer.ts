import { useCallback, useEffect, useRef, useState } from 'react';
import { DurationSec, MatchStats, RoomState, WeaponId } from '../types';
import { soundEngine } from '../game/audio';

interface CountdownEvent {
  seed: number;
  durationSec: DurationSec;
  countdownEnd: number;
  matchEnd: number;
}

interface StartEvent {
  seed: number;
  durationSec: DurationSec;
  matchEnd: number;
}

interface FinishEvent {
  winnerId: string | 'draw';
}

interface UseMultiplayerOptions {
  onCountdown?: (event: CountdownEvent) => void;
  onStart?: (event: StartEvent) => void;
  onTick?: (remainingMs: number) => void;
  onFinish?: (event: FinishEvent) => void;
}

export function useMultiplayer(options: UseMultiplayerOptions) {
  const wsRef = useRef<WebSocket | null>(null);
  const optionsRef = useRef(options);
  optionsRef.current = options;

  const [connected, setConnected] = useState(false);
  const [room, setRoom] = useState<RoomState | null>(null);
  const [playerId, setPlayerId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [winnerId, setWinnerId] = useState<string | 'draw' | null>(null);

  const playerIdRef = useRef<string | null>(null);
  const roomCodeRef = useRef<string | null>(null);
  const noticeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  playerIdRef.current = playerId;
  roomCodeRef.current = room?.code || null;

  const showNotice = useCallback((text: string) => {
    setNotice(text);
    if (noticeTimerRef.current) clearTimeout(noticeTimerRef.current);
    noticeTimerRef.current = setTimeout(() => setNotice(null), 3200);
  }, []);

  const connect = useCallback((): Promise<WebSocket> => {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      return Promise.resolve(wsRef.current);
    }
    return new Promise((resolve, reject) => {
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const ws = new WebSocket(`${protocol}//${window.location.host}/ws`);
      wsRef.current = ws;

      const timeout = setTimeout(() => {
        ws.close();
        reject(new Error('Oda sunucusuna bağlanılamadı.'));
      }, 6000);

      ws.onopen = () => {
        clearTimeout(timeout);
        setConnected(true);
        setError(null);
        resolve(ws);
      };

      ws.onmessage = (event) => {
        let msg: Record<string, unknown>;
        try {
          msg = JSON.parse(String(event.data));
        } catch {
          return;
        }
        const type = String(msg.type || '');
        if (type === 'error') {
          setError(String(msg.message || 'Bir hata oluştu.'));
          return;
        }
        if (type === 'room:joined') {
          setError(null);
          setWinnerId(null);
          const pid = String(msg.playerId || '');
          const nextRoom = msg.room as RoomState;
          setPlayerId(pid);
          setRoom(nextRoom);
          soundEngine.playRoomPaired();
          return;
        }
        if (type === 'room:state') {
          const nextRoom = msg.room as RoomState;
          setRoom(nextRoom);
          if (msg.winnerId) {
            setWinnerId(msg.winnerId as string | 'draw');
          }
          if (typeof msg.notice === 'string') {
            showNotice(msg.notice);
          }
          return;
        }
        if (type === 'room:left') {
          setRoom(null);
          setPlayerId(null);
          setWinnerId(null);
          return;
        }
        if (type === 'match:countdown') {
          setWinnerId(null);
          optionsRef.current.onCountdown?.({
            seed: Number(msg.seed || 1),
            durationSec: Number(msg.durationSec || 60) as DurationSec,
            countdownEnd: Number(msg.countdownEnd || Date.now() + 3000),
            matchEnd: Number(msg.matchEnd || Date.now() + 63000),
          });
          return;
        }
        if (type === 'match:start') {
          if (msg.room) setRoom(msg.room as RoomState);
          optionsRef.current.onStart?.({
            seed: Number(msg.seed || 1),
            durationSec: Number(msg.durationSec || 60) as DurationSec,
            matchEnd: Number(msg.matchEnd || Date.now() + 60000),
          });
          return;
        }
        if (type === 'match:tick') {
          optionsRef.current.onTick?.(Number(msg.remainingMs || 0));
          return;
        }
        if (type === 'match:finish') {
          if (msg.room) setRoom(msg.room as RoomState);
          const wId = (msg.winnerId as string | 'draw') || 'draw';
          setWinnerId(wId);
          optionsRef.current.onFinish?.({ winnerId: wId });
          return;
        }
      };

      ws.onclose = () => {
        setConnected(false);
        wsRef.current = null;
      };

      ws.onerror = () => {
        clearTimeout(timeout);
        setConnected(false);
        setError('Canlı bağlantı kurulamadı. Lütfen tekrar deneyin.');
      };
    });
  }, [showNotice]);

  useEffect(() => {
    return () => {
      if (noticeTimerRef.current) clearTimeout(noticeTimerRef.current);
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }
    };
  }, []);

  const send = useCallback(
    async (payload: Record<string, unknown>) => {
      try {
        const ws = await connect();
        if (ws.readyState === WebSocket.OPEN) {
          ws.send(JSON.stringify(payload));
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Bağlantı hatası.');
      }
    },
    [connect]
  );

  const createRoom = useCallback(
    async (name: string, durationSec: DurationSec) => {
      setError(null);
      await send({ type: 'room:create', name, durationSec });
    },
    [send]
  );

  const joinRoom = useCallback(
    async (code: string, name: string) => {
      setError(null);
      const cleaned = code.trim().toUpperCase();
      if (cleaned.length < 4) {
        setError('Lütfen 4 karakterli oda kodunu girin.');
        return;
      }
      await send({ type: 'room:join', code: cleaned, name });
    },
    [send]
  );

  const setDuration = useCallback(
    (durationSec: DurationSec) => {
      void send({ type: 'room:duration', durationSec });
    },
    [send]
  );

  const setReady = useCallback(
    (ready: boolean) => {
      void send({ type: 'player:ready', ready });
    },
    [send]
  );

  const sendLiveState = useCallback(
    (payload: {
      score: number;
      combo: number;
      hits: number;
      shots: number;
      penalties: number;
      accuracy: number;
      activeWeapon: WeaponId;
    }) => {
      const ws = wsRef.current;
      if (ws && ws.readyState === WebSocket.OPEN && roomCodeRef.current) {
        ws.send(JSON.stringify({ type: 'player:state', ...payload }));
      }
    },
    []
  );

  const sendFinishedStats = useCallback((stats: MatchStats) => {
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN && roomCodeRef.current) {
      ws.send(JSON.stringify({ type: 'player:finish', stats }));
    }
  }, []);

  const requestRematch = useCallback(() => {
    void send({ type: 'room:rematch' });
  }, [send]);

  const leaveRoom = useCallback(() => {
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({ type: 'room:leave' }));
    }
    setRoom(null);
    setPlayerId(null);
    setWinnerId(null);
    setError(null);
  }, []);

  const opponent = room?.players.find((p) => p.id !== playerId) || null;
  const selfPlayer = room?.players.find((p) => p.id === playerId) || null;

  return {
    connected,
    room,
    playerId,
    selfPlayer,
    opponent,
    winnerId,
    error,
    notice,
    clearError: () => setError(null),
    createRoom,
    joinRoom,
    setDuration,
    setReady,
    sendLiveState,
    sendFinishedStats,
    requestRematch,
    leaveRoom,
  };
}
