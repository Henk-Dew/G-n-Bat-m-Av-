import { useRef, useState } from 'react';
import { Volume2, X, Check, Crosshair, Eye, Box } from 'lucide-react';
import { InventoryState, PowerUpId, WeaponDef, WeaponId } from '../types';
import { POWER_UP_LIST, WEAPON_LIST, WEAPON_MAP } from '../game/constants';
import { soundEngine } from '../game/audio';
import { PixelWeaponIcon } from './PixelWeaponIcon';
import { WeaponViewer3D } from './WeaponViewer3D';

interface ShopModalProps {
  inventory: InventoryState;
  onClose: () => void;
  onBuyWeapon: (id: WeaponId) => void;
  onBuyAmmo: (id: WeaponId) => void;
  onEquipWeapon: (id: WeaponId) => void;
  onBuyPowerUp: (id: PowerUpId) => void;
}

const CATEGORY_CHIPS: { id: 'all' | WeaponDef['category']; label: string }[] = [
  { id: 'all', label: `Tümü (${WEAPON_LIST.length})` },
  { id: 'Tabanca', label: 'Tabanca' },
  { id: 'Av Tüfeği', label: 'Av Tüfeği' },
  { id: 'Karabina', label: 'Karabina' },
  { id: 'Keskin Nişancı', label: 'Keskin Nişancı' },
];

