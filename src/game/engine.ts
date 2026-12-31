import {
  BackdropMode,
  CameraInfoCard,
  CameraTarget,
  DurationSec,
  GameMode,
  HudSnapshot,
  InventoryState,
  MatchStats,
  PowerUpId,
  TargetSpecies,
  WeaponId,
  WeaponMatchStat,
} from '../types';
import { POWER_UP_MAP, SPECIES_LIST, SPECIES_MAP, WEAPON_IDS, WEAPON_MAP } from './constants';
import {
  getBackdropImage,
  getBirdAnimation,
  getWeaponTopSprite,
  preloadRealisticAssets,
  WingPose,
} from './sprites';
import { soundEngine } from './audio';

interface ActiveTarget {
  id: number;
  species: TargetSpecies;
  x: number; // normalized 0..1 of viewport width
  y: number; // normalized 0..1 of viewport height
  vx: number; // normalized/sec
  vy: number;
  speed: number;
  targetSpeed: number;
  targetX: number;
  targetY: number;
  waypointsLeft: number;
  turnRate: number;
  wanderPhase: number;
  wanderFreq: number;
  wanderAmp: number;
  flapPhase: number;
  flapRate: number;
  gaitMode: 'flap' | 'glide';
  gaitTimer: number;
  wingStrength: number; // smoothly blended 0 (glide) -> 1 (full flap)
  headingAngle: number; // pitch aligned to velocity vector
  dir: 1 | -1;
  flipVisual: number; // smoothed -1..1 for graceful banking turns
  state: 'alive' | 'hit' | 'falling';
  stateTimer: number;
  scale: number;
  baseScale: number;
  depthPhase: number;
  lastFlapSin: number;
  nextCallTimer: number;
}

interface FeatherParticle {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  vrot: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
  isFeather: boolean;
}

interface FloatingText {
  x: number;
  y: number;
  vy: number;
  life: number;
  maxLife: number;
  text: string;
  color: string;
}

interface BulletTracer {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  life: number;
  maxLife: number;
  width: number;
  color: string;
  isPellet: boolean;
}

interface SmokePuff {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  growRate: number;
  life: number;
  maxLife: number;
  alpha: number;
}

interface ShellCasing {
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  vrot: number;
  life: number;
  maxLife: number;
  isShotgun: boolean;
}

interface WingAirTrail {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  len: number;
  angle: number;
}

function createEmptyMagAmmo(): Record<WeaponId, number> {
  return {
    pistol: 8,
    revolver: 6,
    shotgun: 2,
    pump_shotgun: 6,
    carbine: 12,
    lever_rifle: 8,
    sniper: 4,
    semi_sniper: 8,
  };
}

function createEmptyWeaponStats(): Record<WeaponId, WeaponMatchStat> {
  return {
    pistol: { shots: 0, hits: 0, points: 0 },
    revolver: { shots: 0, hits: 0, points: 0 },
    shotgun: { shots: 0, hits: 0, points: 0 },
    pump_shotgun: { shots: 0, hits: 0, points: 0 },
    carbine: { shots: 0, hits: 0, points: 0 },
    lever_rifle: { shots: 0, hits: 0, points: 0 },
    sniper: { shots: 0, hits: 0, points: 0 },
    semi_sniper: { shots: 0, hits: 0, points: 0 },
  };
}

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface EngineCallbacks {
  onHudUpdate: (hud: HudSnapshot) => void;
  onInventoryChange: (inv: InventoryState) => void;
  onMatchFinish: (stats: MatchStats) => void;
  onCameraInfo?: (card: CameraInfoCard) => void;
  onCameraMissTap?: (xNorm: number, yNorm: number) => void;
  onLiveSync?: (payload: {
    score: number;
    combo: number;
    hits: number;
    shots: number;
    penalties: number;
    accuracy: number;
    activeWeapon: WeaponId;
  }) => void;
}

