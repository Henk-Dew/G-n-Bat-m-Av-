import { TargetSpecies, WeaponId } from '../types';

import sunsetBackdropUrl from '../assets/images/sunset_lake_backdrop_1798640981635.jpg';

import duckUpUrl from '../assets/images/duck_wing_up_1798643963632.jpg';
import duckMidUrl from '../assets/images/mallard_duck_flight_1798640980373.jpg';
import duckDownUrl from '../assets/images/duck_wing_down_1798643963853.jpg';

import partridgeUpUrl from '../assets/images/partridge_wing_up_1798643963964.jpg';
import partridgeMidUrl from '../assets/images/partridge_bird_flight_1798640981281.jpg';
import partridgeDownUrl from '../assets/images/partridge_wing_down_1798643965469.jpg';

import hawkUpUrl from '../assets/images/hawk_wing_up_1798643978763.jpg';
import hawkMidUrl from '../assets/images/golden_hawk_flight_1798640981226.jpg';
import hawkDownUrl from '../assets/images/hawk_wing_down_1798643978892.jpg';

import orioleUpUrl from '../assets/images/oriole_wing_up_1798643980453.jpg';
import orioleMidUrl from '../assets/images/golden_oriole_flight_1798643584400.jpg';
import orioleDownUrl from '../assets/images/oriole_wing_down_1798643979337.jpg';

import craneUpUrl from '../assets/images/crane_wing_up_1798643994287.jpg';
import craneMidUrl from '../assets/images/blue_crane_flight_1798643584428.jpg';
import craneDownUrl from '../assets/images/crane_wing_down_1798643994353.jpg';

import flamingoUpUrl from '../assets/images/flamingo_wing_up_1798643993215.jpg';
import flamingoMidUrl from '../assets/images/pink_flamingo_flight_1798643585015.jpg';
import flamingoDownUrl from '../assets/images/flamingo_wing_down_1798643997660.jpg';

import weaponPistolUrl from '../assets/images/weapon_beretta_m92_1798643911285.jpg';
import weaponRevolverUrl from '../assets/images/weapon_magnum_revolver_1798643911137.jpg';
import weaponShotgunUrl from '../assets/images/weapon_double_shotgun_1798643912377.jpg';
import weaponPumpUrl from '../assets/images/weapon_pump_shotgun_1798643912530.jpg';
import weaponCarbineUrl from '../assets/images/weapon_hunting_carbine_1798643932429.jpg';
import weaponLeverUrl from '../assets/images/weapon_winchester_lever_1798643932661.jpg';
import weaponSniperUrl from '../assets/images/weapon_bolt_sniper_1798643933677.jpg';
import weaponDmrUrl from '../assets/images/weapon_dmr_sniper_1798643933552.jpg';

import topPistolUrl from '../assets/images/top_pistol_barrel_1798714941598.jpg';
import topRevolverUrl from '../assets/images/top_revolver_barrel_1798714941433.jpg';
import topDoubleUrl from '../assets/images/top_double_barrel_1798714942534.jpg';
import topPumpUrl from '../assets/images/top_pump_barrel_1798714942661.jpg';
import topRifleUrl from '../assets/images/top_rifle_barrel_1798714943153.jpg';
import topSniperUrl from '../assets/images/top_sniper_barrel_1798714943000.jpg';

export const BACKDROP_IMAGE_URL = sunsetBackdropUrl;

export type WingPose = 'up' | 'mid' | 'down';

interface SpeciesFrameUrls {
  facing: 1 | -1;
  frames: Record<WingPose, string>;
}

const SPECIES_SOURCES: Record<TargetSpecies, SpeciesFrameUrls> = {
  duck: {
    facing: 1,
    frames: { up: duckUpUrl, mid: duckMidUrl, down: duckDownUrl },
  },
  partridge: {
    facing: 1,
    frames: { up: partridgeUpUrl, mid: partridgeMidUrl, down: partridgeDownUrl },
  },
  hawk: {
    facing: -1,
    frames: { up: hawkUpUrl, mid: hawkMidUrl, down: hawkDownUrl },
  },
  golden: {
    facing: 1,
    frames: { up: orioleUpUrl, mid: orioleMidUrl, down: orioleDownUrl },
  },
  endangered_blue: {
    facing: 1,
    frames: { up: craneUpUrl, mid: craneMidUrl, down: craneDownUrl },
  },
  endangered_rose: {
    facing: 1,
    frames: { up: flamingoUpUrl, mid: flamingoMidUrl, down: flamingoDownUrl },
  },
};

