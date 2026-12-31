import { useEffect, useState } from 'react';
import {
  Award,
  Box,
  CheckCircle2,
  Crown,
  Crosshair,
  Eye,
  Feather,
  Flame,
  Images,
  Lock,
  Shield,
  ShieldAlert,
  Sparkles,
  Swords,
  Trophy,
  Volume2,
  X,
  Zap,
} from 'lucide-react';
import { BadgeDef, CareerState, TargetSpecies, WeaponId } from '../types';
import { BADGE_LIST, BADGE_MAP, TIER_STYLES } from '../game/career';
import { SPECIES_MAP, WEAPON_LIST, WEAPON_MAP } from '../game/constants';
import { soundEngine } from '../game/audio';
import {
  CollectionCategory,
  SPECIES_GUIDE_LIST,
  formatLastSeen,
} from '../game/collection';
import { PixelSpeciesIcon, PixelWeaponIcon } from './PixelWeaponIcon';
import { WeaponViewer3D } from './WeaponViewer3D';

interface CareerModalProps {
  careerState: CareerState;
  nickname: string;
  initialTab?: 'badges' | 'collection' | 'weapons3d';
  onEquipTitle: (badgeId: string) => void;
  onClose: () => void;
}

function BadgeIcon({ icon, className }: { icon: BadgeDef['icon']; className?: string }) {
  switch (icon) {
    case 'feather':
      return <Feather className={className} />;
    case 'crosshair':
      return <Crosshair className={className} />;
    case 'eye':
      return <Eye className={className} />;
    case 'crown':
      return <Crown className={className} />;
    case 'shield':
      return <Shield className={className} />;
    case 'flame':
      return <Flame className={className} />;
    case 'zap':
      return <Zap className={className} />;
    case 'trophy':
      return <Trophy className={className} />;
    case 'swords':
      return <Swords className={className} />;
    default:
      return <Award className={className} />;
  }
}

