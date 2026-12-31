import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { Pause, Play, RotateCcw, Volume2 } from 'lucide-react';
import { WeaponId } from '../types';
import { WEAPON_MAP } from '../game/constants';
import { soundEngine } from '../game/audio';

interface WeaponViewer3DProps {
  weaponId: WeaponId;
  className?: string;
}

const MAX_SWEEP_DEG = 350;
const HALF_SWEEP_RAD = THREE.MathUtils.degToRad(MAX_SWEEP_DEG / 2);

function detectSoftwareWebGL(): boolean {
  if (typeof document === 'undefined') return true;
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function createWoodTexture(baseHex: string, grainHex: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, 256, 128);
    ctx.strokeStyle = grainHex;
    for (let i = 0; i < 42; i++) {
      ctx.globalAlpha = 0.14 + Math.random() * 0.22;
      ctx.lineWidth = 1 + Math.random() * 2.5;
      ctx.beginPath();
      const y0 = (i / 42) * 128;
      ctx.moveTo(0, y0);
      ctx.bezierCurveTo(
        85,
        y0 + (Math.random() - 0.5) * 14,
        170,
        y0 + (Math.random() - 0.5) * 14,
        256,
        y0 + (Math.random() - 0.5) * 8
      );
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function createShadowTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(128, 128, 8, 128, 128, 118);
    grad.addColorStop(0, 'rgba(0, 0, 0, 0.55)');
    grad.addColorStop(0.55, 'rgba(0, 0, 0, 0.22)');
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);
  }
  return new THREE.CanvasTexture(c);
}

interface MaterialPalette {
  bluedSteel: THREE.MeshPhysicalMaterial;
  stainless: THREE.MeshPhysicalMaterial;
  matteBlack: THREE.MeshStandardMaterial;
  gunmetal: THREE.MeshPhysicalMaterial;
  brass: THREE.MeshPhysicalMaterial;
  walnut: THREE.MeshStandardMaterial;
  mahogany: THREE.MeshStandardMaterial;
  polymer: THREE.MeshStandardMaterial;
  rubber: THREE.MeshStandardMaterial;
  opticLens: THREE.MeshPhysicalMaterial;
  smokedMag: THREE.MeshPhysicalMaterial;
  redAccent: THREE.MeshStandardMaterial;
  dispose: () => void;
}

function createMaterialPalette(isSoftwareGl: boolean): MaterialPalette {
  const walnutTex = createWoodTexture('#5c3317', '#2b1407');
  const mahoganyTex = createWoodTexture('#6b2d1a', '#351107');

  const bluedSteel = new THREE.MeshPhysicalMaterial({
    color: 0x222c38,
    metalness: 0.92,
    roughness: 0.24,
    clearcoat: 0.35,
    clearcoatRoughness: 0.25,
  });
  const stainless = new THREE.MeshPhysicalMaterial({
    color: 0xcbd5e1,
    metalness: 0.95,
    roughness: 0.18,
    clearcoat: 0.25,
  });
  const matteBlack = new THREE.MeshStandardMaterial({
    color: 0x1c2128,
    metalness: 0.65,
    roughness: 0.48,
  });
  const gunmetal = new THREE.MeshPhysicalMaterial({
    color: 0x3b3d3a,
    metalness: 0.86,
    roughness: 0.28,
  });
  const brass = new THREE.MeshPhysicalMaterial({
    color: 0xd4a44d,
    metalness: 0.95,
    roughness: 0.18,
    clearcoat: 0.4,
  });
  const walnut = new THREE.MeshStandardMaterial({
    map: walnutTex,
    metalness: 0.04,
    roughness: 0.62,
  });
  const mahogany = new THREE.MeshStandardMaterial({
    map: mahoganyTex,
    metalness: 0.05,
    roughness: 0.56,
  });
  const polymer = new THREE.MeshStandardMaterial({
    color: 0x20242a,
    metalness: 0.08,
    roughness: 0.78,
  });
  const rubber = new THREE.MeshStandardMaterial({
    color: 0x14171a,
    metalness: 0.02,
    roughness: 0.92,
  });
  const opticLens = new THREE.MeshPhysicalMaterial({
    color: 0x0f766e,
    metalness: 0.1,
    roughness: 0.05,
    transmission: isSoftwareGl ? 0 : 0.7,
    transparent: true,
    opacity: isSoftwareGl ? 0.55 : 0.92,
    ior: 1.55,
    clearcoat: 1,
  });
  const smokedMag = new THREE.MeshPhysicalMaterial({
    color: 0x334155,
    metalness: 0.05,
    roughness: 0.25,
    transparent: true,
    opacity: 0.68,
  });
  const redAccent = new THREE.MeshStandardMaterial({
    color: 0xdc2626,
    metalness: 0.3,
    roughness: 0.5,
  });

  return {
    bluedSteel,
    stainless,
    matteBlack,
    gunmetal,
    brass,
    walnut,
    mahogany,
    polymer,
    rubber,
    opticLens,
    smokedMag,
    redAccent,
    dispose: () => {
      walnutTex.dispose();
      mahoganyTex.dispose();
      [
        bluedSteel,
        stainless,
        matteBlack,
        gunmetal,
        brass,
        walnut,
        mahogany,
        polymer,
        rubber,
        opticLens,
        smokedMag,
        redAccent,
      ].forEach((m) => m.dispose());
    },
  };
}

