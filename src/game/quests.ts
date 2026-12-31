import {
  ChallengeItem,
  DailyQuestItem,
  MatchStats,
  QuestDifficulty,
  QuestMetric,
  QuestReward,
  QuestsState,
} from '../types';
import { QUESTS_STORAGE_KEY } from './constants';

interface DailyTemplate {
  templateId: string;
  title: string;
  description: string;
  difficulty: QuestDifficulty;
  metric: QuestMetric;
  target: number;
  reward: QuestReward;
}

interface ChallengeTemplate {
  id: string;
  title: string;
  description: string;
  metric: QuestMetric;
  target: number;
  reward: QuestReward;
}

export const DAILY_BONUS_REWARD: QuestReward = {
  credits: 400,
  focus: 1,
  eagle: 1,
};

const DAILY_EASY_POOL: DailyTemplate[] = [
  {
    templateId: 'birds_10',
    title: 'Sabah Isınması',
    description: 'Toplam 10 kuş avla.',
    difficulty: 'kolay',
    metric: 'birds_total',
    target: 10,
    reward: { credits: 160 },
  },
  {
    templateId: 'duck_6',
    title: 'Göl Ördeği Avı',
    description: 'Toplam 6 ördek vur.',
    difficulty: 'kolay',
    metric: 'duck_total',
    target: 6,
    reward: { credits: 180 },
  },
  {
    templateId: 'matches_2',
    title: 'Çift Tur',
    description: '2 av turu tamamla.',
    difficulty: 'kolay',
    metric: 'matches_total',
    target: 2,
    reward: { credits: 150, focus: 1 },
  },
  {
    templateId: 'focused_match',
    title: 'Keskin Göz',
    description: 'Tek avda en az 6 kuş vur.',
    difficulty: 'kolay',
    metric: 'focused_matches',
    target: 1,
    reward: { credits: 200 },
  },
];

const DAILY_MEDIUM_POOL: DailyTemplate[] = [
  {
    templateId: 'partridge_6',
    title: 'Keklik İzinde',
    description: 'Toplam 6 keklik vur.',
    difficulty: 'orta',
    metric: 'partridge_total',
    target: 6,
    reward: { credits: 240 },
  },
  {
    templateId: 'score_2500',
    title: 'Puan Avcısı',
    description: 'Gün içinde toplam 2.500 puan kazan.',
    difficulty: 'orta',
    metric: 'score_total',
    target: 2500,
    reward: { credits: 260, focus: 1 },
  },
  {
    templateId: 'combo_5',
    title: 'Seri Atış',
    description: 'Bir avda en az 5 kombo yap.',
    difficulty: 'orta',
    metric: 'combo_matches_5',
    target: 1,
    reward: { credits: 250, eagle: 1 },
  },
  {
    templateId: 'accuracy_65',
    title: 'Sağlam Nişan',
    description: 'En az %65 isabet oranıyla 1 av bitir.',
    difficulty: 'orta',
    metric: 'accuracy_matches_65',
    target: 1,
    reward: { credits: 270, focus: 1 },
  },
];

const DAILY_HARD_POOL: DailyTemplate[] = [
  {
    templateId: 'birds_25',
    title: 'Usta Avcı',
    description: 'Gün içinde toplam 25 kuş avla.',
    difficulty: 'zor',
    metric: 'birds_total',
    target: 25,
    reward: { credits: 340, focus: 1 },
  },
  {
    templateId: 'hawk_4',
    title: 'Atmaca Takibi',
    description: 'Toplam 4 atmaca avla.',
    difficulty: 'zor',
    metric: 'hawk_total',
    target: 4,
    reward: { credits: 360, eagle: 1 },
  },
  {
    templateId: 'golden_1',
    title: 'Altın Fırsat',
    description: '1 adet Sarı Asma yakala.',
    difficulty: 'zor',
    metric: 'golden_total',
    target: 1,
    reward: { credits: 380, eagle: 1 },
  },
  {
    templateId: 'score_4500',
    title: 'Günün Şampiyonu',
    description: 'Gün içinde toplam 4.500 puan topla.',
    difficulty: 'zor',
    metric: 'score_total',
    target: 4500,
    reward: { credits: 400, focus: 1, eagle: 1 },
  },
];