export function CareerModal({
  careerState,
  nickname,
  initialTab = 'badges',
  onEquipTitle,
  onClose,
}: CareerModalProps) {
  const [tab, setTab] = useState<'badges' | 'collection' | 'weapons3d'>(initialTab);
  const [filter, setFilter] = useState<'all' | CollectionCategory>('all');
  const [selectedSpecies, setSelectedSpecies] = useState<TargetSpecies | null>(null);
  const [galleryWeapon, setGalleryWeapon] = useState<WeaponId>('pistol');

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  const { stats, unlockedBadgeIds, equippedTitleId } = careerState;
  const activeBadge = BADGE_MAP[equippedTitleId] || BADGE_LIST[0];
  const avgAccuracy =
    stats.totalShots > 0 ? Math.round((stats.totalHits / stats.totalShots) * 100) : 0;

  const gameSpecies = SPECIES_GUIDE_LIST.filter((g) => g.category !== 'koruma');
  const discoveredCount = gameSpecies.filter((g) => (stats.speciesTotals[g.id] || 0) > 0).length;
  const totalRareHits =
    (stats.speciesTotals.hawk || 0) + (stats.speciesTotals.golden || 0);
  const totalProtectedHits =
    (stats.speciesTotals.endangered_blue || 0) + (stats.speciesTotals.endangered_rose || 0);

  const visibleEntries =
    filter === 'all'
      ? SPECIES_GUIDE_LIST
      : SPECIES_GUIDE_LIST.filter((item) => item.category === filter);

  const spotlightEntry = selectedSpecies
    ? SPECIES_GUIDE_LIST.find((e) => e.id === selectedSpecies) || null
    : null;

  return (
    <div
      className="fixed inset-0 z-40 flex items-end sm:items-center justify-center bg-black/75 p-0 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label="Avcılık Kariyeri, Rozetler ve Koleksiyon Galerisi"
    >
      <div className="app-surface w-full sm:max-w-4xl max-h-[92vh] rounded-t-3xl sm:rounded-2xl flex flex-col">
        <div className="w-10 h-1 bg-white/20 rounded-full mx-auto mt-3 sm:hidden" />

        {/* Header */}
        <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-white flex items-center gap-2 leading-tight">
              {tab === 'collection' ? (
                <Images className="w-6 h-6 text-cyan-300" />
              ) : tab === 'weapons3d' ? (
                <Box className="w-6 h-6 text-amber-400" />
              ) : (
                <Award className="w-6 h-6 text-amber-400" />
              )}
              {tab === 'collection'
                ? 'Avcı Koleksiyon & Galeri'
                : tab === 'weapons3d'
                  ? '3D Silah Galerisi'
                  : 'Kariyer & Rozetler'}
            </h2>
            <p className="text-xs sm:text-sm text-slate-300 mt-0.5">
              <span className="font-semibold text-white">{nickname}</span> ·{' '}
              <span className="text-amber-300 font-semibold">{activeBadge.title}</span> ·{' '}
              <span className="font-mono-num text-emerald-400">
                {unlockedBadgeIds.length}/{BADGE_LIST.length} rozet
              </span>
            </p>
          </div>
          <button
            onClick={onClose}
            className="app-btn min-h-[44px] min-w-[44px] rounded-xl bg-white/10 text-white flex items-center justify-center cursor-pointer"
            aria-label="Kapat"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Main Tabs */}
        <div className="px-4 sm:px-5 pt-3.5 pb-1 grid grid-cols-3 gap-1.5 sm:gap-2">
          <button
            onClick={() => setTab('badges')}
            className={`app-btn min-h-[44px] px-2 rounded-xl text-[11px] sm:text-sm font-bold flex items-center justify-center gap-1.5 cursor-pointer border ${
              tab === 'badges'
                ? 'bg-amber-500 text-slate-950 border-amber-300'
                : 'bg-slate-900/70 text-slate-200 border-white/10'
            }`}
          >
            <Award className="w-4 h-4 shrink-0" />
            <span className="truncate">Rozetler</span>
          </button>
          <button
            onClick={() => setTab('collection')}
            className={`app-btn min-h-[44px] px-2 rounded-xl text-[11px] sm:text-sm font-bold flex items-center justify-center gap-1.5 cursor-pointer border ${
              tab === 'collection'
                ? 'bg-cyan-400 text-slate-950 border-cyan-200'
                : 'bg-slate-900/70 text-slate-200 border-white/10'
            }`}
          >
            <Images className="w-4 h-4 shrink-0" />
            <span className="truncate">Kuş Galerisi</span>
          </button>
          <button
            onClick={() => setTab('weapons3d')}
            className={`app-btn min-h-[44px] px-2 rounded-xl text-[11px] sm:text-sm font-bold flex items-center justify-center gap-1.5 cursor-pointer border ${
              tab === 'weapons3d'
                ? 'bg-orange-400 text-slate-950 border-orange-200'
                : 'bg-slate-900/70 text-slate-200 border-white/10'
            }`}
          >
            <Box className="w-4 h-4 shrink-0" />
            <span className="truncate">Silahlar 3D</span>
          </button>
        </div>

        <div className="p-4 sm:p-5 pb-safe overflow-y-auto app-scroll flex flex-col gap-4">
          {tab === 'weapons3d' ? (
            (() => {
              const activeWeapon = WEAPON_MAP[galleryWeapon];
              return (
                <>
                  <div className="rounded-2xl border border-amber-400/25 bg-slate-950/80 overflow-hidden">
                    <WeaponViewer3D weaponId={galleryWeapon} className="h-[260px] sm:h-[330px]" />
                    <div className="px-4 py-3.5 border-t border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="font-display text-2xl font-bold text-white leading-none">
                            {activeWeapon.name}
                          </h3>
                          <span className="text-[11px] font-mono-num font-bold px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-400/35">
                            {activeWeapon.caliber}
                          </span>
                        </div>
                        <p className="text-xs sm:text-sm text-slate-300 mt-1.5 leading-relaxed">
                          {activeWeapon.description}
                        </p>
                      </div>
                      <button
                        onClick={() => soundEngine.playWeaponShot(activeWeapon.id)}
                        className="app-btn min-h-[42px] px-4 rounded-xl bg-amber-500 text-slate-950 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer shrink-0 whitespace-nowrap"
                      >
                        <Volume2 className="w-4 h-4" />
                        Ateş Sesi
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    {WEAPON_LIST.map((w) => {
                      const active = galleryWeapon === w.id;
                      return (
                        <button
                          key={w.id}
                          onClick={() => setGalleryWeapon(w.id)}
                          className={`app-btn p-2.5 rounded-2xl border flex flex-col items-center gap-1.5 text-center cursor-pointer transition-colors ${
                            active
                              ? 'bg-amber-950/35 border-amber-400/75 ring-1 ring-amber-400/50'
                              : 'app-card hover:border-white/25'
                          }`}
                        >
                          <div className="w-full h-14 flex items-center justify-center rounded-xl bg-slate-950/75 border border-white/5 px-1.5">
                            <PixelWeaponIcon weaponId={w.id} className="w-28 h-11" />
                          </div>
                          <div className="text-xs font-bold text-white leading-tight truncate w-full">
                            {w.shortName}
                          </div>
                          <div className="text-[10px] font-mono-num text-amber-300/90 leading-none">
                            {w.caliber}
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    <div className="p-3 rounded-xl app-card">
                      <div className="text-[11px] text-slate-400">Şarjör</div>
                      <div className="font-mono-num text-lg font-bold text-white">
                        {activeWeapon.magSize} mermi
                      </div>
                    </div>
                    <div className="p-3 rounded-xl app-card">
                      <div className="text-[11px] text-slate-400">İsabet Alanı</div>
                      <div className="font-mono-num text-lg font-bold text-amber-300">
                        {activeWeapon.hitRadiusPx} px
                      </div>
                    </div>
                    <div className="p-3 rounded-xl app-card">
                      <div className="text-[11px] text-slate-400">Dolum Süresi</div>
                      <div className="font-mono-num text-lg font-bold text-sky-300">
                        {(activeWeapon.reloadMs / 1000).toFixed(1)} sn
                      </div>
                    </div>
                    <div className="p-3 rounded-xl app-card">
                      <div className="text-[11px] text-slate-400">Özellik</div>
                      <div className="font-mono-num text-lg font-bold text-emerald-400">
                        {activeWeapon.pelletCount && activeWeapon.pelletCount > 1
                          ? `×${activeWeapon.pelletCount} saçma`
                          : activeWeapon.highAltitudeBonus > 1
                            ? `×${activeWeapon.highAltitudeBonus} yüksek`
                            : `Çoklu ${activeWeapon.multiHit}`}
                      </div>
                    </div>
                  </div>
                </>
              );
            })()
          ) : tab === 'badges' ? (
            <>
              {/* Lifetime Career Stats */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <div className="p-3 rounded-xl app-card">
                  <div className="text-[11px] text-slate-400">Toplam Av</div>
                  <div className="font-mono-num text-xl font-bold text-white">
                    {stats.totalMatches}
                  </div>
                </div>
                <div className="p-3 rounded-xl app-card">
                  <div className="text-[11px] text-slate-400">Vurulan Kuş</div>
                  <div className="font-mono-num text-xl font-bold text-emerald-400">
                    {stats.totalBirds}
                  </div>
                </div>
                <div className="p-3 rounded-xl app-card">
                  <div className="text-[11px] text-slate-400">En Yüksek Skor</div>
                  <div className="font-mono-num text-xl font-bold text-amber-400">
                    {stats.bestScore}
                  </div>
                </div>
                <div className="p-3 rounded-xl app-card">
                  <div className="text-[11px] text-slate-400">Ort. İsabet</div>
                  <div className="font-mono-num text-xl font-bold text-sky-400">
                    %{avgAccuracy}
                  </div>
                </div>
              </div>

              {/* Badges & Titles Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {BADGE_LIST.map((badge) => {
                  const unlocked = unlockedBadgeIds.includes(badge.id);
                  const equipped = equippedTitleId === badge.id && unlocked;
                  const currentVal = Math.min(badge.target, badge.getValue(stats));
                  const pct = Math.min(100, Math.round((currentVal / badge.target) * 100));
                  const tier = TIER_STYLES[badge.tier];

                  return (
                    <div
                      key={badge.id}
                      className={`p-4 rounded-2xl app-card flex flex-col justify-between gap-3 ${
                        equipped
                          ? 'border-amber-400/75 bg-amber-950/25'
                          : unlocked
                            ? 'border-emerald-400/40'
                            : 'opacity-80'
                      }`}
                    >
                      <div className="flex items-start gap-3">
                        <div
                          className={`w-11 h-11 rounded-xl border flex items-center justify-center shrink-0 ${
                            unlocked
                              ? tier.badgeClass
                              : 'bg-slate-900/80 border-white/10 text-slate-500'
                          }`}
                        >
                          {unlocked ? (
                            <BadgeIcon icon={badge.icon} className="w-5 h-5" />
                          ) : (
                            <Lock className="w-5 h-5" />
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <h3 className="font-display text-lg font-bold text-white leading-tight">
                              {badge.title}
                            </h3>
                            <span
                              className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${tier.badgeClass}`}
                            >
                              {tier.label}
                            </span>
                          </div>
                          <div className="text-[11px] font-medium text-slate-400 mt-0.5">
                            Rozet: {badge.badgeName}
                          </div>
                          <p className="text-xs text-slate-300 mt-1 leading-snug">
                            {badge.description}
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-col gap-2">
                        <div className="w-full h-2 rounded-full bg-slate-950/80 overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all duration-300 ${
                              unlocked ? 'bg-emerald-400' : tier.barClass
                            }`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>

                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono-num text-[11px] text-slate-300">
                            {currentVal}/{badge.target}
                          </span>

                          {equipped ? (
                            <span className="inline-flex items-center gap-1 text-xs font-bold text-amber-300">
                              <CheckCircle2 className="w-4 h-4" />
                              Aktif Unvan
                            </span>
                          ) : unlocked ? (
                            <button
                              onClick={() => onEquipTitle(badge.id)}
                              className="app-btn min-h-[36px] px-3 rounded-xl bg-amber-500 text-slate-950 text-xs font-bold cursor-pointer whitespace-nowrap"
                            >
                              Unvanı Kullan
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
            </>
          ) : (
            <>
              {/* Collection Summary KPIs */}
              <div className="grid grid-cols-3 gap-2.5">
                <div className="p-3 rounded-xl app-card">
                  <div className="text-[11px] text-slate-400">Keşfedilen Tür</div>
                  <div className="font-mono-num text-xl font-bold text-emerald-400">
                    {discoveredCount}/{gameSpecies.length}
                  </div>
                </div>
                <div className="p-3 rounded-xl app-card">
                  <div className="text-[11px] text-slate-400 flex items-center gap-1">
                    <Sparkles className="w-3.5 h-3.5 text-yellow-300" />
                    Nadir Av
                  </div>
                  <div className="font-mono-num text-xl font-bold text-yellow-300">
                    {totalRareHits}
                  </div>
                </div>
                <div className="p-3 rounded-xl app-card">
                  <div className="text-[11px] text-slate-400 flex items-center gap-1">
                    <ShieldAlert className="w-3.5 h-3.5 text-cyan-300" />
                    Koruma İhlali
                  </div>
                  <div
                    className={`font-mono-num text-xl font-bold ${
                      totalProtectedHits > 0 ? 'text-red-400' : 'text-emerald-400'
                    }`}
                  >
                    {totalProtectedHits}
                  </div>
                </div>
              </div>

              {/* Filter Chips */}
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    { id: 'all', label: 'Tümü (6)' },
                    { id: 'nadir', label: 'Nadir Kuşlar' },
                    { id: 'koruma', label: 'Koruma Altında' },
                    { id: 'av', label: 'Av Kuşları' },
                  ] as const
                ).map((chip) => (
                  <button
                    key={chip.id}
                    onClick={() => {
                      setFilter(chip.id);
                      setSelectedSpecies(null);
                    }}
                    className={`app-btn min-h-[38px] px-3.5 rounded-xl text-xs font-bold cursor-pointer border whitespace-nowrap ${
                      filter === chip.id
                        ? 'bg-amber-500 text-slate-950 border-amber-300'
                        : 'bg-slate-900/70 text-slate-200 border-white/10'
                    }`}
                  >
                    {chip.label}
                  </button>
                ))}
              </div>

              {/* Expanded Specimen Spotlight */}
              {spotlightEntry && (() => {
                const sp = SPECIES_MAP[spotlightEntry.id];
                const total = stats.speciesTotals[spotlightEntry.id] || 0;
                const best = stats.speciesBestMatch[spotlightEntry.id] || 0;
                const last = stats.speciesLastAt[spotlightEntry.id];
                return (
                  <div
                    className={`p-4 sm:p-5 rounded-2xl border flex flex-col sm:flex-row items-center gap-4 ${spotlightEntry.frameClass}`}
                  >
                    <div
                      className={`relative w-full sm:w-48 h-36 rounded-xl bg-slate-950/65 flex items-center justify-center shrink-0 overflow-hidden ${spotlightEntry.glowStyle}`}
                    >
                      <PixelSpeciesIcon
                        species={spotlightEntry.id}
                        alt={sp.name}
                        className="w-40 h-28 drop-shadow-[0_8px_18px_rgba(0,0,0,0.65)]"
                      />
                    </div>
                    <div className="flex-1 min-w-0 w-full">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="font-display text-2xl font-bold text-white leading-none">
                            {sp.name}
                          </h3>
                          <span
                            className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full border ${spotlightEntry.badgeClass}`}
                          >
                            {spotlightEntry.rarityLabel}
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            onClick={() => soundEngine.playBirdCall(spotlightEntry.id, 0, 1)}
                            className="app-btn min-h-[34px] px-2.5 rounded-xl bg-white/10 text-amber-300 text-xs font-semibold flex items-center gap-1 cursor-pointer"
                            title="Kuşun sesini dinle"
                          >
                            <Volume2 className="w-3.5 h-3.5" />
                            <span>Ses</span>
                          </button>
                          <button
                            onClick={() => setSelectedSpecies(null)}
                            className="text-xs text-slate-300 hover:text-white cursor-pointer px-2 py-1"
                          >
                            Gizle
                          </button>
                        </div>
                      </div>
                      <p className="text-xs text-amber-300 font-medium mt-1">
                        Yaşam Alanı: {spotlightEntry.habitat}
                      </p>
                      <p className="text-xs sm:text-sm text-slate-200 mt-1.5 leading-relaxed">
                        {spotlightEntry.flightNote}
                      </p>
                      <div className="grid grid-cols-3 gap-2 mt-3">
                        <div className="px-2.5 py-2 rounded-xl bg-slate-950/60">
                          <div className="text-[10px] text-slate-400">
                            {sp.isProtected ? 'İhlal Sayısı' : 'Toplam Av'}
                          </div>
                          <div
                            className={`font-mono-num text-base font-bold ${
                              sp.isProtected && total > 0 ? 'text-red-400' : 'text-emerald-400'
                            }`}
                          >
                            {total}
                          </div>
                        </div>
                        <div className="px-2.5 py-2 rounded-xl bg-slate-950/60">
                          <div className="text-[10px] text-slate-400">Maç Rekoru</div>
                          <div className="font-mono-num text-base font-bold text-white">
                            {best}
                          </div>
                        </div>
                        <div className="px-2.5 py-2 rounded-xl bg-slate-950/60">
                          <div className="text-[10px] text-slate-400">Puan</div>
                          <div
                            className={`font-mono-num text-base font-bold ${
                              sp.isProtected ? 'text-red-400' : 'text-amber-300'
                            }`}
                          >
                            {sp.points > 0 ? `+${sp.points}` : sp.points}
                          </div>
                        </div>
                      </div>
                      <div className="text-[11px] text-slate-400 mt-2">
                        Son Kayıt: {formatLastSeen(last)}
                      </div>
                    </div>
                  </div>
                );
              })()}

              {/* Specimen Cards Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {visibleEntries.map((entry) => {
                  const sp = SPECIES_MAP[entry.id];
                  const total = stats.speciesTotals[entry.id] || 0;
                  const best = stats.speciesBestMatch[entry.id] || 0;
                  const isProtected = Boolean(sp.isProtected);
                  const discovered = total > 0 || isProtected;
                  const isSelected = selectedSpecies === entry.id;

                  return (
                    <button
                      key={entry.id}
                      onClick={() =>
                        setSelectedSpecies((prev) => (prev === entry.id ? null : entry.id))
                      }
                      className={`app-btn text-left p-3.5 rounded-2xl border flex gap-3 items-center cursor-pointer transition-colors ${
                        entry.frameClass
                      } ${isSelected ? 'ring-2 ring-amber-400/80' : ''}`}
                    >
                      <div
                        className={`relative w-24 h-20 rounded-xl bg-slate-950/65 flex items-center justify-center shrink-0 overflow-hidden ${entry.glowStyle}`}
                      >
                        <PixelSpeciesIcon
                          species={entry.id}
                          alt={sp.name}
                          className={`w-20 h-16 transition-opacity ${
                            discovered ? 'opacity-100' : 'opacity-35 grayscale'
                          }`}
                        />
                        {isProtected && (
                          <span className="absolute bottom-1 left-1 px-1.5 py-0.5 rounded bg-red-600/90 text-[9px] font-bold text-white leading-none">
                            VURMA
                          </span>
                        )}
                      </div>

                      <div className="flex-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <h3 className="font-display text-lg font-bold text-white leading-none">
                            {sp.name}
                          </h3>
                          <span
                            className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${entry.badgeClass}`}
                          >
                            {entry.rarityLabel}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-300 mt-1 line-clamp-1">
                          {entry.habitat}
                        </p>

                        <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs font-mono-num mt-2">
                          <span
                            className={
                              isProtected && total > 0
                                ? 'text-red-400 font-bold'
                                : total > 0
                                  ? 'text-emerald-400 font-bold'
                                  : 'text-slate-400'
                            }
                          >
                            {isProtected ? `İhlal: ${total}` : `Vurulan: ${total}`}
                          </span>
                          <span className="text-slate-300">Rekor: {best}</span>
                          <span className={isProtected ? 'text-red-300' : 'text-amber-300'}>
                            {sp.points > 0 ? `+${sp.points}` : sp.points}
                          </span>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
