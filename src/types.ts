export type GameMode = 'solo' | 'versus';
export type ViewMode = 'TITLE' | 'PLAYING' | 'PAUSED' | 'SUMMARY';
export type BackdropMode = 'sunset' | 'camera';
export type DurationSec = 60 | 90 | 120;

export type WeaponId =
  | 'pistol'
  | 'revolver'
  | 'shotgun'
  | 'pump_shotgun'
  | 'carbine'
  | 'lever_rifle'
  | 'sniper'
  | 'semi_sniper';
export type TargetSpecies =
  | 'duck'
  | 'partridge'
  | 'hawk'
  | 'golden'
  | 'endangered_blue'
  | 'endangered_rose';
export type PowerUpId = 'focus' | 'eagle';

export interface PowerUpDef {
  id: PowerUpId;
  name: string;
  shortName: string;
  description: string;
  price: number;
  durationSec: number;
  keyHint: string;
  color: string;
}

export interface WeaponDef {
  id: WeaponId;
  name: string;
  shortName: string;
  category: 'Tabanca' | 'Av Tüfeği' | 'Karabina' | 'Keskin Nişancı';
  caliber: string;
  description: string;
  price: number;
  magSize: number;
  packSize: number;
  packPrice: number;
  fireCooldownMs: number;
  reloadMs: number;
  hitRadiusPx: number;
  multiHit: number;
  pelletCount: number;
  highAltitudeBonus: number;
  shake: number;
  recoil: number;
  color: string;
}

export interface SpeciesDef {
  id: TargetSpecies;
  name: string;
  points: number;
  creditReward: number;
  isProtected?: boolean;
  speedMin: number;
  speedMax: number;
  width: number;
  height: number;
  weight: number;
  color: string;
}

export interface InventoryState {
  credits: number;
  ownedWeapons: WeaponId[];
  ammoReserve: Record<WeaponId, number>;
  equippedWeapon: WeaponId;
  powerUps: Record<PowerUpId, number>;
}

export interface WeaponMatchStat {
  shots: number;
  hits: number;
  points: number;
}

export interface MatchStats {
  mode: GameMode;
  durationSec: DurationSec;
  score: number;
  creditsEarned: number;
  shots: number;
  hits: number;
  misses: number;
  accuracy: number;
  maxCombo: number;
  birdsHit: number;
  penalties: number;
  topWeapon: WeaponId;
  speciesCounts: Record<TargetSpecies, number>;
  weaponStats: Record<WeaponId, WeaponMatchStat>;
}

export interface CameraTarget {
  id: string;
  label: string;
  category: 'bird' | 'object';
  matchedSpecies: TargetSpecies | 'other_bird' | 'none';
  isProtected: boolean;
  description: string;
  points: number;
  creditReward: number;
  box: {
    x: number; // normalized 0..1 center X
    y: number; // normalized 0..1 center Y
    w: number; // normalized 0..1 width
    h: number; // normalized 0..1 height
  };
  confidence: number;
  hitCooldown: number;
  lastHitAt: number;
}

export interface CameraInfoCard {
  label: string;
  category: 'bird' | 'object';
  matchedSpecies: TargetSpecies | 'other_bird' | 'none';
  isProtected: boolean;
  description: string;
  points: number;
  wasShot: boolean;
}

export interface HudSnapshot {
  score: number;
  credits: number;
  combo: number;
  comboMultiplier: number;
  remainingMs: number;
  activeWeapon: WeaponId;
  magAmmo: number;
  reserveAmmo: number;
  reloadingProgress: number;
  shots: number;
  hits: number;
  penalties: number;
  birdsHit: number;
  accuracy: number;
  hitFlashKind: 'none' | 'hit' | 'penalty';
  cameraLight: boolean;
  focusRemainingMs: number;
  eagleRemainingMs: number;
  focusCharges: number;
  eagleCharges: number;
}

export interface LeaderboardEntry {
  id: string;
  playerUid: string;
  playerName: string;
  score: number;
  mode: GameMode;
  durationSec: DurationSec;
  accuracy: number;
  birdsHit: number;
  penalties: number;
  topWeapon: WeaponId;
  createdAtMs: number;
}

export interface RoomPlayerState {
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
  activeWeapon: WeaponId;
  rematch: boolean;
  finishedStats: {
    score: number;
    shots: number;
    hits: number;
    accuracy: number;
    maxCombo: number;
    birdsHit: number;
    penalties: number;
    topWeapon: WeaponId;
    speciesCounts: Record<string, number>;
  } | null;
}

export interface RoomState {
  code: string;
  hostId: string;
  durationSec: DurationSec;
  phase: 'waiting' | 'countdown' | 'playing' | 'finished';
  seed: number;
  countdownEnd: number;
  matchEnd: number;
  serverNow: number;
  players: RoomPlayerState[];
}

export interface QuestReward {
  credits: number;
  focus?: number;
  eagle?: number;
}

export type QuestDifficulty = 'kolay' | 'orta' | 'zor';

export type QuestMetric =
  | 'birds_total'
  | 'duck_total'
  | 'partridge_total'
  | 'hawk_total'
  | 'golden_total'
  | 'score_total'
  | 'matches_total'
  | 'focused_matches'
  | 'accuracy_matches_65'
  | 'combo_matches_5'
  | 'versus_matches'
  | 'best_accuracy_75'
  | 'match_birds_12'
  | 'best_combo_8'
  | 'best_score_3000';

export interface DailyQuestItem {
  id: string;
  templateId: string;
  title: string;
  description: string;
  difficulty: QuestDifficulty;
  metric: QuestMetric;
  progress: number;
  target: number;
  reward: QuestReward;
  claimed: boolean;
}

export interface ChallengeItem {
  id: string;
  title: string;
  description: string;
  metric: QuestMetric;
  progress: number;
  target: number;
  reward: QuestReward;
  claimed: boolean;
}

export interface QuestsState {
  dateKey: string;
  dailyQuests: DailyQuestItem[];
  dailyBonusClaimed: boolean;
  challenges: ChallengeItem[];
  streakDays: number;
  lastActiveDate: string | null;
}

export type BadgeTier = 'bronz' | 'gümüş' | 'altın' | 'efsane';

export interface CareerStats {
  totalMatches: number;
  totalBirds: number;
  totalScore: number;
  totalShots: number;
  totalHits: number;
  totalHawks: number;
  totalGolden: number;
  totalPenalties: number;
  maxCombo: number;
  bestScore: number;
  bestAccuracy: number;
  zeroPenaltyMatches: number;
  versusMatches: number;
  speciesTotals: Record<TargetSpecies, number>;
  speciesBestMatch: Record<TargetSpecies, number>;
  speciesLastAt: Partial<Record<TargetSpecies, number>>;
}

export interface BadgeDef {
  id: string;
  title: string;
  badgeName: string;
  description: string;
  tier: BadgeTier;
  icon: 'feather' | 'crosshair' | 'eye' | 'crown' | 'shield' | 'flame' | 'zap' | 'trophy' | 'swords' | 'award';
  target: number;
  getValue: (stats: CareerStats) => number;
}

export interface CareerState {
  stats: CareerStats;
  unlockedBadgeIds: string[];
  equippedTitleId: string;
}


