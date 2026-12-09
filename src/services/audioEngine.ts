import { AudioMasterSettings, EqSettings, NormalizationLevel } from '../types/music';

export interface EqPreset {
  name: string;
  band60: number;
  band230: number;
  band910: number;
  band3600: number;
  band12000: number;
}

export const STUDIO_EQ_PRESETS: EqPreset[] = [
  { name: 'Studio Master', band60: 1.5, band230: 0.5, band910: 0, band3600: 1.0, band12000: 1.5 },
  { name: 'Bass Boost', band60: 5.5, band230: 2.5, band910: 0, band3600: 0.5, band12000: 1.0 },
  { name: 'Vocal Clarity', band60: -1.5, band230: 0, band910: 3.0, band3600: 3.5, band12000: 1.5 },
  { name: 'Electronic', band60: 4.0, band230: 1.0, band910: -0.5, band3600: 2.0, band12000: 3.5 },
  { name: 'Acoustic', band60: 1.5, band230: 1.0, band910: 1.5, band3600: 2.0, band12000: 2.5 },
  { name: 'Flat', band60: 0, band230: 0, band910: 0, band3600: 0, band12000: 0 },
];

const STORAGE_KEY_EQ = 'harmonix_studio_eq_v1';
const STORAGE_KEY_MASTER = 'harmonix_studio_master_v1';

class StudioAudioEngine {
  private audioCtx: AudioContext | null = null;
  private audioElement: HTMLAudioElement | null = null;
  private sourceNode: MediaElementAudioSourceNode | null = null;

  // 5-band Spotify-grade studio graphic EQ
  private filter60: BiquadFilterNode | null = null;
  private filter230: BiquadFilterNode | null = null;
  private filter910: BiquadFilterNode | null = null;
  private filter3600: BiquadFilterNode | null = null;
  private filter12000: BiquadFilterNode | null = null;

  // Spotify-style Volume Normalizer & Anti-Clip Peak Limiter
  private normalizerNode: DynamicsCompressorNode | null = null;
  private normalizerMakeupGain: GainNode | null = null;
  private limiterNode: DynamicsCompressorNode | null = null;

  // Master and analysis nodes
  private masterGain: GainNode | null = null;
  private analyserNode: AnalyserNode | null = null;
  private isInitialized = false;

  public eqSettings: EqSettings = this.loadEqSettings();
  public masterSettings: AudioMasterSettings = this.loadMasterSettings();