const CHALLENGE_TEMPLATES: ChallengeTemplate[] = [
  {
    id: 'ch_first_hunt',
    title: 'İlk Av',
    description: 'İlk av turunu tamamla.',
    metric: 'matches_total',
    target: 1,
    reward: { credits: 140 },
  },
  {
    id: 'ch_sharpshooter',
    title: 'Keskin Nişancı',
    description: 'Tek maçta en az 8 atışla %75+ isabet yakala.',
    metric: 'best_accuracy_75',
    target: 1,
    reward: { credits: 360, focus: 1 },
  },
  {
    id: 'ch_match_birds_12',
    title: 'Usta Avcı',
    description: 'Tek maçta en az 12 kuş vur.',
    metric: 'match_birds_12',
    target: 1,
    reward: { credits: 380, eagle: 1 },
  },
  {
    id: 'ch_combo_master',
    title: 'Kombo Ustası',
    description: 'Tek maçta 8 veya daha yüksek komboya ulaş.',
    metric: 'best_combo_8',
    target: 1,
    reward: { credits: 450, focus: 1, eagle: 1 },
  },
  {
    id: 'ch_high_scorer',
    title: 'Rekor Yolcusu',
    description: 'Tek maçta 3.000+ puana ulaş.',
    metric: 'best_score_3000',
    target: 1,
    reward: { credits: 500, focus: 2 },
  },
  {
    id: 'ch_golden_hunter',
    title: 'Altın Avcısı',
    description: 'Toplam 3 Sarı Asma yakala.',
    metric: 'golden_total',
    target: 3,
    reward: { credits: 600, eagle: 2 },
  },
  {
    id: 'ch_versus_player',
    title: 'Düello Ruhu',
    description: '1 adet 2 Kişilik karşılaşma tamamla.',
    metric: 'versus_matches',
    target: 1,
    reward: { credits: 320, focus: 1 },
  },
  {
    id: 'ch_total_birds_100',
    title: 'Yüzlük Kulüp',
    description: 'Toplam 100 kuş avla.',
    metric: 'birds_total',
    target: 100,
    reward: { credits: 800, focus: 2, eagle: 2 },
  },
];

export function getLocalDateKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getYesterdayKey(todayKey: string): string {
  const [y, m, d] = todayKey.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() - 1);
  return getLocalDateKey(dt);
}

