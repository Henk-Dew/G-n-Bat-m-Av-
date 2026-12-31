import { useState } from 'react';
import { Trophy, RotateCcw, ShoppingBag, Upload, Check, LogIn, Target, Award } from 'lucide-react';
import { User } from 'firebase/auth';
import { BadgeDef, MatchStats, RoomPlayerState, TargetSpecies, WeaponId } from '../types';
import { SPECIES_LIST, WEAPON_LIST, WEAPON_MAP } from '../game/constants';
import { PixelSpeciesIcon } from './PixelWeaponIcon';

interface SummaryModalProps {
  stats: MatchStats;
  creditsTotal: number;
  user: User | null;
  nickname: string;
  onNicknameChange: (name: string) => void;
  opponent: RoomPlayerState | null;
  selfPlayerId: string | null;
  winnerId: string | 'draw' | null;
  playerTitle: string;
  completedQuestTitles: string[];
  unlockedBadges: BadgeDef[];
  claimableRewardCount: number;
  onSaveScore: () => Promise<void>;
  onSignIn: () => Promise<void>;
  onPlayAgain: () => void;
  onOpenShop: () => void;
  onOpenQuests: () => void;
  onOpenCareer: () => void;
  onOpenCollection: () => void;
  onOpenLeaderboard: () => void;
  onReturnTitle: () => void;
}

