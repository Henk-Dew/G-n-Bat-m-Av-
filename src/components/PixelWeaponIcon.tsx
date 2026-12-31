import { useEffect, useState } from 'react';
import { TargetSpecies, WeaponId } from '../types';
import { getSpeciesDataUrl, getWeaponDataUrl, onAssetsReady } from '../game/sprites';

export function PixelWeaponIcon({
  weaponId,
  className = 'w-16 h-6',
  alt,
}: {
  weaponId: WeaponId;
  className?: string;
  alt?: string;
}) {
  const [src, setSrc] = useState<string>(() => getWeaponDataUrl(weaponId));
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    setHidden(false);
    setSrc(getWeaponDataUrl(weaponId));
    return onAssetsReady(() => {
      setHidden(false);
      setSrc(getWeaponDataUrl(weaponId));
    });
  }, [weaponId]);

  if (hidden) {
    return <span className={`${className} inline-block`} aria-hidden="true" />;
  }

  return (
    <img
      src={src}
      alt={alt || weaponId}
      onError={() => setHidden(true)}
      className={`${className} object-contain select-none`}
      draggable={false}
    />
  );
}

export function PixelSpeciesIcon({
  species,
  alt,
  className = 'w-10 h-7',
}: {
  species: TargetSpecies;
  alt: string;
  className?: string;
}) {
  const [src, setSrc] = useState<string>(() => getSpeciesDataUrl(species));
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    setHidden(false);
    setSrc(getSpeciesDataUrl(species));
    return onAssetsReady(() => {
      setHidden(false);
      setSrc(getSpeciesDataUrl(species));
    });
  }, [species]);

  if (hidden) {
    return <span className={`${className} inline-block`} aria-hidden="true" />;
  }

  return (
    <img
      src={src}
      alt={alt}
      onError={() => setHidden(true)}
      className={`${className} object-contain rounded`}
      draggable={false}
    />
  );
}

export function GameTitleLockup() {
  return (
    <div className="flex flex-col items-center text-center">
      <h1
        className="font-display text-5xl sm:text-7xl font-extrabold tracking-tight text-white leading-none drop-shadow-[0_4px_18px_rgba(0,0,0,0.75)]"
        style={{ textWrap: 'balance' }}
      >
        Günbatımı <span className="text-amber-400">Avı</span>
      </h1>
    </div>
  );
}