function addPart(
  parent: THREE.Object3D,
  geom: THREE.BufferGeometry,
  mat: THREE.Material,
  x: number,
  y: number,
  z: number,
  rx = 0,
  ry = 0,
  rz = 0
): THREE.Mesh {
  const m = new THREE.Mesh(geom, mat);
  m.position.set(x, y, z);
  m.rotation.set(rx, ry, rz);
  m.castShadow = true;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

function extrudeProfile(
  points: [number, number][],
  depth: number,
  bevel = 0.015
): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i++) {
    shape.lineTo(points[i][0], points[i][1]);
  }
  shape.closePath();
  const geom = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel * 0.7,
    bevelSegments: 2,
  });
  geom.translate(0, 0, -depth / 2);
  return geom;
}

function addScope(
  g: THREE.Group,
  mats: MaterialPalette,
  centerX: number,
  baseY: number,
  scale = 1,
  withFlipCaps = false
) {
  const s = scale;
  // Mount rail
  addPart(g, new THREE.BoxGeometry(1.1 * s, 0.055 * s, 0.14 * s), mats.matteBlack, centerX, baseY, 0);
  // Dual rings
  addPart(g, new THREE.CylinderGeometry(0.115 * s, 0.115 * s, 0.09 * s, 20), mats.matteBlack, centerX - 0.3 * s, baseY + 0.13 * s, 0, 0, 0, Math.PI / 2);
  addPart(g, new THREE.CylinderGeometry(0.115 * s, 0.115 * s, 0.09 * s, 20), mats.matteBlack, centerX + 0.25 * s, baseY + 0.13 * s, 0, 0, 0, Math.PI / 2);
  // Main tube
  addPart(g, new THREE.CylinderGeometry(0.09 * s, 0.09 * s, 1.35 * s, 24), mats.matteBlack, centerX, baseY + 0.15 * s, 0, 0, 0, Math.PI / 2);
  // Ocular bell (rear)
  addPart(g, new THREE.CylinderGeometry(0.13 * s, 0.095 * s, 0.38 * s, 24), mats.matteBlack, centerX - 0.78 * s, baseY + 0.15 * s, 0, 0, 0, Math.PI / 2);
  // Objective bell (front)
  addPart(g, new THREE.CylinderGeometry(0.095 * s, 0.175 * s, 0.56 * s, 24), mats.matteBlack, centerX + 0.74 * s, baseY + 0.15 * s, 0, 0, 0, Math.PI / 2);
  // Turrets
  addPart(g, new THREE.CylinderGeometry(0.075 * s, 0.075 * s, 0.15 * s, 16), mats.matteBlack, centerX, baseY + 0.28 * s, 0);
  addPart(g, new THREE.CylinderGeometry(0.068 * s, 0.068 * s, 0.12 * s, 16), mats.matteBlack, centerX, baseY + 0.15 * s, 0.13 * s, Math.PI / 2, 0, 0);
  // Lenses
  addPart(g, new THREE.CylinderGeometry(0.155 * s, 0.155 * s, 0.02 * s, 24), mats.opticLens, centerX + 1.02 * s, baseY + 0.15 * s, 0, 0, 0, Math.PI / 2);
  addPart(g, new THREE.CylinderGeometry(0.11 * s, 0.11 * s, 0.02 * s, 24), mats.opticLens, centerX - 0.97 * s, baseY + 0.15 * s, 0, 0, 0, Math.PI / 2);

  if (withFlipCaps) {
    addPart(g, new THREE.CylinderGeometry(0.18 * s, 0.18 * s, 0.03 * s, 20), mats.polymer, centerX + 0.99 * s, baseY + 0.34 * s, 0, 0, 0, Math.PI * 0.15);
    addPart(g, new THREE.CylinderGeometry(0.135 * s, 0.135 * s, 0.03 * s, 20), mats.polymer, centerX - 0.96 * s, baseY + 0.3 * s, 0, 0, 0, -Math.PI * 0.15);
  }
}