export class HuntEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private callbacks: EngineCallbacks;

  private cssW = 1280;
  private cssH = 720;
  private dpr = 1;

  private rafId: number | null = null;
  private lastTime = 0;
  private elapsed = 0;
  private running = false;
  private mode: GameMode = 'solo';
  private phase: 'demo' | 'playing' | 'paused' | 'ended' = 'demo';
  private backdrop: BackdropMode = 'sunset';

  private durationSec: DurationSec = 60;
  private remainingMs = 60_000;
  private serverMatchEnd: number | null = null;
  private seed = Date.now();
  private rng = mulberry32(12345);

  private targets: ActiveTarget[] = [];
  private cameraTargets: CameraTarget[] = [];
  private nextTargetId = 1;
  private spawnTimer = 0.6;
  private particles: FeatherParticle[] = [];
  private floatingTexts: FloatingText[] = [];
  private tracers: BulletTracer[] = [];
  private smokePuffs: SmokePuff[] = [];
  private shells: ShellCasing[] = [];
  private airTrails: WingAirTrail[] = [];

  private crosshairX = 0.5; // normalized 0..1
  private crosshairY = 0.45;
  private showTouchReticle = false;
  private weaponAngle = -Math.PI / 2; // smoothed barrel aim angle from bottom center (-PI..0)
  private recoilAmt = 0;
  private muzzleFlashTimer = 0;
  private lastMuzzleFlashAngle = -Math.PI / 2;
  private shakeMag = 0;
  private hitstopTimer = 0;
  private hitFlashTimer = 0;
  private hitFlashKind: 'none' | 'hit' | 'penalty' = 'none';
  private screenTintAlpha = 0;
  private screenTintColor = '#10b981';
  private cameraLight = false;
  private lastWingFlapAt = 0;
  private lastBirdCallAt = 0;

  private inventory: InventoryState;
  private magAmmo: Record<WeaponId, number> = createEmptyMagAmmo();
  private fireCooldown = 0;
  private reloadTimer = 0;
  private reloadDuration = 0;
  private focusTimerMs = 0;
  private eagleTimerMs = 0;

  private score = 0;
  private creditsEarned = 0;
  private combo = 0;
  private maxCombo = 0;
  private shots = 0;
  private hits = 0;
  private birdsHit = 0;
  private penalties = 0;
  private speciesCounts: Record<TargetSpecies, number> = {
    duck: 0,
    partridge: 0,
    hawk: 0,
    golden: 0,
    endangered_blue: 0,
    endangered_rose: 0,
  };
  private weaponStats: Record<WeaponId, WeaponMatchStat> = createEmptyWeaponStats();

  private hudEmitAccum = 0;
  private syncEmitAccum = 0;
  private videoEl: HTMLVideoElement | null = null;
  private sampleCanvas: HTMLCanvasElement;
  private sampleCtx: CanvasRenderingContext2D | null;
  private sampleTimer = 0;
  private resizeHandler: () => void;

  constructor(
    canvas: HTMLCanvasElement,
    initialInventory: InventoryState,
    callbacks: EngineCallbacks
  ) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d', { alpha: true });
    if (!ctx) {
      throw new Error('2D Canvas bağlamı oluşturulamadı.');
    }
    this.ctx = ctx;
    this.inventory = this.cloneInventory(initialInventory);
    this.callbacks = callbacks;

    this.sampleCanvas = document.createElement('canvas');
    this.sampleCanvas.width = 16;
    this.sampleCanvas.height = 9;
    this.sampleCtx = this.sampleCanvas.getContext('2d', { willReadFrequently: true });

    for (let i = 0; i < 180; i++) {
      this.particles.push({
        active: false,
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        rot: 0,
        vrot: 0,
        life: 0,
        maxLife: 1,
        size: 5,
        color: '#f8fafc',
        isFeather: true,
      });
    }

    preloadRealisticAssets();

    this.resizeHandler = () => this.resizeCanvas();
    this.resizeCanvas();
    window.addEventListener('resize', this.resizeHandler);

    this.seedDemoTargets();
    this.resetMagazines();
  }

  private resizeCanvas() {
    const parent = this.canvas.parentElement;
    const w = parent ? parent.clientWidth : window.innerWidth;
    const h = parent ? parent.clientHeight : window.innerHeight;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.cssW = Math.max(320, w);
    this.cssH = Math.max(320, h);
    this.canvas.width = Math.round(this.cssW * this.dpr);
    this.canvas.height = Math.round(this.cssH * this.dpr);
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    this.ctx.imageSmoothingEnabled = true;
    this.ctx.imageSmoothingQuality = 'high';
  }

  private cloneInventory(inv: InventoryState): InventoryState {
    return {
      credits: inv.credits,
      ownedWeapons: [...inv.ownedWeapons],
      ammoReserve: { ...inv.ammoReserve },
      equippedWeapon: inv.equippedWeapon,
      powerUps: {
        focus: inv.powerUps?.focus ?? 0,
        eagle: inv.powerUps?.eagle ?? 0,
      },
    };
  }

  private seedDemoTargets() {
    this.targets = [];
    this.spawnTarget('duck', 0.16, 0.34, 1);
    this.spawnTarget('partridge', 0.8, 0.42, -1);
    this.spawnTarget('hawk', 0.52, 0.22, -1);
    this.spawnTarget('endangered_blue', 0.28, 0.5, 1);
    this.spawnTarget('golden', 0.66, 0.26, -1);
  }

  private resetMagazines() {
    WEAPON_IDS.forEach((id) => {
      const def = WEAPON_MAP[id];
      const reserve = this.inventory.ammoReserve[id] || 0;
      if (id === 'pistol' && reserve <= 0) {
        this.inventory.ammoReserve.pistol = def.magSize * 3;
      }
      this.magAmmo[id] = Math.min(
        def.magSize,
        Math.max(id === 'pistol' ? def.magSize : 0, this.inventory.ammoReserve[id] || 0)
      );
    });
  }

  public startLoop() {
    if (this.running) return;
    this.running = true;
    this.lastTime = performance.now();
    const tick = (now: number) => {
      if (!this.running) return;
      const rawDt = (now - this.lastTime) / 1000;
      this.lastTime = now;
      const dt = Math.min(Math.max(rawDt, 0), 0.05);
      this.update(dt);
      this.render();
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  public destroy() {
    this.running = false;
    window.removeEventListener('resize', this.resizeHandler);
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  public setVideoElement(el: HTMLVideoElement | null) {
    this.videoEl = el;
  }

  public setBackdrop(mode: BackdropMode) {
    this.backdrop = mode;
    if (mode === 'camera') {
      // Remove animated virtual birds so only live camera objects/birds are targeted
      this.targets = [];
      this.airTrails = [];
    } else {
      this.cameraTargets = [];
      if (this.phase === 'demo') {
        this.seedDemoTargets();
      }
    }
  }

  public setCameraTargets(nextTargets: CameraTarget[]) {
    this.cameraTargets = nextTargets;
  }

  public scoreCameraTarget(target: CameraTarget, impactXNorm?: number, impactYNorm?: number) {
    if (this.phase !== 'playing' || this.backdrop !== 'camera') return;
    const id = this.inventory.equippedWeapon;
    const def = WEAPON_MAP[id];
    const tx = (impactXNorm ?? target.box.x) * this.cssW;
    const ty = (impactYNorm ?? target.box.y) * this.cssH;

    target.hitCooldown = 1.6;
    target.lastHitAt = Date.now();

    if (target.category === 'bird') {
      if (
        target.matchedSpecies !== 'none' &&
        target.matchedSpecies !== 'other_bird'
      ) {
        this.speciesCounts[target.matchedSpecies] += 1;
      }

      if (target.isProtected) {
        this.penalties += 1;
        this.combo = 0;
        const delta = target.points < 0 ? target.points : -250;
        this.score += delta;
        this.weaponStats[id].points += delta;
        this.spawnBurst(tx, ty, 20, '#38bdf8', 210, true);
        this.spawnFloatingText(tx, ty - 28, `${delta} Koruma · ${target.label}`, '#f87171');
        this.hitFlashKind = 'penalty';
        this.hitFlashTimer = 0.28;
        this.screenTintColor = '#dc2626';
        this.screenTintAlpha = 0.28;
        this.shakeMag = Math.max(this.shakeMag, 12);
        soundEngine.playPenaltyHit();
        if (target.matchedSpecies !== 'none' && target.matchedSpecies !== 'other_bird') {
          soundEngine.playBirdHitCry(target.matchedSpecies, (target.box.x - 0.5) * 1.4, true);
        }
      } else {
        this.hits += 1;
        this.birdsHit += 1;
        this.weaponStats[id].hits += 1;
        this.combo += 1;
        this.maxCombo = Math.max(this.maxCombo, this.combo);
        const mult = this.getComboMultiplier();
        const pts = Math.round(Math.max(100, target.points) * mult);
        const creditGain = Math.round(Math.max(10, target.creditReward) * (1 + (mult - 1) * 0.25));
        this.score += pts;
        this.creditsEarned += creditGain;
        this.inventory.credits += creditGain;
        this.weaponStats[id].points += pts;
        this.spawnBurst(
          tx,
          ty,
          target.matchedSpecies === 'golden' ? 24 : 16,
          target.matchedSpecies === 'golden' ? '#fbbf24' : '#e2e8f0',
          220,
          true
        );
        this.spawnFloatingText(
          tx,
          ty - 26,
          `+${pts} ${target.label}`,
          target.matchedSpecies === 'golden' ? '#fde047' : '#34d399'
        );
        this.hitFlashKind = 'hit';
        this.hitFlashTimer = 0.16;
        this.screenTintColor = '#10b981';
        this.screenTintAlpha = 0.1;
        soundEngine.playBirdHit(this.combo, target.matchedSpecies === 'golden');
        if (target.matchedSpecies !== 'none' && target.matchedSpecies !== 'other_bird') {
          soundEngine.playBirdHitCry(target.matchedSpecies, (target.box.x - 0.5) * 1.4, target.isProtected);
        }
      }
    } else {
      // Real-world everyday object hit!
      this.hits += 1;
      this.weaponStats[id].hits += 1;
      this.combo += 1;
      this.maxCombo = Math.max(this.maxCombo, this.combo);
      const mult = this.getComboMultiplier();
      const pts = Math.round(target.points * mult);
      const creditGain = Math.max(5, Math.round(target.creditReward * (1 + (mult - 1) * 0.15)));
      this.score += pts;
      this.creditsEarned += creditGain;
      this.inventory.credits += creditGain;
      this.weaponStats[id].points += pts;
      this.spawnBurst(tx, ty, 14, '#fbbf24', 180, false);
      this.spawnFloatingText(tx, ty - 26, `+${pts} ${target.label}`, '#fde047');
      this.hitFlashKind = 'hit';
      this.hitFlashTimer = 0.14;
      this.screenTintColor = '#f59e0b';
      this.screenTintAlpha = 0.08;
      soundEngine.playBirdHit(Math.min(this.combo, 3), false);
    }

    if (def.shake >= 6) {
      this.hitstopTimer = 0.025;
    }

    this.callbacks.onCameraInfo?.({
      label: target.label,
      category: target.category,
      matchedSpecies: target.matchedSpecies,
      isProtected: target.isProtected,
      description: target.description,
      points: target.points,
      wasShot: true,
    });
    this.callbacks.onInventoryChange(this.cloneInventory(this.inventory));
    this.emitHud();
    this.emitSync();
  }

  public syncInventory(inv: InventoryState) {
    const prevEquipped = this.inventory.equippedWeapon;
    this.inventory = this.cloneInventory(inv);
    WEAPON_IDS.forEach((id) => {
      const def = WEAPON_MAP[id];
      const reserve = this.inventory.ammoReserve[id] || 0;
      if (this.magAmmo[id] === 0 && reserve > 0 && this.reloadTimer <= 0) {
        this.magAmmo[id] = Math.min(def.magSize, reserve);
      }
      if (this.magAmmo[id] > reserve && id !== 'pistol') {
        this.magAmmo[id] = reserve;
      }
    });
    if (prevEquipped !== inv.equippedWeapon) {
      this.reloadTimer = 0;
    }
    this.emitHud();
  }

  public setDemoMode() {
    this.phase = 'demo';
    this.serverMatchEnd = null;
    this.seedDemoTargets();
    this.floatingTexts = [];
    this.emitHud();
  }

  public startMatch(options: {
    mode: GameMode;
    durationSec: DurationSec;
    seed?: number;
    serverMatchEnd?: number | null;
  }) {
    this.mode = options.mode;
    this.durationSec = options.durationSec;
    this.remainingMs = options.durationSec * 1000;
    this.serverMatchEnd = options.serverMatchEnd ?? null;
    this.seed = options.seed ?? Math.floor(Math.random() * 2147483647);
    this.rng = mulberry32(this.seed);

    this.score = 0;
    this.creditsEarned = 0;
    this.combo = 0;
    this.maxCombo = 0;
    this.shots = 0;
    this.hits = 0;
    this.birdsHit = 0;
    this.penalties = 0;
    this.speciesCounts = {
      duck: 0,
      partridge: 0,
      hawk: 0,
      golden: 0,
      endangered_blue: 0,
      endangered_rose: 0,
    };
    this.weaponStats = createEmptyWeaponStats();

    this.targets = [];
    this.floatingTexts = [];
    this.tracers = [];
    this.smokePuffs = [];
    this.shells = [];
    this.airTrails = [];
    for (const p of this.particles) p.active = false;

    this.fireCooldown = 0;
    this.reloadTimer = 0;
    this.focusTimerMs = 0;
    this.eagleTimerMs = 0;
    this.hitstopTimer = 0;
    this.shakeMag = 0;
    this.muzzleFlashTimer = 0;
    this.recoilAmt = 0;
    this.weaponAngle = -Math.PI / 2;
    this.spawnTimer = 0.25;
    this.phase = 'playing';

    if (!this.inventory.ownedWeapons.includes(this.inventory.equippedWeapon)) {
      this.inventory.equippedWeapon = 'pistol';
    }
    this.resetMagazines();
    if (this.backdrop !== 'camera') {
      this.spawnTarget('duck', 0.14, 0.28, 1);
      this.spawnTarget('partridge', 0.84, 0.42, -1);
      this.spawnTarget('duck', 0.5, 0.34, 1);
    }
    this.emitHud();
  }

  public setServerRemainingMs(ms: number) {
    if (this.phase === 'playing') {
      this.remainingMs = Math.max(0, ms);
    }
  }

  public forceFinishMatch() {
    if (this.phase === 'playing' || this.phase === 'paused') {
      this.finishMatch();
    }
  }

  public pause() {
    if (this.phase === 'playing' && this.mode === 'solo') {
      this.phase = 'paused';
      this.emitHud();
    }
  }

  public resume() {
    if (this.phase === 'paused') {
      this.phase = 'playing';
      this.lastTime = performance.now();
      this.emitHud();
    }
  }

  public equipWeapon(weaponId: WeaponId) {
    if (!this.inventory.ownedWeapons.includes(weaponId)) return;
    if (this.inventory.equippedWeapon === weaponId) return;
    this.inventory.equippedWeapon = weaponId;
    this.reloadTimer = 0;
    this.fireCooldown = 0.08;
    const def = WEAPON_MAP[weaponId];
    if (this.magAmmo[weaponId] <= 0 && this.inventory.ammoReserve[weaponId] > 0) {
      this.magAmmo[weaponId] = Math.min(def.magSize, this.inventory.ammoReserve[weaponId]);
    }
    soundEngine.playEquip();
    this.callbacks.onInventoryChange(this.cloneInventory(this.inventory));
    this.emitHud();
  }

  public triggerReload() {
    if (this.phase !== 'playing') return;
    const id = this.inventory.equippedWeapon;
    const def = WEAPON_MAP[id];
    if (this.reloadTimer > 0) return;

    if (id === 'pistol' && this.inventory.ammoReserve.pistol <= 0) {
      this.inventory.ammoReserve.pistol = def.magSize * 2;
      this.callbacks.onInventoryChange(this.cloneInventory(this.inventory));
    }

    const available = this.inventory.ammoReserve[id] || 0;
    if (available <= 0 || this.magAmmo[id] >= Math.min(def.magSize, available)) {
      return;
    }

    this.reloadDuration = def.reloadMs / 1000;
    this.reloadTimer = this.reloadDuration;
    soundEngine.playReload(id);
    this.emitHud();
  }

  public activatePowerUp(kind: PowerUpId) {
    if (this.phase !== 'playing') return;
    const count = this.inventory.powerUps[kind] || 0;
    if (count <= 0) {
      soundEngine.playEmptyClick();
      return;
    }
    const def = POWER_UP_MAP[kind];
    this.inventory.powerUps[kind] = count - 1;
    if (kind === 'focus') {
      this.focusTimerMs = def.durationSec * 1000;
      this.shakeMag = 0;
      this.recoilAmt = 0;
      this.spawnFloatingText(this.cssW * 0.5, this.cssH * 0.28, 'Dürbün Odağı Aktif', '#38bdf8');
    } else {
      this.eagleTimerMs = def.durationSec * 1000;
      this.spawnFloatingText(this.cssW * 0.5, this.cssH * 0.28, 'Kartal Gözü Aktif', '#fbbf24');
    }
    soundEngine.playPowerUp(kind);
    this.callbacks.onInventoryChange(this.cloneInventory(this.inventory));
    this.emitHud();
  }

  public updateCrosshairFromClient(clientX: number, clientY: number, isTouch = false) {
    const rect = this.canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    this.crosshairX = Math.max(0.02, Math.min(0.98, (clientX - rect.left) / rect.width));
    this.crosshairY = Math.max(0.02, Math.min(0.98, (clientY - rect.top) / rect.height));
    if (isTouch) this.showTouchReticle = true;
  }

  private getTargetPixelBox(t: ActiveTarget): { w: number; h: number } {
    const baseUnit = Math.min(this.cssW, this.cssH * 1.15);
    const anim = getBirdAnimation(t.species);
    const ratio =
      t.species === 'hawk' || t.species === 'endangered_rose'
        ? 0.27
        : t.species === 'endangered_blue'
          ? 0.25
          : t.species === 'golden'
            ? 0.21
            : t.species === 'duck'
              ? 0.215
              : 0.19;
    const targetW = Math.max(76, Math.min(220, baseUnit * ratio * t.scale));
    if (anim && anim.w > 0) {
      const targetH = targetW * (anim.h / anim.w);
      return { w: targetW, h: targetH };
    }
    return { w: targetW, h: targetW * 0.78 };
  }

  private computeWeaponPose() {
    const id = this.inventory.equippedWeapon;
    const isNarrow = this.cssW < 640;
    const isHandgun = id === 'pistol' || id === 'revolver';
    const isShotgun = id === 'shotgun' || id === 'pump_shotgun';

    const aimX = this.crosshairX * this.cssW;
    const aimY = this.crosshairY * this.cssH;

    // Anchor ONLY the front barrel/forend top-down view cleanly at bottom center.
    // Tucked slightly past the bottom edge so recoil & rotation never expose a floating cut.
    const swayX = Math.sin(this.elapsed * 1.4) * 1.4;
    const swayY = Math.cos(this.elapsed * 2.0) * 1.0;
    const reloadShift =
      this.reloadTimer > 0 && this.reloadDuration > 0
        ? Math.sin((1 - this.reloadTimer / this.reloadDuration) * Math.PI) * 58
        : 0;

    const anchorX = this.cssW * 0.5 + swayX;
    const anchorY = this.cssH + (isNarrow ? 16 : 14) + swayY;

    // Continuous angle spanning upper hemisphere (-PI + 0.16 .. -0.16); -PI/2 is straight up.
    const aimDx = aimX - anchorX;
    const aimDy = Math.min(-28, aimY - anchorY);
    const rawTarget = Math.atan2(aimDy, aimDx);
    const targetAngle = Math.max(-Math.PI + 0.16, Math.min(-0.16, rawTarget));
    const angle = this.weaponAngle;
    const barrelRot = angle + Math.PI / 2;

    const topSprite = getWeaponTopSprite(id);
    const baseLen = Math.min(this.cssW, this.cssH * 1.45);
    const isSniper = id === 'sniper' || id === 'semi_sniper';
    const drawLen = isHandgun
      ? id === 'revolver'
        ? Math.max(146, Math.min(204, baseLen * (isNarrow ? 0.38 : 0.27)))
        : Math.max(128, Math.min(182, baseLen * (isNarrow ? 0.34 : 0.24)))
      : isShotgun
        ? Math.max(182, Math.min(266, baseLen * (isNarrow ? 0.49 : 0.35)))
        : isSniper
          ? Math.max(204, Math.min(298, baseLen * (isNarrow ? 0.54 : 0.39)))
          : Math.max(190, Math.min(278, baseLen * (isNarrow ? 0.51 : 0.36)));

    const drawW =
      topSprite && topSprite.h > 0
        ? drawLen * (topSprite.w / topSprite.h)
        : isShotgun
          ? drawLen * 0.22
          : drawLen * 0.16;

    const kick = this.recoilAmt * 0.78;
    const tipDist = Math.max(40, drawLen - kick - reloadShift);
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const muzzleX = anchorX + cos * tipDist;
    const muzzleY = anchorY + sin * tipDist;

    const ejectYFrac = topSprite ? topSprite.ejectYFrac : 0.2;
    const ejectDist = Math.max(20, drawLen * ejectYFrac - kick - reloadShift);
    const perpX = -sin;
    const perpY = cos;
    const ejectX = anchorX + cos * ejectDist + perpX * (drawW * 0.38);
    const ejectY = anchorY + sin * ejectDist + perpY * (drawW * 0.38);

    return {
      id,
      anchorX,
      anchorY,
      angle,
      targetAngle,
      barrelRot,
      screenBarrelAngle: angle,
      drawW,
      drawLen,
      kick,
      reloadShift,
      muzzleX,
      muzzleY,
      ejectX,
      ejectY,
      ejectSideX: perpX,
      ejectSideY: perpY,
    };
  }

  public shootAtCurrent() {
    if (this.phase !== 'playing') return;
    if (this.fireCooldown > 0 || this.reloadTimer > 0) return;

    const id = this.inventory.equippedWeapon;
    const def = WEAPON_MAP[id];
    const shotX = this.crosshairX * this.cssW;
    const shotY = this.crosshairY * this.cssH;

    if (this.magAmmo[id] <= 0) {
      if (id === 'pistol' || this.inventory.ammoReserve[id] > 0) {
        this.triggerReload();
      } else {
        soundEngine.playEmptyClick();
        this.spawnFloatingText(shotX, shotY - 22, 'Mermi bitti!', '#ef4444');
      }
      return;
    }

    const focusActive = this.focusTimerMs > 0;
    const pose = this.computeWeaponPose();
    this.magAmmo[id] -= 1;
    this.inventory.ammoReserve[id] = Math.max(0, (this.inventory.ammoReserve[id] || 0) - 1);
    this.fireCooldown = def.fireCooldownMs / 1000;
    this.muzzleFlashTimer = id === 'shotgun' || id === 'pump_shotgun' ? 0.11 : 0.085;
    this.lastMuzzleFlashAngle = pose.screenBarrelAngle;
    this.recoilAmt = Math.min(36, def.recoil * (focusActive ? 0.6 : 1.95));
    this.shakeMag = Math.max(this.shakeMag, def.shake * (focusActive ? 0.3 : 1.35));
    this.shots += 1;
    this.weaponStats[id].shots += 1;

    soundEngine.playWeaponShot(id);

    // Spawn realistic bullet tracers & pellet trails from weapon barrel muzzle to impact point
    const isShotgun = def.pelletCount > 1;
    const count = def.pelletCount;
    for (let i = 0; i < count; i++) {
      const spreadPx = isShotgun ? 28 + Math.random() * 24 : 2;
      const a = Math.random() * Math.PI * 2;
      const ox = isShotgun && i > 0 ? Math.cos(a) * spreadPx : 0;
      const oy = isShotgun && i > 0 ? Math.sin(a) * spreadPx : 0;
      this.tracers.push({
        x0: pose.muzzleX,
        y0: pose.muzzleY,
        x1: shotX + ox,
        y1: shotY + oy,
        life: id === 'sniper' || id === 'semi_sniper' ? 0.28 : isShotgun ? 0.16 : 0.19,
        maxLife: id === 'sniper' || id === 'semi_sniper' ? 0.28 : isShotgun ? 0.16 : 0.19,
        width: id === 'sniper' || id === 'semi_sniper' ? 3.2 : isShotgun ? 1.5 : 2.3,
        color:
          id === 'sniper' || id === 'semi_sniper'
            ? '#fef08a'
            : isShotgun
              ? '#fed7aa'
              : '#fde68a',
        isPellet: isShotgun,
      });
    }

    // Spawn expanding gunsmoke puffs straight along true screen barrel direction
    const smokeCount = isShotgun ? 4 : id === 'sniper' || id === 'semi_sniper' ? 3 : 2;
    const dirX = Math.cos(pose.screenBarrelAngle);
    const dirY = Math.sin(pose.screenBarrelAngle);
    for (let i = 0; i < smokeCount; i++) {
      this.smokePuffs.push({
        x: pose.muzzleX + (Math.random() - 0.5) * 10,
        y: pose.muzzleY + (Math.random() - 0.5) * 10,
        vx: dirX * (45 + Math.random() * 65) + (Math.random() - 0.5) * 28,
        vy: dirY * (40 + Math.random() * 55) - 22 - Math.random() * 18,
        radius: 8 + Math.random() * 8,
        growRate: isShotgun ? 38 : 26,
        life: 0.45 + Math.random() * 0.35,
        maxLife: 0.8,
        alpha: isShotgun ? 0.36 : 0.24,
      });
    }

    // Eject spinning brass casing or red shotgun shell outward perpendicular to the barrel
    if (id !== 'revolver') {
      const speed = 95 + Math.random() * 75;
      this.shells.push({
        x: pose.ejectX,
        y: pose.ejectY,
        vx: pose.ejectSideX * speed,
        vy: pose.ejectSideY * speed - 175 - Math.random() * 75,
        rot: Math.random() * Math.PI * 2,
        vrot: 14 + Math.random() * 14,
        life: 0.9,
        maxLife: 0.9,
        isShotgun,
      });
    }

    // CAMERA AR MODE: shoot live recognized real-world objects & birds!
    if (this.backdrop === 'camera') {
      const hitCam = this.cameraTargets
        .map((ct) => {
          const halfW = (ct.box.w * this.cssW) * 0.5 + 16;
          const halfH = (ct.box.h * this.cssH) * 0.5 + 16;
          const cx = ct.box.x * this.cssW;
          const cy = ct.box.y * this.cssH;
          const inside =
            Math.abs(shotX - cx) <= halfW && Math.abs(shotY - cy) <= halfH;
          const dist = Math.hypot(shotX - cx, shotY - cy);
          const area = ct.box.w * ct.box.h;
          return { ct, inside, dist, area };
        })
        .filter((item) => item.inside)
        .sort((a, b) => a.area - b.area || a.dist - b.dist)[0];

      if (hitCam) {
        this.scoreCameraTarget(hitCam.ct, this.crosshairX, this.crosshairY);
      } else {
        // Ask live camera recognizer to identify what the player just shot!
        this.spawnBurst(shotX, shotY, 9, '#fef08a', 140, false);
        this.spawnFloatingText(shotX, shotY - 22, 'Tanınıyor...', '#38bdf8');
        this.callbacks.onCameraMissTap?.(this.crosshairX, this.crosshairY);
      }

      if (this.magAmmo[id] <= 0 && (this.inventory.ammoReserve[id] > 0 || id === 'pistol')) {
        this.reloadDuration = def.reloadMs / 1000;
        this.reloadTimer = this.reloadDuration;
      }
      this.callbacks.onInventoryChange(this.cloneInventory(this.inventory));
      this.emitHud();
      this.emitSync();
      return;
    }

    // Responsive weapon hit radius scaled for mobile & desktop
    const scaleFactor = Math.max(0.85, Math.min(1.5, Math.min(this.cssW, this.cssH) / 560));
    const weaponRadius = def.hitRadiusPx * 1.75 * scaleFactor;

    const candidates = this.targets
      .filter((t) => t.state === 'alive')
      .map((t) => {
        const tx = t.x * this.cssW;
        const ty = t.y * this.cssH;
        const box = this.getTargetPixelBox(t);
        const pad = Math.max(box.w, box.h) * 0.44 + weaponRadius * 0.55;
        const dist = Math.hypot(shotX - tx, shotY - ty);
        return { target: t, dist, hit: dist <= pad };
      })
      .filter((c) => c.hit)
      .sort((a, b) => a.dist - b.dist);

    const hitTargets = candidates.slice(0, def.multiHit).map((c) => c.target);

    if (hitTargets.length === 0) {
      this.combo = 0;
      this.spawnBurst(shotX, shotY, 7, '#f8fafc', 120, false);
    } else {
      let hitProtected = false;
      let hitGolden = false;

      for (const target of hitTargets) {
        const spec = SPECIES_MAP[target.species];
        const tx = target.x * this.cssW;
        const ty = target.y * this.cssH;
        target.state = 'hit';
        target.stateTimer = spec.isProtected ? 0.28 : 0.16;
        this.speciesCounts[target.species] += 1;

        if (spec.isProtected) {
          hitProtected = true;
          this.penalties += 1;
          this.combo = 0;
          const delta = spec.points;
          this.score += delta;
          this.weaponStats[id].points += delta;
          this.spawnBurst(tx, ty, 20, spec.color, 210, true);
          this.spawnFloatingText(tx, ty - 28, `${delta} Koruma Altında!`, '#f87171');
          this.hitFlashKind = 'penalty';
          this.hitFlashTimer = 0.28;
          this.screenTintColor = '#dc2626';
          this.screenTintAlpha = 0.3;
          this.shakeMag = Math.max(this.shakeMag, 13);
          this.hitstopTimer = 0.055;
        } else {
          this.hits += 1;
          this.birdsHit += 1;
          this.weaponStats[id].hits += 1;
          this.combo += 1;
          this.maxCombo = Math.max(this.maxCombo, this.combo);
          const mult = this.getComboMultiplier();
          const highAltFactor = target.y < 0.36 ? def.highAltitudeBonus : 1;
          const pts = Math.round(spec.points * mult * highAltFactor);
          const creditGain = Math.round(spec.creditReward * (1 + (mult - 1) * 0.25));
          this.score += pts;
          this.creditsEarned += creditGain;
          this.inventory.credits += creditGain;
          this.weaponStats[id].points += pts;

          if (target.species === 'golden') {
            hitGolden = true;
            this.hitstopTimer = 0.05;
            const bonusPower: PowerUpId = Math.random() > 0.5 ? 'focus' : 'eagle';
            this.inventory.powerUps[bonusPower] = (this.inventory.powerUps[bonusPower] || 0) + 1;
            this.spawnFloatingText(
              tx,
              ty - 50,
              bonusPower === 'focus' ? '+1 Dürbün Odağı!' : '+1 Kartal Gözü!',
              bonusPower === 'focus' ? '#38bdf8' : '#fbbf24'
            );
          } else if (def.shake >= 6) {
            this.hitstopTimer = 0.028;
          }

          this.spawnBurst(
            tx,
            ty,
            target.species === 'golden' ? 24 : 16,
            target.species === 'golden' ? '#fbbf24' : '#e2e8f0',
            220,
            true
          );
          const label =
            mult > 1 ? `+${pts} ×${mult}` : highAltFactor > 1 ? `+${pts} ↑` : `+${pts}`;
          this.spawnFloatingText(
            tx,
            ty - 24,
            label,
            target.species === 'golden' ? '#fde047' : '#34d399'
          );
          this.hitFlashKind = 'hit';
          this.hitFlashTimer = 0.16;
          this.screenTintColor = target.species === 'golden' ? '#f59e0b' : '#10b981';
          this.screenTintAlpha = target.species === 'golden' ? 0.18 : 0.08;
        }
      }

      if (hitProtected) {
        soundEngine.playPenaltyHit();
      } else {
        soundEngine.playBirdHit(this.combo, hitGolden);
      }
      // Play the hunted bird's dramatic startled cry stereo-panned to its position
      const lead = hitTargets[0];
      soundEngine.playBirdHitCry(lead.species, (lead.x - 0.5) * 1.5, hitProtected);
    }

    if (this.magAmmo[id] <= 0 && (this.inventory.ammoReserve[id] > 0 || id === 'pistol')) {
      this.reloadDuration = def.reloadMs / 1000;
      this.reloadTimer = this.reloadDuration;
    }

    this.callbacks.onInventoryChange(this.cloneInventory(this.inventory));
    this.emitHud();
    this.emitSync();
  }

  private getComboMultiplier(): number {
    if (this.combo >= 10) return 4;
    if (this.combo >= 6) return 3;
    if (this.combo >= 3) return 2;
    return 1;
  }

  private spawnBurst(
    x: number,
    y: number,
    count: number,
    color: string,
    speed: number,
    isFeather: boolean
  ) {
    let spawned = 0;
    for (const p of this.particles) {
      if (p.active) continue;
      const angle = Math.random() * Math.PI * 2;
      const mag = (0.35 + Math.random() * 0.8) * speed;
      p.active = true;
      p.x = x;
      p.y = y;
      p.vx = Math.cos(angle) * mag;
      p.vy = Math.sin(angle) * mag - 45;
      p.rot = Math.random() * Math.PI * 2;
      p.vrot = (Math.random() - 0.5) * 9;
      p.maxLife = isFeather ? 0.7 + Math.random() * 0.55 : 0.35 + Math.random() * 0.25;
      p.life = p.maxLife;
      p.size = isFeather ? 6 + Math.random() * 5 : 3 + Math.random() * 3;
      p.color = color;
      p.isFeather = isFeather;
      spawned += 1;
      if (spawned >= count) break;
    }
  }

  private spawnFloatingText(x: number, y: number, text: string, color: string) {
    this.floatingTexts.push({
      x: Math.max(60, Math.min(this.cssW - 60, x)),
      y: Math.max(64, Math.min(this.cssH - 80, y)),
      vy: -48,
      life: 0.95,
      maxLife: 0.95,
      text,
      color,
    });
  }

  private pickSpecies(): TargetSpecies {
    const protectedAlive = this.targets.some(
      (t) => t.state === 'alive' && Boolean(SPECIES_MAP[t.species].isProtected)
    );
    const pool = protectedAlive
      ? SPECIES_LIST.filter((item) => !item.isProtected)
      : SPECIES_LIST;
    const total = pool.reduce((s, item) => s + item.weight, 0);
    let roll = this.rng() * total;
    for (const item of pool) {
      roll -= item.weight;
      if (roll <= 0) return item.id;
    }
    return 'duck';
  }

  private pickSkyWaypoint(t: {
    species: TargetSpecies;
    x: number;
    y: number;
    dir: 1 | -1;
  }): { x: number; y: number } {
    const minY = t.species === 'hawk' ? 0.1 : 0.15;
    const maxY = t.species === 'hawk' ? 0.42 : 0.6;
    // Keep flying mostly forward in wide, graceful arcs rather than sharp U-turns
    const keepHeading = this.rng() < 0.82;
    const goRight = keepHeading ? t.dir === 1 : t.dir === -1;
    const nx = goRight
      ? Math.min(0.94, Math.max(0.55, t.x + 0.3 + this.rng() * 0.25))
      : Math.max(0.06, Math.min(0.45, t.x - 0.3 - this.rng() * 0.25));
    // Gentle altitude drift per arc (never snap straight up/down)
    const dy = (this.rng() - 0.5) * 0.28;
    const ny = Math.max(minY, Math.min(maxY, t.y + dy));
    return { x: nx, y: ny };
  }

  private spawnTarget(
    forcedSpecies?: TargetSpecies,
    forcedX?: number,
    forcedY?: number,
    forcedDir?: 1 | -1
  ) {
    const species = forcedSpecies ?? this.pickSpecies();
    const spec = SPECIES_MAP[species];
    const isProtected = Boolean(spec.isProtected);
    const progress =
      this.phase === 'playing' ? 1 - this.remainingMs / (this.durationSec * 1000) : 0.1;
    const speedBoost = isProtected ? 1 : 1 + Math.max(0, Math.min(0.55, progress * 0.5));

    const entryRoll = this.rng();
    const dir: 1 | -1 = forcedDir ?? (entryRoll > 0.5 ? 1 : -1);
    const speedNorm =
      ((spec.speedMin + this.rng() * (spec.speedMax - spec.speedMin)) / 480) * speedBoost;

    let x = 0.5;
    let y = 0.34;
    if (forcedX !== undefined) {
      x = forcedX;
      y = forcedY ?? 0.32;
    } else if (!isProtected && this.rng() < 0.22) {
      // Gentle upper-corner sweeping entrance for game birds
      x = dir === 1 ? 0.04 + this.rng() * 0.2 : 0.76 + this.rng() * 0.2;
      y = -0.08;
    } else {
      x = dir === 1 ? -0.14 : 1.14;
      y = isProtected
        ? 0.22 + this.rng() * 0.34
        : species === 'hawk'
          ? 0.12 + this.rng() * 0.26
          : species === 'golden'
            ? 0.15 + this.rng() * 0.32
            : 0.18 + this.rng() * 0.42;
    }

    const wp = isProtected
      ? { x: dir === 1 ? 1.28 : -0.28, y: Math.max(0.18, Math.min(0.58, y + (this.rng() - 0.5) * 0.08)) }
      : this.pickSkyWaypoint({
          species,
          x: Math.max(0, Math.min(1, x)),
          y: Math.max(0.1, Math.min(0.6, y)),
          dir,
        });
    const dx = wp.x - x;
    const dy = wp.y - y;
    const len = Math.max(0.001, Math.hypot(dx, dy));

    const flapRate = isProtected
      ? 5.2 + this.rng() * 1.1
      : species === 'partridge'
        ? 16 + this.rng() * 3.5
        : species === 'duck'
          ? 12 + this.rng() * 2.2
          : species === 'golden'
            ? 13.5 + this.rng() * 2
            : 7.4 + this.rng() * 1.4;

    const baseScale = isProtected
      ? 1.08
      : species === 'hawk'
        ? 1.05 + this.rng() * 0.22
        : species === 'golden'
          ? 0.96 + this.rng() * 0.2
          : 0.88 + this.rng() * 0.28;

    const initialDir: 1 | -1 = dx >= 0 ? 1 : -1;
    const startsGliding = isProtected || (species === 'hawk' && this.rng() < 0.65);

    this.targets.push({
      id: this.nextTargetId++,
      species,
      x,
      y,
      vx: (dx / len) * speedNorm,
      vy: (dy / len) * speedNorm,
      speed: speedNorm,
      targetSpeed: speedNorm,
      targetX: wp.x,
      targetY: wp.y,
      waypointsLeft: isProtected
        ? 0
        : species === 'hawk'
          ? 2 + Math.floor(this.rng() * 2)
          : 1 + Math.floor(this.rng() * 2),
      turnRate: isProtected
        ? 0.95
        : species === 'golden'
          ? 1.85
          : species === 'partridge'
            ? 1.65
            : species === 'duck'
              ? 1.35
              : 1.05,
      wanderPhase: this.rng() * Math.PI * 2,
      wanderFreq: isProtected
        ? 0.85
        : species === 'partridge'
          ? 2.1 + this.rng() * 0.7
          : species === 'golden'
            ? 1.9 + this.rng() * 0.7
            : 1.15 + this.rng() * 0.55,
      wanderAmp: isProtected
        ? 0.03
        : species === 'partridge'
          ? 0.13
          : species === 'golden'
            ? 0.14
            : species === 'hawk'
              ? 0.1
              : 0.08,
      flapPhase: this.rng() * Math.PI * 2,
      flapRate,
      gaitMode: startsGliding ? 'glide' : 'flap',
      gaitTimer: isProtected
        ? 2.6 + this.rng() * 1.4
        : startsGliding
          ? 1.3 + this.rng() * 1.6
          : 1.0 + this.rng() * 1.4,
      wingStrength: startsGliding ? 0.25 : 1,
      headingAngle: 0,
      dir: initialDir,
      flipVisual: initialDir,
      state: 'alive',
      stateTimer: 0,
      scale: baseScale,
      baseScale,
      depthPhase: this.rng() * Math.PI * 2,
      lastFlapSin: 0,
      nextCallTimer:
        species === 'golden' || species === 'hawk' || isProtected
          ? 0.65 + this.rng() * 0.9
          : 1.8 + this.rng() * 3.6,
    });
  }

  private update(dt: number) {
    this.elapsed += dt;

    if (this.backdrop === 'camera' && this.videoEl && this.sampleCtx) {
      this.sampleTimer -= dt;
      if (this.sampleTimer <= 0) {
        this.sampleTimer = 0.25;
        try {
          if (this.videoEl.readyState >= 2) {
            this.sampleCtx.drawImage(this.videoEl, 0, 0, 16, 9);
            const data = this.sampleCtx.getImageData(6, 3, 4, 3).data;
            let lum = 0;
            for (let i = 0; i < data.length; i += 4) {
              lum += 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
            }
            this.cameraLight = lum / (data.length / 4) > 145;
          }
        } catch {
          // ignore
        }
      }
    }

    if (this.phase === 'paused') return;

    this.recoilAmt = Math.max(0, this.recoilAmt - dt * 115);
    this.muzzleFlashTimer = Math.max(0, this.muzzleFlashTimer - dt);
    this.shakeMag = Math.max(0, this.shakeMag - dt * 42);
    this.screenTintAlpha = Math.max(0, this.screenTintAlpha - dt * 1.45);
    if (this.hitFlashTimer > 0) {
      this.hitFlashTimer = Math.max(0, this.hitFlashTimer - dt);
      if (this.hitFlashTimer === 0) this.hitFlashKind = 'none';
    }

    if (this.hitstopTimer > 0) {
      this.hitstopTimer = Math.max(0, this.hitstopTimer - dt);
      return;
    }

    if (this.phase === 'playing') {
      this.fireCooldown = Math.max(0, this.fireCooldown - dt);
      if (this.focusTimerMs > 0) this.focusTimerMs = Math.max(0, this.focusTimerMs - dt * 1000);
      if (this.eagleTimerMs > 0) this.eagleTimerMs = Math.max(0, this.eagleTimerMs - dt * 1000);
      if (this.reloadTimer > 0) {
        this.reloadTimer = Math.max(0, this.reloadTimer - dt);
        if (this.reloadTimer === 0) {
          const id = this.inventory.equippedWeapon;
          const def = WEAPON_MAP[id];
          this.magAmmo[id] = Math.min(def.magSize, this.inventory.ammoReserve[id] || 0);
        }
      }

      if (this.serverMatchEnd !== null) {
        this.remainingMs = Math.max(0, this.serverMatchEnd - Date.now());
      } else {
        this.remainingMs = Math.max(0, this.remainingMs - dt * 1000);
      }

      if (this.remainingMs <= 0) {
        this.finishMatch();
        return;
      }

      // Smoothly pivot top-down barrel toward cursor around fixed bottom-center anchor
      const poseSample = this.computeWeaponPose();
      this.weaponAngle += (poseSample.targetAngle - this.weaponAngle) * Math.min(1, dt * 18);

      if (this.backdrop === 'camera') {
        for (const ct of this.cameraTargets) {
          if (ct.hitCooldown > 0) ct.hitCooldown = Math.max(0, ct.hitCooldown - dt);
        }
      } else {
        const progress = 1 - this.remainingMs / (this.durationSec * 1000);
        const maxTargets = Math.round(5 + progress * 4);
        this.spawnTimer -= dt;
        if (
          this.spawnTimer <= 0 &&
          this.targets.filter((t) => t.state === 'alive').length < maxTargets
        ) {
          this.spawnTarget();
          this.spawnTimer = Math.max(0.45, 1.2 - progress * 0.62) * (0.75 + this.rng() * 0.5);
        }
      }
    } else if (this.phase === 'demo' && this.backdrop !== 'camera') {
      if (this.targets.length < 4) {
        this.spawnTarget();
      }
    }

    const moveFactor = this.focusTimerMs > 0 && this.phase === 'playing' ? 0.58 : 1;
    for (let i = this.targets.length - 1; i >= 0; i--) {
      const t = this.targets[i];
      const spec = SPECIES_MAP[t.species];
      const stepDt = dt * moveFactor;

      if (t.state === 'alive') {
        // Alternate naturally between wingbeat bursts and soaring glides
        t.gaitTimer -= stepDt;
        if (t.gaitTimer <= 0) {
          if (t.gaitMode === 'flap') {
            t.gaitMode = 'glide';
            t.gaitTimer =
              t.species === 'hawk'
                ? 1.5 + this.rng() * 2.1
                : t.species === 'duck'
                  ? 0.45 + this.rng() * 0.75
                  : t.species === 'golden'
                    ? 0.65 + this.rng() * 0.95
                    : 0.35 + this.rng() * 0.55;
            t.targetSpeed = (spec.speedMin / 480) * (t.species === 'hawk' ? 1.15 : 0.95);
          } else {
            t.gaitMode = 'flap';
            t.gaitTimer =
              t.species === 'hawk'
                ? 0.9 + this.rng() * 1.1
                : t.species === 'partridge'
                  ? 1.1 + this.rng() * 1.3
                  : 1.2 + this.rng() * 1.6;
            t.targetSpeed =
              ((spec.speedMin + this.rng() * (spec.speedMax - spec.speedMin)) / 480) * 1.05;
          }
        }

        // Smooth blend between gliding (gentle wing sweep) and full flapping
        const targetWing = t.gaitMode === 'flap' ? 1 : 0.14;
        t.wingStrength += (targetWing - t.wingStrength) * Math.min(1, stepDt * 6);
        // Asymmetric realistic wingbeat speed: faster downstroke power, slightly slower upstroke recovery
        const cyclePos = ((t.flapPhase % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
        const isDownstroke = cyclePos < Math.PI;
        const speedRatio = (0.65 + 0.55 * t.wingStrength) * (isDownstroke ? 1.24 : 0.84);
        t.flapPhase += stepDt * t.flapRate * speedRatio;
        const flapSin = Math.sin(t.flapPhase);
        // Authentic downstroke lift impulse & subtle wingtip slipstream vortex
        const startedDownstroke = t.lastFlapSin < 0 && flapSin >= 0;
        const downstrokeLift = startedDownstroke ? 0.022 * t.wingStrength : 0;
        if (startedDownstroke && t.wingStrength > 0.55) {
          const box = this.getTargetPixelBox(t);
          const wx = t.x * this.cssW - t.dir * box.w * 0.22;
          const wy = t.y * this.cssH + box.h * 0.18;
          this.airTrails.push({
            x: wx,
            y: wy,
            vx: -t.dir * 38,
            vy: 28,
            life: 0.34,
            maxLife: 0.34,
            len: 14 + box.w * 0.22,
            angle: t.headingAngle,
          });
          // Occasional drifting down feather from vigorous wingbeat
          if (this.rng() < 0.18) {
            this.spawnBurst(wx, wy, 1, t.species === 'golden' ? '#fde047' : '#f1f5f9', 36, true);
          }
          // Realistic feathered wing-flap whoosh sound (stereo-panned & throttled)
          if (
            this.phase === 'playing' &&
            t.x >= 0.04 &&
            t.x <= 0.96 &&
            this.elapsed - this.lastWingFlapAt > 0.21
          ) {
            this.lastWingFlapAt = this.elapsed;
            const pan = (t.x - 0.5) * 1.5;
            soundEngine.playWingFlap(t.species, t.wingStrength * Math.min(1, t.scale), pan);
          }
        }
        t.lastFlapSin = flapSin;

        // Characteristic in-flight species call (chirp / quack / screech / whistle)
        if (this.phase === 'playing' && t.x >= 0.06 && t.x <= 0.94) {
          t.nextCallTimer -= stepDt;
          if (t.nextCallTimer <= 0) {
            if (this.elapsed - this.lastBirdCallAt > 1.35) {
              this.lastBirdCallAt = this.elapsed;
              const pan = (t.x - 0.5) * 1.5;
              const vol = Math.max(0.45, Math.min(0.85, t.scale * 0.72));
              soundEngine.playBirdCall(t.species, pan, vol);
            }
            t.nextCallTimer = 4.6 + this.rng() * 5.2;
          }
        }

        const isProtected = Boolean(spec.isProtected);
        const toX = t.targetX - t.x;
        const toY = t.targetY - t.y;
        const dist = Math.hypot(toX, toY);
        if (!isProtected && dist < 0.11) {
          if (t.waypointsLeft > 0) {
            t.waypointsLeft -= 1;
            const next = this.pickSkyWaypoint(t);
            t.targetX = next.x;
            t.targetY = next.y;
            t.targetSpeed =
              (spec.speedMin + this.rng() * (spec.speedMax - spec.speedMin)) / 480;
          } else {
            t.targetX = t.dir === 1 ? 1.32 : -0.32;
            t.targetY = Math.max(0.12, Math.min(0.56, t.y + (this.rng() - 0.5) * 0.18));
          }
        }

        t.speed += (t.targetSpeed - t.speed) * Math.min(1, stepDt * 2.1);
        const baseAngle = Math.atan2(t.targetY - t.y, t.targetX - t.x);
        const wander =
          Math.sin(this.elapsed * t.wanderFreq + t.wanderPhase) * t.wanderAmp +
          Math.sin(this.elapsed * (t.wanderFreq * 0.57) + t.wanderPhase * 1.7) * (t.wanderAmp * 0.5);
        const desiredAngle = baseAngle + wander;
        const desiredVx = Math.cos(desiredAngle) * t.speed;
        const desiredVy = Math.sin(desiredAngle) * t.speed - downstrokeLift;

        const steerBlend = Math.min(1, stepDt * t.turnRate);
        t.vx += (desiredVx - t.vx) * steerBlend;
        t.vy += (desiredVy - t.vy) * steerBlend;

        // Soft vertical body bob directly coupled to real wingbeat downstroke
        const bobOffset = -Math.sin(t.flapPhase - 0.55) * (isProtected ? 0.008 : 0.015) * t.wingStrength;
        t.x += t.vx * stepDt;
        t.y += (t.vy + bobOffset) * stepDt;

        if (t.waypointsLeft > 0) {
          if (t.y < 0.08) t.vy += 0.28 * stepDt;
          if (t.y > 0.68) t.vy -= 0.32 * stepDt;
        }

        if (Math.abs(t.vx) > 0.02) {
          t.dir = t.vx >= 0 ? 1 : -1;
        }
        t.flipVisual += (t.dir - t.flipVisual) * Math.min(1, stepDt * 4.5);
        const pitchTarget = Math.max(-0.34, Math.min(0.34, Math.atan2(t.vy, Math.max(0.08, Math.abs(t.vx)))));
        t.headingAngle += (pitchTarget - t.headingAngle) * Math.min(1, stepDt * 4.8);

        t.scale = isProtected
          ? t.baseScale
          : t.baseScale * (0.94 + Math.sin(this.elapsed * 0.8 + t.depthPhase) * 0.1);

        if (t.species === 'golden' && Math.random() < 0.26) {
          this.spawnBurst(t.x * this.cssW, t.y * this.cssH, 1, '#fde047', 40, false);
        }

        if (t.x < -0.26 || t.x > 1.26 || t.y < -0.26 || t.y > 1.05) {
          this.targets.splice(i, 1);
        }
      } else if (t.state === 'hit') {
        t.stateTimer -= dt;
        if (t.stateTimer <= 0) {
          t.state = 'falling';
          t.vy = 0.08;
          t.vx = t.vx * 0.28;
        }
      } else if (t.state === 'falling') {
        t.vy += 1.15 * dt;
        t.x += t.vx * dt;
        t.y += t.vy * dt;
        if (t.y > 1.22 || t.x < -0.28 || t.x > 1.28) {
          this.targets.splice(i, 1);
        }
      }
    }

    for (const p of this.particles) {
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        continue;
      }
      if (p.isFeather) {
        p.vx += Math.sin(this.elapsed * 8 + p.rot) * 90 * dt;
        p.vx *= 0.96;
        p.vy += 170 * dt;
      } else {
        p.vy += 320 * dt;
      }
      p.rot += p.vrot * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }

    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const f = this.floatingTexts[i];
      f.life -= dt;
      f.y += f.vy * dt;
      if (f.life <= 0) this.floatingTexts.splice(i, 1);
    }

    for (let i = this.tracers.length - 1; i >= 0; i--) {
      this.tracers[i].life -= dt;
      if (this.tracers[i].life <= 0) this.tracers.splice(i, 1);
    }

    for (let i = this.smokePuffs.length - 1; i >= 0; i--) {
      const s = this.smokePuffs[i];
      s.life -= dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.vx *= 0.94;
      s.vy *= 0.94;
      s.radius += s.growRate * dt;
      if (s.life <= 0) this.smokePuffs.splice(i, 1);
    }

    for (let i = this.shells.length - 1; i >= 0; i--) {
      const c = this.shells[i];
      c.life -= dt;
      c.vy += 680 * dt;
      c.x += c.vx * dt;
      c.y += c.vy * dt;
      c.rot += c.vrot * dt;
      if (c.life <= 0 || c.y > this.cssH + 40) this.shells.splice(i, 1);
    }

    for (let i = this.airTrails.length - 1; i >= 0; i--) {
      const a = this.airTrails[i];
      a.life -= dt;
      a.x += a.vx * dt;
      a.y += a.vy * dt;
      if (a.life <= 0) this.airTrails.splice(i, 1);
    }

    this.hudEmitAccum += dt;
    if (this.hudEmitAccum >= 0.08) {
      this.hudEmitAccum = 0;
      this.emitHud();
    }

    if (this.mode === 'versus' && this.phase === 'playing') {
      this.syncEmitAccum += dt;
      if (this.syncEmitAccum >= 0.45) {
        this.syncEmitAccum = 0;
        this.emitSync();
      }
    }
  }

  private emitHud() {
    const id = this.inventory.equippedWeapon;
    const accuracy =
      this.shots > 0 ? Math.min(100, Math.round((this.hits / this.shots) * 100)) : 0;
    const reloadingProgress =
      this.reloadTimer > 0 && this.reloadDuration > 0
        ? 1 - this.reloadTimer / this.reloadDuration
        : 0;
    this.callbacks.onHudUpdate({
      score: this.score,
      credits: this.inventory.credits,
      combo: this.combo,
      comboMultiplier: this.getComboMultiplier(),
      remainingMs: this.remainingMs,
      activeWeapon: id,
      magAmmo: this.magAmmo[id],
      reserveAmmo: this.inventory.ammoReserve[id] || 0,
      reloadingProgress,
      shots: this.shots,
      hits: this.hits,
      penalties: this.penalties,
      birdsHit: this.birdsHit,
      accuracy,
      hitFlashKind: this.hitFlashKind,
      cameraLight: this.cameraLight,
      focusRemainingMs: this.focusTimerMs,
      eagleRemainingMs: this.eagleTimerMs,
      focusCharges: this.inventory.powerUps.focus || 0,
      eagleCharges: this.inventory.powerUps.eagle || 0,
    });
  }

  private emitSync() {
    if (!this.callbacks.onLiveSync) return;
    const accuracy =
      this.shots > 0 ? Math.min(100, Math.round((this.hits / this.shots) * 100)) : 0;
    this.callbacks.onLiveSync({
      score: this.score,
      combo: this.combo,
      hits: this.hits,
      shots: this.shots,
      penalties: this.penalties,
      accuracy,
      activeWeapon: this.inventory.equippedWeapon,
    });
  }

  private finishMatch() {
    this.phase = 'ended';
    soundEngine.playMatchEnd();
    const accuracy =
      this.shots > 0 ? Math.min(100, Math.round((this.hits / this.shots) * 100)) : 0;
    let topWeapon: WeaponId = this.inventory.equippedWeapon;
    let bestPts = -999999;
    let bestShots = -1;
    WEAPON_IDS.forEach((wid) => {
      const st = this.weaponStats[wid];
      if (st.shots > 0 && (st.points > bestPts || (st.points === bestPts && st.shots > bestShots))) {
        bestPts = st.points;
        bestShots = st.shots;
        topWeapon = wid;
      }
    });

    const stats: MatchStats = {
      mode: this.mode,
      durationSec: this.durationSec,
      score: this.score,
      creditsEarned: this.creditsEarned,
      shots: this.shots,
      hits: this.hits,
      misses: Math.max(0, this.shots - this.hits - this.penalties),
      accuracy,
      maxCombo: this.maxCombo,
      birdsHit: this.birdsHit,
      penalties: this.penalties,
      topWeapon,
      speciesCounts: { ...this.speciesCounts },
      weaponStats: {
        pistol: { ...this.weaponStats.pistol },
        revolver: { ...this.weaponStats.revolver },
        shotgun: { ...this.weaponStats.shotgun },
        pump_shotgun: { ...this.weaponStats.pump_shotgun },
        carbine: { ...this.weaponStats.carbine },
        lever_rifle: { ...this.weaponStats.lever_rifle },
        sniper: { ...this.weaponStats.sniper },
        semi_sniper: { ...this.weaponStats.semi_sniper },
      },
    };
    this.emitHud();
    this.emitSync();
    this.callbacks.onMatchFinish(stats);
  }

  private render() {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.cssW, this.cssH);

    const shakeX = this.shakeMag > 0 ? (Math.random() - 0.5) * 2 * this.shakeMag : 0;
    const shakeY = this.shakeMag > 0 ? (Math.random() - 0.5) * 2 * this.shakeMag : 0;

    ctx.save();
    ctx.translate(shakeX, shakeY);

    if (this.backdrop === 'sunset') {
      this.drawRealisticSunsetScene(ctx);
    } else {
      this.drawCameraVignette(ctx);
    }

    // Eagle Eye warm atmospheric dim so targets pop sharply
    if (this.eagleTimerMs > 0 && this.phase === 'playing') {
      ctx.save();
      ctx.fillStyle = 'rgba(15, 23, 34, 0.34)';
      ctx.fillRect(-30, -30, this.cssW + 60, this.cssH + 60);
      ctx.restore();
    }

    // Scope Focus calm optic edge vignette
    if (this.focusTimerMs > 0 && this.phase === 'playing') {
      const vig = ctx.createRadialGradient(
        this.cssW * 0.5,
        this.cssH * 0.5,
        Math.min(this.cssW, this.cssH) * 0.25,
        this.cssW * 0.5,
        this.cssH * 0.5,
        Math.max(this.cssW, this.cssH) * 0.65
      );
      vig.addColorStop(0, 'rgba(56, 189, 248, 0)');
      vig.addColorStop(1, 'rgba(8, 47, 73, 0.48)');
      ctx.fillStyle = vig;
      ctx.fillRect(-30, -30, this.cssW + 60, this.cssH + 60);
    }

    if (this.backdrop === 'camera') {
      // Draw crisp AR targeting overlays on live camera-recognized objects & birds (no virtual birds!)
      this.drawCameraTargets(ctx);
    } else {
      // Draw subtle wingtip vortex / air slipstream streaks behind flapping birds
      for (const a of this.airTrails) {
        const tNorm = Math.max(0, a.life / a.maxLife);
        ctx.save();
        ctx.translate(a.x, a.y);
        ctx.rotate(a.angle);
        ctx.strokeStyle = `rgba(255, 250, 235, ${tNorm * 0.32})`;
        ctx.lineWidth = 1.6 * tNorm;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(-a.len * 0.5, 0);
        ctx.quadraticCurveTo(0, -3.5 * (1 - tNorm), a.len * 0.5, 0);
        ctx.stroke();
        ctx.restore();
      }

      // Draw flying birds sorted back-to-front by depth scale for natural parallax
      const sortedTargets = [...this.targets].sort((a, b) => a.scale - b.scale);
      for (const t of sortedTargets) {
        this.drawRealisticTarget(ctx, t);
      }
    }

    // Draw supersonic bullet tracers & shotgun pellet vapor streaks
    for (const tr of this.tracers) {
      const alpha = Math.max(0, tr.life / tr.maxLife);
      ctx.save();
      ctx.lineCap = 'round';
      // Faint smoke vapor trail along full trajectory
      ctx.strokeStyle = `rgba(226, 232, 240, ${alpha * 0.28})`;
      ctx.lineWidth = tr.width * 2.1;
      ctx.beginPath();
      ctx.moveTo(tr.x0, tr.y0);
      ctx.lineTo(tr.x1, tr.y1);
      ctx.stroke();

      // Blazing supersonic tracer core gradient (brightest near target tip)
      const grad = ctx.createLinearGradient(tr.x0, tr.y0, tr.x1, tr.y1);
      grad.addColorStop(0, `rgba(251, 191, 36, 0)`);
      grad.addColorStop(0.28, `rgba(251, 146, 60, ${alpha * 0.55})`);
      grad.addColorStop(0.85, tr.color);
      grad.addColorStop(1, `rgba(255, 255, 255, ${Math.min(1, alpha * 1.15)})`);
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = grad;
      ctx.lineWidth = tr.width;
      ctx.beginPath();
      ctx.moveTo(tr.x0, tr.y0);
      ctx.lineTo(tr.x1, tr.y1);
      ctx.stroke();
      ctx.restore();
    }

    // Draw expanding muzzle cordite smoke puffs
    for (const s of this.smokePuffs) {
      const alpha = Math.max(0, (s.life / s.maxLife) * s.alpha);
      ctx.save();
      const grad = ctx.createRadialGradient(s.x, s.y, 1, s.x, s.y, s.radius);
      grad.addColorStop(0, `rgba(226, 232, 240, ${alpha})`);
      grad.addColorStop(0.6, `rgba(148, 163, 184, ${alpha * 0.45})`);
      grad.addColorStop(1, 'rgba(148, 163, 184, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Draw feathers & particles
    for (const p of this.particles) {
      if (!p.active) continue;
      ctx.save();
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = p.color;
      if (p.isFeather) {
        ctx.beginPath();
        ctx.ellipse(0, 0, p.size, p.size * 0.32, 0, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.arc(0, 0, p.size * 0.55, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // Draw floating score indicators
    for (const f of this.floatingTexts) {
      const alpha = Math.max(0, Math.min(1, f.life / 0.35));
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.font = '800 24px "Barlow Condensed", "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.lineWidth = 4;
      ctx.strokeStyle = 'rgba(15, 23, 34, 0.9)';
      ctx.strokeText(f.text, f.x, f.y);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x, f.y);
      ctx.restore();
    }

    if (this.screenTintAlpha > 0.01) {
      ctx.save();
      ctx.globalAlpha = this.screenTintAlpha;
      ctx.fillStyle = this.screenTintColor;
      ctx.fillRect(-30, -30, this.cssW + 60, this.cssH + 60);
      ctx.restore();
    }

    if (this.phase === 'playing') {
      this.drawRealisticWeapon(ctx);
      if (!this.showTouchReticle || this.muzzleFlashTimer > 0 || this.reloadTimer > 0) {
        this.drawOpticalCrosshair(ctx);
      }
    }

    ctx.restore();
  }

  private drawRealisticSunsetScene(ctx: CanvasRenderingContext2D) {
    const bg = getBackdropImage();
    if (bg) {
      const imgRatio = bg.naturalWidth / bg.naturalHeight;
      const viewRatio = this.cssW / this.cssH;
      let dw = this.cssW + 24;
      let dh = this.cssH + 24;
      if (viewRatio > imgRatio) {
        dh = dw / imgRatio;
      } else {
        dw = dh * imgRatio;
      }
      const dx = (this.cssW - dw) / 2;
      const dy = (this.cssH - dh) / 2;
      ctx.drawImage(bg, dx, dy, dw, dh);
    } else {
      const grad = ctx.createLinearGradient(0, 0, 0, this.cssH);
      grad.addColorStop(0, '#1e1b2e');
      grad.addColorStop(0.45, '#9d4c4e');
      grad.addColorStop(0.7, '#e59457');
      grad.addColorStop(1, '#121926');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, this.cssW, this.cssH);
    }

    // Subtle animated atmospheric sunlight shimmer on lake horizon
    const shimmer = ctx.createLinearGradient(0, this.cssH * 0.56, 0, this.cssH * 0.88);
    const pulse = 0.08 + Math.sin(this.elapsed * 1.4) * 0.03;
    shimmer.addColorStop(0, 'rgba(251, 191, 36, 0)');
    shimmer.addColorStop(0.45, `rgba(251, 191, 36, ${pulse})`);
    shimmer.addColorStop(1, 'rgba(15, 23, 34, 0.35)');
    ctx.fillStyle = shimmer;
    ctx.fillRect(0, this.cssH * 0.56, this.cssW, this.cssH * 0.44);

    // Subtle top gradient for crisp HUD contrast
    const topVignette = ctx.createLinearGradient(0, 0, 0, Math.min(120, this.cssH * 0.18));
    topVignette.addColorStop(0, 'rgba(15, 23, 34, 0.62)');
    topVignette.addColorStop(1, 'rgba(15, 23, 34, 0)');
    ctx.fillStyle = topVignette;
    ctx.fillRect(0, 0, this.cssW, Math.min(120, this.cssH * 0.18));

    // Gentle moving valley mist wisp
    ctx.save();
    const mistX = ((this.elapsed * 12) % (this.cssW + 400)) - 200;
    const mistGrad = ctx.createRadialGradient(
      mistX,
      this.cssH * 0.54,
      10,
      mistX,
      this.cssH * 0.54,
      260
    );
    mistGrad.addColorStop(0, 'rgba(254, 243, 199, 0.09)');
    mistGrad.addColorStop(1, 'rgba(254, 243, 199, 0)');
    ctx.fillStyle = mistGrad;
    ctx.fillRect(0, this.cssH * 0.4, this.cssW, this.cssH * 0.3);
    ctx.restore();
  }

  private drawCameraVignette(ctx: CanvasRenderingContext2D) {
    const top = ctx.createLinearGradient(0, 0, 0, 110);
    top.addColorStop(0, 'rgba(15, 23, 34, 0.6)');
    top.addColorStop(1, 'rgba(15, 23, 34, 0)');
    ctx.fillStyle = top;
    ctx.fillRect(0, 0, this.cssW, 110);

    const bot = ctx.createLinearGradient(0, this.cssH - 130, 0, this.cssH);
    bot.addColorStop(0, 'rgba(15, 23, 34, 0)');
    bot.addColorStop(1, 'rgba(15, 23, 34, 0.72)');
    ctx.fillStyle = bot;
    ctx.fillRect(0, this.cssH - 130, this.cssW, 130);
  }

  private drawCameraTargets(ctx: CanvasRenderingContext2D) {
    for (const ct of this.cameraTargets) {
      const w = ct.box.w * this.cssW;
      const h = ct.box.h * this.cssH;
      const x = ct.box.x * this.cssW - w * 0.5;
      const y = ct.box.y * this.cssH - h * 0.5;
      const corner = Math.max(12, Math.min(24, Math.min(w, h) * 0.25));
      const color = ct.isProtected
        ? '#f87171'
        : ct.category === 'bird'
          ? ct.matchedSpecies === 'golden'
            ? '#fde047'
            : '#34d399'
          : '#38bdf8';

      ctx.save();
      // Subtle translucent highlight only when hit recently
      if (ct.hitCooldown > 1.2) {
        ctx.fillStyle = ct.isProtected
          ? 'rgba(239, 68, 68, 0.22)'
          : 'rgba(251, 191, 36, 0.18)';
        ctx.fillRect(x, y, w, h);
      }

      // Crisp AR corner brackets (keeps real camera feed clean and unobstructed)
      ctx.strokeStyle = color;
      ctx.lineWidth = ct.category === 'bird' ? 2.8 : 2.2;
      ctx.lineCap = 'round';
      ctx.shadowColor = 'rgba(0,0,0,0.85)';
      ctx.shadowBlur = 4;

      // Top-left
      ctx.beginPath();
      ctx.moveTo(x, y + corner);
      ctx.lineTo(x, y);
      ctx.lineTo(x + corner, y);
      // Top-right
      ctx.moveTo(x + w - corner, y);
      ctx.lineTo(x + w, y);
      ctx.lineTo(x + w, y + corner);
      // Bottom-left
      ctx.moveTo(x, y + h - corner);
      ctx.lineTo(x, y + h);
      ctx.lineTo(x + corner, y + h);
      // Bottom-right
      ctx.moveTo(x + w - corner, y + h);
      ctx.lineTo(x + w, y + h);
      ctx.lineTo(x + w, y + h - corner);
      ctx.stroke();

      // Floating Turkish name + score label above the live object/bird
      const tagText = ct.isProtected
        ? `KORUMA · ${ct.label} (${ct.points})`
        : ct.category === 'bird'
          ? `KUŞ · ${ct.label} (+${ct.points})`
          : `${ct.label} (+${ct.points})`;

      ctx.font = '700 12px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = 'rgba(15, 23, 34, 0.92)';
      ctx.fillStyle = color;
      const ly = Math.max(22, y - 8);
      ctx.strokeText(tagText, x + w * 0.5, ly);
      ctx.fillText(tagText, x + w * 0.5, ly);
      ctx.restore();
    }
  }

  private drawRealisticTarget(ctx: CanvasRenderingContext2D, t: ActiveTarget) {
    const spec = SPECIES_MAP[t.species];
    const anim = getBirdAnimation(t.species);
    const tx = t.x * this.cssW;
    const ty = t.y * this.cssH;
    const box = this.getTargetPixelBox(t);

    ctx.save();
    ctx.translate(tx, ty);

    // Clean text-only warning label above endangered birds (no enclosing box/halo)
    if (spec.isProtected && t.state === 'alive') {
      const eagle = this.eagleTimerMs > 0 && this.phase === 'playing';
      ctx.save();
      ctx.font = '700 12px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = eagle ? '#fca5a5' : spec.color;
      ctx.strokeStyle = 'rgba(15, 23, 34, 0.92)';
      ctx.lineWidth = 3.5;
      const warn = eagle
        ? `VURMA · ${spec.name} (${spec.points})`
        : `KORUMA · ${spec.name} (${spec.points})`;
      ctx.strokeText(warn, 0, -box.h * 0.56);
      ctx.fillText(warn, 0, -box.h * 0.56);
      ctx.restore();
    } else if (t.state === 'alive' && this.eagleTimerMs > 0 && this.phase === 'playing') {
      ctx.save();
      const highlightColor = t.species === 'golden' ? '#fde047' : '#34d399';
      ctx.font = '700 12px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = highlightColor;
      ctx.strokeStyle = 'rgba(15, 23, 34, 0.92)';
      ctx.lineWidth = 3.5;
      const label = `${spec.name} +${spec.points}`;
      ctx.strokeText(label, 0, -box.h * 0.54);
      ctx.fillText(label, 0, -box.h * 0.54);
      ctx.restore();
    }

    // Natural pitch alignment & graceful banking roll
    const flipMag = Math.abs(t.flipVisual) < 0.18 ? (t.flipVisual >= 0 ? 0.18 : -0.18) : t.flipVisual;
    if (t.state === 'falling') {
      ctx.rotate(this.elapsed * 9);
      ctx.globalAlpha = 0.88;
    } else {
      const signedPitch = t.headingAngle * t.dir;
      ctx.rotate(signedPitch * 0.65);
    }

    const baseFacing = anim ? anim.facing : 1;
    ctx.scale(flipMag * baseFacing, 1);

    if (anim) {
      if (t.state === 'falling') {
        ctx.drawImage(anim.frames.mid, -box.w / 2, -box.h / 2, box.w, box.h);
      } else {
        // Real 3-pose photographic wingbeat cycle (up -> mid -> down -> mid) with smooth cross-fade
        const wingSin = Math.sin(t.flapPhase);
        const eff = t.gaitMode === 'glide' ? wingSin * 0.25 : wingSin * t.wingStrength;

        let primary: WingPose = 'mid';
        let secondary: WingPose | null = null;
        let blend = 0;

        if (eff > 0.22) {
          primary = 'up';
          if (eff < 0.72) {
            secondary = 'mid';
            blend = (0.72 - eff) / 0.5;
          }
        } else if (eff < -0.22) {
          primary = 'down';
          if (eff > -0.72) {
            secondary = 'mid';
            blend = (eff + 0.72) / 0.5;
          }
        } else {
          primary = 'mid';
          if (Math.abs(eff) > 0.08) {
            secondary = eff > 0 ? 'up' : 'down';
            blend = (Math.abs(eff) - 0.08) / 0.14 * 0.28;
          }
        }

        // Subtle atmospheric shadow under belly for aerial depth
        ctx.save();
        ctx.fillStyle = 'rgba(0, 0, 0, 0.14)';
        ctx.beginPath();
        ctx.ellipse(2, box.h * 0.22, box.w * 0.28, box.h * 0.09, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        // Draw primary real photographic frame (zero rubbery stretching!)
        const microTilt = Math.sin(t.flapPhase - 0.4) * 0.045 * t.wingStrength;
        ctx.rotate(microTilt);

        if (secondary && blend > 0.04) {
          ctx.save();
          ctx.globalAlpha = Math.max(0, 1 - blend * 0.65);
          ctx.drawImage(anim.frames[primary], -box.w / 2, -box.h / 2, box.w, box.h);
          ctx.restore();
          ctx.save();
          ctx.globalAlpha = Math.max(0, blend);
          ctx.drawImage(anim.frames[secondary], -box.w / 2, -box.h / 2, box.w, box.h);
          ctx.restore();
        } else {
          ctx.drawImage(anim.frames[primary], -box.w / 2, -box.h / 2, box.w, box.h);
        }
      }
    } else {
      ctx.fillStyle = spec.color;
      ctx.beginPath();
      ctx.ellipse(0, 0, box.w * 0.35, box.h * 0.25, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    if (t.state === 'hit') {
      ctx.globalCompositeOperation = 'source-atop';
      ctx.fillStyle = 'rgba(255,255,255,0.68)';
      ctx.fillRect(-box.w / 2, -box.h / 2, box.w, box.h);
    }

    ctx.restore();
  }

  private drawRealisticWeapon(ctx: CanvasRenderingContext2D) {
    // Draw spinning ejected brass casings / red shotgun shells first
    for (const c of this.shells) {
      const alpha = Math.max(0, Math.min(1, c.life / 0.25));
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(c.x, c.y);
      ctx.rotate(c.rot);
      if (c.isShotgun) {
        ctx.fillStyle = '#dc2626';
        ctx.fillRect(-8, -3.5, 11, 7);
        ctx.fillStyle = '#fbbf24';
        ctx.fillRect(3, -3.5, 5, 7);
      } else {
        ctx.fillStyle = '#f59e0b';
        ctx.fillRect(-6, -2.2, 12, 4.4);
        ctx.fillStyle = '#fef3c7';
        ctx.fillRect(-6, -2.2, 12, 1.4);
      }
      ctx.restore();
    }

    const pose = this.computeWeaponPose();
    const topSprite = getWeaponTopSprite(pose.id);
    const isShotgun = pose.id === 'shotgun' || pose.id === 'pump_shotgun';

    // Multi-layered realistic muzzle flash at exact barrel tip
    if (this.muzzleFlashTimer > 0) {
      const flashScale = isShotgun ? 1.38 : pose.id === 'sniper' || pose.id === 'semi_sniper' ? 1.25 : 0.92;
      const fx = pose.muzzleX;
      const fy = pose.muzzleY;
      ctx.save();
      ctx.translate(fx, fy);
      ctx.rotate(this.lastMuzzleFlashAngle);
      const r = 52 * flashScale;
      const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, r);
      glow.addColorStop(0, 'rgba(255, 255, 240, 0.98)');
      glow.addColorStop(0.28, 'rgba(253, 186, 116, 0.85)');
      glow.addColorStop(0.6, 'rgba(234, 88, 12, 0.36)');
      glow.addColorStop(1, 'rgba(234, 88, 12, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();

      // Forward supersonic flame spikes
      ctx.fillStyle = 'rgba(255, 251, 235, 0.92)';
      ctx.beginPath();
      ctx.moveTo(-4, 0);
      ctx.lineTo(r * 1.15, -5 * flashScale);
      ctx.lineTo(r * 1.55, 0);
      ctx.lineTo(r * 1.15, 5 * flashScale);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // Soft grounded pivot base shadow right at bottom center
    ctx.save();
    const baseGrad = ctx.createRadialGradient(
      pose.anchorX,
      this.cssH + 2,
      6,
      pose.anchorX,
      this.cssH + 2,
      54
    );
    baseGrad.addColorStop(0, 'rgba(2, 6, 23, 0.72)');
    baseGrad.addColorStop(1, 'rgba(2, 6, 23, 0)');
    ctx.fillStyle = baseGrad;
    ctx.beginPath();
    ctx.arc(pose.anchorX, this.cssH + 2, 54, Math.PI, 0);
    ctx.fill();
    ctx.restore();

    // Photorealistic top-down overhead barrel & forend view anchored at bottom center
    ctx.save();
    ctx.translate(pose.anchorX, pose.anchorY);
    ctx.rotate(pose.barrelRot);
    ctx.shadowColor = 'rgba(0, 0, 0, 0.58)';
    ctx.shadowBlur = 18;
    ctx.shadowOffsetY = 6;

    const drawY = -(pose.drawLen - pose.kick - pose.reloadShift);
    if (topSprite) {
      ctx.drawImage(
        topSprite.canvas,
        -pose.drawW * 0.5,
        drawY,
        pose.drawW,
        pose.drawLen
      );
    } else {
      ctx.fillStyle = '#334155';
      ctx.fillRect(-pose.drawW * 0.35, drawY, pose.drawW * 0.7, pose.drawLen);
    }

    ctx.restore();
  }

  private drawOpticalCrosshair(ctx: CanvasRenderingContext2D) {
    const id = this.inventory.equippedWeapon;
    const def = WEAPON_MAP[id];
    const x = this.crosshairX * this.cssW;
    const y = this.crosshairY * this.cssH;
    const focusActive = this.focusTimerMs > 0;
    const spread =
      (id === 'shotgun' ? 38 : id === 'sniper' ? 30 : 24) * (focusActive ? 0.8 : 1) +
      this.recoilAmt * 0.45;

    const color =
      this.hitFlashKind === 'penalty'
        ? '#ef4444'
        : this.hitFlashKind === 'hit'
          ? '#10b981'
          : focusActive
            ? '#38bdf8'
            : this.backdrop === 'camera' && this.cameraLight
              ? '#0f172a'
              : '#fef3c7';

    ctx.save();
    ctx.strokeStyle =
      this.backdrop === 'camera' && this.cameraLight
        ? 'rgba(255,255,255,0.8)'
        : 'rgba(15,23,42,0.75)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(x, y, spread, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x, y, spread, 0, Math.PI * 2);
    ctx.stroke();

    // Precision optic lines
    const tick = id === 'sniper' ? 24 : 12;
    ctx.beginPath();
    ctx.moveTo(x - spread - tick, y);
    ctx.lineTo(x - spread + 5, y);
    ctx.moveTo(x + spread - 5, y);
    ctx.lineTo(x + spread + tick, y);
    ctx.moveTo(x, y - spread - tick);
    ctx.lineTo(x, y - spread + 5);
    ctx.moveTo(x, y + spread - 5);
    ctx.lineTo(x, y + spread + tick);
    ctx.stroke();

    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.arc(x, y, 2.5, 0, Math.PI * 2);
    ctx.fill();

    // Reload progress arc
    if (this.reloadTimer > 0 && this.reloadDuration > 0) {
      const pct = 1 - this.reloadTimer / this.reloadDuration;
      ctx.strokeStyle = def.color;
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(x, y, spread + 7, -Math.PI / 2, -Math.PI / 2 + pct * Math.PI * 2);
      ctx.stroke();
    }

    ctx.restore();
  }
}
