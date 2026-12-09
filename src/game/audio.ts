import {
  DEFAULT_MUSIC_TRACK_ID,
  getMusicTrackById,
} from './musicTracks';
import {
  DEFAULT_SOUND_EFFECT_ID,
  DEFAULT_SOUND_PACK_ID,
  getSoundPackById,
} from './soundEffects';
import { DEFAULT_SFX_TOGGLES } from './storage';
import type {
  MusicTrackId,
  SfxToggles,
  SoundEffectId,
  SoundPackId,
} from './types';

export type MusicContextMode = 'none' | 'menu' | 'single' | 'bots' | 'preview';

export interface AudioConfig {
  soundEnabled: boolean;
  sfxVolume: number;
  musicEnabled: boolean;
  musicVolume: number;
  muted: boolean;
  selectedMusicTrackId: MusicTrackId;
  selectedSoundEffectId: SoundEffectId;
  selectedClickEffectId?: SoundEffectId;
  selectedSoundPackId: SoundPackId;
  sfxToggles: SfxToggles;
}

const MENU_NOTES = [220, 261.63, 329.63, 392.0, 329.63, 261.63, 293.66, 349.23];

class SoundManager {
  private ctx: AudioContext | null = null;
  private sfxGain: GainNode | null = null;
  private previewGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private activePreviewNodes: AudioScheduledSourceNode[] = [];
  private noiseBuffer: AudioBuffer | null = null;
  private unlocked = false;

  private config: AudioConfig = {
    soundEnabled: true,
    sfxVolume: 0.75,
    musicEnabled: true,
    musicVolume: 0.55,
    muted: false,
    selectedMusicTrackId: DEFAULT_MUSIC_TRACK_ID,
    selectedSoundEffectId: DEFAULT_SOUND_EFFECT_ID,
    selectedClickEffectId: 'menu-blip',
    selectedSoundPackId: DEFAULT_SOUND_PACK_ID,
    sfxToggles: { ...DEFAULT_SFX_TOGGLES },
  };

  private currentMode: MusicContextMode = 'none';
  private previewTrackId: MusicTrackId | null = null;
  private musicPaused = false;
  private intensityScore = 0;
  private stepIndex = 0;
  private nextStepTime = 0;
  private schedulerTimer: number | null = null;

  public unlock(): void {
    if (this.unlocked && this.ctx && this.ctx.state === 'running') {
      return;
    }
    this.unlocked = true;
    const ctx = this.ensureContext();
    if (ctx && ctx.state === 'suspended') {
      void ctx.resume().catch(() => {});
    }
    this.syncGains();
    if (this.shouldPlayScheduler()) {
      this.startScheduler();
    }
  }

  public setEnabled(enabled: boolean): void {
    this.applySettings({ ...this.config, soundEnabled: enabled });
  }

  public applySettings(next: Partial<AudioConfig>): void {
    const prevTrack = this.config.selectedMusicTrackId;
    this.config = {
      ...this.config,
      ...next,
      sfxToggles: {
        ...this.config.sfxToggles,
        ...(next.sfxToggles ?? {}),
      },
    };

    if (
      prevTrack !== this.config.selectedMusicTrackId &&
      this.previewTrackId === null &&
      this.currentMode !== 'none'
    ) {
      this.stepIndex = 0;
      if (this.ctx && this.musicGain) {
        this.musicGain.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.02);
        this.nextStepTime = this.ctx.currentTime + 0.06;
      }
    }

