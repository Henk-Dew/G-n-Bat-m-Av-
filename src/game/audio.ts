import { TargetSpecies, WeaponId } from '../types';

import shotPistolUrl from '../assets/audio/shot_pistol.mp3';
import shotRevolverUrl from '../assets/audio/shot_revolver.mp3';
import shotDoubleUrl from '../assets/audio/shot_double_barrel.mp3';
import shotPumpUrl from '../assets/audio/shot_pump_shotgun.mp3';
import shotCarbineUrl from '../assets/audio/shot_carbine.mp3';
import shotLeverUrl from '../assets/audio/shot_lever_rifle.mp3';
import shotSniperUrl from '../assets/audio/shot_sniper.mp3';
import shotSemiSniperUrl from '../assets/audio/shot_semi_sniper.mp3';

import reloadPistolUrl from '../assets/audio/reload_pistol.mp3';
import reloadRevolverUrl from '../assets/audio/reload_revolver.mp3';
import reloadShotgunUrl from '../assets/audio/reload_shotgun.mp3';
import reloadRifleUrl from '../assets/audio/reload_rifle.mp3';

const SHOT_AUDIO_URLS: Record<WeaponId, { url: string; gain: number }> = {
  pistol: { url: shotPistolUrl, gain: 0.78 },
  revolver: { url: shotRevolverUrl, gain: 0.92 },
  shotgun: { url: shotDoubleUrl, gain: 0.96 },
  pump_shotgun: { url: shotPumpUrl, gain: 0.92 },
  carbine: { url: shotCarbineUrl, gain: 0.76 },
  lever_rifle: { url: shotLeverUrl, gain: 0.88 },
  sniper: { url: shotSniperUrl, gain: 1.0 },
  semi_sniper: { url: shotSemiSniperUrl, gain: 0.92 },
};

const RELOAD_AUDIO_URLS: Record<'pistol' | 'revolver' | 'shotgun' | 'rifle', { url: string; gain: number }> = {
  pistol: { url: reloadPistolUrl, gain: 0.65 },
  revolver: { url: reloadRevolverUrl, gain: 0.62 },
  shotgun: { url: reloadShotgunUrl, gain: 0.7 },
  rifle: { url: reloadRifleUrl, gain: 0.7 },
};

class RetroAudioEngine {
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private muted = false;
  private shotBuffers: Partial<Record<WeaponId, AudioBuffer>> = {};
  private reloadBuffers: Partial<Record<'pistol' | 'revolver' | 'shotgun' | 'rifle', AudioBuffer>> = {};
  private weaponAudioLoading = false;