export function SummaryModal({
  stats,
  creditsTotal,
  user,
  nickname,
  onNicknameChange,
  opponent,
  selfPlayerId,
  winnerId,
  playerTitle,
  completedQuestTitles,
  unlockedBadges,
  claimableRewardCount,
  onSaveScore,
  onSignIn,
  onPlayAgain,
  onOpenShop,
  onOpenQuests,
  onOpenCareer,
  onOpenCollection,
  onOpenLeaderboard,
  onReturnTitle,
}: SummaryModalProps) {
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const isVersus = stats.mode === 'versus' && opponent;
  const didWin =
    isVersus && winnerId !== null && winnerId !== 'draw' && winnerId === selfPlayerId;
  const isDraw = isVersus && winnerId === 'draw';

  const handleSubmit = async () => {
    setSaveError(null);
    setSaving(true);
    try {
      await onSaveScore();
      setSaved(true);
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Skor kaydedilemedi.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-end sm:items-center justify-center bg-black/75 p-0 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label="Maç Sonu İstatistikleri"
    >
      <div className="app-surface w-full sm:max-w-4xl max-h-[92vh] rounded-t-3xl sm:rounded-2xl flex flex-col">
        <div className="w-10 h-1 bg-white/20 rounded-full mx-auto mt-3 sm:hidden" />
        <div className="px-5 py-4 border-b border-white/10 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-white flex items-center gap-2 leading-tight">
              <Trophy className="w-6 h-6 text-amber-400" />
              {isVersus
                ? didWin
                  ? 'Kazandın!'
                  : isDraw
                    ? 'Berabere!'
                    : 'Maç Bitti'
                : 'Av Tamamlandı'}
            </h2>
            <p className="text-xs sm:text-sm text-slate-300 mt-0.5">
              <span className="text-amber-300 font-semibold">{playerTitle}</span> ·{' '}
              {stats.mode === 'versus' ? '2 Kişilik Karşılaşma' : 'Tek Kişilik Av'} ·{' '}
              {stats.durationSec} sn · Kredi:{' '}
              <span className="font-mono-num text-amber-400 font-bold">{creditsTotal}</span>
            </p>
          </div>

          <div className="text-right">
            <div className="text-[11px] text-slate-400">Toplam Puan</div>
            <div className="font-display text-3xl sm:text-4xl font-extrabold text-emerald-400 font-mono-num leading-none">
              {stats.score}
            </div>
          </div>
        </div>

        <div className="p-4 sm:p-5 overflow-y-auto app-scroll flex flex-col gap-4">
          {isVersus && opponent && (
            <div className="grid grid-cols-2 gap-3 p-3.5 rounded-2xl bg-slate-900/70 border border-white/10">
              <div>
                <div className="text-xs font-semibold text-emerald-400">Sen · {nickname}</div>
                <div className="font-display text-3xl font-bold text-white font-mono-num">
                  {stats.score}
                </div>
                <div className="text-xs text-slate-300 font-mono-num">
                  İsabet %{stats.accuracy} · Kuş {stats.birdsHit}
                </div>
              </div>
              <div className="text-right border-l border-white/10 pl-3">
                <div className="text-xs font-semibold text-orange-400">
                  Rakip · {opponent.name}
                </div>
                <div className="font-display text-3xl font-bold text-white font-mono-num">
                  {opponent.finishedStats?.score ?? opponent.score}
                </div>
                <div className="text-xs text-slate-300 font-mono-num">
                  İsabet %{opponent.finishedStats?.accuracy ?? opponent.accuracy} · Kuş{' '}
                  {opponent.finishedStats?.birdsHit ?? opponent.hits}
                </div>
              </div>
            </div>
          )}

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
            <div className="p-3 rounded-xl app-card">
              <div className="text-[11px] text-slate-400">Kazanılan Kredi</div>
              <div className="font-mono-num text-xl font-bold text-amber-400">
                +{stats.creditsEarned}
              </div>
            </div>
            <div className="p-3 rounded-xl app-card">
              <div className="text-[11px] text-slate-400">İsabet Oranı</div>
              <div className="font-mono-num text-xl font-bold text-emerald-400">
                %{stats.accuracy}
              </div>
            </div>
            <div className="p-3 rounded-xl app-card">
              <div className="text-[11px] text-slate-400">Atış / İsabet</div>
              <div className="font-mono-num text-xl font-bold text-white">
                {stats.shots}/{stats.hits}
              </div>
            </div>
            <div className="p-3 rounded-xl app-card">
              <div className="text-[11px] text-slate-400">En İyi Kombo</div>
              <div className="font-mono-num text-xl font-bold text-orange-400">
                {stats.maxCombo}
              </div>
            </div>
            <div className="p-3 rounded-xl app-card col-span-2 sm:col-span-1">
              <div className="text-[11px] text-slate-400">Koruma Cezası</div>
              <div
                className={`font-mono-num text-xl font-bold ${
                  stats.penalties > 0 ? 'text-red-400' : 'text-emerald-400'
                }`}
              >
                {stats.penalties}
              </div>
            </div>
          </div>

          {unlockedBadges.length > 0 && (
            <div className="p-3.5 rounded-2xl bg-fuchsia-950/35 border border-fuchsia-400/50 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-start gap-2.5 min-w-0">
                <Award className="w-5 h-5 text-fuchsia-300 shrink-0 mt-0.5" />
                <div className="min-w-0">
                  <div className="text-xs sm:text-sm font-bold text-fuchsia-200">
                    {unlockedBadges.length} yeni rozet / unvan açıldı!
                  </div>
                  <div className="text-xs text-slate-100 truncate mt-0.5">
                    {unlockedBadges.map((b) => b.title).join(' · ')}
                  </div>
                </div>
              </div>
              <button
                onClick={onOpenCareer}
                className="app-btn min-h-[42px] px-4 rounded-xl bg-fuchsia-400 text-slate-950 text-xs font-bold cursor-pointer whitespace-nowrap"
              >
                Kariyer
              </button>
            </div>
          )}

          {(completedQuestTitles.length > 0 || claimableRewardCount > 0) && (
            <div className="p-3.5 rounded-2xl bg-amber-950/40 border border-amber-400/45 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-start gap-2.5 min-w-0">
                <Target className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
                <div className="min-w-0">
                  <div className="text-xs sm:text-sm font-bold text-amber-200">
                    {completedQuestTitles.length > 0
                      ? `${completedQuestTitles.length} yeni görev/meydan okuma tamamlandı!`
                      : `${claimableRewardCount} alınabilir ödülün var!`}
                  </div>
                  {completedQuestTitles.length > 0 && (
                    <div className="text-xs text-slate-200 truncate mt-0.5">
                      {completedQuestTitles.join(' · ')}
                    </div>
                  )}
                </div>
              </div>
              <button
                onClick={onOpenQuests}
                className="app-btn min-h-[42px] px-4 rounded-xl bg-amber-500 text-slate-950 text-xs font-bold cursor-pointer whitespace-nowrap"
              >
                Ödülleri Gör
              </button>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="p-4 rounded-2xl app-card">
              <div className="flex items-center justify-between gap-2 mb-2.5">
                <h3 className="font-display text-lg font-bold text-amber-300">
                  Tür Bazlı Döküm
                </h3>
                <button
                  onClick={onOpenCollection}
                  className="app-btn min-h-[34px] px-2.5 rounded-lg bg-cyan-500/15 border border-cyan-400/35 text-cyan-200 text-[11px] font-semibold cursor-pointer whitespace-nowrap"
                >
                  Galeri
                </button>
              </div>
              <div className="grid grid-cols-2 gap-2">
                {SPECIES_LIST.map((sp) => {
                  const count = stats.speciesCounts[sp.id as TargetSpecies] || 0;
                  return (
                    <div
                      key={sp.id}
                      className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl bg-slate-950/60"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <PixelSpeciesIcon
                          species={sp.id}
                          alt={sp.name}
                          className="w-9 h-7 shrink-0"
                        />
                        <span className="text-xs font-medium text-slate-100 truncate">
                          {sp.name}
                        </span>
                      </div>
                      <span
                        className={`font-mono-num font-bold text-sm ${
                          sp.isProtected && count > 0
                            ? 'text-red-400'
                            : count > 0
                              ? 'text-emerald-400'
                              : 'text-slate-500'
                        }`}
                      >
                        {count}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="p-4 rounded-2xl app-card">
              <h3 className="font-display text-lg font-bold text-amber-300 mb-2.5">
                Silah Performansı · Ana Silah: {WEAPON_MAP[stats.topWeapon].shortName}
              </h3>
              <table className="w-full text-left border-collapse text-xs sm:text-sm">
                <thead>
                  <tr className="border-b border-white/10 text-[11px] font-semibold text-slate-400">
                    <th className="py-1.5">Silah</th>
                    <th className="py-1.5 text-right">Atış</th>
                    <th className="py-1.5 text-right">İsabet</th>
                    <th className="py-1.5 text-right">Puan</th>
                  </tr>
                </thead>
                <tbody>
                  {WEAPON_LIST.map((w) => {
                    const ws = stats.weaponStats[w.id as WeaponId];
                    return (
                      <tr key={w.id} className="border-b border-white/5">
                        <td className="py-2 text-slate-100">{w.shortName}</td>
                        <td className="py-2 text-right font-mono-num text-slate-300">
                          {ws.shots}
                        </td>
                        <td className="py-2 text-right font-mono-num text-slate-300">
                          {ws.hits}
                        </td>
                        <td
                          className={`py-2 text-right font-mono-num font-bold ${
                            ws.points < 0
                              ? 'text-red-400'
                              : ws.points > 0
                                ? 'text-emerald-400'
                                : 'text-slate-500'
                          }`}
                        >
                          {ws.points}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          <div className="p-3.5 rounded-2xl bg-emerald-950/35 border border-emerald-400/40 flex flex-wrap items-center justify-between gap-3">
            {user ? (
              <>
                <input
                  type="text"
                  maxLength={24}
                  value={nickname}
                  onChange={(e) => onNicknameChange(e.target.value)}
                  placeholder="Liderlik adı"
                  className="flex-1 min-w-[180px] min-h-[44px] px-3 rounded-xl bg-slate-950/80 border border-white/15 text-sm text-white"
                  disabled={saved}
                />
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => void handleSubmit()}
                    disabled={saving || saved}
                    className="app-btn min-h-[44px] rounded-xl bg-emerald-500 text-slate-950 px-4 text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                  >
                    {saved ? <Check className="w-4 h-4" /> : <Upload className="w-4 h-4" />}
                    {saved ? 'Kaydedildi' : saving ? 'Kaydediliyor...' : 'Skoru Kaydet'}
                  </button>
                  <button
                    onClick={onOpenLeaderboard}
                    className="app-btn min-h-[44px] rounded-xl bg-white/10 text-amber-300 px-3.5 text-xs font-semibold cursor-pointer whitespace-nowrap"
                  >
                    Tablo
                  </button>
                </div>
              </>
            ) : (
              <>
                <div className="text-xs sm:text-sm text-slate-200">
                  Skorunu çevrimiçi liderlik tablosuna kaydetmek için giriş yap.
                </div>
                <button
                  onClick={() => void onSignIn()}
                  className="app-btn min-h-[44px] rounded-xl bg-emerald-500 text-slate-950 px-4 text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <LogIn className="w-4 h-4" />
                  Google ile Giriş
                </button>
              </>
            )}
            {saveError && <div className="w-full text-xs text-red-300">{saveError}</div>}
          </div>
        </div>

        <div className="px-5 py-3.5 pb-safe border-t border-white/10 flex flex-wrap items-center justify-between gap-2.5">
          <button
            onClick={onReturnTitle}
            className="app-btn min-h-[46px] rounded-xl bg-white/10 text-slate-100 px-4 text-xs font-semibold cursor-pointer whitespace-nowrap"
          >
            Ana Menü
          </button>
          <div className="flex items-center gap-2">
            <button
              onClick={onOpenShop}
              className="app-btn min-h-[46px] rounded-xl bg-amber-500 text-slate-950 px-4 text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <ShoppingBag className="w-4 h-4" />
              Silah Dükkanı
            </button>
            <button
              onClick={onPlayAgain}
              className="app-btn min-h-[46px] rounded-xl bg-orange-500 text-slate-950 px-5 text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="w-4 h-4" />
              {isVersus ? 'Rövanş İste' : 'Tekrar Oyna'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