function buildWeapon3D(id: WeaponId, mats: MaterialPalette): THREE.Group {
  const g = new THREE.Group();

  if (id === 'pistol') {
    // Beretta M92FS
    addPart(g, extrudeProfile([[-0.85, -0.02], [0.95, -0.02], [0.95, 0.32], [-0.85, 0.32]], 0.24, 0.022), mats.bluedSteel, 0.05, 0.2, 0);
    // Open-top exposed barrel
    addPart(g, new THREE.CylinderGeometry(0.088, 0.088, 1.38, 22), mats.bluedSteel, 0.55, 0.36, 0, 0, 0, Math.PI / 2);
    // Frame
    addPart(g, extrudeProfile([[-0.88, -0.15], [0.85, -0.08], [0.85, 0.1], [-0.88, 0.1]], 0.22, 0.018), mats.gunmetal, 0.02, 0.04, 0);
    // Grip frame
    addPart(g, extrudeProfile([[-0.82, 0.06], [-0.3, 0.06], [-0.52, -0.95], [-1.06, -0.9]], 0.24, 0.022), mats.gunmetal, 0.02, 0.0, 0);
    // Walnut grip panels (both sides)
    addPart(g, extrudeProfile([[-0.76, -0.02], [-0.38, -0.02], [-0.56, -0.82], [-0.96, -0.78]], 0.045, 0.014), mats.walnut, 0.02, 0.0, 0.14);
    addPart(g, extrudeProfile([[-0.76, -0.02], [-0.38, -0.02], [-0.56, -0.82], [-0.96, -0.78]], 0.045, 0.014), mats.walnut, 0.02, 0.0, -0.14);
    // Brass medallions
    addPart(g, new THREE.CylinderGeometry(0.08, 0.08, 0.02, 18), mats.brass, -0.68, -0.44, 0.175, Math.PI / 2, 0, 0);
    addPart(g, new THREE.CylinderGeometry(0.08, 0.08, 0.02, 18), mats.brass, -0.68, -0.44, -0.175, Math.PI / 2, 0, 0);
    // Trigger guard + trigger
    addPart(g, new THREE.TorusGeometry(0.18, 0.03, 10, 20, Math.PI * 1.15), mats.gunmetal, -0.06, -0.12, 0, 0, 0, Math.PI * 0.92);
    addPart(g, new THREE.BoxGeometry(0.05, 0.22, 0.05), mats.matteBlack, -0.06, -0.1, 0, 0, 0, -0.22);
    // Hammer + sights
    addPart(g, new THREE.BoxGeometry(0.12, 0.18, 0.07), mats.matteBlack, -0.88, 0.26, 0, 0, 0, 0.4);
    addPart(g, new THREE.BoxGeometry(0.09, 0.09, 0.08), mats.matteBlack, 0.92, 0.56, 0);
    addPart(g, new THREE.BoxGeometry(0.12, 0.09, 0.18), mats.matteBlack, -0.68, 0.56, 0);
    // Magazine floorplate
    addPart(g, new THREE.BoxGeometry(0.56, 0.08, 0.23), mats.matteBlack, -0.78, -0.96, 0, 0, 0, 0.08);
    g.scale.setScalar(1.15);
    return g;
  }

  if (id === 'revolver') {
    // .357 Magnum Stainless Revolver
    addPart(g, extrudeProfile([[-0.65, -0.14], [0.22, -0.14], [0.22, 0.34], [-0.72, 0.34], [-0.88, 0.14]], 0.22, 0.024), mats.stainless, -0.22, 0.08, 0);
    // Heavy vented barrel + underlug
    addPart(g, new THREE.CylinderGeometry(0.1, 0.1, 1.85, 22), mats.stainless, 0.92, 0.26, 0, 0, 0, Math.PI / 2);
    addPart(g, new THREE.BoxGeometry(1.78, 0.15, 0.16), mats.stainless, 0.92, 0.12, 0);
    // Ejector rod shroud
    addPart(g, new THREE.CylinderGeometry(0.042, 0.042, 0.9, 14), mats.gunmetal, 0.52, 0.04, 0, 0, 0, Math.PI / 2);
    // Fluted cylinder
    const cyl = addPart(g, new THREE.CylinderGeometry(0.24, 0.24, 0.48, 24), mats.stainless, -0.24, 0.12, 0, 0, 0, Math.PI / 2);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      addPart(cyl, new THREE.CylinderGeometry(0.048, 0.048, 0.36, 12), mats.matteBlack, 0, 0.22 * Math.sin(a), 0.22 * Math.cos(a), 0, 0, 0);
    }
    // Mahogany curved grip
    addPart(g, extrudeProfile([[-0.22, 0.02], [0.2, 0.02], [-0.08, -0.88], [-0.62, -0.88]], 0.24, 0.032), mats.mahogany, -0.86, 0.0, 0);
    // Brass medallions
    addPart(g, new THREE.CylinderGeometry(0.065, 0.065, 0.02, 16), mats.brass, -1.06, -0.44, 0.15, Math.PI / 2, 0, 0);
    addPart(g, new THREE.CylinderGeometry(0.065, 0.065, 0.02, 16), mats.brass, -1.06, -0.44, -0.15, Math.PI / 2, 0, 0);
    // Trigger guard + hammer + front ramp sight
    addPart(g, new THREE.TorusGeometry(0.18, 0.028, 10, 20, Math.PI * 1.15), mats.stainless, -0.34, -0.18, 0, 0, 0, Math.PI * 0.92);
    addPart(g, new THREE.BoxGeometry(0.16, 0.06, 0.07), mats.stainless, -0.96, 0.42, 0, 0, 0, 0.45);
    addPart(g, extrudeProfile([[-0.12, 0], [0.1, 0], [0.06, 0.13], [-0.04, 0.13]], 0.055, 0.008), mats.matteBlack, 1.72, 0.36, 0);
    g.scale.setScalar(1.0);
    return g;
  }

  if (id === 'shotgun') {
    // Classic side-by-side double-barrel hunting shotgun
    // Twin blued barrels
    addPart(g, new THREE.CylinderGeometry(0.055, 0.062, 2.35, 18), mats.bluedSteel, 1.15, 0.12, 0.058, 0, 0, Math.PI / 2);
    addPart(g, new THREE.CylinderGeometry(0.055, 0.062, 2.35, 18), mats.bluedSteel, 1.15, 0.12, -0.058, 0, 0, Math.PI / 2);
    addPart(g, new THREE.BoxGeometry(2.3, 0.025, 0.045), mats.bluedSteel, 1.15, 0.18, 0);
    // Brass bead front sight
    addPart(g, new THREE.SphereGeometry(0.024, 12, 12), mats.brass, 2.28, 0.21, 0);
    // Engraved silver receiver
    addPart(g, extrudeProfile([[-0.42, -0.08], [0.24, -0.08], [0.24, 0.18], [-0.42, 0.18]], 0.19, 0.02), mats.stainless, -0.18, 0.05, 0);
    // Walnut forend
    addPart(g, extrudeProfile([[-0.5, -0.05], [0.65, -0.02], [0.58, 0.1], [-0.5, 0.1]], 0.18, 0.022), mats.walnut, 0.56, 0.0, 0);
    // Sculpted Turkish walnut stock
    addPart(g, extrudeProfile([[-1.85, -0.58], [-1.72, -0.05], [-0.72, 0.1], [-0.42, 0.08], [-0.42, -0.12], [-0.72, -0.14], [-1.05, -0.34], [-1.75, -0.58]], 0.16, 0.026), mats.walnut, -0.18, 0.02, 0);
    // Steel buttplate
    addPart(g, new THREE.BoxGeometry(0.06, 0.58, 0.18), mats.stainless, -2.02, -0.29, 0, 0, 0, -0.14);
    // Top lever + trigger guard
    addPart(g, new THREE.BoxGeometry(0.18, 0.04, 0.06), mats.stainless, -0.42, 0.24, 0, 0, 0, -0.2);
    addPart(g, new THREE.TorusGeometry(0.11, 0.018, 10, 18, Math.PI * 1.15), mats.stainless, -0.52, -0.12, 0, 0, 0, Math.PI * 0.92);
    g.scale.setScalar(0.88);
    return g;
  }

  if (id === 'pump_shotgun') {
    // Matte tactical pump-action shotgun
    addPart(g, new THREE.CylinderGeometry(0.06, 0.065, 2.38, 20), mats.bluedSteel, 1.15, 0.16, 0, 0, 0, Math.PI / 2);
    // Ventilated rib
    addPart(g, new THREE.BoxGeometry(2.3, 0.025, 0.04), mats.matteBlack, 1.15, 0.23, 0);
    // Tubular magazine
    addPart(g, new THREE.CylinderGeometry(0.052, 0.052, 1.65, 18), mats.matteBlack, 0.78, 0.03, 0, 0, 0, Math.PI / 2);
    // Ribbed pump forend
    const pump = addPart(g, new THREE.CylinderGeometry(0.088, 0.088, 0.68, 20), mats.polymer, 0.95, 0.03, 0, 0, 0, Math.PI / 2);
    for (let i = -4; i <= 4; i++) {
      addPart(pump, new THREE.TorusGeometry(0.089, 0.008, 8, 20), mats.rubber, 0, i * 0.068, 0, Math.PI / 2, 0, 0);
    }
    // Receiver
    addPart(g, new THREE.BoxGeometry(0.76, 0.25, 0.18), mats.matteBlack, -0.25, 0.1, 0);
    addPart(g, new THREE.BoxGeometry(0.28, 0.09, 0.02), mats.stainless, -0.18, 0.13, 0.095);
    // Tactical stock + pistol grip
    addPart(g, extrudeProfile([[-1.85, -0.52], [-1.72, 0.05], [-0.62, 0.16], [-0.62, -0.05], [-1.05, -0.12], [-1.75, -0.52]], 0.15, 0.024), mats.polymer, -0.05, -0.02, 0);
    addPart(g, extrudeProfile([[-0.82, 0.0], [-0.58, 0.0], [-0.74, -0.54], [-0.96, -0.5]], 0.12, 0.02), mats.polymer, -0.06, -0.04, 0);
    addPart(g, new THREE.BoxGeometry(0.09, 0.56, 0.17), mats.rubber, -1.9, -0.25, 0, 0, 0, -0.08);
    addPart(g, new THREE.TorusGeometry(0.11, 0.018, 10, 18, Math.PI * 1.15), mats.matteBlack, -0.46, -0.08, 0, 0, 0, Math.PI * 0.92);
    addPart(g, new THREE.SphereGeometry(0.024, 12, 12), mats.brass, 2.28, 0.25, 0);
    g.scale.setScalar(0.86);
    return g;
  }

  if (id === 'carbine') {
    // Wood & steel rapid hunting carbine
    addPart(g, new THREE.CylinderGeometry(0.048, 0.058, 2.2, 20), mats.bluedSteel, 1.1, 0.16, 0, 0, 0, Math.PI / 2);
    // Brass front sight
    addPart(g, new THREE.BoxGeometry(0.1, 0.09, 0.05), mats.brass, 2.08, 0.24, 0);
    // Barrel band
    addPart(g, new THREE.BoxGeometry(0.09, 0.24, 0.19), mats.bluedSteel, 0.98, 0.1, 0);
    // Receiver + bolt
    addPart(g, new THREE.BoxGeometry(0.72, 0.19, 0.17), mats.bluedSteel, -0.25, 0.14, 0);
    addPart(g, new THREE.CylinderGeometry(0.022, 0.022, 0.16, 10), mats.stainless, -0.35, 0.14, 0.12, Math.PI / 2, 0, 0);
    addPart(g, new THREE.SphereGeometry(0.036, 12, 12), mats.stainless, -0.35, 0.14, 0.2);
    // Curved detachable magazine
    addPart(g, extrudeProfile([[-0.18, 0.04], [0.16, 0.04], [0.34, -0.58], [0.02, -0.62]], 0.11, 0.014), mats.matteBlack, -0.1, -0.04, 0);
    // Checkered walnut stock
    addPart(g, extrudeProfile([[-1.82, -0.5], [-1.72, 0.06], [-0.55, 0.14], [1.05, 0.14], [1.12, 0.02], [-0.45, -0.05], [-0.88, -0.28], [-1.72, -0.52]], 0.15, 0.026), mats.walnut, -0.05, 0.0, 0);
    addPart(g, new THREE.BoxGeometry(0.06, 0.56, 0.17), mats.rubber, -1.87, -0.23, 0, 0, 0, -0.06);
    addPart(g, new THREE.TorusGeometry(0.11, 0.018, 10, 18, Math.PI * 1.15), mats.matteBlack, -0.54, -0.08, 0, 0, 0, Math.PI * 0.92);
    g.scale.setScalar(0.88);
    return g;
  }

  if (id === 'lever_rifle') {
    // Classic Winchester Brass-Receiver Lever-Action Rifle
    // Octagonal blued barrel
    addPart(g, new THREE.CylinderGeometry(0.048, 0.056, 2.25, 8), mats.bluedSteel, 1.15, 0.16, 0, 0, 0, Math.PI / 2);
    // Under-barrel tube magazine
    addPart(g, new THREE.CylinderGeometry(0.038, 0.038, 2.15, 16), mats.bluedSteel, 1.08, 0.05, 0, 0, 0, Math.PI / 2);
    // Brass receiver (signature detail!)
    addPart(g, new THREE.BoxGeometry(0.76, 0.28, 0.17), mats.brass, -0.28, 0.12, 0);
    // Brass barrel bands
    addPart(g, new THREE.BoxGeometry(0.08, 0.23, 0.18), mats.brass, 0.85, 0.11, 0);
    addPart(g, new THREE.BoxGeometry(0.08, 0.21, 0.15), mats.brass, 1.9, 0.11, 0);
    // Iconic brass lever loop
    addPart(g, new THREE.TorusGeometry(0.15, 0.022, 10, 20), mats.brass, -0.52, -0.18, 0);
    addPart(g, new THREE.BoxGeometry(0.28, 0.038, 0.045), mats.brass, -0.34, -0.06, 0, 0, 0, 0.32);
    // Walnut forend + straight-grip stock
    addPart(g, new THREE.BoxGeometry(0.95, 0.16, 0.16), mats.walnut, 0.45, 0.05, 0);
    addPart(g, extrudeProfile([[-1.88, -0.5], [-1.76, 0.06], [-0.66, 0.14], [-0.66, -0.06], [-1.1, -0.18], [-1.78, -0.52]], 0.14, 0.024), mats.walnut, -0.02, 0.0, 0);
    // Brass buttplate + exposed hammer + iron sights
    addPart(g, new THREE.BoxGeometry(0.06, 0.54, 0.16), mats.brass, -1.9, -0.23, 0, 0, 0, -0.1);
    addPart(g, new THREE.BoxGeometry(0.1, 0.14, 0.05), mats.bluedSteel, -0.7, 0.28, 0, 0, 0, 0.45);
    addPart(g, new THREE.BoxGeometry(0.06, 0.09, 0.04), mats.bluedSteel, 2.15, 0.24, 0);
    g.scale.setScalar(0.86);
    return g;
  }

  if (id === 'sniper') {
    // Bolt-action precision walnut hunting rifle with optical scope
    addPart(g, new THREE.CylinderGeometry(0.044, 0.058, 2.48, 20), mats.stainless, 1.25, 0.16, 0, 0, 0, Math.PI / 2);
    // Receiver + chrome bolt handle
    addPart(g, new THREE.CylinderGeometry(0.095, 0.095, 0.8, 20), mats.bluedSteel, -0.2, 0.16, 0, 0, 0, Math.PI / 2);
    addPart(g, new THREE.CylinderGeometry(0.022, 0.022, 0.22, 10), mats.stainless, -0.45, 0.1, 0.14, Math.PI / 2, 0.35, 0);
    addPart(g, new THREE.SphereGeometry(0.044, 14, 14), mats.stainless, -0.48, 0.05, 0.25);
    // Walnut stock with cheek riser & buttpad
    addPart(g, extrudeProfile([[-1.92, -0.52], [-1.78, 0.12], [-0.55, 0.12], [0.95, 0.12], [0.95, -0.02], [-0.35, -0.06], [-0.72, -0.24], [-1.05, -0.32], [-1.82, -0.52]], 0.16, 0.028), mats.walnut, -0.05, -0.01, 0);
    addPart(g, new THREE.BoxGeometry(0.09, 0.62, 0.18), mats.rubber, -1.96, -0.22, 0, 0, 0, -0.06);
    // Detachable box magazine
    addPart(g, new THREE.BoxGeometry(0.32, 0.16, 0.1), mats.matteBlack, -0.06, -0.09, 0);
    addPart(g, new THREE.TorusGeometry(0.11, 0.018, 10, 18, Math.PI * 1.15), mats.matteBlack, -0.52, -0.09, 0, 0, 0, Math.PI * 0.92);
    // Large optical rifle scope
    addScope(g, mats, -0.08, 0.28, 0.88, false);
    g.scale.setScalar(0.84);
    return g;
  }

  // semi_sniper: Modern Tactical DMR Rifle
  addPart(g, new THREE.BoxGeometry(0.88, 0.32, 0.18), mats.gunmetal, -0.25, 0.09, 0);
  // Vented M-LOK handguard
  const hg = addPart(g, new THREE.BoxGeometry(1.22, 0.23, 0.19), mats.gunmetal, 0.78, 0.13, 0);
  for (let i = -2; i <= 2; i++) {
    addPart(hg, new THREE.BoxGeometry(0.16, 0.055, 0.2), mats.matteBlack, i * 0.22, 0.0, 0);
  }
  // Barrel + flash hider muzzle brake
  addPart(g, new THREE.CylinderGeometry(0.044, 0.048, 0.65, 18), mats.matteBlack, 1.62, 0.15, 0, 0, 0, Math.PI / 2);
  addPart(g, new THREE.CylinderGeometry(0.058, 0.058, 0.2, 16), mats.matteBlack, 1.98, 0.15, 0, 0, 0, Math.PI / 2);
  // Folding bipod under handguard
  addPart(g, new THREE.BoxGeometry(0.22, 0.09, 0.16), mats.matteBlack, 1.12, -0.04, 0);
  addPart(g, new THREE.CylinderGeometry(0.025, 0.028, 0.56, 12), mats.matteBlack, 1.36, -0.09, 0.06, 0, 0, Math.PI / 2);
  addPart(g, new THREE.CylinderGeometry(0.025, 0.028, 0.56, 12), mats.matteBlack, 1.36, -0.09, -0.06, 0, 0, Math.PI / 2);
  // Buffer tube + adjustable tactical stock
  addPart(g, new THREE.CylinderGeometry(0.068, 0.068, 0.65, 16), mats.matteBlack, -1.02, 0.13, 0, 0, 0, Math.PI / 2);
  addPart(g, extrudeProfile([[-1.82, -0.45], [-1.72, 0.2], [-1.1, 0.2], [-1.1, -0.05], [-1.52, -0.42]], 0.17, 0.022), mats.polymer, -0.08, -0.02, 0);
  addPart(g, new THREE.BoxGeometry(0.08, 0.62, 0.19), mats.rubber, -1.9, -0.14, 0);
  // Pistol grip
  addPart(g, extrudeProfile([[-0.68, -0.02], [-0.46, -0.02], [-0.58, -0.58], [-0.82, -0.54]], 0.13, 0.02), mats.polymer, -0.06, -0.04, 0);
  // Smoked translucent magazine with brass cartridges visible inside
  addPart(g, new THREE.BoxGeometry(0.32, 0.48, 0.11), mats.smokedMag, 0.04, -0.26, 0, 0, 0, -0.08);
  for (let i = 0; i < 4; i++) {
    addPart(g, new THREE.CylinderGeometry(0.022, 0.022, 0.22, 10), mats.brass, 0.04, -0.15 - i * 0.08, 0, 0, 0, Math.PI / 2);
  }
  // Tactical optic scope with flip caps
  addScope(g, mats, 0.02, 0.28, 0.85, true);
  g.scale.setScalar(0.84);
  return g;
}