  public setMuted(mute: boolean) {
    this.muted = mute;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public unlock() {
    if (typeof window === 'undefined') return;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.createNoiseBuffer();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    this.preloadWeaponAudio();
  }

  private preloadWeaponAudio() {
    if (this.weaponAudioLoading || !this.ctx) return;
    this.weaponAudioLoading = true;
    const ctx = this.ctx;

    const decodeInto = async (url: string): Promise<AudioBuffer | null> => {
      try {
        const res = await fetch(url);
        if (!res.ok) return null;
        const ab = await res.arrayBuffer();
        return await ctx.decodeAudioData(ab);
      } catch {
        return null;
      }
    };

    (Object.keys(SHOT_AUDIO_URLS) as WeaponId[]).forEach((weapon) => {
      decodeInto(SHOT_AUDIO_URLS[weapon].url).then((buf) => {
        if (buf) this.shotBuffers[weapon] = buf;
      });
    });

    (Object.keys(RELOAD_AUDIO_URLS) as ('pistol' | 'revolver' | 'shotgun' | 'rifle')[]).forEach((key) => {
      decodeInto(RELOAD_AUDIO_URLS[key].url).then((buf) => {
        if (buf) this.reloadBuffers[key] = buf;
      });
    });
  }

  private playBuffer(ctx: AudioContext, buffer: AudioBuffer, gainVal: number, rateJitter = 0.035) {
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.playbackRate.value = 1 + (Math.random() * 2 - 1) * rateJitter;
    const gain = ctx.createGain();
    gain.gain.value = gainVal;
    src.connect(gain);
    gain.connect(ctx.destination);
    src.start(ctx.currentTime);
  }

  private createNoiseBuffer() {
    if (!this.ctx) return;
    const sampleRate = this.ctx.sampleRate;
    const length = sampleRate * 1.0;
    const buffer = this.ctx.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buffer;
  }

  private ensureReady(): AudioContext | null {
    if (this.muted) return null;
    this.unlock();
    return this.ctx;
  }

  public playWeaponShot(weapon: WeaponId) {
    const ctx = this.ensureReady();
    if (!ctx) return;
    const realBuf = this.shotBuffers[weapon];
    if (realBuf) {
      this.playBuffer(ctx, realBuf, SHOT_AUDIO_URLS[weapon].gain, 0.035);
      return;
    }
    const now = ctx.currentTime;

    if (weapon === 'pistol') {
      this.playNoise(ctx, now, 0.11, 2200, 'bandpass', 0.34, 0.003);
      this.playTone(ctx, now, 'square', 420, 90, 0.09, 0.18);
      this.playTone(ctx, now + 0.02, 'triangle', 200, 60, 0.09, 0.14);
      return;
    }

    if (weapon === 'revolver') {
      // Heavy booming .357 Magnum crack with cylinder ring
      this.playNoise(ctx, now, 0.22, 1350, 'bandpass', 0.48, 0.002);
      this.playNoise(ctx, now, 0.16, 3600, 'highpass', 0.24, 0.002);
      this.playTone(ctx, now, 'sawtooth', 310, 52, 0.19, 0.28);
      this.playTone(ctx, now + 0.025, 'sine', 1620, 880, 0.16, 0.08);
      return;
    }

    if (weapon === 'shotgun') {
      // Heavy booming double-barrel blast
      this.playNoise(ctx, now, 0.28, 720, 'lowpass', 0.55, 0.004);
      this.playNoise(ctx, now + 0.015, 0.22, 1800, 'bandpass', 0.28, 0.006);
      this.playTone(ctx, now, 'sawtooth', 160, 38, 0.26, 0.32);
      this.playTone(ctx, now + 0.18, 'square', 240, 140, 0.05, 0.09);
      return;
    }

    if (weapon === 'pump_shotgun') {
      // Punchy 12-gauge blast + crisp pump-rack slide clack
      this.playNoise(ctx, now, 0.26, 780, 'lowpass', 0.52, 0.003);
      this.playNoise(ctx, now + 0.01, 0.2, 2200, 'bandpass', 0.28, 0.004);
      this.playTone(ctx, now, 'sawtooth', 180, 42, 0.23, 0.3);
      this.playTone(ctx, now + 0.14, 'square', 460, 260, 0.05, 0.1);
      this.playTone(ctx, now + 0.21, 'square', 320, 560, 0.05, 0.11);
      return;
    }

    if (weapon === 'carbine') {
      // Snappy metallic rapid rifle bark
      this.playNoise(ctx, now, 0.075, 3400, 'highpass', 0.28, 0.002);
      this.playTone(ctx, now, 'sawtooth', 620, 150, 0.065, 0.16);
      this.playTone(ctx, now + 0.01, 'square', 1180, 320, 0.04, 0.08);
      return;
    }

    if (weapon === 'lever_rifle') {
      // Sharp .30-30 crack + classic brass lever snap
      this.playNoise(ctx, now, 0.19, 1750, 'bandpass', 0.44, 0.002);
      this.playTone(ctx, now, 'sawtooth', 380, 68, 0.16, 0.24);
      this.playTone(ctx, now + 0.11, 'square', 680, 420, 0.04, 0.09);
      this.playTone(ctx, now + 0.16, 'triangle', 920, 640, 0.04, 0.08);
      return;
    }

    if (weapon === 'semi_sniper') {
      // Tight supersonic DMR snap + crisp bolt cycling
      this.playNoise(ctx, now, 0.26, 1500, 'lowpass', 0.46, 0.002);
      this.playNoise(ctx, now, 0.14, 4800, 'bandpass', 0.32, 0.002);
      this.playTone(ctx, now, 'sawtooth', 320, 42, 0.24, 0.28);
      this.playTone(ctx, now + 0.03, 'sine', 1750, 760, 0.18, 0.1);
      return;
    }

    // sniper: Thunderous low boom + echoing metallic ping
    this.playNoise(ctx, now, 0.38, 1200, 'lowpass', 0.48, 0.002);
    this.playNoise(ctx, now, 0.18, 4200, 'bandpass', 0.3, 0.002);
    this.playTone(ctx, now, 'sawtooth', 260, 34, 0.36, 0.3);
    this.playTone(ctx, now + 0.05, 'sine', 1480, 620, 0.26, 0.12);
    this.playTone(ctx, now + 0.19, 'triangle', 120, 48, 0.24, 0.12);
  }

  public playEmptyClick() {
    const ctx = this.ensureReady();
    if (!ctx) return;
    const now = ctx.currentTime;
    this.playTone(ctx, now, 'square', 900, 420, 0.035, 0.11);
    this.playTone(ctx, now + 0.045, 'square', 700, 360, 0.03, 0.08);
  }

  public playReload(weapon: WeaponId) {
    const ctx = this.ensureReady();
    if (!ctx) return;
    const reloadKey =
      weapon === 'shotgun' || weapon === 'pump_shotgun'
        ? 'shotgun'
        : weapon === 'revolver'
          ? 'revolver'
          : weapon === 'pistol'
            ? 'pistol'
            : 'rifle';
    const realBuf = this.reloadBuffers[reloadKey];
    if (realBuf) {
      this.playBuffer(ctx, realBuf, RELOAD_AUDIO_URLS[reloadKey].gain, 0.02);
      return;
    }
    const now = ctx.currentTime;
    if (weapon === 'shotgun' || weapon === 'pump_shotgun') {
      this.playTone(ctx, now, 'square', 220, 140, 0.07, 0.12);
      this.playTone(ctx, now + 0.2, 'triangle', 360, 260, 0.08, 0.14);
      this.playTone(ctx, now + 0.4, 'square', 520, 680, 0.06, 0.12);
      return;
    }
    if (weapon === 'revolver') {
      this.playTone(ctx, now, 'triangle', 620, 380, 0.06, 0.11);
      this.playTone(ctx, now + 0.16, 'square', 740, 920, 0.05, 0.09);
      this.playTone(ctx, now + 0.34, 'triangle', 480, 660, 0.07, 0.12);
      return;
    }
    this.playTone(ctx, now, 'square', 380, 260, 0.055, 0.1);
    this.playTone(ctx, now + 0.14, 'square', 520, 760, 0.065, 0.12);
  }

  public playBirdHit(combo: number, isGolden = false) {
    const ctx = this.ensureReady();
    if (!ctx) return;
    const now = ctx.currentTime;
    const pitchBoost = Math.min(combo, 8) * 38;
    if (isGolden) {
      const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5];
      notes.forEach((n, idx) => {
        this.playTone(ctx, now + idx * 0.055, 'square', n, n * 1.02, 0.12, 0.14);
      });
      return;
    }
    this.playTone(ctx, now, 'square', 390 + pitchBoost, 620 + pitchBoost, 0.07, 0.13);
    this.playTone(ctx, now + 0.055, 'triangle', 580 + pitchBoost, 860 + pitchBoost, 0.09, 0.12);
  }

