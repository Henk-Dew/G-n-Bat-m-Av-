import { useState } from 'react';
import {
  Award,
  CheckCircle2,
  Clock,
  Crosshair,
  Eye,
  Flame,
  Gift,
  Target,
  X,
} from 'lucide-react';
import { QuestDifficulty, QuestsState } from '../types';
import {
  DAILY_BONUS_REWARD,
  formatRewardShort,
  formatTimeUntilMidnight,
  isDailyBonusReady,
} from '../game/quests';

interface QuestsModalProps {
  questsState: QuestsState;
  credits: number;
  onClaimDaily: (questId: string) => void;
  onClaimDailyBonus: () => void;
  onClaimChallenge: (challengeId: string) => void;
  onClose: () => void;
}

const DIFFICULTY_STYLES: Record<QuestDifficulty, { label: string; className: string }> = {
  kolay: {
    label: 'Kolay',
    className: 'bg-emerald-500/20 text-emerald-300 border-emerald-400/35',
  },
  orta: {
    label: 'Orta',
    className: 'bg-amber-500/20 text-amber-300 border-amber-400/35',
  },
  zor: {
    label: 'Zor',
    className: 'bg-orange-500/20 text-orange-300 border-orange-400/35',
  },
};

export function QuestsModal({
  questsState,
  credits,
  onClaimDaily,
  onClaimDailyBonus,
  onClaimChallenge,
  onClose,
}: QuestsModalProps) {
  const [tab, setTab] = useState<'daily' | 'challenges'>('daily');

  const dailyClaimedCount = questsState.dailyQuests.filter((q) => q.claimed).length;
  const dailyReadyCount =
    questsState.dailyQuests.filter((q) => !q.claimed && q.progress >= q.target).length +
    (isDailyBonusReady(questsState) ? 1 : 0);
  const challengeReadyCount = questsState.challenges.filter(
    (c) => !c.claimed && c.progress >= c.target
  ).length;
  const bonusReady = isDailyBonusReady(questsState);
  const resetText = formatTimeUntilMidnight();

  return (
    <div
      className="fixed inset-0 z-40 flex items-end sm:items-center justify-center bg-black/75 p-0 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label="Günlük Görevler ve Meydan Okumalar"
    >
      <div className="app-surface w-full sm:max-w-3xl max-h-[90vh] rounded-t-3xl sm:rounded-2xl flex flex-col">
        <div className="w-10 h-1 bg-white/20 rounded-full mx-auto mt-3 sm:hidden" />

        {/* Header */}
        <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-white flex items-center gap-2 leading-tight">
              <Target className="w-6 h-6 text-amber-400" />
              Görevler &amp; Meydan Okumalar
            </h2>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs sm:text-sm text-slate-300 mt-0.5">
              <span>
                Kredi: <span className="font-mono-num text-amber-400 font-bold">{credits}</span>
              </span>
              <span className="inline-flex items-center gap-1 text-orange-300 font-semibold">
                <Flame className="w-3.5 h-3.5" />
                {questsState.streakDays} gün seri
              </span>
              <span className="inline-flex items-center gap-1 text-slate-400">
                <Clock className="w-3.5 h-3.5" />
                Yenileme: {resetText}
              </span>
            </div>
          </div>
          <button
            onClick={onClose}
            className="app-btn min-h-[44px] min-w-[44px] rounded-xl bg-white/10 text-white flex items-center justify-center cursor-pointer"
            aria-label="Kapat"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tabs */}
        <div className="px-5 pt-3.5 pb-1 grid grid-cols-2 gap-2">
          <button
            onClick={() => setTab('daily')}
            className={`app-btn min-h-[44px] rounded-xl text-xs sm:text-sm font-bold flex items-center justify-center gap-2 cursor-pointer border ${
              tab === 'daily'
                ? 'bg-amber-500 text-slate-950 border-amber-300'
                : 'bg-slate-900/70 text-slate-200 border-white/10'
            }`}
          >
            <span>Günlük Görevler</span>
            {dailyReadyCount > 0 && (
              <span className="min-w-[20px] h-5 px-1.5 rounded-full bg-emerald-500 text-slate-950 text-[11px] font-mono-num font-bold flex items-center justify-center">
                {dailyReadyCount}
              </span>
            )}
          </button>
          <button
            onClick={() => setTab('challenges')}
            className={`app-btn min-h-[44px] rounded-xl text-xs sm:text-sm font-bold flex items-center justify-center gap-2 cursor-pointer border ${
              tab === 'challenges'
                ? 'bg-amber-500 text-slate-950 border-amber-300'
                : 'bg-slate-900/70 text-slate-200 border-white/10'
            }`}
          >
            <span>Meydan Okumalar</span>
            {challengeReadyCount > 0 && (
              <span className="min-w-[20px] h-5 px-1.5 rounded-full bg-emerald-500 text-slate-950 text-[11px] font-mono-num font-bold flex items-center justify-center">
                {challengeReadyCount}
              </span>
            )}
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="p-4 sm:p-5 pb-safe overflow-y-auto app-scroll flex flex-col gap-3">
          {tab === 'daily' ? (
            <>
              {/* Daily Bonus Chest */}
              <div
                className={`p-4 rounded-2xl border flex flex-wrap items-center justify-between gap-3 ${
                  bonusReady
                    ? 'bg-emerald-950/50 border-emerald-400/60'
                    : questsState.dailyBonusClaimed
                      ? 'bg-slate-900/50 border-white/10 opacity-75'
                      : 'bg-amber-950/30 border-amber-400/35'
                }`}
              >
                <div className="flex items-center gap-3">
                  <div
                    className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${
                      bonusReady
                        ? 'bg-emerald-500 text-slate-950'
                        : 'bg-amber-500/20 text-amber-300'
                    }`}
                  >
                    <Gift className="w-6 h-6" />
                  </div>
                  <div>
                    <div className="font-display text-lg font-bold text-white leading-tight">
                      Günlük Seri Sandığı ({dailyClaimedCount}/3)
                    </div>
                    <div className="text-xs text-amber-300 font-mono-num mt-0.5">
                      {formatRewardShort(DAILY_BONUS_REWARD)}
                    </div>
                  </div>
                </div>

                {questsState.dailyBonusClaimed ? (
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-400">
                    <CheckCircle2 className="w-4 h-4" />
                    Alındı
                  </span>
                ) : bonusReady ? (
                  <button
                    onClick={onClaimDailyBonus}
                    className="app-btn min-h-[44px] px-4 rounded-xl bg-emerald-500 text-slate-950 text-xs font-bold cursor-pointer whitespace-nowrap"
                  >
                    Sandığı Aç
                  </button>
                ) : (
                  <span className="text-xs text-slate-400 font-medium">
                    3 günlük görevi tamamla
                  </span>
                )}
              </div>

              {/* 3 Daily Quests */}
              {questsState.dailyQuests.map((quest) => {
                const done = quest.progress >= quest.target;
                const pct = Math.min(100, Math.round((quest.progress / quest.target) * 100));
                const diff = DIFFICULTY_STYLES[quest.difficulty];
                return (
                  <div
                    key={quest.id}
                    className={`p-4 rounded-2xl app-card flex flex-col gap-3 ${
                      done && !quest.claimed ? 'border-emerald-400/60 bg-emerald-950/20' : ''
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-display text-xl font-bold text-white leading-none">
                            {quest.title}
                          </span>
                          <span
                            className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${diff.className}`}
                          >
                            {diff.label}
                          </span>
                        </div>
                        <p className="text-xs sm:text-sm text-slate-300 mt-1">
                          {quest.description}
                        </p>
                      </div>

                      {quest.claimed ? (
                        <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-400 shrink-0 mt-1">
                          <CheckCircle2 className="w-4 h-4" />
                          Alındı
                        </span>
                      ) : done ? (
                        <button
                          onClick={() => onClaimDaily(quest.id)}
                          className="app-btn min-h-[44px] px-4 rounded-xl bg-emerald-500 text-slate-950 text-xs font-bold cursor-pointer whitespace-nowrap shrink-0"
                        >
                          Ödülü Al
                        </button>
                      ) : (
                        <span className="font-mono-num text-xs font-bold text-slate-200 shrink-0 mt-1">
                          {quest.progress}/{quest.target}
                        </span>
                      )}
                    </div>

                    <div className="w-full h-2.5 rounded-full bg-slate-950/80 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${
                          done ? 'bg-emerald-400' : 'bg-amber-400'
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div className="flex items-center gap-2.5 text-amber-300 font-mono-num font-semibold">
                        <span>+{quest.reward.credits} Kredi</span>
                        {quest.reward.focus ? (
                          <span className="inline-flex items-center gap-1 text-sky-300">
                            <Crosshair className="w-3.5 h-3.5" />+{quest.reward.focus} Odak
                          </span>
                        ) : null}
                        {quest.reward.eagle ? (
                          <span className="inline-flex items-center gap-1 text-amber-300">
                            <Eye className="w-3.5 h-3.5" />+{quest.reward.eagle} Kartal
                          </span>
                        ) : null}
                      </div>
                      <span className="font-mono-num text-slate-400">%{pct}</span>
                    </div>
                  </div>
                );
              })}
            </>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {questsState.challenges.map((ch) => {
                const done = ch.progress >= ch.target;
                const pct = Math.min(100, Math.round((ch.progress / ch.target) * 100));
                return (
                  <div
                    key={ch.id}
                    className={`p-4 rounded-2xl app-card flex flex-col justify-between gap-3 ${
                      done && !ch.claimed ? 'border-emerald-400/60 bg-emerald-950/20' : ''
                    }`}
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <Award
                            className={`w-5 h-5 shrink-0 ${
                              done ? 'text-emerald-400' : 'text-amber-400'
                            }`}
                          />
                          <h3 className="font-display text-lg font-bold text-white leading-tight">
                            {ch.title}
                          </h3>
                        </div>
                        <span className="font-mono-num text-xs text-slate-300 shrink-0">
                          {ch.progress}/{ch.target}
                        </span>
                      </div>
                      <p className="text-xs text-slate-300 mt-1.5 leading-relaxed">
                        {ch.description}
                      </p>
                    </div>

                    <div className="flex flex-col gap-2.5">
                      <div className="w-full h-2 rounded-full bg-slate-950/80 overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-300 ${
                            done ? 'bg-emerald-400' : 'bg-orange-400'
                          }`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>

                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-mono-num font-semibold text-amber-300 leading-tight">
                          {formatRewardShort(ch.reward)}
                        </span>
                        {ch.claimed ? (
                          <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-400 shrink-0">
                            <CheckCircle2 className="w-4 h-4" />
                            Alındı
                          </span>
                        ) : done ? (
                          <button
                            onClick={() => onClaimChallenge(ch.id)}
                            className="app-btn min-h-[38px] px-3.5 rounded-xl bg-emerald-500 text-slate-950 text-xs font-bold cursor-pointer whitespace-nowrap shrink-0"
                          >
                            Ödülü Al
                          </button>
                        ) : (
                          <span className="text-[11px] text-slate-400 font-mono-num">%{pct}</span>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
