import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Award,
  Camera,
  CameraOff,
  ChevronDown,
  ChevronUp,
  Crosshair,
  Eye,
  Images,
  Pause,
  Play,
  RotateCcw,
  ScanSearch,
  ShoppingBag,
  Target,
  Trophy,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { User } from 'firebase/auth';
import {
  BackdropMode,
  BadgeDef,
  CameraInfoCard,
  CameraTarget,
  CareerState,
  DurationSec,
  GameMode,
  HudSnapshot,
  InventoryState,
  MatchStats,
  PowerUpId,
  QuestReward,
  QuestsState,
  TargetSpecies,
  ViewMode,
  WeaponId,
} from './types';
import {
  DEFAULT_INVENTORY,
  DURATION_OPTIONS,
  INVENTORY_STORAGE_KEY,
  MUTE_STORAGE_KEY,
  NICKNAME_STORAGE_KEY,
  POWER_UP_MAP,
  SPECIES_MAP,
  WEAPON_LIST,
  WEAPON_MAP,
} from './game/constants';
import { HuntEngine } from './game/engine';
import { soundEngine } from './game/audio';
import {
  signInWithGoogle,
  submitLeaderboardScore,
  subscribeAuth,
} from './firebase';
import { useMultiplayer } from './hooks/useMultiplayer';
import { GameTitleLockup, PixelWeaponIcon } from './components/PixelWeaponIcon';
import { PWAInstallButton } from './components/PWAInstallButton';
import { ShopModal } from './components/ShopModal';
import { LeaderboardModal } from './components/LeaderboardModal';
import { MultiplayerModal } from './components/MultiplayerModal';
import { SummaryModal } from './components/SummaryModal';
import { QuestsModal } from './components/QuestsModal';
import { CareerModal } from './components/CareerModal';
import {
  DAILY_BONUS_REWARD,
  applyMatchToQuests,
  countClaimableRewards,
  ensureTodayQuests,
  isDailyBonusReady,
  loadQuestsState,
  saveQuestsState,
} from './game/quests';
import {
  applyMatchToCareer,
  getEquippedTitleLabel,
  loadCareerState,
  saveCareerState,
} from './game/career';

function loadInventory(): InventoryState {
  try {
    const raw = localStorage.getItem(INVENTORY_STORAGE_KEY);
    if (!raw) {
      return {
        ...DEFAULT_INVENTORY,
        ownedWeapons: [...DEFAULT_INVENTORY.ownedWeapons],
        ammoReserve: { ...DEFAULT_INVENTORY.ammoReserve },
        powerUps: { ...DEFAULT_INVENTORY.powerUps },
      };
    }
    const parsed = JSON.parse(raw) as Partial<InventoryState>;
    const owned: WeaponId[] = Array.isArray(parsed.ownedWeapons)
      ? parsed.ownedWeapons.filter((w): w is WeaponId => w in WEAPON_MAP)
      : ['pistol'];
    if (!owned.includes('pistol')) owned.unshift('pistol');
    const equipped =
      parsed.equippedWeapon && owned.includes(parsed.equippedWeapon)
        ? parsed.equippedWeapon
        : 'pistol';
    return {
      credits: Math.max(0, Math.round(Number(parsed.credits ?? DEFAULT_INVENTORY.credits))),
      ownedWeapons: owned,
      ammoReserve: {
        pistol: Math.max(0, Math.round(Number(parsed.ammoReserve?.pistol ?? 48))),
        revolver: Math.max(0, Math.round(Number(parsed.ammoReserve?.revolver ?? 0))),
        shotgun: Math.max(0, Math.round(Number(parsed.ammoReserve?.shotgun ?? 0))),
        pump_shotgun: Math.max(0, Math.round(Number(parsed.ammoReserve?.pump_shotgun ?? 0))),
        carbine: Math.max(0, Math.round(Number(parsed.ammoReserve?.carbine ?? 0))),
        lever_rifle: Math.max(0, Math.round(Number(parsed.ammoReserve?.lever_rifle ?? 0))),
        sniper: Math.max(0, Math.round(Number(parsed.ammoReserve?.sniper ?? 0))),
        semi_sniper: Math.max(0, Math.round(Number(parsed.ammoReserve?.semi_sniper ?? 0))),
      },
      equippedWeapon: equipped,
      powerUps: {
        focus: Math.max(0, Math.round(Number(parsed.powerUps?.focus ?? DEFAULT_INVENTORY.powerUps.focus))),
        eagle: Math.max(0, Math.round(Number(parsed.powerUps?.eagle ?? DEFAULT_INVENTORY.powerUps.eagle))),
      },
    };
  } catch {
    return {
      ...DEFAULT_INVENTORY,
      ownedWeapons: [...DEFAULT_INVENTORY.ownedWeapons],
      ammoReserve: { ...DEFAULT_INVENTORY.ammoReserve },
      powerUps: { ...DEFAULT_INVENTORY.powerUps },
    };
  }
}

