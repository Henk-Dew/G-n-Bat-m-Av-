import { BadgeDef, BadgeTier, CareerState, CareerStats, MatchStats, TargetSpecies } from '../types';
import { CAREER_STORAGE_KEY } from './constants';

const ALL_SPECIES: TargetSpecies[] = [
  'duck',
  'partridge',
  'hawk',
  'golden',
  'endangered_blue',
  'endangered_rose',
];

function createEmptySpeciesCounts(): Record<TargetSpecies, number> {
  return {
    duck: 0,
    partridge: 0,
    hawk: 0,
    golden: 0,
    endangered_blue: 0,
    endangered_rose: 0,
  };
}

export const BADGE_LIST: BadgeDef[] = [
  {
    id: 'rookie',
    title: 'Çaylak Avcı',
    badgeName: 'İlk Kanat',
    description: 'İlk av turunu tamamla.',
    tier: 'bronz',
    icon: 'feather',
    target: 1,
    getValue: (s) => s.totalMatches,
  },
  {
    id: 'sharp_shooter',
    title: 'Usta Nişancı',
    badgeName: 'Keskin Tetik',
    description: 'Tek maçta en az %75 isabet oranına ulaş.',
    tier: 'altın',
    icon: 'crosshair',
    target: 75,
    getValue: (s) => s.bestAccuracy,
  },
  {
    id: 'eagle_eye',
    title: 'Kartal Gözü',
    badgeName: 'Şahin Bakış',
    description: 'Toplam 10 atmaca avla.',
    tier: 'gümüş',
    icon: 'eye',
    target: 10,
    getValue: (s) => s.totalHawks,
  },
  {
    id: 'guardian',
    title: 'Doğa Koruyucusu',
    badgeName: 'Koruma Kalkanı',
    description: 'Koruma altındaki kuşlara zarar vermeden 3 av bitir.',
    tier: 'gümüş',
    icon: 'shield',
    target: 3,
    getValue: (s) => s.zeroPenaltyMatches,
  },
  {
    id: 'golden_hunter',
    title: 'Altın Avcısı',
    badgeName: 'Altın Tüy',
    description: 'Toplam 5 Sarı Asma yakala.',
    tier: 'altın',
    icon: 'crown',
    target: 5,
    getValue: (s) => s.totalGolden,
  },
  {
    id: 'combo_legend',
    title: 'Kombo Efsanesi',
    badgeName: 'Ateş Hattı',
    description: 'Tek maçta 10 veya daha fazla kombo serisine ulaş.',
    tier: 'efsane',
    icon: 'flame',
    target: 10,
    getValue: (s) => s.maxCombo,
  },
  {
    id: 'hundred_club',
    title: 'Yüzlük Avcı',
    badgeName: 'Sürü Hakimi',
    description: 'Toplam 100 kuş avla.',
    tier: 'altın',
    icon: 'zap',
    target: 100,
    getValue: (s) => s.totalBirds,
  },
  {
    id: 'lake_champion',
    title: 'Göl Şampiyonu',
    badgeName: 'Gün Batımı Tacı',
    description: 'Tek maçta 3.500 veya üzeri puana ulaş.',
    tier: 'efsane',
    icon: 'trophy',
    target: 3500,
    getValue: (s) => s.bestScore,
  },
  {
    id: 'duel_master',
    title: 'Düello Ustası',
    badgeName: 'Çapraz Ateş',
    description: '3 adet 2 Kişilik karşılaşma tamamla.',
    tier: 'gümüş',
    icon: 'swords',
    target: 3,
    getValue: (s) => s.versusMatches,
  },
  {
    id: 'veteran',
    title: 'Kıdemli İzci',
    badgeName: 'Usta Rozeti',
    description: 'Toplam 15 av turu tamamla.',
    tier: 'altın',
    icon: 'award',
    target: 15,
    getValue: (s) => s.totalMatches,
  },
];

export const BADGE_MAP: Record<string, BadgeDef> = BADGE_LIST.reduce(
  (acc, badge) => {
    acc[badge.id] = badge;
    return acc;
  },
  {} as Record<string, BadgeDef>
);