export function WeaponViewer3D({ weaponId, className = 'h-[320px] sm:h-[380px]' }: WeaponViewer3DProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const activeWeaponRef = useRef<WeaponId>(weaponId);
  const autoRotateRef = useRef<boolean>(true);
  const sweepAngleRef = useRef<number>(0);
  const sweepDirRef = useRef<1 | -1>(1);
  const [autoRotate, setAutoRotate] = useState(true);
  const [angleDeg, setAngleDeg] = useState(175); // 0..350° scale

  const modelGroupRef = useRef<THREE.Group | null>(null);
  const materialsRef = useRef<MaterialPalette | null>(null);
  const setAngleExternalRef = useRef<((deg: number) => void) | null>(null);
  const resetViewRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    autoRotateRef.current = autoRotate;
  }, [autoRotate]);

  // Swap 3D weapon geometry whenever weaponId changes without tearing down WebGL context
  useEffect(() => {
    activeWeaponRef.current = weaponId;
    const holder = modelGroupRef.current;
    const mats = materialsRef.current;
    if (!holder || !mats) return;

    while (holder.children.length > 0) {
      const child = holder.children.pop();
      if (child) {
        child.traverse((obj) => {
          if (obj instanceof THREE.Mesh) {
            obj.geometry.dispose();
          }
        });
      }
    }

    const built = buildWeapon3D(weaponId, mats);
    holder.add(built);
    sweepAngleRef.current = 0;
    sweepDirRef.current = 1;
    holder.rotation.y = 0;
    setAngleDeg(175);
  }, [weaponId]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareWebGL();
    const width = Math.max(240, container.clientWidth);
    const height = Math.max(200, container.clientHeight);

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      alpha: true,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.fog = new THREE.Fog(0x0b1220, 7, 16);

    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(34, width / height, 0.1, 40);
    camera.position.set(0, 0.65, 5.2);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.08;
    controls.enablePan = false;
    controls.minDistance = 2.6;
    controls.maxDistance = 8.5;
    controls.minPolarAngle = Math.PI * 0.2;
    controls.maxPolarAngle = Math.PI * 0.68;
    controls.target.set(0, 0.02, 0);

    // Pause auto-sweep cleanly when user grabs the weapon
    const onControlStart = () => {
      autoRotateRef.current = false;
      setAutoRotate(false);
    };
    controls.addEventListener('start', onControlStart);

    // Warm/cool studio 3-point lighting rig
    const hemi = new THREE.HemisphereLight(0xbde0fe, 0x2b1d12, 0.9);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfff1d6, 2.4);
    keyLight.position.set(4.5, 5.5, 4.5);
    if (!isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.camera.near = 1;
      keyLight.shadow.camera.far = 16;
      keyLight.shadow.camera.left = -3.2;
      keyLight.shadow.camera.right = 3.2;
      keyLight.shadow.camera.top = 2.4;
      keyLight.shadow.camera.bottom = -2.4;
      keyLight.shadow.bias = -0.0005;
      keyLight.shadow.normalBias = 0.02;
    }
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x7dd3fc, 1.45);
    rimLight.position.set(-4.5, 2.8, -4.2);
    scene.add(rimLight);

    const fillLight = new THREE.DirectionalLight(0xfbbf24, 0.55);
    fillLight.position.set(-2.5, -1.2, 3.5);
    scene.add(fillLight);

    // Subtle metallic turntable pedestal ring & grounded contact shadow
    const shadowTex = createShadowTexture();
    const shadowPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(5.6, 2.6),
      new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false, opacity: 0.65 })
    );
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.position.y = -0.96;
    scene.add(shadowPlane);

    const ring = new THREE.Mesh(
      new THREE.RingGeometry(2.05, 2.12, 72),
      new THREE.MeshBasicMaterial({ color: 0xf59e0b, transparent: true, opacity: 0.34, side: THREE.DoubleSide })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = -0.94;
    scene.add(ring);

    const mats = createMaterialPalette(isSoftwareGl);
    materialsRef.current = mats;

    const holder = new THREE.Group();
    modelGroupRef.current = holder;
    holder.add(buildWeapon3D(activeWeaponRef.current, mats));
    scene.add(holder);

    setAngleExternalRef.current = (deg: number) => {
      const clamped = Math.max(0, Math.min(MAX_SWEEP_DEG, deg));
      sweepAngleRef.current = THREE.MathUtils.degToRad(clamped - MAX_SWEEP_DEG / 2);
      holder.rotation.y = sweepAngleRef.current;
      setAngleDeg(Math.round(clamped));
    };

    resetViewRef.current = () => {
      camera.position.set(0, 0.65, 5.2);
      controls.target.set(0, 0.02, 0);
      controls.update();
      sweepAngleRef.current = 0;
      sweepDirRef.current = 1;
      holder.rotation.y = 0;
      autoRotateRef.current = true;
      setAutoRotate(true);
      setAngleDeg(175);
    };

    const handleResize = () => {
      if (!container) return;
      const w = Math.max(240, container.clientWidth);
      const h = Math.max(200, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    const resizeObs = new ResizeObserver(handleResize);
    resizeObs.observe(container);

    let frameId = 0;
    let disposed = false;
    let lastTime = performance.now();
    let hudEmit = 0;

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (!gl || typeof gl.fenceSync !== 'function') {
        frameId = window.setTimeout(cb, 80);
        return;
      }
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    function tick() {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min(0.05, Math.max(0, (now - lastTime) / 1000));
      lastTime = now;

      if (autoRotateRef.current) {
        // Smooth 350° sweep around its own vertical axis (-175° <-> +175°)
        sweepAngleRef.current += dt * 0.62 * sweepDirRef.current;
        if (sweepAngleRef.current >= HALF_SWEEP_RAD) {
          sweepAngleRef.current = HALF_SWEEP_RAD;
          sweepDirRef.current = -1;
        } else if (sweepAngleRef.current <= -HALF_SWEEP_RAD) {
          sweepAngleRef.current = -HALF_SWEEP_RAD;
          sweepDirRef.current = 1;
        }
        holder.rotation.y = sweepAngleRef.current;
        hudEmit += dt;
        if (hudEmit >= 0.08) {
          hudEmit = 0;
          const deg = Math.round(THREE.MathUtils.radToDeg(sweepAngleRef.current) + MAX_SWEEP_DEG / 2);
          setAngleDeg(Math.max(0, Math.min(MAX_SWEEP_DEG, deg)));
        }
      }

      controls.update();
      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    }

    if (isSoftwareGl) {
      renderer.render(scene, camera);
      afterDraw(tick);
    } else {
      renderer.compile(scene, camera);
      frameId = requestAnimationFrame(tick);
    }

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObs.disconnect();
      controls.removeEventListener('start', onControlStart);
      controls.dispose();
      shadowTex.dispose();
      (shadowPlane.material as THREE.Material).dispose();
      shadowPlane.geometry.dispose();
      (ring.material as THREE.Material).dispose();
      ring.geometry.dispose();
      holder.traverse((obj) => {
        if (obj instanceof THREE.Mesh) obj.geometry.dispose();
      });
      mats.dispose();
      renderer.dispose();
      if (renderer.domElement.parentElement === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  const def = WEAPON_MAP[weaponId];

  return (
    <div className="relative rounded-2xl border border-white/10 overflow-hidden bg-gradient-to-b from-slate-900 via-slate-950 to-[#070b14]">
      {/* Top minimal spec header */}
      <div className="absolute top-3 left-3.5 right-3.5 z-10 flex items-start justify-between gap-2 pointer-events-none">
        <div>
          <div className="text-[11px] font-semibold text-amber-300 leading-none">
            {def.category} · {def.caliber}
          </div>
          <div className="font-display text-xl sm:text-2xl font-bold text-white leading-tight mt-0.5">
            {def.name}
          </div>
        </div>
        <div className="font-mono-num text-xs font-bold text-cyan-300 bg-slate-950/85 border border-white/10 rounded-lg px-2.5 py-1">
          {angleDeg}° / 350°
        </div>
      </div>

      {/* Isolated WebGL canvas mount */}
      <div ref={mountRef} className={`w-full ${className} cursor-grab active:cursor-grabbing`} />

      {/* Bottom solid control dock (zero backdrop-filter over WebGL) */}
      <div className="px-3.5 py-2.5 border-t border-white/10 bg-[#0b1220] flex flex-wrap items-center gap-2.5">
        <button
          onClick={() => setAutoRotate((v) => !v)}
          className={`app-btn min-h-[38px] px-3 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
            autoRotate ? 'bg-amber-500 text-slate-950' : 'bg-white/10 text-slate-100'
          }`}
        >
          {autoRotate ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
          <span>{autoRotate ? 'Durdur' : '350° Dön'}</span>
        </button>

        <input
          type="range"
          min={0}
          max={MAX_SWEEP_DEG}
          value={angleDeg}
          onChange={(e) => {
            setAutoRotate(false);
            setAngleExternalRef.current?.(Number(e.target.value));
          }}
          aria-label="350 derece döndürme açısı"
          className="flex-1 min-w-[110px] accent-amber-400 cursor-pointer"
        />

        <button
          onClick={() => resetViewRef.current?.()}
          className="app-btn min-h-[38px] px-2.5 rounded-xl bg-white/10 text-slate-200 text-xs font-semibold flex items-center gap-1 cursor-pointer"
          title="Kamerayı sıfırla"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Sıfırla</span>
        </button>

        <button
          onClick={() => soundEngine.playWeaponShot(weaponId)}
          className="app-btn min-h-[38px] px-3 rounded-xl bg-white/10 text-amber-300 text-xs font-semibold flex items-center gap-1 cursor-pointer whitespace-nowrap"
        >
          <Volume2 className="w-3.5 h-3.5" />
          <span>Atış Sesi</span>
        </button>
      </div>
    </div>
  );
}