  public playPenaltyHit() {
    const ctx = this.ensureReady();
    if (!ctx) return;
    const now = ctx.currentTime;
    // Harsh retro buzzer descending
    this.playTone(ctx, now, 'sawtooth', 190, 95, 0.18, 0.24);
    this.playTone(ctx, now + 0.11, 'square', 145, 72, 0.22, 0.22);
    this.playNoise(ctx, now, 0.12, 480, 'lowpass', 0.2, 0.01);
  }

  public playBuy() {
    const ctx = this.ensureReady();
    if (!ctx) return;
    const now = ctx.currentTime;
    this.playTone(ctx, now, 'square', 587, 587, 0.06, 0.12);
    this.playTone(ctx, now + 0.06, 'square', 880, 920, 0.11, 0.13);
  }

  public playEquip() {
    const ctx = this.ensureReady();
    if (!ctx) return;
    const now = ctx.currentTime;
    this.playTone(ctx, now, 'triangle', 320, 480, 0.055, 0.11);
  }

  public playCountdownTick(go = false) {
    const ctx = this.ensureReady();
    if (!ctx) return;
    const now = ctx.currentTime;
    if (go) {
      this.playTone(ctx, now, 'square', 523.25, 523.25, 0.09, 0.14);
      this.playTone(ctx, now + 0.07, 'square', 783.99, 1046.5, 0.24, 0.16);
      return;
    }
    this.playTone(ctx, now, 'square', 440, 420, 0.08, 0.12);
  }

  public playMatchEnd() {
    const ctx = this.ensureReady();
    if (!ctx) return;
    const now = ctx.currentTime;
    const seq = [523.25, 659.25, 783.99, 659.25, 1046.5];
    seq.forEach((freq, i) => {
      this.playTone(ctx, now + i * 0.11, 'square', freq, freq, 0.14, 0.14);
    });
  }