const WEAPON_SOURCES: Record<WeaponId, { url: string; facing: 1 | -1; muzzleYRatio: number }> = {
  pistol: { url: weaponPistolUrl, facing: 1, muzzleYRatio: 0.24 },
  revolver: { url: weaponRevolverUrl, facing: -1, muzzleYRatio: 0.26 },
  shotgun: { url: weaponShotgunUrl, facing: 1, muzzleYRatio: 0.2 },
  pump_shotgun: { url: weaponPumpUrl, facing: 1, muzzleYRatio: 0.22 },
  carbine: { url: weaponCarbineUrl, facing: 1, muzzleYRatio: 0.24 },
  lever_rifle: { url: weaponLeverUrl, facing: 1, muzzleYRatio: 0.26 },
  sniper: { url: weaponSniperUrl, facing: 1, muzzleYRatio: 0.42 },
  semi_sniper: { url: weaponDmrUrl, facing: -1, muzzleYRatio: 0.46 },
};

const WEAPON_TOP_SOURCES: Record<WeaponId, { url: string; ejectYFrac: number }> = {
  pistol: { url: topPistolUrl, ejectYFrac: 0.32 },
  revolver: { url: topRevolverUrl, ejectYFrac: 0.22 },
  shotgun: { url: topDoubleUrl, ejectYFrac: 0.14 },
  pump_shotgun: { url: topPumpUrl, ejectYFrac: 0.14 },
  carbine: { url: topRifleUrl, ejectYFrac: 0.16 },
  lever_rifle: { url: topRifleUrl, ejectYFrac: 0.16 },
  sniper: { url: topSniperUrl, ejectYFrac: 0.18 },
  semi_sniper: { url: topSniperUrl, ejectYFrac: 0.18 },
};

export interface RealisticSprite {
  canvas: HTMLCanvasElement;
  w: number;
  h: number;
  facing: 1 | -1;
  dataUrl: string;
}

export interface RealisticBirdAnimation {
  frames: Record<WingPose, HTMLCanvasElement>;
  w: number;
  h: number;
  facing: 1 | -1;
  dataUrl: string;
}

export interface RealisticWeaponSprite extends RealisticSprite {
  muzzleYRatio: number;
}

export interface TopWeaponSprite {
  canvas: HTMLCanvasElement;
  w: number;
  h: number;
  ejectYFrac: number;
}

const birdAnimCache: Partial<Record<TargetSpecies, RealisticBirdAnimation>> = {};
const weaponSpriteCache: Partial<Record<WeaponId, RealisticWeaponSprite>> = {};
const weaponTopCache: Partial<Record<WeaponId, TopWeaponSprite>> = {};
let backdropImage: HTMLImageElement | null = null;
let loadingStarted = false;
const listeners = new Set<() => void>();

function notifyLoaded() {
  for (const fn of listeners) fn();
}

export function onAssetsReady(cb: () => void): () => void {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

export function getBackdropImage(): HTMLImageElement | null {
  return backdropImage && backdropImage.complete && backdropImage.naturalWidth > 0
    ? backdropImage
    : null;
}

export function getBirdAnimation(species: TargetSpecies): RealisticBirdAnimation | null {
  return birdAnimCache[species] || null;
}

export function getRealisticSprite(species: TargetSpecies): RealisticSprite | null {
  const anim = birdAnimCache[species];
  if (!anim) return null;
  return {
    canvas: anim.frames.mid,
    w: anim.w,
    h: anim.h,
    facing: anim.facing,
    dataUrl: anim.dataUrl,
  };
}

export function getSpeciesDataUrl(species: TargetSpecies): string {
  const anim = birdAnimCache[species];
  if (anim) return anim.dataUrl;
  return SPECIES_SOURCES[species].frames.mid;
}

export function getWeaponSprite(weaponId: WeaponId): RealisticWeaponSprite | null {
  return weaponSpriteCache[weaponId] || null;
}

export function getWeaponTopSprite(weaponId: WeaponId): TopWeaponSprite | null {
  return weaponTopCache[weaponId] || null;
}

export function getWeaponDataUrl(weaponId: WeaponId): string {
  const cached = weaponSpriteCache[weaponId];
  if (cached) return cached.dataUrl;
  return WEAPON_SOURCES[weaponId].url;
}

function loadImage(url: string, attempt = 0): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => {
      if (attempt < 1) {
        setTimeout(() => {
          loadImage(url, attempt + 1).then(resolve, reject);
        }, 350);
      } else {
        reject(new Error(`Image load failed: ${url}`));
      }
    };
    img.src = url;
  });
}