function formatTimer(ms: number): string {
  const totalSec = Math.max(0, Math.ceil(ms / 1000));
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

interface RawRecognizedObject {
  id: string;
  label: string;
  category: 'bird' | 'object';
  matchedSpecies: TargetSpecies | 'other_bird' | 'none';
  isProtected: boolean;
  description: string;
  box: { x: number; y: number; w: number; h: number };
  confidence: number;
}

function getObjectScoreMeta(item: RawRecognizedObject): {
  points: number;
  creditReward: number;
  isProtected: boolean;
} {
  if (item.category === 'bird') {
    if (
      item.matchedSpecies !== 'none' &&
      item.matchedSpecies !== 'other_bird' &&
      item.matchedSpecies in SPECIES_MAP
    ) {
      const sp = SPECIES_MAP[item.matchedSpecies];
      return {
        points: sp.points,
        creditReward: sp.creditReward,
        isProtected: Boolean(sp.isProtected) || item.isProtected,
      };
    }
    if (item.isProtected) {
      return { points: -250, creditReward: 0, isProtected: true };
    }
    return { points: 120, creditReward: 12, isProtected: false };
  }
  return { points: 60, creditReward: 6, isProtected: false };
}

function mapVideoBoxToViewport(
  box: { x: number; y: number; w: number; h: number },
  videoW: number,
  videoH: number,
  viewW: number,
  viewH: number
): { x: number; y: number; w: number; h: number } | null {
  if (videoW <= 0 || videoH <= 0 || viewW <= 0 || viewH <= 0) return box;
  const scale = Math.max(viewW / videoW, viewH / videoH);
  const renderW = videoW * scale;
  const renderH = videoH * scale;
  const offsetX = (renderW - viewW) * 0.5;
  const offsetY = (renderH - viewH) * 0.5;

  const pxLeft = box.x * renderW - (box.w * renderW) * 0.5 - offsetX;
  const pxTop = box.y * renderH - (box.h * renderH) * 0.5 - offsetY;
  const pxW = box.w * renderW;
  const pxH = box.h * renderH;

  const left = Math.max(0, pxLeft);
  const top = Math.max(0, pxTop);
  const right = Math.min(viewW, pxLeft + pxW);
  const bottom = Math.min(viewH, pxTop + pxH);
  if (right - left < 16 || bottom - top < 16) return null;

  return {
    x: (left + right) / (2 * viewW),
    y: (top + bottom) / (2 * viewH),
    w: (right - left) / viewW,
    h: (bottom - top) / viewH,
  };
}

function mapViewportPointToVideo(
  xNorm: number,
  yNorm: number,
  videoW: number,
  videoH: number,
  viewW: number,
  viewH: number
): { x: number; y: number } {
  if (videoW <= 0 || videoH <= 0 || viewW <= 0 || viewH <= 0) return { x: xNorm, y: yNorm };
  const scale = Math.max(viewW / videoW, viewH / videoH);
  const renderW = videoW * scale;
  const renderH = videoH * scale;
  const offsetX = (renderW - viewW) * 0.5;
  const offsetY = (renderH - viewH) * 0.5;
  return {
    x: Math.max(0, Math.min(1, (xNorm * viewW + offsetX) / renderW)),
    y: Math.max(0, Math.min(1, (yNorm * viewH + offsetY) / renderH)),
  };
}

const INITIAL_HUD: HudSnapshot = {
  score: 0,
  credits: DEFAULT_INVENTORY.credits,
  combo: 0,
  comboMultiplier: 1,
  remainingMs: 60_000,
  activeWeapon: 'pistol',
  magAmmo: 8,
  reserveAmmo: 48,
  reloadingProgress: 0,
  shots: 0,
  hits: 0,
  penalties: 0,
  birdsHit: 0,
  accuracy: 0,
  hitFlashKind: 'none',
  cameraLight: false,
  focusRemainingMs: 0,
  eagleRemainingMs: 0,
  focusCharges: DEFAULT_INVENTORY.powerUps.focus,
  eagleCharges: DEFAULT_INVENTORY.powerUps.eagle,
};

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const engineRef = useRef<HuntEngine | null>(null);

  const [inventory, setInventory] = useState<InventoryState>(() => loadInventory());
  const [viewMode, setViewMode] = useState<ViewMode>('TITLE');
  const [gameMode, setGameMode] = useState<GameMode>('solo');
  const [durationSec, setDurationSec] = useState<DurationSec>(60);
  const [backdrop, setBackdrop] = useState<BackdropMode>('sunset');
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [cameraReady, setCameraReady] = useState(false);

  const [muted, setMuted] = useState<boolean>(() => {
    try {
      return localStorage.getItem(MUTE_STORAGE_KEY) === '1';
    } catch {
      return false;
    }
  });

  const [nickname, setNickname] = useState<string>(() => {
    try {
      return localStorage.getItem(NICKNAME_STORAGE_KEY) || 'Avcı';
    } catch {
      return 'Avcı';
    }
  });

  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [lastStats, setLastStats] = useState<MatchStats | null>(null);
  const [user, setUser] = useState<User | null>(null);

  const [showShop, setShowShop] = useState(false);
  const [showLeaderboard, setShowLeaderboard] = useState(false);
  const [showMultiplayer, setShowMultiplayer] = useState(false);
  const [showQuests, setShowQuests] = useState(false);
  const [showCareer, setShowCareer] = useState(false);
  const [careerTab, setCareerTab] = useState<'badges' | 'collection' | 'weapons3d'>('badges');
  const [questsState, setQuestsState] = useState<QuestsState>(() => loadQuestsState());
  const [careerState, setCareerState] = useState<CareerState>(() => loadCareerState());
  const [lastCompletedQuestTitles, setLastCompletedQuestTitles] = useState<string[]>([]);
  const [lastUnlockedBadges, setLastUnlockedBadges] = useState<BadgeDef[]>([]);
  const [countdownText, setCountdownText] = useState<string | null>(null);
  const [cameraScanning, setCameraScanning] = useState(false);
  const [cameraDetectedCount, setCameraDetectedCount] = useState(0);
  const [cameraInfoCard, setCameraInfoCard] = useState<CameraInfoCard | null>(null);
  const [weaponDrawerOpen, setWeaponDrawerOpen] = useState(false);

  const countdownTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const cameraErrorTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const cameraInfoTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const captureCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const weaponDrawerRef = useRef<HTMLDivElement | null>(null);
  const recognizeBusyRef = useRef(false);
  const scanCameraFrameRef = useRef<
    (opts?: { focusX?: number; focusY?: number; autoScoreNearest?: boolean }) => Promise<void>
  >(async () => {});

  useEffect(() => {
    if (viewMode !== 'PLAYING') {
      setWeaponDrawerOpen(false);
    }
  }, [viewMode]);

  useEffect(() => {
    if (!weaponDrawerOpen) return;
    const handleOutside = (e: PointerEvent) => {
      if (weaponDrawerRef.current && !weaponDrawerRef.current.contains(e.target as Node)) {
        setWeaponDrawerOpen(false);
      }
    };
    window.addEventListener('pointerdown', handleOutside);
    return () => window.removeEventListener('pointerdown', handleOutside);
  }, [weaponDrawerOpen]);

  useEffect(() => {
    soundEngine.setMuted(muted);
    try {
      localStorage.setItem(MUTE_STORAGE_KEY, muted ? '1' : '0');
    } catch {
      // ignore
    }
  }, [muted]);

  useEffect(() => {
    try {
      localStorage.setItem(INVENTORY_STORAGE_KEY, JSON.stringify(inventory));
    } catch {
      // ignore
    }
  }, [inventory]);

  useEffect(() => {
    try {
      localStorage.setItem(NICKNAME_STORAGE_KEY, nickname);
    } catch {
      // ignore
    }
  }, [nickname]);

  useEffect(() => {
    saveQuestsState(questsState);
  }, [questsState]);

  useEffect(() => {
    saveCareerState(careerState);
  }, [careerState]);

  useEffect(() => {
    return subscribeAuth((nextUser) => {
      setUser(nextUser);
      if (nextUser?.displayName) {
        setNickname((prev) => (prev === 'Avcı' ? nextUser.displayName!.slice(0, 18) : prev));
      }
    });
  }, []);

  const flashCameraNotice = useCallback((msg: string) => {
    setCameraError(msg);
    if (cameraErrorTimerRef.current) clearTimeout(cameraErrorTimerRef.current);
    cameraErrorTimerRef.current = setTimeout(() => setCameraError(null), 4200);
  }, []);

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraReady(false);
  }, []);

  const startCamera = useCallback(async (): Promise<boolean> => {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      flashCameraNotice('Bu cihaz kamera erişimini desteklemiyor. Doğa sahnesi aktif.');
      return false;
    }
    try {
      let stream: MediaStream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: 'environment' },
            width: { ideal: 1280 },
            height: { ideal: 720 },
          },
          audio: false,
        });
      } catch {
        stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
      }
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play().catch(() => {});
      }
      setCameraReady(true);
      setCameraError(null);
      return true;
    } catch {
      flashCameraNotice('Kamera izni verilmedi. Gerçekçi gün batımı sahnesi aktif.');
      return false;
    }
  }, [flashCameraNotice]);

  const showCameraInfo = useCallback((card: CameraInfoCard, durationMs = 5200) => {
    setCameraInfoCard(card);
    if (cameraInfoTimerRef.current) clearTimeout(cameraInfoTimerRef.current);
    cameraInfoTimerRef.current = setTimeout(() => setCameraInfoCard(null), durationMs);
  }, []);

  const scanCameraFrame = useCallback(
    async (opts?: { focusX?: number; focusY?: number; autoScoreNearest?: boolean }) => {
      if (recognizeBusyRef.current) return;
      const video = videoRef.current;
      if (!video || video.readyState < 2 || video.videoWidth < 64 || video.videoHeight < 64) {
        return;
      }

      recognizeBusyRef.current = true;
      setCameraScanning(true);
      try {
        const vw = video.videoWidth;
        const vh = video.videoHeight;
        const viewW = window.innerWidth;
        const viewH = window.innerHeight;
        const targetW = Math.min(640, vw);
        const targetH = Math.round((vh / vw) * targetW);
        if (!captureCanvasRef.current) {
          captureCanvasRef.current = document.createElement('canvas');
        }
        const cap = captureCanvasRef.current;
        cap.width = targetW;
        cap.height = targetH;
        const cctx = cap.getContext('2d');
        if (!cctx) return;
        cctx.drawImage(video, 0, 0, targetW, targetH);
        const dataUrl = cap.toDataURL('image/jpeg', 0.76);

        const mappedFocus =
          opts?.focusX !== undefined && opts?.focusY !== undefined
            ? mapViewportPointToVideo(opts.focusX, opts.focusY, vw, vh, viewW, viewH)
            : null;

        const res = await fetch('/api/recognize', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            imageBase64: dataUrl,
            mimeType: 'image/jpeg',
            ...(mappedFocus ? { focusX: mappedFocus.x, focusY: mappedFocus.y } : {}),
          }),
        });

        const data = (await res.json()) as {
          objects?: RawRecognizedObject[];
          error?: string;
          busy?: boolean;
        };

        if (!res.ok) {
          if (!data.busy && data.error) {
            flashCameraNotice(data.error);
          }
          return;
        }

        const rawObjects = Array.isArray(data.objects) ? data.objects : [];
        const mapped: CameraTarget[] = rawObjects
          .map((item) => {
            const vpBox = mapVideoBoxToViewport(item.box, vw, vh, viewW, viewH);
            if (!vpBox) return null;
            const meta = getObjectScoreMeta(item);
            return {
              id: item.id,
              label: item.label,
              category: item.category,
              matchedSpecies: item.matchedSpecies,
              isProtected: meta.isProtected,
              description: item.description,
              points: meta.points,
              creditReward: meta.creditReward,
              box: vpBox,
              confidence: item.confidence,
              hitCooldown: 0,
              lastHitAt: 0,
            };
          })
          .filter((x): x is CameraTarget => x !== null);

        engineRef.current?.setCameraTargets(mapped);
        setCameraDetectedCount(mapped.length);

        if (opts?.autoScoreNearest && mapped.length > 0 && opts.focusX !== undefined && opts.focusY !== undefined) {
          const nearest = [...mapped]
            .map((ct) => {
              const dist = Math.hypot(ct.box.x - opts.focusX!, ct.box.y - opts.focusY!);
              return { ct, dist };
            })
            .sort((a, b) => a.dist - b.dist)[0];
          if (nearest && nearest.dist <= 0.38) {
            engineRef.current?.scoreCameraTarget(nearest.ct, opts.focusX, opts.focusY);
          } else {
            showCameraInfo({
              label: nearest.ct.label,
              category: nearest.ct.category,
              matchedSpecies: nearest.ct.matchedSpecies,
              isProtected: nearest.ct.isProtected,
              description: nearest.ct.description,
              points: nearest.ct.points,
              wasShot: false,
            });
          }
        } else if (mapped.length > 0 && !opts?.autoScoreNearest) {
          // Prioritize showing newly spotted bird species in the info banner
          const featured = mapped.find((m) => m.category === 'bird') || mapped[0];
          setCameraInfoCard((prev) =>
            prev?.wasShot
              ? prev
              : {
                  label: featured.label,
                  category: featured.category,
                  matchedSpecies: featured.matchedSpecies,
                  isProtected: featured.isProtected,
                  description: featured.description,
                  points: featured.points,
                  wasShot: false,
                }
          );
        }
      } catch {
        // Ignore transient network errors during background AR polling
      } finally {
        recognizeBusyRef.current = false;
        setCameraScanning(false);
      }
    },
    [flashCameraNotice, showCameraInfo]
  );

  scanCameraFrameRef.current = scanCameraFrame;

  const toggleBackdrop = useCallback(async () => {
    soundEngine.unlock();
    if (backdrop === 'camera') {
      stopCamera();
      setBackdrop('sunset');
      setCameraDetectedCount(0);
      setCameraInfoCard(null);
      engineRef.current?.setBackdrop('sunset');
      return;
    }
    const ok = await startCamera();
    if (ok) {
      setBackdrop('camera');
      engineRef.current?.setBackdrop('camera');
      setTimeout(() => {
        void scanCameraFrameRef.current();
      }, 650);
    } else {
      setBackdrop('sunset');
      engineRef.current?.setBackdrop('sunset');
    }
  }, [backdrop, startCamera, stopCamera]);

  useEffect(() => {
    return () => {
      stopCamera();
      if (countdownTimerRef.current) clearInterval(countdownTimerRef.current);
      if (cameraErrorTimerRef.current) clearTimeout(cameraErrorTimerRef.current);
      if (cameraInfoTimerRef.current) clearTimeout(cameraInfoTimerRef.current);
    };
  }, [stopCamera]);

  const sendLiveStateRef = useRef<
    (payload: {
      score: number;
      combo: number;
      hits: number;
      shots: number;
      penalties: number;
      accuracy: number;
      activeWeapon: WeaponId;
    }) => void
  >(() => {});
  const sendFinishedStatsRef = useRef<(stats: MatchStats) => void>(() => {});

  const startCountdownSequence = useCallback((endMs: number, onGo: () => void) => {
    if (countdownTimerRef.current) clearInterval(countdownTimerRef.current);
    let lastBeep = -1;
    const updateTick = () => {
      const left = Math.ceil((endMs - Date.now()) / 1000);
      if (left > 0) {
        setCountdownText(String(left));
        if (left !== lastBeep) {
          lastBeep = left;
          soundEngine.playCountdownTick(false);
        }
      } else {
        if (countdownTimerRef.current) {
          clearInterval(countdownTimerRef.current);
          countdownTimerRef.current = null;
        }
        setCountdownText('AV BAŞLA!');
        soundEngine.playCountdownTick(true);
        onGo();
        setTimeout(() => setCountdownText(null), 650);
      }
    };
    updateTick();
    countdownTimerRef.current = setInterval(updateTick, 120);
  }, []);

  const mp = useMultiplayer({
    onCountdown: ({ durationSec: dur, countdownEnd }) => {
      setShowMultiplayer(false);
      setShowShop(false);
      setShowLeaderboard(false);
      setShowQuests(false);
      setShowCareer(false);
      setLastCompletedQuestTitles([]);
      setLastUnlockedBadges([]);
      setGameMode('versus');
      setDurationSec(dur);
      setViewMode('PLAYING');
      startCountdownSequence(countdownEnd, () => {});
    },
    onStart: ({ seed, durationSec: dur, matchEnd }) => {
      setGameMode('versus');
      setDurationSec(dur);
      setViewMode('PLAYING');
      setCountdownText('AV BAŞLA!');
      setTimeout(() => setCountdownText(null), 550);
      engineRef.current?.startMatch({
        mode: 'versus',
        durationSec: dur,
        seed,
        serverMatchEnd: matchEnd,
      });
    },
    onTick: (remainingMs) => {
      engineRef.current?.setServerRemainingMs(remainingMs);
    },
    onFinish: () => {
      engineRef.current?.forceFinishMatch();
    },
  });

  sendLiveStateRef.current = mp.sendLiveState;
  sendFinishedStatsRef.current = mp.sendFinishedStats;

  useEffect(() => {
    if (!canvasRef.current) return;
    const engine = new HuntEngine(canvasRef.current, inventory, {
      onHudUpdate: (snapshot) => setHud(snapshot),
      onInventoryChange: (inv) => setInventory(inv),
      onMatchFinish: (stats) => {
        setLastStats(stats);
        setQuestsState((prev) => {
          const update = applyMatchToQuests(prev, stats);
          setLastCompletedQuestTitles(update.newlyCompleted);
          return update.nextState;
        });
        setCareerState((prev) => {
          const update = applyMatchToCareer(prev, stats);
          setLastUnlockedBadges(update.newlyUnlocked);
          if (update.newlyUnlocked.length > 0) {
            soundEngine.playReward();
          }
          return update.nextState;
        });
        setViewMode('SUMMARY');
        if (stats.mode === 'versus') {
          sendFinishedStatsRef.current(stats);
        }
      },
      onLiveSync: (payload) => {
        sendLiveStateRef.current(payload);
      },
      onCameraInfo: (card) => {
        showCameraInfo(card, 5600);
      },
      onCameraMissTap: (xNorm, yNorm) => {
        void scanCameraFrameRef.current({
          focusX: xNorm,
          focusY: yNorm,
          autoScoreNearest: true,
        });
      },
    });
    engine.setVideoElement(videoRef.current);
    engine.startLoop();
    engineRef.current = engine;

    return () => {
      engine.destroy();
      engineRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    engineRef.current?.setBackdrop(backdrop);
    engineRef.current?.setVideoElement(videoRef.current);
  }, [backdrop, cameraReady]);

  // Periodically scan live camera feed for real-world objects & birds when Camera AR is active
  useEffect(() => {
    if (backdrop !== 'camera' || !cameraReady) return;
    if (showShop || showLeaderboard || showMultiplayer || showQuests || showCareer) return;
    if (viewMode === 'PAUSED' || viewMode === 'SUMMARY') return;

    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') {
        void scanCameraFrameRef.current();
      }
    }, 2900);

    return () => clearInterval(timer);
  }, [backdrop, cameraReady, showCareer, showLeaderboard, showMultiplayer, showQuests, showShop, viewMode]);

  const startSoloMatch = useCallback(
    (dur: DurationSec = durationSec) => {
      soundEngine.unlock();
      setShowShop(false);
      setShowLeaderboard(false);
      setShowMultiplayer(false);
      setShowQuests(false);
      setShowCareer(false);
      setLastCompletedQuestTitles([]);
      setLastUnlockedBadges([]);
      setGameMode('solo');
      setDurationSec(dur);
      setLastStats(null);
      setViewMode('PLAYING');
      startCountdownSequence(Date.now() + 2400, () => {
        engineRef.current?.startMatch({
          mode: 'solo',
          durationSec: dur,
          serverMatchEnd: null,
        });
      });
    },
    [durationSec, startCountdownSequence]
  );

  const handleEquipWeapon = useCallback((id: WeaponId) => {
    setInventory((prev) => {
      if (!prev.ownedWeapons.includes(id)) return prev;
      const next = { ...prev, equippedWeapon: id };
      engineRef.current?.syncInventory(next);
      return next;
    });
    engineRef.current?.equipWeapon(id);
  }, []);

  const handleBuyWeapon = useCallback((id: WeaponId) => {
    const def = WEAPON_MAP[id];
    setInventory((prev) => {
      if (prev.ownedWeapons.includes(id) || prev.credits < def.price) return prev;
      const next: InventoryState = {
        credits: prev.credits - def.price,
        ownedWeapons: [...prev.ownedWeapons, id],
        ammoReserve: {
          ...prev.ammoReserve,
          [id]: (prev.ammoReserve[id] || 0) + def.packSize,
        },
        equippedWeapon: id,
        powerUps: { ...prev.powerUps },
      };
      soundEngine.playBuy();
      engineRef.current?.syncInventory(next);
      return next;
    });
  }, []);

  const handleBuyPowerUp = useCallback((id: PowerUpId) => {
    const def = POWER_UP_MAP[id];
    setInventory((prev) => {
      if (prev.credits < def.price) return prev;
      const next: InventoryState = {
        ...prev,
        credits: prev.credits - def.price,
        powerUps: {
          ...prev.powerUps,
          [id]: (prev.powerUps?.[id] || 0) + 1,
        },
      };
      soundEngine.playBuy();
      engineRef.current?.syncInventory(next);
      return next;
    });
  }, []);

  const handleBuyAmmo = useCallback((id: WeaponId) => {
    const def = WEAPON_MAP[id];
    setInventory((prev) => {
      if (!prev.ownedWeapons.includes(id) || prev.credits < def.packPrice) return prev;
      const next: InventoryState = {
        ...prev,
        credits: prev.credits - def.packPrice,
        ammoReserve: {
          ...prev.ammoReserve,
          [id]: (prev.ammoReserve[id] || 0) + def.packSize,
        },
      };
      soundEngine.playBuy();
      engineRef.current?.syncInventory(next);
      return next;
    });
  }, []);

  const grantQuestReward = useCallback((reward: QuestReward) => {
    setInventory((prev) => {
      const next: InventoryState = {
        ...prev,
        credits: prev.credits + reward.credits,
        powerUps: {
          focus: (prev.powerUps?.focus || 0) + (reward.focus || 0),
          eagle: (prev.powerUps?.eagle || 0) + (reward.eagle || 0),
        },
      };
      engineRef.current?.syncInventory(next);
      return next;
    });
    soundEngine.playReward();
  }, []);

  const questsStateRef = useRef(questsState);
  questsStateRef.current = questsState;

  const handleClaimDailyQuest = useCallback(
    (questId: string) => {
      const base = ensureTodayQuests(questsStateRef.current);
      const target = base.dailyQuests.find((q) => q.id === questId);
      if (!target || target.claimed || target.progress < target.target) return;
      const next: QuestsState = {
        ...base,
        dailyQuests: base.dailyQuests.map((q) =>
          q.id === questId ? { ...q, claimed: true } : q
        ),
      };
      questsStateRef.current = next;
      setQuestsState(next);
      grantQuestReward(target.reward);
    },
    [grantQuestReward]
  );

  const handleClaimDailyBonus = useCallback(() => {
    const base = ensureTodayQuests(questsStateRef.current);
    if (!isDailyBonusReady(base)) return;
    const next: QuestsState = { ...base, dailyBonusClaimed: true };
    questsStateRef.current = next;
    setQuestsState(next);
    grantQuestReward(DAILY_BONUS_REWARD);
  }, [grantQuestReward]);

  const handleClaimChallenge = useCallback(
    (challengeId: string) => {
      const base = ensureTodayQuests(questsStateRef.current);
      const target = base.challenges.find((ch) => ch.id === challengeId);
      if (!target || target.claimed || target.progress < target.target) return;
      const next: QuestsState = {
        ...base,
        challenges: base.challenges.map((ch) =>
          ch.id === challengeId ? { ...ch, claimed: true } : ch
        ),
      };
      questsStateRef.current = next;
      setQuestsState(next);
      grantQuestReward(target.reward);
    },
    [grantQuestReward]
  );

  const openShop = useCallback(() => {
    if (viewMode === 'PLAYING' && gameMode === 'solo') {
      engineRef.current?.pause();
      setViewMode('PAUSED');
    }
    setShowShop(true);
  }, [gameMode, viewMode]);

  const togglePause = useCallback(() => {
    if (gameMode === 'versus') return;
    if (viewMode === 'PLAYING') {
      engineRef.current?.pause();
      setViewMode('PAUSED');
    } else if (viewMode === 'PAUSED') {
      engineRef.current?.resume();
      setViewMode('PLAYING');
    }
  }, [gameMode, viewMode]);

  const returnToTitle = useCallback(() => {
    if (countdownTimerRef.current) {
      clearInterval(countdownTimerRef.current);
      countdownTimerRef.current = null;
    }
    setCountdownText(null);
    setShowShop(false);
    setShowLeaderboard(false);
    setShowMultiplayer(false);
    setShowQuests(false);
    setShowCareer(false);
    if (mp.room) {
      mp.leaveRoom();
    }
    setViewMode('TITLE');
    setGameMode('solo');
    engineRef.current?.setDemoMode();
  }, [mp]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const typing =
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable);
      if (typing) return;

      if (e.key === 'Escape') {
        if (showShop) {
          setShowShop(false);
          return;
        }
        if (showLeaderboard) {
          setShowLeaderboard(false);
          return;
        }
        if (showMultiplayer) {
          setShowMultiplayer(false);
          return;
        }
        if (showQuests) {
          setShowQuests(false);
          return;
        }
        if (showCareer) {
          setShowCareer(false);
          return;
        }
        if (viewMode === 'PLAYING' || viewMode === 'PAUSED') {
          togglePause();
        }
        return;
      }

      if (showShop || showLeaderboard || showMultiplayer || showQuests || showCareer) return;

      if (viewMode === 'TITLE' && (e.key === 'Enter' || e.key === ' ')) {
        e.preventDefault();
        startSoloMatch();
        return;
      }

      if (viewMode === 'PLAYING') {
        if (e.key === ' ') {
          e.preventDefault();
          if (countdownText) return;
          soundEngine.unlock();
          engineRef.current?.shootAtCurrent();
        } else if (e.key === 'r' || e.key === 'R') {
          engineRef.current?.triggerReload();
        } else if (e.key === 'q' || e.key === 'Q') {
          engineRef.current?.activatePowerUp('focus');
        } else if (e.key === 'e' || e.key === 'E') {
          engineRef.current?.activatePowerUp('eagle');
        } else if (['1', '2', '3', '4', '5', '6', '7', '8'].includes(e.key)) {
          const idx = Number(e.key) - 1;
          const weapon = WEAPON_LIST[idx];
          if (weapon && inventory.ownedWeapons.includes(weapon.id)) {
            handleEquipWeapon(weapon.id);
          }
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    countdownText,
    handleEquipWeapon,
    inventory.ownedWeapons,
    showLeaderboard,
    showMultiplayer,
    showCareer,
    showQuests,
    showShop,
    startSoloMatch,
    togglePause,
    viewMode,
  ]);

  const handleSaveScore = async () => {
    if (!lastStats) return;
    await submitLeaderboardScore({
      playerName: nickname,
      score: lastStats.score,
      mode: lastStats.mode,
      durationSec: lastStats.durationSec,
      accuracy: lastStats.accuracy,
      birdsHit: lastStats.birdsHit,
      penalties: lastStats.penalties,
      topWeapon: lastStats.topWeapon,
    });
  };

  const handlePlayAgain = () => {
    if (gameMode === 'versus' && mp.room) {
      mp.requestRematch();
      setViewMode('TITLE');
      setShowMultiplayer(true);
    } else {
      startSoloMatch(durationSec);
    }
  };

  const activeWeaponDef = WEAPON_MAP[hud.activeWeapon];
  const claimableRewardCount = countClaimableRewards(questsState);
  const playerTitle = getEquippedTitleLabel(careerState);
  const anyModalOpen = showShop || showLeaderboard || showMultiplayer || showQuests || showCareer;

  return (
    <div className="fixed inset-0 overflow-hidden bg-[#0f1722] text-slate-50">
      {/* Live Camera AR Feed */}
      <video
        ref={videoRef}
        playsInline
        muted
        autoPlay
        className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-300 ${
          backdrop === 'camera' && cameraReady ? 'opacity-100' : 'opacity-0 pointer-events-none'
        }`}
      />

      {/* High-DPI Realistic Hunting Canvas */}
      <canvas
        ref={canvasRef}
        className={`absolute inset-0 w-full h-full touch-none ${
          viewMode === 'PLAYING' && !anyModalOpen ? 'sm:cursor-none cursor-crosshair' : 'cursor-default'
        }`}
        onPointerMove={(e) => {
          if (e.pointerType !== 'touch') {
            engineRef.current?.updateCrosshairFromClient(e.clientX, e.clientY, false);
          }
        }}
        onPointerDown={(e) => {
          if (viewMode !== 'PLAYING' || anyModalOpen || countdownText) return;
          soundEngine.unlock();
          engineRef.current?.updateCrosshairFromClient(
            e.clientX,
            e.clientY,
            e.pointerType === 'touch'
          );
          engineRef.current?.shootAtCurrent();
        }}
      />

      {/* Camera error toast */}
      {cameraError && (
        <div className="fixed top-20 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-xl bg-red-950/90 border border-red-400/60 text-red-100 text-xs sm:text-sm pointer-events-none max-w-[90vw] text-center shadow-lg">
          {cameraError}
        </div>
      )}

      {/* TITLE SCREEN (Android App + Desktop Responsive) */}
      {viewMode === 'TITLE' && !anyModalOpen && (
        <div className="absolute inset-0 z-20 flex flex-col items-center justify-between pt-safe pb-safe px-safe pointer-events-none bg-gradient-to-b from-slate-950/45 via-transparent to-slate-950/75">
          {/* Top Bar */}
          <div className="w-full max-w-6xl flex items-center justify-between gap-2 pointer-events-auto">
            <div className="flex flex-col leading-tight drop-shadow-[0_2px_6px_rgba(0,0,0,0.85)]">
              <span className="text-[11px] font-semibold text-amber-300">{playerTitle}</span>
              <span className="font-mono-num text-lg sm:text-xl font-bold text-white">
                {inventory.credits} <span className="text-xs font-medium text-slate-300">Kredi</span>
              </span>
            </div>

            <div className="flex items-center gap-2">
              <PWAInstallButton />
              <button
                onClick={() => {
                  soundEngine.unlock();
                  setCareerTab('collection');
                  setShowCareer(true);
                }}
                className="app-btn min-h-[44px] px-3 rounded-xl bg-slate-900/80 border border-cyan-400/35 text-cyan-200 text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap shadow-md"
                title="Avcı Koleksiyonu ve Galeri"
              >
                <Images className="w-4 h-4" />
                <span>Galeri</span>
              </button>
              <button
                onClick={() => void toggleBackdrop()}
                className={`app-btn min-h-[44px] px-3 rounded-xl text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap shadow-md ${
                  backdrop === 'camera'
                    ? 'bg-emerald-500 text-slate-950'
                    : 'bg-slate-900/80 border border-white/15 text-slate-100'
                }`}
              >
                {backdrop === 'camera' ? (
                  <Camera className="w-4 h-4" />
                ) : (
                  <CameraOff className="w-4 h-4" />
                )}
                <span>{backdrop === 'camera' ? 'Kamera Açık' : 'Kamera AR'}</span>
              </button>
              <button
                onClick={() => setMuted((m) => !m)}
                className="app-btn min-h-[44px] min-w-[44px] rounded-xl bg-slate-900/80 border border-white/15 text-amber-300 flex items-center justify-center cursor-pointer shadow-md"
                aria-label={muted ? 'Sesi Aç' : 'Sesi Kapat'}
              >
                {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {/* Center Title + Primary Start CTA */}
          <div className="flex flex-col items-center gap-4 pointer-events-auto max-w-md w-full text-center">
            <GameTitleLockup />

            <div className="flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1 text-xs sm:text-sm font-medium text-slate-100 drop-shadow-[0_2px_6px_rgba(0,0,0,0.9)]">
              <span className="text-emerald-300">Ördek +100</span>
              <span aria-hidden="true">·</span>
              <span className="text-amber-300">Keklik +150</span>
              <span aria-hidden="true">·</span>
              <span className="text-orange-300">Atmaca +250</span>
              <span aria-hidden="true">·</span>
              <span className="text-yellow-300">Sarı Asma +400</span>
              <span aria-hidden="true">·</span>
              <span className="text-sky-300">Mavi Turna &amp; Flamingo Koruma</span>
            </div>

            <div className="flex items-center gap-1.5 p-1 rounded-2xl bg-slate-950/75 border border-white/15">
              {DURATION_OPTIONS.map((sec) => (
                <button
                  key={sec}
                  onClick={() => setDurationSec(sec)}
                  className={`app-btn min-h-[40px] px-4 rounded-xl text-xs font-bold cursor-pointer whitespace-nowrap ${
                    durationSec === sec
                      ? 'bg-amber-500 text-slate-950'
                      : 'text-slate-200 hover:bg-white/10'
                  }`}
                >
                  {sec} sn
                </button>
              ))}
            </div>

            <button
              onClick={() => startSoloMatch(durationSec)}
              className="app-btn w-full sm:w-auto min-h-[54px] px-10 rounded-2xl bg-amber-500 text-slate-950 text-base font-extrabold cursor-pointer flex items-center justify-center gap-2.5 shadow-[0_12px_30px_rgba(245,158,11,0.38)] whitespace-nowrap"
            >
              <Play className="w-5 h-5 fill-current" />
              Avı Başlat
            </button>
          </div>

          {/* Bottom Android Thumb-Zone Navigation Bar */}
          <div className="w-full max-w-xl flex flex-col gap-2.5 pointer-events-auto">
            <div className="grid grid-cols-5 gap-1.5 sm:gap-2">
              <button
                onClick={() => {
                  soundEngine.unlock();
                  setShowMultiplayer(true);
                }}
                className="app-btn min-h-[58px] rounded-2xl bg-slate-900/85 border border-white/15 text-slate-100 flex flex-col items-center justify-center gap-1 cursor-pointer shadow-lg px-1"
              >
                <Users className="w-5 h-5 text-emerald-400" />
                <span className="text-[10px] sm:text-[11px] font-semibold">2 Kişilik</span>
              </button>
              <button
                onClick={openShop}
                className="app-btn min-h-[58px] rounded-2xl bg-slate-900/85 border border-white/15 text-slate-100 flex flex-col items-center justify-center gap-1 cursor-pointer shadow-lg px-1"
              >
                <ShoppingBag className="w-5 h-5 text-amber-400" />
                <span className="text-[10px] sm:text-[11px] font-semibold">Silahlar</span>
              </button>
              <button
                onClick={() => {
                  soundEngine.unlock();
                  setQuestsState((prev) => ensureTodayQuests(prev));
                  setShowQuests(true);
                }}
                className="app-btn relative min-h-[58px] rounded-2xl bg-slate-900/85 border border-white/15 text-slate-100 flex flex-col items-center justify-center gap-1 cursor-pointer shadow-lg px-1"
              >
                <Target className="w-5 h-5 text-sky-400" />
                <span className="text-[10px] sm:text-[11px] font-semibold">Görevler</span>
                {claimableRewardCount > 0 && (
                  <span className="absolute -top-1.5 -right-1 min-w-[19px] h-[19px] px-1 rounded-full bg-emerald-500 text-slate-950 text-[10px] font-mono-num font-bold flex items-center justify-center shadow-md">
                    {claimableRewardCount}
                  </span>
                )}
              </button>
              <button
                onClick={() => {
                  soundEngine.unlock();
                  setCareerTab('badges');
                  setShowCareer(true);
                }}
                className="app-btn min-h-[58px] rounded-2xl bg-slate-900/85 border border-white/15 text-slate-100 flex flex-col items-center justify-center gap-1 cursor-pointer shadow-lg px-1"
              >
                <Award className="w-5 h-5 text-fuchsia-400" />
                <span className="text-[10px] sm:text-[11px] font-semibold">Kariyer</span>
              </button>
              <button
                onClick={() => setShowLeaderboard(true)}
                className="app-btn min-h-[58px] rounded-2xl bg-slate-900/85 border border-white/15 text-slate-100 flex flex-col items-center justify-center gap-1 cursor-pointer shadow-lg px-1"
              >
                <Trophy className="w-5 h-5 text-orange-400" />
                <span className="text-[10px] sm:text-[11px] font-semibold">Liderlik</span>
              </button>
            </div>
            <div className="text-center text-[11px] text-slate-200/85 drop-shadow-[0_1px_4px_rgba(0,0,0,0.9)]">
              Hedefe dokun veya tıkla ateş et · R doldur · 1–8 silah değiştir
            </div>
          </div>
        </div>
      )}

      {/* ACTIVE GAME HUD (low occlusion, thumb-friendly bottom dock) */}
      {(viewMode === 'PLAYING' || viewMode === 'PAUSED') && (
        <div className="absolute inset-0 z-20 flex flex-col justify-between pt-safe pb-safe px-safe pointer-events-none">
          {/* Top Perimeter */}
          <div className="flex items-start justify-between gap-2">
            <div className="flex flex-col drop-shadow-[0_2px_6px_rgba(0,0,0,0.9)]">
              <div className="flex items-baseline gap-2">
                <span className="font-display text-3xl sm:text-4xl font-extrabold text-amber-400 font-mono-num leading-none">
                  {hud.score}
                </span>
                {hud.comboMultiplier > 1 && (
                  <span className="text-xs sm:text-sm font-bold text-emerald-400">
                    ×{hud.comboMultiplier}
                  </span>
                )}
              </div>
              <div className="text-xs text-slate-200 font-mono-num mt-0.5">
                Kredi {hud.credits} · Kuş {hud.birdsHit} · %{hud.accuracy}
                {hud.penalties > 0 && (
                  <span className="text-red-400"> · Ceza {hud.penalties}</span>
                )}
              </div>
            </div>

            <div className="flex flex-col items-center drop-shadow-[0_2px_6px_rgba(0,0,0,0.9)]">
              <div
                className={`font-display text-3xl sm:text-4xl font-extrabold font-mono-num leading-none ${
                  hud.remainingMs < 10_000 ? 'text-red-400' : 'text-white'
                }`}
              >
                {formatTimer(hud.remainingMs)}
              </div>
              {gameMode === 'versus' && mp.opponent && (
                <div className="text-xs font-semibold text-orange-300 font-mono-num mt-0.5 whitespace-nowrap">
                  {mp.opponent.name}: {mp.opponent.score}
                </div>
              )}
            </div>

            <div className="flex items-center gap-1.5 pointer-events-auto">
              {/* Power-Up Quick Triggers (Thumb-friendly Android HUD) */}
              <button
                onClick={() => engineRef.current?.activatePowerUp('focus')}
                disabled={hud.focusCharges <= 0 && hud.focusRemainingMs <= 0}
                className={`app-btn min-h-[44px] px-2.5 rounded-xl flex items-center gap-1 cursor-pointer border text-xs font-bold whitespace-nowrap ${
                  hud.focusRemainingMs > 0
                    ? 'bg-sky-400 text-slate-950 border-sky-200'
                    : 'bg-slate-900/75 text-sky-300 border-sky-400/40'
                }`}
                title="Dürbün Odağı (Q) — Nişan sarsıntısını azaltır"
              >
                <Crosshair className="w-4 h-4 shrink-0" />
                <span className="font-mono-num">
                  {hud.focusRemainingMs > 0
                    ? `${Math.ceil(hud.focusRemainingMs / 1000)}s`
                    : hud.focusCharges}
                </span>
              </button>
              <button
                onClick={() => engineRef.current?.activatePowerUp('eagle')}
                disabled={hud.eagleCharges <= 0 && hud.eagleRemainingMs <= 0}
                className={`app-btn min-h-[44px] px-2.5 rounded-xl flex items-center gap-1 cursor-pointer border text-xs font-bold whitespace-nowrap ${
                  hud.eagleRemainingMs > 0
                    ? 'bg-amber-400 text-slate-950 border-amber-200'
                    : 'bg-slate-900/75 text-amber-300 border-amber-400/40'
                }`}
                title="Kartal Gözü (E) — Hedefleri vurgular"
              >
                <Eye className="w-4 h-4 shrink-0" />
                <span className="font-mono-num">
                  {hud.eagleRemainingMs > 0
                    ? `${Math.ceil(hud.eagleRemainingMs / 1000)}s`
                    : hud.eagleCharges}
                </span>
              </button>
              <button
                onClick={() => void toggleBackdrop()}
                className={`app-btn min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center cursor-pointer shadow-md ${
                  backdrop === 'camera'
                    ? 'bg-emerald-500 text-slate-950'
                    : 'bg-slate-900/75 border border-white/15 text-white'
                }`}
                title="Kamera AR Değiştir"
                aria-label="Kamera AR Değiştir"
              >
                {backdrop === 'camera' ? (
                  <Camera className="w-4 h-4" />
                ) : (
                  <CameraOff className="w-4 h-4" />
                )}
              </button>
              {backdrop === 'camera' && (
                <button
                  onClick={() => void scanCameraFrame()}
                  disabled={cameraScanning}
                  className="app-btn min-h-[44px] px-2.5 rounded-xl bg-slate-900/80 border border-cyan-400/50 text-cyan-300 text-xs font-bold flex items-center gap-1 cursor-pointer whitespace-nowrap"
                  title="Kameradaki cisimleri ve kuşları şimdi tara"
                >
                  <ScanSearch className={`w-4 h-4 ${cameraScanning ? 'animate-pulse' : ''}`} />
                  <span>{cameraScanning ? '...' : 'Tara'}</span>
                </button>
              )}
              <button
                onClick={() => setMuted((m) => !m)}
                className="app-btn min-h-[44px] min-w-[44px] rounded-xl bg-slate-900/75 border border-white/15 text-amber-300 flex items-center justify-center cursor-pointer shadow-md"
                aria-label={muted ? 'Sesi Aç' : 'Sesi Kapat'}
              >
                {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
              </button>
              {gameMode === 'solo' && (
                <button
                  onClick={togglePause}
                  className="app-btn min-h-[44px] min-w-[44px] rounded-xl bg-slate-900/75 border border-white/15 text-white flex items-center justify-center cursor-pointer shadow-md"
                  aria-label="Duraklat"
                >
                  <Pause className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>

          {/* Live AR Object & Bird Introduction Card */}
          {backdrop === 'camera' && (cameraInfoCard || cameraDetectedCount === 0) && (
            <div className="my-auto self-start max-w-xs pointer-events-none">
              {cameraInfoCard ? (
                <div
                  className={`rounded-2xl px-3.5 py-2.5 border shadow-xl ${
                    cameraInfoCard.isProtected
                      ? 'bg-red-950/90 border-red-400/70'
                      : cameraInfoCard.category === 'bird'
                        ? 'bg-emerald-950/90 border-emerald-400/70'
                        : 'bg-slate-950/88 border-cyan-400/60'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`text-[10px] font-bold uppercase tracking-wider ${
                        cameraInfoCard.isProtected
                          ? 'text-red-300'
                          : cameraInfoCard.category === 'bird'
                            ? 'text-emerald-300'
                            : 'text-cyan-300'
                      }`}
                    >
                      {cameraInfoCard.isProtected
                        ? 'Koruma Altında Kuş'
                        : cameraInfoCard.category === 'bird'
                          ? 'Gerçek Kuş Tanındı'
                          : 'Canlı Cisim Tanındı'}
                    </span>
                    <span
                      className={`font-mono-num text-xs font-bold ${
                        cameraInfoCard.points < 0 ? 'text-red-300' : 'text-amber-300'
                      }`}
                    >
                      {cameraInfoCard.points > 0
                        ? `+${cameraInfoCard.points}`
                        : cameraInfoCard.points}
                    </span>
                  </div>
                  <div className="font-display text-lg font-bold text-white leading-tight mt-0.5">
                    {cameraInfoCard.label}
                  </div>
                  <p className="text-[11px] leading-snug text-slate-200 mt-1">
                    {cameraInfoCard.description}
                  </p>
                </div>
              ) : (
                <div className="rounded-xl px-3 py-2 bg-slate-950/75 border border-white/15 text-[11px] text-slate-200">
                  {cameraScanning
                    ? 'Kamera taranıyor...'
                    : 'Kamerayı bir cisme veya kuşa doğrultup ateş edin.'}
                </div>
              )}
            </div>
          )}

          {/* Bottom Corner Controls — Center stays wide open for the centered rotating weapon */}
          <div className="flex items-end justify-between gap-2">
            {/* Compact Collapsible Weapon Drawer (Bottom-Left) */}
            <div ref={weaponDrawerRef} className="relative pointer-events-auto">
              {weaponDrawerOpen && (
                <div
                  className="app-surface absolute bottom-[calc(100%+8px)] left-0 w-[236px] sm:w-[272px] max-h-[58vh] overflow-y-auto app-scroll rounded-2xl p-2 shadow-2xl border border-white/15 backdrop-blur-md"
                  onPointerDown={(e) => e.stopPropagation()}
                >
                  <div className="flex items-center justify-between px-1 pb-1.5 mb-1.5 border-b border-white/10">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-amber-300">
                      Silah Seçimi
                    </span>
                    <span className="text-[10px] font-mono-num text-slate-400">
                      {inventory.ownedWeapons.length}/{WEAPON_LIST.length}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {WEAPON_LIST.map((weapon) => {
                      const owned = inventory.ownedWeapons.includes(weapon.id);
                      const equipped = hud.activeWeapon === weapon.id;
                      const ammo = inventory.ammoReserve[weapon.id] || 0;
                      return (
                        <button
                          key={weapon.id}
                          onClick={(e) => {
                            e.stopPropagation();
                            if (owned) {
                              handleEquipWeapon(weapon.id);
                              setWeaponDrawerOpen(false);
                            } else if (gameMode === 'solo') {
                              setWeaponDrawerOpen(false);
                              openShop();
                            }
                          }}
                          className={`app-btn min-h-[56px] px-2 py-1.5 rounded-xl flex flex-col items-center justify-center cursor-pointer border ${
                            equipped
                              ? 'bg-amber-500 text-slate-950 border-amber-300 shadow-lg'
                              : owned
                                ? 'bg-slate-900/90 text-white border-white/15 hover:border-amber-400/50'
                                : 'bg-slate-950/70 text-slate-400 border-white/10'
                          }`}
                        >
                          <PixelWeaponIcon weaponId={weapon.id} className="w-14 h-5" />
                          <span className="text-[10px] font-semibold leading-none mt-1 truncate max-w-full">
                            {weapon.shortName}
                          </span>
                          <span className="text-[10px] font-mono-num leading-none mt-0.5 opacity-85">
                            {owned ? ammo : weapon.price}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setWeaponDrawerOpen((open) => !open);
                }}
                aria-expanded={weaponDrawerOpen}
                aria-label="Silah listesini aç veya kapat"
                className={`app-btn min-h-[46px] px-2.5 py-1.5 rounded-xl flex items-center gap-2 cursor-pointer border shadow-lg backdrop-blur-md ${
                  weaponDrawerOpen
                    ? 'bg-amber-500 text-slate-950 border-amber-300'
                    : 'bg-slate-900/82 text-white border-white/15 hover:border-amber-400/50'
                }`}
              >
                <PixelWeaponIcon weaponId={hud.activeWeapon} className="w-10 h-4 shrink-0" />
                <div className="flex flex-col items-start leading-tight">
                  <span className="text-[10px] font-bold uppercase tracking-wide opacity-80">
                    Silahlar
                  </span>
                  <span className="text-[11px] font-semibold max-w-[74px] truncate">
                    {activeWeaponDef.shortName}
                  </span>
                </div>
                {weaponDrawerOpen ? (
                  <ChevronDown className="w-4 h-4 shrink-0" />
                ) : (
                  <ChevronUp className="w-4 h-4 shrink-0 text-amber-300" />
                )}
              </button>
            </div>

            {/* Compact Ammo / Reload / Shop Controls (Bottom-Right) */}
            <div className="flex items-center gap-1.5 sm:gap-2 pointer-events-auto">
              <div className="text-right drop-shadow-[0_2px_6px_rgba(0,0,0,0.9)]">
                <div className="font-mono-num text-base sm:text-lg font-bold text-white leading-tight">
                  {hud.reloadingProgress > 0
                    ? 'Doluyor...'
                    : `${hud.magAmmo}/${hud.reserveAmmo}`}
                </div>
              </div>
              <button
                onClick={() => engineRef.current?.triggerReload()}
                className="app-btn min-h-[46px] px-3 rounded-xl bg-slate-900/85 border border-amber-400/50 text-amber-300 text-xs font-bold cursor-pointer whitespace-nowrap"
              >
                Doldur
              </button>
              {gameMode === 'solo' && (
                <button
                  onClick={() => {
                    setWeaponDrawerOpen(false);
                    openShop();
                  }}
                  className="app-btn min-h-[46px] px-3 rounded-xl bg-amber-500 text-slate-950 text-xs font-bold flex items-center gap-1 cursor-pointer whitespace-nowrap"
                  aria-label="Dükkan"
                >
                  <ShoppingBag className="w-4 h-4" />
                  <span className="hidden sm:inline">Dükkan</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* COUNTDOWN OVERLAY */}
      {countdownText && (
        <div className="fixed inset-0 z-30 flex items-center justify-center pointer-events-none">
          <div className="font-display text-7xl sm:text-8xl font-extrabold text-amber-300 drop-shadow-[0_8px_24px_rgba(0,0,0,0.85)]">
            {countdownText}
          </div>
        </div>
      )}

      {/* PAUSE MODAL */}
      {viewMode === 'PAUSED' && !anyModalOpen && (
        <div
          className="fixed inset-0 z-30 flex items-end sm:items-center justify-center bg-black/65 p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Oyun Duraklatıldı"
        >
          <div className="app-surface w-full sm:max-w-sm rounded-t-3xl sm:rounded-2xl p-6 pb-safe flex flex-col gap-2.5 text-center">
            <div className="w-10 h-1 bg-white/20 rounded-full mx-auto mb-1 sm:hidden" />
            <h2 className="font-display text-3xl font-bold text-white">Duraklatıldı</h2>
            <p className="text-sm text-slate-300 font-mono-num mb-2">
              Puan {hud.score} · Kalan {formatTimer(hud.remainingMs)}
            </p>
            <button
              onClick={togglePause}
              className="app-btn min-h-[48px] rounded-xl bg-emerald-500 text-slate-950 text-sm font-bold cursor-pointer flex items-center justify-center gap-2"
            >
              <Play className="w-4 h-4 fill-current" />
              Devam Et
            </button>
            <button
              onClick={openShop}
              className="app-btn min-h-[48px] rounded-xl bg-amber-500 text-slate-950 text-sm font-bold cursor-pointer flex items-center justify-center gap-2"
            >
              <ShoppingBag className="w-4 h-4" />
              Silah Dükkanı / Mermi Al
            </button>
            <button
              onClick={() => startSoloMatch(durationSec)}
              className="app-btn min-h-[48px] rounded-xl bg-orange-500 text-slate-950 text-sm font-bold cursor-pointer flex items-center justify-center gap-2"
            >
              <RotateCcw className="w-4 h-4" />
              Yeniden Başla
            </button>
            <button
              onClick={returnToTitle}
              className="app-btn min-h-[48px] rounded-xl bg-white/10 text-slate-100 text-sm font-semibold cursor-pointer"
            >
              Ana Menüye Dön
            </button>
          </div>
        </div>
      )}

      {/* MODALS */}
      {showShop && (
        <ShopModal
          inventory={inventory}
          onClose={() => setShowShop(false)}
          onBuyWeapon={handleBuyWeapon}
          onBuyAmmo={handleBuyAmmo}
          onEquipWeapon={handleEquipWeapon}
          onBuyPowerUp={handleBuyPowerUp}
        />
      )}

      {showLeaderboard && (
        <LeaderboardModal user={user} onClose={() => setShowLeaderboard(false)} />
      )}

      {showMultiplayer && (
        <MultiplayerModal
          nickname={nickname}
          onNicknameChange={setNickname}
          durationSec={durationSec}
          onDurationChange={setDurationSec}
          room={mp.room}
          playerId={mp.playerId}
          error={mp.error}
          notice={mp.notice}
          onCreateRoom={() => void mp.createRoom(nickname, durationSec)}
          onJoinRoom={(code) => void mp.joinRoom(code, nickname)}
          onSetRoomDuration={mp.setDuration}
          onToggleReady={mp.setReady}
          onLeaveRoom={mp.leaveRoom}
          onClose={() => setShowMultiplayer(false)}
        />
      )}

      {showQuests && (
        <QuestsModal
          questsState={questsState}
          credits={inventory.credits}
          onClaimDaily={handleClaimDailyQuest}
          onClaimDailyBonus={handleClaimDailyBonus}
          onClaimChallenge={handleClaimChallenge}
          onClose={() => setShowQuests(false)}
        />
      )}

      {showCareer && (
        <CareerModal
          careerState={careerState}
          nickname={nickname}
          initialTab={careerTab}
          onEquipTitle={(badgeId) => {
            setCareerState((prev) =>
              prev.unlockedBadgeIds.includes(badgeId)
                ? { ...prev, equippedTitleId: badgeId }
                : prev
            );
            soundEngine.playEquip();
          }}
          onClose={() => setShowCareer(false)}
        />
      )}

      {viewMode === 'SUMMARY' && lastStats && !anyModalOpen && (
        <SummaryModal
          stats={lastStats}
          creditsTotal={inventory.credits}
          user={user}
          nickname={nickname}
          onNicknameChange={setNickname}
          opponent={mp.opponent}
          selfPlayerId={mp.playerId}
          winnerId={mp.winnerId}
          playerTitle={playerTitle}
          completedQuestTitles={lastCompletedQuestTitles}
          unlockedBadges={lastUnlockedBadges}
          claimableRewardCount={claimableRewardCount}
          onSaveScore={handleSaveScore}
          onSignIn={async () => {
            await signInWithGoogle();
          }}
          onPlayAgain={handlePlayAgain}
          onOpenShop={() => setShowShop(true)}
          onOpenQuests={() => {
            setQuestsState((prev) => ensureTodayQuests(prev));
            setShowQuests(true);
          }}
          onOpenCareer={() => {
            setCareerTab('badges');
            setShowCareer(true);
          }}
          onOpenCollection={() => {
            setCareerTab('collection');
            setShowCareer(true);
          }}
          onOpenLeaderboard={() => setShowLeaderboard(true)}
          onReturnTitle={returnToTitle}
        />
      )}
    </div>
  );
}