    this.syncGains();
    if (this.shouldPlayScheduler()) {
      this.startScheduler();
    } else {
      this.stopScheduler();
    }
  }

  public setMusicState(
    mode: Exclude<MusicContextMode, 'preview'>,
    paused = false,
    scoreIntensity = 0,
  ): void {
    if (this.previewTrackId !== null && mode !== 'menu') {
      this.previewTrackId = null;
    }

    const modeChanged = this.currentMode !== mode;
    this.currentMode = mode;
    this.musicPaused = paused;
    this.intensityScore = Math.max(0, scoreIntensity);

    if (modeChanged && this.previewTrackId === null) {
      this.stepIndex = 0;
      if (this.ctx) {
        this.nextStepTime = this.ctx.currentTime + 0.05;
      }
    }

    this.syncGains();
    if (this.shouldPlayScheduler()) {
      this.startScheduler();
    } else {
      this.stopScheduler();
    }
  }

  public startPreviewTrack(trackId: MusicTrackId): void {
    this.unlock();
    this.stopScheduler();
    this.previewTrackId = trackId;
    this.stepIndex = 0;
    if (this.ctx) {
      this.musicGain?.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.02);
      this.nextStepTime = this.ctx.currentTime + 0.06;
    }
    this.syncGains(0.08);
    if (this.shouldPlayScheduler()) {
      this.startScheduler();
    }
  }

  public stopPreviewTrack(): void {
    if (this.previewTrackId === null) return;
    this.previewTrackId = null;
    this.stopScheduler();
    this.stepIndex = 0;
    if (this.ctx) {
      this.nextStepTime = this.ctx.currentTime + 0.05;
    }
    this.syncGains(0.12);
    if (this.shouldPlayScheduler()) {
      this.startScheduler();
    }
  }

  public getPreviewTrackId(): MusicTrackId | null {
    return this.previewTrackId;
  }

  public setScoreIntensity(score: number): void {
    this.intensityScore = Math.max(0, score);
  }

  public fadeOutMusic(): void {
    this.previewTrackId = null;
    this.musicPaused = true;
    this.syncGains(0.32);
    this.stopScheduler();
  }

  public stopSfxPreview(): void {
    for (const node of this.activePreviewNodes) {
      try {
        node.stop();
        node.disconnect();
      } catch {
        // Node may already have stopped
      }
    }
    this.activePreviewNodes = [];
    if (this.ctx && this.previewGain) {
      this.previewGain.gain.cancelScheduledValues(this.ctx.currentTime);
      this.previewGain.gain.setValueAtTime(
        Math.max(0.2, this.config.sfxVolume),
        this.ctx.currentTime,
      );
    }
  }

  public previewSoundEffect(id: SoundEffectId): void {
    this.stopSfxPreview();
    this.playSoundEffectById(id, true, true);
  }

  private isPreviewActive(): boolean {
    return this.previewTrackId !== null;
  }

  private shouldPlayScheduler(): boolean {
    if (!this.unlocked) return false;
    if (this.config.muted || this.config.musicVolume <= 0.005) return false;
    if (this.isPreviewActive()) {
      return this.config.musicEnabled;
    }
    return (
      this.config.musicEnabled &&
      this.currentMode !== 'none' &&
      !this.musicPaused
    );
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return null;

    if (!this.ctx) {
      this.ctx = new AudioCtx();
      this.sfxGain = this.ctx.createGain();
      this.previewGain = this.ctx.createGain();
      this.musicGain = this.ctx.createGain();
      this.sfxGain.connect(this.ctx.destination);
      this.previewGain.connect(this.ctx.destination);
      this.musicGain.connect(this.ctx.destination);
      this.syncGains(0.01);
    }

    if (this.unlocked && this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }

    return this.ctx;
  }

  private getNoiseBuffer(ctx: AudioContext): AudioBuffer {
    if (this.noiseBuffer && this.noiseBuffer.sampleRate === ctx.sampleRate) {
      return this.noiseBuffer;
    }
    const len = Math.floor(ctx.sampleRate * 0.6);
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buffer;
    return buffer;
  }

  private syncGains(timeConst = 0.14): void {
    if (!this.ctx || !this.sfxGain || !this.musicGain) return;
    const now = this.ctx.currentTime;

    const targetSfx =
      this.config.muted || !this.config.soundEnabled
        ? 0
        : Math.max(0, Math.min(1, this.config.sfxVolume));

    const previewing = this.isPreviewActive();
    const musicActive =
      !this.config.muted &&
      this.config.musicEnabled &&
      (previewing || (this.currentMode !== 'none' && !this.musicPaused));

    const baseTrackGain = previewing
      ? 0.2
      : this.currentMode === 'menu'
        ? 0.15
        : this.currentMode === 'single'
          ? 0.19
          : 0.21;

    const targetMusic = musicActive
      ? Math.max(0, Math.min(1, this.config.musicVolume)) * baseTrackGain
      : 0;

    this.sfxGain.gain.setTargetAtTime(targetSfx, now, 0.03);
    if (this.previewGain) {
      this.previewGain.gain.setTargetAtTime(
        this.config.muted ? 0 : Math.max(0.25, this.config.sfxVolume),
        now,
        0.02,
      );
    }
    this.musicGain.gain.setTargetAtTime(targetMusic, now, timeConst);
  }

  private startScheduler(): void {
    if (this.schedulerTimer !== null || typeof window === 'undefined') return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    this.nextStepTime = Math.max(this.nextStepTime, ctx.currentTime + 0.04);
    this.schedulerTimer = window.setInterval(() => {
      this.scheduleLookahead();
    }, 55);
  }

  private stopScheduler(): void {
    if (this.schedulerTimer !== null && typeof window !== 'undefined') {
      window.clearInterval(this.schedulerTimer);
      this.schedulerTimer = null;
    }
  }

  private getActiveTrackDefinition() {
    const id = this.previewTrackId ?? this.config.selectedMusicTrackId;
    return getMusicTrackById(id);
  }

  private getStepDurationSec(): number {
    if (!this.isPreviewActive() && this.currentMode === 'menu') {
      return 60 / 94 / 2;
    }
    const track = this.getActiveTrackDefinition();
    const intensityBoost =
      this.isPreviewActive()
        ? 0
        : this.currentMode === 'bots'
          ? Math.min(14, Math.floor(this.intensityScore * 1.1) + 4)
          : Math.min(16, Math.floor(this.intensityScore * 1.0));
    const bpm = Math.min(156, track.bpm + intensityBoost);
    return 60 / bpm / 2;
  }

  private scheduleLookahead(): void {
    if (!this.ctx || !this.musicGain || !this.shouldPlayScheduler()) {
      return;
    }

    const horizon = this.ctx.currentTime + 0.16;
    if (this.nextStepTime < this.ctx.currentTime - 0.1) {
      this.nextStepTime = this.ctx.currentTime + 0.03;
    }

    while (this.nextStepTime < horizon) {
      this.scheduleMusicStep(this.nextStepTime, this.stepIndex);
      this.nextStepTime += this.getStepDurationSec();
      this.stepIndex = (this.stepIndex + 1) % 32;
    }
  }

  private scheduleMusicStep(time: number, step: number): void {
    if (!this.ctx || !this.musicGain) return;
    const stepLen = this.getStepDurationSec();

    if (!this.isPreviewActive() && this.currentMode === 'menu') {
      const selected = getMusicTrackById(this.config.selectedMusicTrackId);
      if (step % 2 === 0) {
        const note =
          selected.leadNotes[(step / 2) % selected.leadNotes.length] ??
          MENU_NOTES[(step / 2) % MENU_NOTES.length];
        this.playMusicOsc(note * 0.5, stepLen * 1.65, 'sine', 0.19, time);
      }
      if (step % 8 === 0) {
        const root =
          selected.bassNotes[Math.floor(step / 8) % selected.bassNotes.length] ??
          110;
        this.playMusicOsc(root, stepLen * 6.5, 'triangle', 0.12, time);
      }
      return;
    }

    const track = this.getActiveTrackDefinition();
    const bass = track.bassNotes[Math.floor(step / 2) % track.bassNotes.length];
    if (step % 2 === 0) {
      this.playMusicOsc(
        bass,
        stepLen * 1.35,
        track.bassWave,
        0.24,
        time,
        track.bassFilterHz,
      );
    }

    if (step % 8 === 0) {
      const pad = track.padNotes[Math.floor(step / 8) % track.padNotes.length];
      this.playMusicOsc(pad, stepLen * 6.8, track.padWave, 0.11, time);
    }

    const lead = track.leadNotes[step % track.leadNotes.length];
    const leadStepActive =
      track.bpm >= 120 || step % 2 === 0 || this.intensityScore >= 5;
    if (leadStepActive) {
      const leadVol =
        track.leadWave === 'square' || track.leadWave === 'sawtooth'
          ? 0.095
          : 0.14;
      this.playMusicOsc(
        lead,
        stepLen * 0.85,
        track.leadWave,
        leadVol,
        time,
        track.leadWave === 'sawtooth' ? 1400 : undefined,
      );
    }

    if (this.intensityScore >= 10 && step % 4 === 3) {
      this.playMusicOsc(lead * 1.5, stepLen * 0.55, 'triangle', 0.06, time);
    }

    if (track.hiHatPattern[step % track.hiHatPattern.length] === 1) {
      this.playMusicTick(time, 0.05);
    }
  }

  private playMusicOsc(
    freq: number,
    durationSec: number,
    type: OscillatorType,
    volume: number,
    startTime: number,
    lowpassHz?: number,
  ): void {
    if (!this.ctx || !this.musicGain) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, startTime);

    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(volume, startTime + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + durationSec);

    if (lowpassHz) {
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(lowpassHz, startTime);
      osc.connect(filter);
      filter.connect(gain);
    } else {
      osc.connect(gain);
    }
    gain.connect(this.musicGain);

    osc.start(startTime);
    osc.stop(startTime + durationSec + 0.02);
  }

  private playMusicTick(startTime: number, volume: number): void {
    if (!this.ctx || !this.musicGain) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(2400, startTime);
    osc.frequency.exponentialRampToValueAtTime(900, startTime + 0.025);

    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(volume, startTime + 0.003);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.03);

    osc.connect(gain);
    gain.connect(this.musicGain);
    osc.start(startTime);
    osc.stop(startTime + 0.04);
  }

  private prepareSfxTarget(ignoreGlobalOff: boolean, isPreview: boolean) {
    if (!this.unlocked) {
      this.unlock();
    }
    if (
      this.config.muted ||
      (!ignoreGlobalOff && !this.config.soundEnabled) ||
      (!ignoreGlobalOff && this.config.sfxVolume <= 0.005)
    ) {
      return null;
    }
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain || !this.previewGain) return null;

    const target = isPreview ? this.previewGain : this.sfxGain;
    if (ignoreGlobalOff && target.gain.value <= 0.001) {
      target.gain.setTargetAtTime(
        Math.max(0.28, this.config.sfxVolume),
        ctx.currentTime,
        0.01,
      );
    }
    return { ctx, target };
  }

  private registerNode(node: AudioScheduledSourceNode, isPreview: boolean) {
    if (!isPreview) return;
    this.activePreviewNodes.push(node);
    node.onended = () => {
      this.activePreviewNodes = this.activePreviewNodes.filter((n) => n !== node);
    };
  }

  private playTone(
    freqStart: number,
    freqEnd: number,
    durationSec: number,
    type: OscillatorType,
    volume: number,
    delaySec = 0,
    ignoreGlobalOff = false,
    isPreview = false,
    filterSpec?: { type: BiquadFilterType; freqStart: number; freqEnd?: number; q?: number },
  ): void {
    const prep = this.prepareSfxTarget(ignoreGlobalOff, isPreview);
    if (!prep) return;
    const { ctx, target } = prep;

    const now = ctx.currentTime + delaySec;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, now);
    if (freqEnd !== freqStart) {
      osc.frequency.exponentialRampToValueAtTime(
        Math.max(20, freqEnd),
        now + durationSec,
      );
    }

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + Math.min(0.012, durationSec * 0.25));
    gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

    if (filterSpec) {
      const filter = ctx.createBiquadFilter();
      filter.type = filterSpec.type;
      filter.Q.setValueAtTime(filterSpec.q ?? 2.5, now);
      filter.frequency.setValueAtTime(filterSpec.freqStart, now);
      if (filterSpec.freqEnd && filterSpec.freqEnd !== filterSpec.freqStart) {
        filter.frequency.exponentialRampToValueAtTime(
          Math.max(40, filterSpec.freqEnd),
          now + durationSec,
        );
      }
      osc.connect(filter);
      filter.connect(gain);
    } else {
      osc.connect(gain);
    }
    gain.connect(target);

    this.registerNode(osc, isPreview);
    osc.start(now);
    osc.stop(now + durationSec + 0.03);
  }

  private playNoiseBurst(
    durationSec: number,
    filterType: BiquadFilterType,
    freqStart: number,
    freqEnd: number,
    q: number,
    volume: number,
    delaySec = 0,
    ignoreGlobalOff = false,
    isPreview = false,
  ): void {
    const prep = this.prepareSfxTarget(ignoreGlobalOff, isPreview);
    if (!prep) return;
    const { ctx, target } = prep;

    const now = ctx.currentTime + delaySec;
    const src = ctx.createBufferSource();
    src.buffer = this.getNoiseBuffer(ctx);
    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.Q.setValueAtTime(q, now);
    filter.frequency.setValueAtTime(freqStart, now);
    if (freqEnd !== freqStart) {
      filter.frequency.exponentialRampToValueAtTime(
        Math.max(40, freqEnd),
        now + durationSec,
      );
    }
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + Math.min(0.02, durationSec * 0.25));
    gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(target);

    this.registerNode(src, isPreview);
    src.start(now);
    src.stop(now + durationSec + 0.03);
  }

  private playFmTone(
    carrierHz: number,
    carrierEndHz: number,
    modHz: number,
    modDepth: number,
    durationSec: number,
    volume: number,
    delaySec = 0,
    ignoreGlobalOff = false,
    isPreview = false,
  ): void {
    const prep = this.prepareSfxTarget(ignoreGlobalOff, isPreview);
    if (!prep) return;
    const { ctx, target } = prep;
    const now = ctx.currentTime + delaySec;

    const carrier = ctx.createOscillator();
    const mod = ctx.createOscillator();
    const modGain = ctx.createGain();
    const env = ctx.createGain();

    carrier.type = 'sine';
    carrier.frequency.setValueAtTime(carrierHz, now);
    if (carrierEndHz !== carrierHz) {
      carrier.frequency.exponentialRampToValueAtTime(
        Math.max(30, carrierEndHz),
        now + durationSec,
      );
    }

    mod.type = 'sine';
    mod.frequency.setValueAtTime(modHz, now);
    modGain.gain.setValueAtTime(modDepth, now);
    modGain.gain.exponentialRampToValueAtTime(1, now + durationSec);

    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(volume, now + 0.008);
    env.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

    mod.connect(modGain);
    modGain.connect(carrier.frequency);
    carrier.connect(env);
    env.connect(target);

    this.registerNode(carrier, isPreview);
    this.registerNode(mod, isPreview);
    carrier.start(now);
    mod.start(now);
    carrier.stop(now + durationSec + 0.03);
    mod.stop(now + durationSec + 0.03);
  }

  /**
   * Plays any of the 20 distinct synthesized sound effects by ID.
   */
  public playSoundEffectById(
    id: SoundEffectId,
    forcePreview = false,
    isPreview = false,
  ): void {
    switch (id) {
      case 'classic-eat':
        this.playTone(540, 760, 0.085, 'sine', 0.11, 0, forcePreview, isPreview);
        this.playTone(800, 1080, 0.08, 'triangle', 0.075, 0.04, forcePreview, isPreview);
        break;
      case 'arcade-turn':
        this.playTone(230, 270, 0.028, 'sine', 0.035, 0, forcePreview, isPreview);
        break;
      case 'pause-down':
        this.playTone(460, 310, 0.11, 'sine', 0.09, 0, forcePreview, isPreview);
        break;
      case 'resume-up':
        this.playTone(340, 540, 0.11, 'sine', 0.09, 0, forcePreview, isPreview);
        break;
      case 'collision-crunch':
        this.playTone(170, 58, 0.18, 'sawtooth', 0.12, 0, forcePreview, isPreview);
        this.playTone(120, 48, 0.22, 'triangle', 0.11, 0.02, forcePreview, isPreview);
        break;
      case 'gameover-fade':
        this.playTone(320, 210, 0.16, 'triangle', 0.11, 0.04, forcePreview, isPreview);
        this.playTone(210, 115, 0.28, 'sine', 0.11, 0.16, forcePreview, isPreview);
        break;
      case 'victory-fanfare':
        this.playTone(523.25, 523.25, 0.11, 'triangle', 0.1, 0, forcePreview, isPreview);
        this.playTone(659.25, 659.25, 0.11, 'triangle', 0.1, 0.08, forcePreview, isPreview);
        this.playTone(783.99, 1046.5, 0.22, 'sine', 0.11, 0.16, forcePreview, isPreview);
        break;
      case 'match-start':
        this.playTone(392.0, 392.0, 0.06, 'sine', 0.08, 0, forcePreview, isPreview);
        this.playTone(523.25, 523.25, 0.06, 'sine', 0.08, 0.07, forcePreview, isPreview);
        this.playTone(783.99, 880.0, 0.12, 'triangle', 0.095, 0.14, forcePreview, isPreview);
        break;
      case 'milestone-chime':
        this.playTone(659.25, 659.25, 0.07, 'triangle', 0.085, 0, forcePreview, isPreview);
        this.playTone(880.0, 1174.66, 0.14, 'sine', 0.095, 0.06, forcePreview, isPreview);
        break;
      case 'menu-blip':
        this.playTone(500, 660, 0.06, 'sine', 0.07, 0, forcePreview, isPreview);
        break;

      // 10 New Genuinely Distinct Sound Effects
      case 'digital-blip':
        // Short clean futuristic FM blip with glassy snap
        this.playFmTone(980, 1480, 390, 260, 0.065, 0.11, 0, forcePreview, isPreview);
        this.playTone(1960, 1480, 0.04, 'sine', 0.04, 0.025, forcePreview, isPreview);
        break;
      case 'retro-arcade':
        // Distinct 4-step 8-bit chiptune square arpeggio
        this.playTone(440, 440, 0.045, 'square', 0.06, 0, forcePreview, isPreview);
        this.playTone(554.37, 554.37, 0.045, 'square', 0.06, 0.045, forcePreview, isPreview);
        this.playTone(659.25, 659.25, 0.045, 'square', 0.06, 0.09, forcePreview, isPreview);
        this.playTone(880, 880, 0.09, 'square', 0.07, 0.135, forcePreview, isPreview);
        break;
      case 'soft-bubble':
        // Liquid resonant upward pop (low-mid steep exponential rise + gentle sub pop)
        this.playTone(210, 690, 0.09, 'sine', 0.13, 0, forcePreview, isPreview, {
          type: 'bandpass',
          freqStart: 320,
          freqEnd: 920,
          q: 6.5,
        });
        this.playTone(340, 780, 0.06, 'triangle', 0.05, 0.02, forcePreview, isPreview);
        break;
      case 'metallic-click':
        // Crisp inharmonic metallic click with ringing partial decay
        this.playNoiseBurst(0.025, 'highpass', 3200, 1800, 1.8, 0.09, 0, forcePreview, isPreview);
        this.playTone(1420, 1390, 0.11, 'triangle', 0.065, 0, forcePreview, isPreview);
        this.playTone(2340, 2290, 0.085, 'sine', 0.045, 0, forcePreview, isPreview);
        break;
      case 'deep-impact':
        // Low-frequency sub-bass punch with brief mid-punch burst
        this.playTone(135, 36, 0.24, 'sine', 0.22, 0, forcePreview, isPreview);
        this.playTone(92, 32, 0.2, 'triangle', 0.14, 0, forcePreview, isPreview);
        this.playNoiseBurst(0.075, 'lowpass', 720, 120, 1.4, 0.12, 0, forcePreview, isPreview);
        break;
      case 'glitch-zap':
        // Irregular stepped digital stutter bursts + bright noise transient
        this.playTone(1680, 420, 0.032, 'sawtooth', 0.07, 0, forcePreview, isPreview);
        this.playTone(540, 1950, 0.028, 'square', 0.065, 0.038, forcePreview, isPreview);
        this.playTone(2240, 310, 0.048, 'sawtooth', 0.075, 0.072, forcePreview, isPreview);
        this.playNoiseBurst(0.05, 'bandpass', 2600, 900, 4.5, 0.08, 0.02, forcePreview, isPreview);
        break;
      case 'crystal-chime':
        // Delicate shimmering high overtones with slow crystalline release
        this.playTone(1046.5, 1046.5, 0.34, 'sine', 0.07, 0, forcePreview, isPreview);
        this.playTone(1567.98, 1567.98, 0.3, 'sine', 0.05, 0.035, forcePreview, isPreview);
        this.playTone(2637.02, 2637.02, 0.28, 'sine', 0.04, 0.07, forcePreview, isPreview);
        break;
      case 'spring-bounce':
        // Playful elastic FM pitch-wobble boing
        this.playFmTone(260, 620, 26, 150, 0.24, 0.12, 0, forcePreview, isPreview);
        this.playTone(320, 520, 0.18, 'triangle', 0.055, 0.02, forcePreview, isPreview);
        break;
      case 'whoosh-sweep':
        // Smooth filtered noise air sweep with warm rising harmonic bed
        this.playNoiseBurst(0.28, 'bandpass', 260, 2800, 2.2, 0.14, 0, forcePreview, isPreview);
        this.playTone(220, 560, 0.24, 'sine', 0.06, 0.02, forcePreview, isPreview);
        break;
      case 'electric-pulse':
        // Rhythmic 3-beat modulated synth staccato pulse
        this.playFmTone(440, 440, 180, 140, 0.06, 0.09, 0, forcePreview, isPreview);
        this.playFmTone(554.37, 554.37, 220, 160, 0.06, 0.09, 0.075, forcePreview, isPreview);
        this.playFmTone(659.25, 880, 280, 190, 0.11, 0.105, 0.15, forcePreview, isPreview);
        break;
    }
  }

  public playEat(forcePreview = false): void {
    if (!forcePreview && !this.config.sfxToggles.eat) return;
    const pack = getSoundPackById(this.config.selectedSoundPackId);
    const chosenId =
      this.config.selectedSoundEffectId !== DEFAULT_SOUND_EFFECT_ID
        ? this.config.selectedSoundEffectId
        : pack.eatEffect;
    this.playSoundEffectById(chosenId, forcePreview);
  }

  public playTurn(): void {
    if (!this.config.sfxToggles.click) return;
    this.playTone(230, 270, 0.028, 'sine', 0.025);
  }

  public playPause(): void {
    if (!this.config.sfxToggles.click) return;
    this.playSoundEffectById('pause-down');
  }

  public playResume(): void {
    if (!this.config.sfxToggles.click) return;
    this.playSoundEffectById('resume-up');
  }

  public playCollision(forcePreview = false): void {
    if (!forcePreview && !this.config.sfxToggles.collision) return;
    const pack = getSoundPackById(this.config.selectedSoundPackId);
    this.playSoundEffectById(pack.collisionEffect, forcePreview);
  }

  public playGameOver(forcePreview = false): void {
    if (!forcePreview && !this.config.sfxToggles.gameover) return;
    this.playSoundEffectById('gameover-fade', forcePreview);
  }

  public playVictory(): void {
    if (!this.config.sfxToggles.score && !this.config.sfxToggles.gameover) return;
    this.playSoundEffectById('victory-fanfare');
  }

  public playStart(forcePreview = false): void {
    if (!forcePreview && !this.config.sfxToggles.start) return;
    const pack = getSoundPackById(this.config.selectedSoundPackId);
    this.playSoundEffectById(pack.startEffect, forcePreview);
  }

  public playAchievement(forcePreview = false): void {
    if (!forcePreview && !this.config.sfxToggles.score) return;
    const pack = getSoundPackById(this.config.selectedSoundPackId);
    this.playSoundEffectById(pack.scoreEffect, forcePreview);
  }

  public playRestart(): void {
    if (!this.config.sfxToggles.start && !this.config.sfxToggles.click) return;
    this.playTone(360, 640, 0.1, 'sine', 0.08);
  }

  public playMenuMove(): void {
    if (!this.config.sfxToggles.click) return;
    this.playTone(430, 440, 0.032, 'sine', 0.035);
  }

  public playMenuSelect(forcePreview = false): void {
    if (!forcePreview && !this.config.sfxToggles.click) return;
    const pack = getSoundPackById(this.config.selectedSoundPackId);
    const chosenId =
      this.config.selectedClickEffectId &&
      this.config.selectedClickEffectId !== 'menu-blip'
        ? this.config.selectedClickEffectId
        : pack.clickEffect;
    this.playSoundEffectById(chosenId, forcePreview);
  }

  public playMagnetPickup(): void {
    if (!this.config.sfxToggles.eat && !this.config.sfxToggles.score) return;
    this.playFmTone(360, 740, 140, 110, 0.14, 0.095);
    this.playTone(720, 1080, 0.14, 'sine', 0.075, 0.05);
  }

  public playShieldPickup(): void {
    if (!this.config.sfxToggles.eat && !this.config.sfxToggles.score) return;
    this.playTone(440, 660, 0.11, 'triangle', 0.09, 0);
    this.playTone(880, 1320, 0.2, 'sine', 0.085, 0.055);
  }

  public playSpeedPickup(): void {
    if (!this.config.sfxToggles.eat && !this.config.sfxToggles.score) return;
    this.playFmTone(520, 1280, 220, 170, 0.12, 0.095, 0);
    this.playTone(980, 1560, 0.12, 'triangle', 0.075, 0.045);
  }

  public playRatSpawn(): void {
    if (!this.config.sfxToggles.eat) return;
    this.playTone(1180, 1560, 0.045, 'sine', 0.055, 0);
    this.playTone(1320, 1680, 0.045, 'sine', 0.05, 0.06);
  }

  public playRatCatch(): void {
    if (!this.config.sfxToggles.eat && !this.config.sfxToggles.score) return;
    this.playTone(523.25, 659.25, 0.08, 'triangle', 0.1, 0);
    this.playTone(783.99, 1046.5, 0.12, 'sine', 0.1, 0.065);
    this.playFmTone(980, 1480, 260, 150, 0.16, 0.09, 0.11);
  }

  public dispose(): void {
    this.stopSfxPreview();
    this.stopScheduler();
    if (this.ctx) {
      void this.ctx.close().catch(() => {});
      this.ctx = null;
      this.sfxGain = null;
      this.previewGain = null;
      this.musicGain = null;
    }
  }
}

export const soundManager = new SoundManager();