interface CutoutBounds {
  canvas: HTMLCanvasElement;
  w: number;
  h: number;
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

function floodFillRemoveWhite(
  img: HTMLImageElement,
  targetW: number,
  targetH: number,
  thresholdStrict = 228,
  thresholdSoft = 208
): CutoutBounds {
  const work = document.createElement('canvas');
  work.width = targetW;
  work.height = targetH;
  const ctx = work.getContext('2d', { willReadFrequently: true });
  if (!ctx) {
    return { canvas: work, w: targetW, h: targetH, minX: 0, minY: 0, maxX: targetW - 1, maxY: targetH - 1 };
  }

  ctx.drawImage(img, 0, 0, targetW, targetH);
  const imgData = ctx.getImageData(0, 0, targetW, targetH);
  const d = imgData.data;

  const isBgLike = (idx: number): boolean => {
    const r = d[idx];
    const g = d[idx + 1];
    const b = d[idx + 2];
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    const sat = max - min;
    return (min >= thresholdStrict && sat <= 28) || (min >= thresholdSoft && sat <= 14);
  };

  const visited = new Uint8Array(targetW * targetH);
  const queue = new Int32Array(targetW * targetH);
  let head = 0;
  let tail = 0;

  const pushIfBg = (x: number, y: number) => {
    if (x < 0 || x >= targetW || y < 0 || y >= targetH) return;
    const p = y * targetW + x;
    if (visited[p]) return;
    if (isBgLike(p * 4)) {
      visited[p] = 1;
      queue[tail++] = p;
    }
  };

  for (let x = 0; x < targetW; x++) {
    pushIfBg(x, 0);
    pushIfBg(x, targetH - 1);
  }
  for (let y = 0; y < targetH; y++) {
    pushIfBg(0, y);
    pushIfBg(targetW - 1, y);
  }

  while (head < tail) {
    const p = queue[head++];
    const x = p % targetW;
    const y = (p - x) / targetW;
    pushIfBg(x + 1, y);
    pushIfBg(x - 1, y);
    pushIfBg(x, y + 1);
    pushIfBg(x, y - 1);
  }

  let minX = targetW;
  let minY = targetH;
  let maxX = 0;
  let maxY = 0;

  for (let y = 0; y < targetH; y++) {
    for (let x = 0; x < targetW; x++) {
      const p = y * targetW + x;
      const idx = p * 4;
      if (visited[p]) {
        d[idx + 3] = 0;
      } else {
        const touchesBg =
          (x > 0 && visited[p - 1]) ||
          (x < targetW - 1 && visited[p + 1]) ||
          (y > 0 && visited[p - targetW]) ||
          (y < targetH - 1 && visited[p + targetW]);
        if (touchesBg) {
          const r = d[idx];
          const g = d[idx + 1];
          const b = d[idx + 2];
          const brightness = (r + g + b) / 3;
          if (brightness > 218) {
            d[idx + 3] = Math.round(d[idx + 3] * 0.2);
          } else if (brightness > 180) {
            d[idx + 3] = Math.round(d[idx + 3] * 0.6);
          }
        }
        if (d[idx + 3] > 24) {
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }
  }

  ctx.putImageData(imgData, 0, 0);
  return { canvas: work, w: targetW, h: targetH, minX, minY, maxX, maxY };
}

function cropToBox(
  source: HTMLCanvasElement,
  cx: number,
  cy: number,
  cw: number,
  ch: number
): HTMLCanvasElement {
  const cropped = document.createElement('canvas');
  cropped.width = cw;
  cropped.height = ch;
  const ctx = cropped.getContext('2d');
  if (ctx) {
    ctx.drawImage(source, cx, cy, cw, ch, 0, 0, cw, ch);
  }
  return cropped;
}

function safeToDataUrl(canvas: HTMLCanvasElement, fallbackUrl: string): string {
  try {
    return canvas.toDataURL('image/png');
  } catch {
    return fallbackUrl;
  }
}

function buildWeaponSprite(
  img: HTMLImageElement,
  facing: 1 | -1,
  muzzleYRatio: number,
  fallbackUrl: string
): RealisticWeaponSprite {
  const maxDim = 560;
  const scale = Math.min(1, maxDim / Math.max(img.naturalWidth, img.naturalHeight));
  const w = Math.max(1, Math.round(img.naturalWidth * scale));
  const h = Math.max(1, Math.round(img.naturalHeight * scale));
  const cut = floodFillRemoveWhite(img, w, h, 228, 206);

  if (cut.maxX <= cut.minX || cut.maxY <= cut.minY) {
    return {
      canvas: cut.canvas,
      w,
      h,
      facing,
      muzzleYRatio,
      dataUrl: safeToDataUrl(cut.canvas, fallbackUrl),
    };
  }

  const pad = 4;
  const cx = Math.max(0, cut.minX - pad);
  const cy = Math.max(0, cut.minY - pad);
  const cw = Math.min(w - cx, cut.maxX - cut.minX + pad * 2 + 1);
  const ch = Math.min(h - cy, cut.maxY - cut.minY + pad * 2 + 1);
  const cropped = cropToBox(cut.canvas, cx, cy, cw, ch);

  // Flip left-facing weapon photos once so every weapon sprite points RIGHT natively
  const normalized = document.createElement('canvas');
  normalized.width = cw;
  normalized.height = ch;
  const nctx = normalized.getContext('2d');
  if (nctx) {
    if (facing === -1) {
      nctx.translate(cw, 0);
      nctx.scale(-1, 1);
    }
    nctx.drawImage(cropped, 0, 0);
  }

  return {
    canvas: normalized,
    w: cw,
    h: ch,
    facing: 1,
    muzzleYRatio,
    dataUrl: safeToDataUrl(normalized, fallbackUrl),
  };
}

function buildTopWeaponSprite(img: HTMLImageElement, ejectYFrac: number): TopWeaponSprite {
  const maxDim = 680;
  const scale = Math.min(1, maxDim / Math.max(img.naturalWidth, img.naturalHeight));
  const w = Math.max(1, Math.round(img.naturalWidth * scale));
  const h = Math.max(1, Math.round(img.naturalHeight * scale));
  const cut = floodFillRemoveWhite(img, w, h, 232, 212);

  if (cut.maxX <= cut.minX || cut.maxY <= cut.minY) {
    return { canvas: cut.canvas, w, h, ejectYFrac };
  }

  // Tightly crop horizontally and above the muzzle, keeping bottom flush to the forend cut
  const padX = 3;
  const padTop = 2;
  const cx = Math.max(0, cut.minX - padX);
  const cy = Math.max(0, cut.minY - padTop);
  const cw = Math.min(w - cx, cut.maxX - cut.minX + padX * 2 + 1);
  const ch = Math.min(h - cy, cut.maxY - cy + 1);
  const cropped = cropToBox(cut.canvas, cx, cy, cw, ch);

  return { canvas: cropped, w: cw, h: ch, ejectYFrac };
}

function buildAlignedBirdAnimation(
  imgs: Record<WingPose, HTMLImageElement>,
  facing: 1 | -1,
  fallbackUrl: string
): RealisticBirdAnimation {
  const baseImg = imgs.mid;
  const maxDim = 360;
  const scale = Math.min(1, maxDim / Math.max(baseImg.naturalWidth, baseImg.naturalHeight));
  const w = Math.max(1, Math.round(baseImg.naturalWidth * scale));
  const h = Math.max(1, Math.round(baseImg.naturalHeight * scale));

  // Cut out all 3 poses in the exact same coordinate frame so the body stays locked
  const cutUp = floodFillRemoveWhite(imgs.up, w, h, 228, 208);
  const cutMid = floodFillRemoveWhite(imgs.mid, w, h, 228, 208);
  const cutDown = floodFillRemoveWhite(imgs.down, w, h, 228, 208);

  const minX = Math.max(0, Math.min(cutUp.minX, cutMid.minX, cutDown.minX) - 4);
  const minY = Math.max(0, Math.min(cutUp.minY, cutMid.minY, cutDown.minY) - 4);
  const maxX = Math.min(w - 1, Math.max(cutUp.maxX, cutMid.maxX, cutDown.maxX) + 4);
  const maxY = Math.min(h - 1, Math.max(cutUp.maxY, cutMid.maxY, cutDown.maxY) + 4);

  const valid = maxX > minX && maxY > minY;
  const cw = valid ? maxX - minX + 1 : w;
  const ch = valid ? maxY - minY + 1 : h;

  const fUp = valid ? cropToBox(cutUp.canvas, minX, minY, cw, ch) : cutUp.canvas;
  const fMid = valid ? cropToBox(cutMid.canvas, minX, minY, cw, ch) : cutMid.canvas;
  const fDown = valid ? cropToBox(cutDown.canvas, minX, minY, cw, ch) : cutDown.canvas;

  return {
    frames: { up: fUp, mid: fMid, down: fDown },
    w: cw,
    h: ch,
    facing,
    dataUrl: safeToDataUrl(fMid, fallbackUrl),
  };
}

export function preloadRealisticAssets(): void {
  if (loadingStarted || typeof window === 'undefined') return;
  loadingStarted = true;

  loadImage(BACKDROP_IMAGE_URL)
    .then((bg) => {
      backdropImage = bg;
      notifyLoaded();
    })
    .catch((err) => {
      console.warn('Backdrop load warning:', err);
    });

  (Object.keys(SPECIES_SOURCES) as TargetSpecies[]).forEach(async (species) => {
    const src = SPECIES_SOURCES[species];
    try {
      const [upImg, midImg, downImg] = await Promise.all([
        loadImage(src.frames.up),
        loadImage(src.frames.mid),
        loadImage(src.frames.down),
      ]);
      birdAnimCache[species] = buildAlignedBirdAnimation(
        { up: upImg, mid: midImg, down: downImg },
        src.facing,
        src.frames.mid
      );
      notifyLoaded();
    } catch {
      // Fallback gracefully to mid pose if an alternate pose fails to load
      try {
        const midImg = await loadImage(src.frames.mid);
        birdAnimCache[species] = buildAlignedBirdAnimation(
          { up: midImg, mid: midImg, down: midImg },
          src.facing,
          src.frames.mid
        );
        notifyLoaded();
      } catch (err) {
        console.warn('Bird sprite load warning:', err);
      }
    }
  });

  (Object.keys(WEAPON_SOURCES) as WeaponId[]).forEach(async (weaponId) => {
    const src = WEAPON_SOURCES[weaponId];
    try {
      const img = await loadImage(src.url);
      weaponSpriteCache[weaponId] = buildWeaponSprite(img, src.facing, src.muzzleYRatio, src.url);
      notifyLoaded();
    } catch (err) {
      console.warn('Weapon sprite load warning:', err);
    }
  });

  // Deduplicate top-down image loads so shared barrel views are cut out only once
  const topByUrl = new Map<string, Promise<TopWeaponSprite>>();
  (Object.keys(WEAPON_TOP_SOURCES) as WeaponId[]).forEach(async (weaponId) => {
    const src = WEAPON_TOP_SOURCES[weaponId];
    try {
      let pending = topByUrl.get(src.url);
      if (!pending) {
        pending = loadImage(src.url).then((img) => buildTopWeaponSprite(img, src.ejectYFrac));
        topByUrl.set(src.url, pending);
      }
      const base = await pending;
      weaponTopCache[weaponId] = { ...base, ejectYFrac: src.ejectYFrac };
      notifyLoaded();
    } catch (err) {
      console.warn('Top weapon sprite load warning:', err);
    }
  });
}