export function ShopModal({
  inventory,
  onClose,
  onBuyWeapon,
  onBuyAmmo,
  onEquipWeapon,
  onBuyPowerUp,
}: ShopModalProps) {
  const [previewWeapon, setPreviewWeapon] = useState<WeaponId>(inventory.equippedWeapon);
  const [catFilter, setCatFilter] = useState<'all' | WeaponDef['category']>('all');
  const scrollRef = useRef<HTMLDivElement | null>(null);

  const activePreviewDef = WEAPON_MAP[previewWeapon];
  const previewOwned = inventory.ownedWeapons.includes(previewWeapon);
  const previewEquipped = inventory.equippedWeapon === previewWeapon;
  const previewReserve = inventory.ammoReserve[previewWeapon] || 0;

  const visibleWeapons =
    catFilter === 'all'
      ? WEAPON_LIST
      : WEAPON_LIST.filter((w) => w.category === catFilter);

  const focusWeaponIn3D = (id: WeaponId) => {
    setPreviewWeapon(id);
    scrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-end sm:items-center justify-center bg-black/70 p-0 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label="Silah Dükkanı ve 3D Galeri"
    >
      <div className="app-surface w-full sm:max-w-4xl max-h-[92vh] rounded-t-3xl sm:rounded-2xl flex flex-col">
        <div className="w-10 h-1 bg-white/20 rounded-full mx-auto mt-3 sm:hidden" />
        <div className="flex items-center justify-between gap-4 border-b border-white/10 px-5 py-4">
          <div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-white leading-tight">
              Silah Dükkanı &amp; 3D Galeri
            </h2>
            <p className="text-xs sm:text-sm text-slate-300 mt-0.5">
              8 gerçekçi silahı 350° 3D incele, sesini dene, satın al ve mermi doldur.
            </p>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <div className="text-right">
              <div className="text-[11px] text-slate-400">Kredi</div>
              <div className="font-mono-num text-xl font-bold text-amber-400 leading-none">
                {inventory.credits}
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
        </div>

        <div
          ref={scrollRef}
          className="p-4 sm:p-5 pb-safe overflow-y-auto app-scroll flex flex-col gap-4"
        >
          {/* 350° Interactive 3D Weapon Spotlight */}
          <div className="rounded-2xl border border-amber-400/25 bg-slate-950/75 overflow-hidden">
            <WeaponViewer3D weaponId={previewWeapon} className="h-[235px] sm:h-[290px]" />
            <div className="px-4 py-3 border-t border-white/10 flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-display text-xl font-bold text-white leading-none">
                    {activePreviewDef.name}
                  </h3>
                  <span className="text-[10px] font-mono-num font-bold px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-400/35">
                    {activePreviewDef.caliber}
                  </span>
                </div>
                <div className="text-xs text-slate-300 mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 font-mono-num">
                  <span>Şarjör {activePreviewDef.magSize}</span>
                  <span>·</span>
                  <span>Alan {activePreviewDef.hitRadiusPx}</span>
                  {activePreviewDef.pelletCount && activePreviewDef.pelletCount > 1 && (
                    <>
                      <span>·</span>
                      <span className="text-orange-300">
                        Saçma ×{activePreviewDef.pelletCount}
                      </span>
                    </>
                  )}
                  {previewOwned && (
                    <>
                      <span>·</span>
                      <span className="text-emerald-400">Mermi {previewReserve}</span>
                    </>
                  )}
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {!previewOwned ? (
                  <button
                    onClick={() => onBuyWeapon(previewWeapon)}
                    disabled={inventory.credits < activePreviewDef.price}
                    className="app-btn min-h-[42px] px-4 rounded-xl bg-amber-500 text-slate-950 text-xs font-bold cursor-pointer whitespace-nowrap"
                  >
                    Satın Al · {activePreviewDef.price}
                  </button>
                ) : (
                  <>
                    <button
                      onClick={() => onEquipWeapon(previewWeapon)}
                      disabled={previewEquipped}
                      className={`app-btn min-h-[42px] px-4 rounded-xl text-xs font-bold cursor-pointer whitespace-nowrap flex items-center gap-1.5 ${
                        previewEquipped
                          ? 'bg-emerald-600 text-white'
                          : 'bg-orange-500 text-slate-950'
                      }`}
                    >
                      {previewEquipped && <Check className="w-4 h-4" />}
                      {previewEquipped ? 'Seçili' : 'Kuşan'}
                    </button>
                    <button
                      onClick={() => onBuyAmmo(previewWeapon)}
                      disabled={inventory.credits < activePreviewDef.packPrice}
                      className="app-btn min-h-[42px] px-3 rounded-xl bg-amber-500 text-slate-950 text-xs font-bold cursor-pointer whitespace-nowrap"
                    >
                      +{activePreviewDef.packSize} ({activePreviewDef.packPrice})
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>

          {/* Category Filter Chips */}
          <div className="flex flex-wrap items-center gap-1.5">
            {CATEGORY_CHIPS.map((chip) => (
              <button
                key={chip.id}
                onClick={() => setCatFilter(chip.id)}
                className={`app-btn min-h-[38px] px-3.5 rounded-xl text-xs font-bold cursor-pointer border whitespace-nowrap ${
                  catFilter === chip.id
                    ? 'bg-amber-500 text-slate-950 border-amber-300'
                    : 'bg-slate-900/70 text-slate-200 border-white/10'
                }`}
              >
                {chip.label}
              </button>
            ))}
          </div>

          {/* Weapon Catalog Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            {visibleWeapons.map((weapon) => {
              const owned = inventory.ownedWeapons.includes(weapon.id);
              const equipped = inventory.equippedWeapon === weapon.id;
              const isPreviewed = previewWeapon === weapon.id;
              const reserve = inventory.ammoReserve[weapon.id] || 0;
              const canBuyWeapon = inventory.credits >= weapon.price;
              const canBuyAmmo = inventory.credits >= weapon.packPrice;

              return (
                <div
                  key={weapon.id}
                  className={`p-4 rounded-2xl flex flex-col gap-3 border transition-colors ${
                    equipped
                      ? 'bg-emerald-950/45 border-emerald-400/60'
                      : isPreviewed
                        ? 'bg-amber-950/25 border-amber-400/55'
                        : 'app-card'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <h3 className="font-display text-xl font-bold text-white leading-tight">
                          {weapon.name}
                        </h3>
                        <span className="text-[10px] font-mono-num font-semibold px-1.5 py-0.5 rounded bg-white/10 text-amber-200">
                          {weapon.caliber}
                        </span>
                      </div>
                      <div className="text-xs text-slate-300 mt-0.5">
                        {owned ? (
                          <span className="text-emerald-400">
                            Envanterde · Mermi <strong className="font-mono-num">{reserve}</strong>
                          </span>
                        ) : (
                          <span className="text-amber-400">
                            Fiyat <strong className="font-mono-num">{weapon.price}</strong> kredi
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        onClick={() => focusWeaponIn3D(weapon.id)}
                        className={`app-btn min-h-[38px] px-2.5 rounded-xl text-xs font-semibold flex items-center gap-1 cursor-pointer whitespace-nowrap ${
                          isPreviewed
                            ? 'bg-amber-500 text-slate-950'
                            : 'bg-white/10 text-slate-100'
                        }`}
                        title="3D incele"
                      >
                        <Box className="w-3.5 h-3.5" />
                        3D
                      </button>
                      <button
                        onClick={() => soundEngine.playWeaponShot(weapon.id)}
                        className="app-btn min-h-[38px] px-2.5 rounded-xl bg-white/10 text-amber-300 text-xs font-semibold flex items-center gap-1 cursor-pointer whitespace-nowrap"
                        title="Ses efektini dinle"
                      >
                        <Volume2 className="w-3.5 h-3.5" />
                        Ses
                      </button>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => focusWeaponIn3D(weapon.id)}
                    className="h-20 flex items-center justify-center rounded-xl bg-slate-950/70 border border-white/5 hover:border-amber-400/40 transition-colors cursor-pointer"
                    title="3D galeride aç"
                  >
                    <PixelWeaponIcon weaponId={weapon.id} className="w-44 h-16" />
                  </button>

                  <p className="text-xs sm:text-sm leading-relaxed text-slate-300">
                    {weapon.description}
                  </p>

                  <div className="flex flex-wrap items-center gap-2 text-xs font-mono-num text-slate-400 border-t border-white/10 pt-2.5">
                    <span>Şarjör {weapon.magSize}</span>
                    <span aria-hidden="true">·</span>
                    <span>Alan {weapon.hitRadiusPx}</span>
                    <span aria-hidden="true">·</span>
                    <span>
                      {weapon.pelletCount && weapon.pelletCount > 1
                        ? `Saçma ×${weapon.pelletCount}`
                        : weapon.highAltitudeBonus > 1
                          ? `Bonus x${weapon.highAltitudeBonus}`
                          : `Çoklu ${weapon.multiHit}`}
                    </span>
                  </div>

                  <div className="mt-auto flex items-center gap-2 pt-1">
                    {!owned ? (
                      <button
                        onClick={() => onBuyWeapon(weapon.id)}
                        disabled={!canBuyWeapon}
                        className="app-btn flex-1 min-h-[46px] rounded-xl bg-amber-500 text-slate-950 px-3 text-xs font-bold cursor-pointer whitespace-nowrap"
                      >
                        Satın Al · {weapon.price}
                      </button>
                    ) : (
                      <>
                        <button
                          onClick={() => onEquipWeapon(weapon.id)}
                          disabled={equipped}
                          className={`app-btn flex-1 min-h-[46px] rounded-xl px-3 text-xs font-bold cursor-pointer whitespace-nowrap flex items-center justify-center gap-1.5 ${
                            equipped
                              ? 'bg-emerald-600 text-white'
                              : 'bg-orange-500 text-slate-950'
                          }`}
                        >
                          {equipped && <Check className="w-4 h-4" />}
                          {equipped ? 'Seçili' : 'Kuşan'}
                        </button>
                        <button
                          onClick={() => onBuyAmmo(weapon.id)}
                          disabled={!canBuyAmmo}
                          className="app-btn min-h-[46px] rounded-xl bg-amber-500 text-slate-950 px-3 text-xs font-bold cursor-pointer whitespace-nowrap shrink-0"
                        >
                          +{weapon.packSize} ({weapon.packPrice})
                        </button>
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="sm:col-span-2 border-t border-white/10 pt-3 mt-1">
            <h3 className="font-display text-xl font-bold text-amber-300 mb-3">
              Av Güçlendirmeleri (Power-Up)
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {POWER_UP_LIST.map((pu) => {
                const count = inventory.powerUps?.[pu.id] || 0;
                const canBuy = inventory.credits >= pu.price;
                return (
                  <div
                    key={pu.id}
                    className="p-4 rounded-2xl app-card flex flex-col gap-2.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <div
                          className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
                          style={{
                            backgroundColor:
                              pu.id === 'focus'
                                ? 'rgba(56, 189, 248, 0.16)'
                                : 'rgba(245, 158, 11, 0.16)',
                            color: pu.color,
                          }}
                        >
                          {pu.id === 'focus' ? (
                            <Crosshair className="w-5 h-5" />
                          ) : (
                            <Eye className="w-5 h-5" />
                          )}
                        </div>
                        <div>
                          <h4 className="font-display text-lg font-bold text-white leading-tight">
                            {pu.name}
                          </h4>
                          <div className="text-xs text-slate-300">
                            Stok <strong className="font-mono-num text-white">{count}</strong> ·{' '}
                            {pu.durationSec} sn · Tuş {pu.keyHint}
                          </div>
                        </div>
                      </div>
                      <button
                        onClick={() => soundEngine.playPowerUp(pu.id)}
                        className="app-btn min-h-[38px] px-2.5 rounded-xl bg-white/10 text-amber-300 text-xs font-semibold flex items-center gap-1 cursor-pointer shrink-0"
                      >
                        <Volume2 className="w-3.5 h-3.5" />
                        Ses
                      </button>
                    </div>
                    <p className="text-xs text-slate-300 leading-relaxed">
                      {pu.description}
                    </p>
                    <button
                      onClick={() => onBuyPowerUp(pu.id)}
                      disabled={!canBuy}
                      className="app-btn mt-auto min-h-[44px] rounded-xl text-slate-950 text-xs font-bold cursor-pointer"
                      style={{ backgroundColor: pu.color }}
                    >
                      +1 {pu.shortName} Al · {pu.price} kredi
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