function hashString(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function buildDailyQuestsForDate(dateKey: string): DailyQuestItem[] {
  const seed = hashString(`gunbatimi-daily-${dateKey}`);
  const easy = DAILY_EASY_POOL[seed % DAILY_EASY_POOL.length];
  const medium = DAILY_MEDIUM_POOL[(seed >>> 4) % DAILY_MEDIUM_POOL.length];
  const hard = DAILY_HARD_POOL[(seed >>> 8) % DAILY_HARD_POOL.length];
  return [easy, medium, hard].map((tpl) => ({
    id: `${dateKey}_${tpl.templateId}`,
    templateId: tpl.templateId,
    title: tpl.title,
    description: tpl.description,
    difficulty: tpl.difficulty,
    metric: tpl.metric,
    progress: 0,
    target: tpl.target,
    reward: { ...tpl.reward },
    claimed: false,
  }));
}

function buildInitialChallenges(): ChallengeItem[] {
  return CHALLENGE_TEMPLATES.map((tpl) => ({
    id: tpl.id,
    title: tpl.title,
    description: tpl.description,
    metric: tpl.metric,
    progress: 0,
    target: tpl.target,
    reward: { ...tpl.reward },
    claimed: false,
  }));
}

function mergeChallenges(existing?: ChallengeItem[]): ChallengeItem[] {
  const map = new Map<string, ChallengeItem>();
  if (Array.isArray(existing)) {
    for (const item of existing) {
      if (item && typeof item.id === 'string') {
        map.set(item.id, item);
      }
    }
  }
  return CHALLENGE_TEMPLATES.map((tpl) => {
    const prev = map.get(tpl.id);
    if (!prev) {
      return {
        id: tpl.id,
        title: tpl.title,
        description: tpl.description,
        metric: tpl.metric,
        progress: 0,
        target: tpl.target,
        reward: { ...tpl.reward },
        claimed: false,
      };
    }
    return {
      ...tpl,
      reward: { ...tpl.reward },
      progress: Math.max(0, Math.min(tpl.target, Number(prev.progress) || 0)),
      claimed: Boolean(prev.claimed),
    };
  });
}

export function createFreshQuestsState(todayKey = getLocalDateKey()): QuestsState {
  return {
    dateKey: todayKey,
    dailyQuests: buildDailyQuestsForDate(todayKey),
    dailyBonusClaimed: false,
    challenges: buildInitialChallenges(),
    streakDays: 0,
    lastActiveDate: null,
  };
}

export function ensureTodayQuests(state: QuestsState, todayKey = getLocalDateKey()): QuestsState {
  const challenges = mergeChallenges(state.challenges);
  const validDaily =
    state.dateKey === todayKey &&
    Array.isArray(state.dailyQuests) &&
    state.dailyQuests.length === 3 &&
    state.dailyQuests.every((q) => (q.metric as string) !== 'clean_matches');
  if (validDaily) {
    return {
      ...state,
      challenges,
    };
  }
  const yesterdayKey = getYesterdayKey(todayKey);
  const keepStreak =
    state.lastActiveDate === todayKey || state.lastActiveDate === yesterdayKey;
  return {
    dateKey: todayKey,
    dailyQuests: buildDailyQuestsForDate(todayKey),
    dailyBonusClaimed: false,
    challenges,
    streakDays: keepStreak ? Math.max(0, Number(state.streakDays) || 0) : 0,
    lastActiveDate: state.lastActiveDate || null,
  };
}

export function loadQuestsState(): QuestsState {
  const todayKey = getLocalDateKey();
  try {
    const raw = localStorage.getItem(QUESTS_STORAGE_KEY);
    if (!raw) return createFreshQuestsState(todayKey);
    const parsed = JSON.parse(raw) as Partial<QuestsState>;
    const normalized: QuestsState = {
      dateKey: typeof parsed.dateKey === 'string' ? parsed.dateKey : '',
      dailyQuests: Array.isArray(parsed.dailyQuests) ? parsed.dailyQuests : [],
      dailyBonusClaimed: Boolean(parsed.dailyBonusClaimed),
      challenges: Array.isArray(parsed.challenges) ? parsed.challenges : [],
      streakDays: Math.max(0, Math.round(Number(parsed.streakDays) || 0)),
      lastActiveDate: typeof parsed.lastActiveDate === 'string' ? parsed.lastActiveDate : null,
    };
    return ensureTodayQuests(normalized, todayKey);
  } catch {
    return createFreshQuestsState(todayKey);
  }
}

export function saveQuestsState(state: QuestsState): void {
  try {
    localStorage.setItem(QUESTS_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore storage quota errors
  }
}

function getMetricDelta(metric: QuestMetric, stats: MatchStats): number {
  switch (metric) {
    case 'birds_total':
      return Math.max(0, stats.birdsHit);
    case 'duck_total':
      return Math.max(0, stats.speciesCounts.duck || 0);
    case 'partridge_total':
      return Math.max(0, stats.speciesCounts.partridge || 0);
    case 'hawk_total':
      return Math.max(0, stats.speciesCounts.hawk || 0);
    case 'golden_total':
      return Math.max(0, stats.speciesCounts.golden || 0);
    case 'score_total':
      return Math.max(0, stats.score);
    case 'matches_total':
      return 1;
    case 'focused_matches':
      return stats.birdsHit >= 6 ? 1 : 0;
    case 'accuracy_matches_65':
      return stats.shots >= 5 && stats.accuracy >= 65 ? 1 : 0;
    case 'combo_matches_5':
      return stats.maxCombo >= 5 ? 1 : 0;
    case 'versus_matches':
      return stats.mode === 'versus' ? 1 : 0;
    case 'best_accuracy_75':
      return stats.shots >= 8 && stats.accuracy >= 75 ? 1 : 0;
    case 'match_birds_12':
      return stats.birdsHit >= 12 ? 1 : 0;
    case 'best_combo_8':
      return stats.maxCombo >= 8 ? 1 : 0;
    case 'best_score_3000':
      return stats.score >= 3000 ? 1 : 0;
    default:
      return 0;
  }
}

export interface MatchQuestUpdate {
  nextState: QuestsState;
  newlyCompleted: string[];
  progressedCount: number;
}

export function applyMatchToQuests(state: QuestsState, stats: MatchStats): MatchQuestUpdate {
  const todayKey = getLocalDateKey();
  const base = ensureTodayQuests(state, todayKey);
  const newlyCompleted: string[] = [];
  let progressedCount = 0;

  const dailyQuests = base.dailyQuests.map((q) => {
    if (q.progress >= q.target) return q;
    const delta = getMetricDelta(q.metric, stats);
    if (delta <= 0) return q;
    progressedCount += 1;
    const nextProgress = Math.min(q.target, q.progress + delta);
    if (nextProgress >= q.target && q.progress < q.target) {
      newlyCompleted.push(q.title);
    }
    return { ...q, progress: nextProgress };
  });

  const challenges = base.challenges.map((ch) => {
    if (ch.progress >= ch.target) return ch;
    const delta = getMetricDelta(ch.metric, stats);
    if (delta <= 0) return ch;
    progressedCount += 1;
    const nextProgress = Math.min(ch.target, ch.progress + delta);
    if (nextProgress >= ch.target && ch.progress < ch.target) {
      newlyCompleted.push(ch.title);
    }
    return { ...ch, progress: nextProgress };
  });

  const yesterdayKey = getYesterdayKey(todayKey);
  let nextStreak = base.streakDays;
  if (base.lastActiveDate !== todayKey) {
    nextStreak = base.lastActiveDate === yesterdayKey ? base.streakDays + 1 : 1;
  }

  return {
    nextState: {
      ...base,
      dailyQuests,
      challenges,
      streakDays: nextStreak,
      lastActiveDate: todayKey,
    },
    newlyCompleted,
    progressedCount,
  };
}

export function isDailyBonusReady(state: QuestsState): boolean {
  return (
    !state.dailyBonusClaimed &&
    state.dailyQuests.length > 0 &&
    state.dailyQuests.every((q) => q.claimed)
  );
}

export function countClaimableRewards(state: QuestsState): number {
  const dailyReady = state.dailyQuests.filter((q) => !q.claimed && q.progress >= q.target).length;
  const chReady = state.challenges.filter((c) => !c.claimed && c.progress >= c.target).length;
  const bonusReady = isDailyBonusReady(state) ? 1 : 0;
  return dailyReady + chReady + bonusReady;
}

export function formatRewardShort(reward: QuestReward): string {
  const parts = [`+${reward.credits} Kredi`];
  if (reward.focus) parts.push(`+${reward.focus} Odak`);
  if (reward.eagle) parts.push(`+${reward.eagle} Kartal`);
  return parts.join(' · ');
}

export function formatTimeUntilMidnight(now: Date = new Date()): string {
  const nextMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 0);
  const diffMs = Math.max(0, nextMidnight.getTime() - now.getTime());
  const hours = Math.floor(diffMs / 3_600_000);
  const mins = Math.floor((diffMs % 3_600_000) / 60_000);
  return `${hours} sa ${mins} dk`;
}