  private loadEqSettings(): EqSettings {
    try {
      const raw = localStorage.getItem(STORAGE_KEY_EQ);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (typeof parsed.band60 === 'number') return parsed;
      }
    } catch {
      // ignore
    }
    const def = STUDIO_EQ_PRESETS[0];
    return {
      band60: def.band60,
      band230: def.band230,
      band910: def.band910,
      band3600: def.band3600,
      band12000: def.band12000,
      presetName: def.name,
    };
  }

  private loadMasterSettings(): AudioMasterSettings {
    try {
      const raw = localStorage.getItem(STORAGE_KEY_MASTER);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (typeof parsed.normalizeVolume === 'boolean') return parsed;
      }
    } catch {
      // ignore
    }
    return {
      normalizeVolume: true,
      normalizationLevel: 'normal',
      limiterEnabled: true,
    };
  }

  /**
   * Initializes the phase-coherent Web Audio mastering chain attached to HTMLAudioElement:
   * Source -> 5-Band EQ -> Volume Normalizer -> Makeup Gain -> Anti-Clip Limiter -> Master Gain -> Analyser -> Destination
   */
  public initialize(audioEl: HTMLAudioElement): void {
    if (this.isInitialized && this.audioElement === audioEl) return;

    this.audioElement = audioEl;
    this.audioElement.crossOrigin = 'anonymous';

    const AudioContextClass =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    this.audioCtx = new AudioContextClass();

    // 1. Source
    this.sourceNode = this.audioCtx.createMediaElementSource(this.audioElement);

    // 2. 5-Band Graphic EQ (clean, zero phase-smearing stereo path)
    this.filter60 = this.audioCtx.createBiquadFilter();
    this.filter60.type = 'lowshelf';
    this.filter60.frequency.value = 60;
    this.filter60.gain.value = this.eqSettings.band60;

    this.filter230 = this.audioCtx.createBiquadFilter();
    this.filter230.type = 'peaking';
    this.filter230.frequency.value = 230;
    this.filter230.Q.value = 1.0;
    this.filter230.gain.value = this.eqSettings.band230;

    this.filter910 = this.audioCtx.createBiquadFilter();
    this.filter910.type = 'peaking';
    this.filter910.frequency.value = 910;
    this.filter910.Q.value = 1.0;
    this.filter910.gain.value = this.eqSettings.band910;

    this.filter3600 = this.audioCtx.createBiquadFilter();
    this.filter3600.type = 'peaking';
    this.filter3600.frequency.value = 3600;
    this.filter3600.Q.value = 1.0;
    this.filter3600.gain.value = this.eqSettings.band3600;

    this.filter12000 = this.audioCtx.createBiquadFilter();
    this.filter12000.type = 'highshelf';
    this.filter12000.frequency.value = 12000;
    this.filter12000.gain.value = this.eqSettings.band12000;

    // 3. Volume Normalizer (transparent RMS/LUFS-style leveling)
    this.normalizerNode = this.audioCtx.createDynamicsCompressor();
    this.normalizerMakeupGain = this.audioCtx.createGain();

    // 4. Brickwall Soft-Knee Peak Limiter (prevents clipping even with +12 dB EQ boost)
    this.limiterNode = this.audioCtx.createDynamicsCompressor();

    // 5. Master Gain & Analyser
    this.masterGain = this.audioCtx.createGain();
    this.masterGain.gain.value = 0.85;

    this.analyserNode = this.audioCtx.createAnalyser();
    this.analyserNode.fftSize = 128;
    this.analyserNode.smoothingTimeConstant = 0.82;

    // Wire clean stereo signal path
    this.sourceNode.connect(this.filter60);
    this.filter60.connect(this.filter230);
    this.filter230.connect(this.filter910);
    this.filter910.connect(this.filter3600);
    this.filter3600.connect(this.filter12000);
    this.filter12000.connect(this.normalizerNode);
    this.normalizerNode.connect(this.normalizerMakeupGain);
    this.normalizerMakeupGain.connect(this.limiterNode);
    this.limiterNode.connect(this.masterGain);
    this.masterGain.connect(this.analyserNode);
    this.analyserNode.connect(this.audioCtx.destination);

    this.isInitialized = true;
    this.applyMasteringParams();
  }

  public async ensureAudioContext(): Promise<void> {
    if (this.audioCtx && this.audioCtx.state === 'suspended') {
      await this.audioCtx.resume();
    }
  }

  public updateEq(nextEq: EqSettings): void {
    this.eqSettings = { ...nextEq };
    try {
      localStorage.setItem(STORAGE_KEY_EQ, JSON.stringify(this.eqSettings));
    } catch {
      // ignore
    }

    if (!this.audioCtx) return;
    const t = this.audioCtx.currentTime;
    if (this.filter60) this.filter60.gain.setTargetAtTime(nextEq.band60, t, 0.04);
    if (this.filter230) this.filter230.gain.setTargetAtTime(nextEq.band230, t, 0.04);
    if (this.filter910) this.filter910.gain.setTargetAtTime(nextEq.band910, t, 0.04);
    if (this.filter3600) this.filter3600.gain.setTargetAtTime(nextEq.band3600, t, 0.04);
    if (this.filter12000) this.filter12000.gain.setTargetAtTime(nextEq.band12000, t, 0.04);
  }

  public applyEqPreset(presetName: string): void {
    const found = STUDIO_EQ_PRESETS.find((p) => p.name === presetName) || STUDIO_EQ_PRESETS[0];
    this.updateEq({
      band60: found.band60,
      band230: found.band230,
      band910: found.band910,
      band3600: found.band3600,
      band12000: found.band12000,
      presetName: found.name,
    });
  }

  public updateMasterSettings(partial: Partial<AudioMasterSettings>): void {
    this.masterSettings = { ...this.masterSettings, ...partial };
    try {
      localStorage.setItem(STORAGE_KEY_MASTER, JSON.stringify(this.masterSettings));
    } catch {
      // ignore
    }
    this.applyMasteringParams();
  }

  private applyMasteringParams(): void {
    if (!this.audioCtx) return;
    const t = this.audioCtx.currentTime;

    if (this.normalizerNode && this.normalizerMakeupGain) {
      if (!this.masterSettings.normalizeVolume) {
        // Transparent bypass
        this.normalizerNode.threshold.setTargetAtTime(0, t, 0.03);
        this.normalizerNode.ratio.setTargetAtTime(1, t, 0.03);
        this.normalizerNode.knee.setTargetAtTime(0, t, 0.03);
        this.normalizerMakeupGain.gain.setTargetAtTime(1.0, t, 0.03);
      } else {
        const profile = this.getNormalizationProfile(this.masterSettings.normalizationLevel);
        this.normalizerNode.threshold.setTargetAtTime(profile.threshold, t, 0.04);
        this.normalizerNode.knee.setTargetAtTime(profile.knee, t, 0.04);
        this.normalizerNode.ratio.setTargetAtTime(profile.ratio, t, 0.04);
        this.normalizerNode.attack.setTargetAtTime(0.015, t, 0.04);
        this.normalizerNode.release.setTargetAtTime(0.22, t, 0.04);
        this.normalizerMakeupGain.gain.setTargetAtTime(profile.makeupGain, t, 0.04);
      }
    }

    if (this.limiterNode) {
      if (this.masterSettings.limiterEnabled) {
        this.limiterNode.threshold.setTargetAtTime(-0.8, t, 0.03);
        this.limiterNode.knee.setTargetAtTime(2.0, t, 0.03);
        this.limiterNode.ratio.setTargetAtTime(20, t, 0.03);
        this.limiterNode.attack.setTargetAtTime(0.002, t, 0.03);
        this.limiterNode.release.setTargetAtTime(0.08, t, 0.03);
      } else {
        this.limiterNode.threshold.setTargetAtTime(0, t, 0.03);
        this.limiterNode.ratio.setTargetAtTime(1, t, 0.03);
      }
    }
  }

  private getNormalizationProfile(level: NormalizationLevel) {
    switch (level) {
      case 'quiet':
        // Preserves maximum dynamic range (-23 LUFS feel)
        return { threshold: -22, knee: 14, ratio: 2.0, makeupGain: 0.92 };
      case 'loud':
        // High-energy club/commute punch (-11 LUFS feel)
        return { threshold: -18, knee: 10, ratio: 3.6, makeupGain: 1.24 };
      case 'normal':
      default:
        // Balanced Spotify Premium standard (-14 LUFS feel)
        return { threshold: -20, knee: 12, ratio: 2.6, makeupGain: 1.08 };
    }
  }

  public getFrequencyData(array: Uint8Array): void {
    if (this.analyserNode) {
      this.analyserNode.getByteFrequencyData(array as unknown as Uint8Array<ArrayBuffer>);
    }
  }

  public getWaveformData(array: Uint8Array): void {
    if (this.analyserNode) {
      this.analyserNode.getByteTimeDomainData(array as unknown as Uint8Array<ArrayBuffer>);
    }
  }

  public setVolume(volume: number): void {
    if (this.masterGain && this.audioCtx) {
      const safeVol = Math.max(0, Math.min(1, volume));
      this.masterGain.gain.setTargetAtTime(safeVol, this.audioCtx.currentTime, 0.02);
    }
  }

  public destroy(): void {
    if (this.audioCtx && this.audioCtx.state !== 'closed') {
      this.audioCtx.close();
    }
    this.isInitialized = false;
  }
}

export const audioEngine = new StudioAudioEngine();