export const TIER_STYLES: Record<BadgeTier, { label: string; badgeClass: string; textClass: string; barClass: string }> = {
  bronz: {
    label: 'Bronz',
    badgeClass: 'bg-amber-900/45 border-amber-600/50 text-amber-300',
    textClass: 'text-amber-300',
    barClass: 'bg-amber-500',
  },
  gümüş: {
    label: 'Gümüş',
    badgeClass: 'bg-slate-700/50 border-slate-300/40 text-slate-200',
    textClass: 'text-slate-200',
    barClass: 'bg-slate-300',
  },
  altın: {
    label: 'Altın',
    badgeClass: 'bg-amber-500/20 border-amber-400/60 text-amber-300',
    textClass: 'text-amber-300',
    barClass: 'bg-amber-400',
  },
  efsane: {
    label: 'Efsane',
    badgeClass: 'bg-fuchsia-500/20 border-fuchsia-400/60 text-fuchsia-300',
    textClass: 'text-fuchsia-300',
    barClass: 'bg-fuchsia-400',
  },
};

export const DEFAULT_CAREER_STATS: CareerStats = {
  totalMatches: 0,
  totalBirds: 0,
  totalScore: 0,
  totalShots: 0,
  totalHits: 0,
  totalHawks: 0,
  totalGolden: 0,
  totalPenalties: 0,
  maxCombo: 0,
  bestScore: 0,
  bestAccuracy: 0,
  zeroPenaltyMatches: 0,
  versusMatches: 0,
  speciesTotals: createEmptySpeciesCounts(),
  speciesBestMatch: createEmptySpeciesCounts(),
  speciesLastAt: {},
};

export function createInitialCareerState(): CareerState {
  return {
    stats: {
      ...DEFAULT_CAREER_STATS,
      speciesTotals: createEmptySpeciesCounts(),
      speciesBestMatch: createEmptySpeciesCounts(),
      speciesLastAt: {},
    },
    unlockedBadgeIds: [],
    equippedTitleId: 'rookie',
  };
}

export function loadCareerState(): CareerState {
  try {
    const raw = localStorage.getItem(CAREER_STORAGE_KEY);
    if (!raw) return createInitialCareerState();
    const parsed = JSON.parse(raw) as Partial<CareerState>;
    const s: Partial<CareerStats> = parsed.stats || {};
    const speciesTotals = createEmptySpeciesCounts();
    const speciesBestMatch = createEmptySpeciesCounts();
    const speciesLastAt: Partial<Record<TargetSpecies, number>> = {};
    for (const sp of ALL_SPECIES) {
      speciesTotals[sp] = Math.max(0, Math.round(Number(s.speciesTotals?.[sp]) || 0));
      speciesBestMatch[sp] = Math.max(0, Math.round(Number(s.speciesBestMatch?.[sp]) || 0));
      const ts = Number(s.speciesLastAt?.[sp]);
      if (Number.isFinite(ts) && ts > 0) {
        speciesLastAt[sp] = ts;
      }
    }
    const stats: CareerStats = {
      totalMatches: Math.max(0, Math.round(Number(s.totalMatches) || 0)),
      totalBirds: Math.max(0, Math.round(Number(s.totalBirds) || 0)),
      totalScore: Math.max(0, Math.round(Number(s.totalScore) || 0)),
      totalShots: Math.max(0, Math.round(Number(s.totalShots) || 0)),
      totalHits: Math.max(0, Math.round(Number(s.totalHits) || 0)),
      totalHawks: Math.max(0, Math.round(Number(s.totalHawks) || 0)),
      totalGolden: Math.max(0, Math.round(Number(s.totalGolden) || 0)),
      totalPenalties: Math.max(0, Math.round(Number(s.totalPenalties) || 0)),
      maxCombo: Math.max(0, Math.round(Number(s.maxCombo) || 0)),
      bestScore: Math.max(0, Math.round(Number(s.bestScore) || 0)),
      bestAccuracy: Math.max(0, Math.min(100, Math.round(Number(s.bestAccuracy) || 0))),
      zeroPenaltyMatches: Math.max(0, Math.round(Number(s.zeroPenaltyMatches) || 0)),
      versusMatches: Math.max(0, Math.round(Number(s.versusMatches) || 0)),
      speciesTotals,
      speciesBestMatch,
      speciesLastAt,
    };
    const unlocked = Array.isArray(parsed.unlockedBadgeIds)
      ? parsed.unlockedBadgeIds.filter((id): id is string => typeof id === 'string' && id in BADGE_MAP)
      : [];
    const equipped =
      typeof parsed.equippedTitleId === 'string' && parsed.equippedTitleId in BADGE_MAP
        ? parsed.equippedTitleId
        : 'rookie';
    return {
      stats,
      unlockedBadgeIds: unlocked,
      equippedTitleId: equipped,
    };
  } catch {
    return createInitialCareerState();
  }
}