  public playRoomPaired() {
    const ctx = this.ensureReady();
    if (!ctx) return;
    const now = ctx.currentTime;
    this.playTone(ctx, now, 'triangle', 440, 554.37, 0.09, 0.12);
    this.playTone(ctx, now + 0.09, 'triangle', 659.25, 880, 0.14, 0.14);
  }

  public playPowerUp(kind: 'focus' | 'eagle') {
    const ctx = this.ensureReady();
    if (!ctx) return;
    const now = ctx.currentTime;
    if (kind === 'focus') {
      // Deep breath-hold optic lock sound
      this.playNoise(ctx, now, 0.28, 600, 'lowpass', 0.16, 0.08);
      this.playTone(ctx, now, 'sine', 220, 440, 0.2, 0.12);
      this.playTone(ctx, now + 0.14, 'triangle', 587.33, 587.33, 0.16, 0.1);
      return;
    }
    // Crisp soaring eagle-eye vision chime
    this.playTone(ctx, now, 'sine', 659.25, 987.77, 0.16, 0.14);
    this.playTone(ctx, now + 0.09, 'triangle', 987.77, 1318.5, 0.22, 0.12);
    this.playTone(ctx, now + 0.18, 'sine', 1567.98, 1760, 0.28, 0.09);
  }

  public playReward() {
    const ctx = this.ensureReady();
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => {
      this.playTone(ctx, now + idx * 0.065, 'triangle', n, n * 1.015, 0.16, 0.14);
    });
    this.playTone(ctx, now + 0.26, 'sine', 1318.5, 1318.5, 0.26, 0.1);
  }

  public playBirdCall(species: TargetSpecies, pan = 0, volumeScale = 1) {
    const ctx = this.ensureReady();
    if (!ctx) return;
    const now = ctx.currentTime;
    const vol = Math.max(0.15, Math.min(1.2, volumeScale));
    const out = this.createPannedOutput(ctx, pan);

    if (species === 'duck') {
      // Authentic nasal mallard "vak-vak-vak" cadence
      const counts = Math.random() > 0.45 ? 3 : 2;
      for (let i = 0; i < counts; i++) {
        const t = now + i * 0.17;
        const f0 = 330 - i * 24 + (Math.random() - 0.5) * 18;
        this.playFormantQuack(ctx, out, t, f0, 0.125, 0.11 * vol);
      }
      return;
    }

    if (species === 'partridge') {
      // Rhythmic chukar partridge "kık-kık-kırak" call
      const pulses = [0, 0.085, 0.175];
      pulses.forEach((offset, idx) => {
        const t = now + offset;
        const fStart = idx < 2 ? 1280 + idx * 140 : 1580;
        const fEnd = idx < 2 ? 1680 + idx * 120 : 1020;
        const dur = idx < 2 ? 0.055 : 0.115;
        this.playPannedTone(ctx, out, t, 'triangle', fStart, fEnd, dur, 0.085 * vol);
        this.playPannedNoise(ctx, out, t, dur * 0.85, 2200, 'bandpass', 0.045 * vol, 0.005, 4.5);
      });
      return;
    }

    if (species === 'hawk') {
      // Piercing descending raptor screech with subtle air hiss
      this.playPannedTone(ctx, out, now, 'sawtooth', 2650, 1220, 0.42, 0.075 * vol, 14, 48);
      this.playPannedNoise(ctx, out, now + 0.01, 0.36, 2850, 'bandpass', 0.065 * vol, 0.03, 5.2);
      this.playPannedTone(ctx, out, now + 0.015, 'sine', 3020, 1480, 0.36, 0.04 * vol);
      return;
    }

    if (species === 'golden') {
      // Bright fluting golden oriole melodic whistle ("fiyü-liyüü")
      const notes: [number, number, number, number][] = [
        [0, 1520, 2120, 0.13],
        [0.145, 2240, 1780, 0.14],
        [0.3, 1860, 2480, 0.19],
      ];
      for (const [off, f0, f1, dur] of notes) {
        this.playPannedTone(ctx, out, now + off, 'sine', f0, f1, dur, 0.085 * vol, 8, 16);
        this.playPannedTone(ctx, out, now + off, 'triangle', f0 * 0.5, f1 * 0.5, dur, 0.025 * vol);
      }
      return;
    }

    if (species === 'endangered_blue') {
      // Deep resonant bugling crane call with tremolo vibrato
      this.playPannedTone(ctx, out, now, 'sawtooth', 620, 760, 0.22, 0.055 * vol, 24, 34);
      this.playPannedTone(ctx, out, now + 0.14, 'triangle', 760, 610, 0.34, 0.065 * vol, 18, 28);
      this.playPannedNoise(ctx, out, now + 0.02, 0.42, 950, 'bandpass', 0.045 * vol, 0.04, 6);
      return;
    }

    // endangered_rose: Soft nasal honking flamingo double-call
    for (let i = 0; i < 2; i++) {
      const t = now + i * 0.19;
      this.playFormantQuack(ctx, out, t, 460 - i * 35, 0.14, 0.075 * vol, 880);
    }
  }

  public playBirdHitCry(species: TargetSpecies, pan = 0, isProtected = false) {
    const ctx = this.ensureReady();
    if (!ctx) return;
    const now = ctx.currentTime;
    const out = this.createPannedOutput(ctx, pan);

    if (species === 'duck') {
      // Dramatic loud startled duck cry: rising crack into falling raspy shriek
      this.playFormantQuack(ctx, out, now, 620, 0.28, 0.24, 1750);
      this.playPannedTone(ctx, out, now + 0.02, 'sawtooth', 980, 320, 0.36, 0.13, 28, 95);
      this.playPannedNoise(ctx, out, now, 0.24, 1900, 'bandpass', 0.1, 0.008, 3.2);
      return;
    }

    if (species === 'partridge') {
      // Panicked high-pitched descending cackle cry
      this.playPannedTone(ctx, out, now, 'sawtooth', 2150, 740, 0.34, 0.12, 34, 120);
      this.playPannedTone(ctx, out, now + 0.06, 'triangle', 1780, 610, 0.28, 0.11, 26, 80);
      this.playPannedNoise(ctx, out, now, 0.22, 2600, 'bandpass', 0.09, 0.006, 4.0);
      return;
    }

    if (species === 'hawk') {
      // Piercing sky-splitting hawk scream dropping steeply
      this.playPannedTone(ctx, out, now, 'sawtooth', 3380, 920, 0.52, 0.13, 22, 110);
      this.playPannedTone(ctx, out, now + 0.015, 'sine', 3620, 1180, 0.44, 0.08);
      this.playPannedNoise(ctx, out, now, 0.38, 3100, 'bandpass', 0.11, 0.015, 4.5);
      return;
    }

    if (species === 'golden') {
      // Startled bright oriole shriek turning into sharp falling whistle
      this.playPannedTone(ctx, out, now, 'triangle', 2780, 1140, 0.36, 0.14, 24, 85);
      this.playPannedTone(ctx, out, now + 0.04, 'sine', 2460, 880, 0.34, 0.1);
      return;
    }

    // Mournful, resonant alarm cry for protected species (Mavi Turna / Flamingo)
    const boost = isProtected ? 1.2 : 1;
    if (species === 'endangered_blue') {
      this.playPannedTone(ctx, out, now, 'sawtooth', 1120, 420, 0.56, 0.14 * boost, 22, 72);
      this.playPannedTone(ctx, out, now + 0.05, 'triangle', 980, 360, 0.52, 0.12 * boost, 18, 55);
      this.playPannedNoise(ctx, out, now, 0.45, 1150, 'bandpass', 0.08 * boost, 0.02, 5.2);
      return;
    }

    // endangered_rose flamingo alarm shriek
    this.playFormantQuack(ctx, out, now, 760, 0.44, 0.2 * boost, 1280);
    this.playPannedTone(ctx, out, now + 0.03, 'sawtooth', 1240, 390, 0.48, 0.11 * boost, 20, 68);
  }

  public playWingFlap(species: TargetSpecies, strength = 1, pan = 0) {
    const ctx = this.ensureReady();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;
    const out = this.createPannedOutput(ctx, pan);
    const s = Math.max(0.25, Math.min(1.1, strength));

    // Species-scaled feather sweep frequencies and duration
    let fStart = 640;
    let fEnd = 220;
    let dur = 0.095;
    let vol = 0.075 * s;
    let q = 1.6;

    if (species === 'golden') {
      fStart = 1150;
      fEnd = 420;
      dur = 0.065;
      vol = 0.052 * s;
      q = 2.0;
    } else if (species === 'partridge') {
      fStart = 960;
      fEnd = 340;
      dur = 0.075;
      vol = 0.068 * s;
      q = 1.9;
    } else if (species === 'hawk') {
      fStart = 440;
      fEnd = 140;
      dur = 0.15;
      vol = 0.09 * s;
      q = 1.2;
    } else if (species === 'endangered_blue' || species === 'endangered_rose') {
      fStart = 360;
      fEnd = 115;
      dur = 0.165;
      vol = 0.095 * s;
      q = 1.1;
    }

    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.setValueAtTime(q, now);
    filter.frequency.setValueAtTime(fStart, now);
    filter.frequency.exponentialRampToValueAtTime(Math.max(80, fEnd), now + dur);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(vol, now + dur * 0.24);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(out);
    src.start(now);
    src.stop(now + dur + 0.02);
  }

  private createPannedOutput(ctx: AudioContext, pan: number): AudioNode {
    if (typeof ctx.createStereoPanner === 'function') {
      const panner = ctx.createStereoPanner();
      panner.pan.setValueAtTime(Math.max(-0.85, Math.min(0.85, pan)), ctx.currentTime);
      panner.connect(ctx.destination);
      return panner;
    }
    return ctx.destination;
  }

  private playFormantQuack(
    ctx: AudioContext,
    out: AudioNode,
    startTime: number,
    baseFreq: number,
    duration: number,
    volume: number,
    formantFreq = 1180
  ) {
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(baseFreq * 1.12, startTime);
    osc.frequency.exponentialRampToValueAtTime(Math.max(90, baseFreq * 0.78), startTime + duration);

    const bp1 = ctx.createBiquadFilter();
    bp1.type = 'bandpass';
    bp1.frequency.setValueAtTime(formantFreq, startTime);
    bp1.frequency.exponentialRampToValueAtTime(formantFreq * 0.72, startTime + duration);
    bp1.Q.setValueAtTime(3.2, startTime);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(volume, startTime + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    osc.connect(bp1);
    bp1.connect(gain);
    gain.connect(out);
    osc.start(startTime);
    osc.stop(startTime + duration + 0.02);
  }

  private playPannedTone(
    ctx: AudioContext,
    out: AudioNode,
    startTime: number,
    type: OscillatorType,
    startFreq: number,
    endFreq: number,
    duration: number,
    volume: number,
    vibratoHz = 0,
    vibratoDepth = 0
  ) {
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(startFreq, startTime);
    if (endFreq !== startFreq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), startTime + duration);
    }

    let lfo: OscillatorNode | null = null;
    if (vibratoHz > 0 && vibratoDepth > 0) {
      lfo = ctx.createOscillator();
      const lfoGain = ctx.createGain();
      lfo.frequency.setValueAtTime(vibratoHz, startTime);
      lfoGain.gain.setValueAtTime(vibratoDepth, startTime);
      lfo.connect(lfoGain);
      lfoGain.connect(osc.frequency);
      lfo.start(startTime);
      lfo.stop(startTime + duration + 0.02);
    }

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(Math.max(2400, startFreq * 1.8), startTime);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(volume, startTime + Math.min(0.025, duration * 0.25));
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(out);
    osc.start(startTime);
    osc.stop(startTime + duration + 0.02);
  }

  private playPannedNoise(
    ctx: AudioContext,
    out: AudioNode,
    startTime: number,
    duration: number,
    filterFreq: number,
    filterType: BiquadFilterType,
    volume: number,
    attack: number,
    q = 1.4
  ) {
    if (!this.noiseBuffer) return;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(filterFreq, startTime);
    filter.Q.setValueAtTime(q, startTime);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(volume, startTime + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(out);
    src.start(startTime);
    src.stop(startTime + duration + 0.02);
  }

  private playTone(
    ctx: AudioContext,
    startTime: number,
    type: OscillatorType,
    startFreq: number,
    endFreq: number,
    duration: number,
    volume: number
  ) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(startFreq, startTime);
    if (endFreq !== startFreq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), startTime + duration);
    }
    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(volume, startTime + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(startTime);
    osc.stop(startTime + duration + 0.02);
  }

  private playNoise(
    ctx: AudioContext,
    startTime: number,
    duration: number,
    filterFreq: number,
    filterType: BiquadFilterType,
    volume: number,
    attack: number
  ) {
    if (!this.noiseBuffer) return;
    const source = ctx.createBufferSource();
    source.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(filterFreq, startTime);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(volume, startTime + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    source.start(startTime);
    source.stop(startTime + duration + 0.03);
  }
}

export const soundEngine = new RetroAudioEngine();