export function saveCareerState(state: CareerState): void {
  try {
    localStorage.setItem(CAREER_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore storage errors
  }
}

export function applyMatchToCareer(
  state: CareerState,
  match: MatchStats
): { nextState: CareerState; newlyUnlocked: BadgeDef[] } {
  const prevUnlocked = new Set(state.unlockedBadgeIds);
  const now = Date.now();
  const speciesTotals = { ...createEmptySpeciesCounts(), ...state.stats.speciesTotals };
  const speciesBestMatch = { ...createEmptySpeciesCounts(), ...state.stats.speciesBestMatch };
  const speciesLastAt: Partial<Record<TargetSpecies, number>> = { ...state.stats.speciesLastAt };
  for (const sp of ALL_SPECIES) {
    const cnt = Math.max(0, Math.round(Number(match.speciesCounts[sp]) || 0));
    if (cnt > 0) {
      speciesTotals[sp] = (speciesTotals[sp] || 0) + cnt;
      speciesBestMatch[sp] = Math.max(speciesBestMatch[sp] || 0, cnt);
      speciesLastAt[sp] = now;
    }
  }

  const nextStats: CareerStats = {
    totalMatches: state.stats.totalMatches + 1,
    totalBirds: state.stats.totalBirds + Math.max(0, match.birdsHit),
    totalScore: state.stats.totalScore + Math.max(0, match.score),
    totalShots: state.stats.totalShots + Math.max(0, match.shots),
    totalHits: state.stats.totalHits + Math.max(0, match.hits),
    totalHawks: state.stats.totalHawks + Math.max(0, match.speciesCounts.hawk || 0),
    totalGolden: state.stats.totalGolden + Math.max(0, match.speciesCounts.golden || 0),
    totalPenalties: state.stats.totalPenalties + Math.max(0, match.penalties),
    maxCombo: Math.max(state.stats.maxCombo, match.maxCombo),
    bestScore: Math.max(state.stats.bestScore, match.score),
    bestAccuracy:
      match.shots >= 5
        ? Math.max(state.stats.bestAccuracy, match.accuracy)
        : state.stats.bestAccuracy,
    zeroPenaltyMatches:
      state.stats.zeroPenaltyMatches + (match.penalties === 0 && match.birdsHit >= 3 ? 1 : 0),
    versusMatches: state.stats.versusMatches + (match.mode === 'versus' ? 1 : 0),
    speciesTotals,
    speciesBestMatch,
    speciesLastAt,
  };

  const newlyUnlocked: BadgeDef[] = [];
  const nextUnlocked = [...state.unlockedBadgeIds];

  for (const badge of BADGE_LIST) {
    if (!prevUnlocked.has(badge.id) && badge.getValue(nextStats) >= badge.target) {
      nextUnlocked.push(badge.id);
      newlyUnlocked.push(badge);
    }
  }

  let nextTitle = state.equippedTitleId;
  if (!nextUnlocked.includes(nextTitle) && nextUnlocked.length > 0) {
    nextTitle = nextUnlocked[0];
  }

  return {
    nextState: {
      stats: nextStats,
      unlockedBadgeIds: nextUnlocked,
      equippedTitleId: nextTitle,
    },
    newlyUnlocked,
  };
}

export function getEquippedTitleLabel(state: CareerState): string {
  const badge = BADGE_MAP[state.equippedTitleId];
  return badge ? badge.title : 'Çaylak Avcı';
}
