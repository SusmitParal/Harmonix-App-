import { AudioMasterSettings, EqSettings, Track } from '../types/music';
import { audioEngine } from './audioEngine';

const STORAGE_KEY_AUTOPILOT = 'harmonix_adaptive_autopilot';

export type AcousticProfileName =
  | 'Auto · Vocal Warmth'
  | 'Auto · Bass & Party'
  | 'Auto · Smooth De-Harsh'
  | 'Auto · Studio Balanced';

export interface AutopilotSyncPayload {
  eq: EqSettings;
  master: AudioMasterSettings;
}

interface SpectralSample {
  subBassRatio: number;
  lowMidRatio: number;
  vocalMidRatio: number;
  highRatio: number;
  rms: number;
}

interface NetworkInformationLike extends EventTarget {
  effectiveType?: string;
  downlink?: number;
  saveData?: boolean;
}

class AdaptiveSoundEngine {
  private enabled: boolean = this.loadEnabledState();
  private manualOverrideTrackId: string | null = null;
  private activeTrack: Track | null = null;
  private analysisTimers: ReturnType<typeof setTimeout>[] = [];
  private stallWatchTimer: ReturnType<typeof setTimeout> | null = null;
  private syncListener: ((payload: AutopilotSyncPayload) => void) | null = null;
  private overrideListener: ((yielded: boolean) => void) | null = null;
  private cleanupMonitors: (() => void) | null = null;

  private loadEnabledState(): boolean {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_AUTOPILOT);
      if (saved === 'false') return false;
      if (saved === 'true') return true;
    } catch {
      // ignore
    }
    return true; // ON by default
  }

  public isEnabled(): boolean {
    return this.enabled;
  }

  public isManualOverrideActiveFor(trackId?: string | null): boolean {
    if (!trackId) return false;
    return this.manualOverrideTrackId === trackId;
  }

  public registerSyncCallbacks(callbacks: {
    onDspSync: (payload: AutopilotSyncPayload) => void;
    onYieldChange?: (yielded: boolean) => void;
  }): void {
    this.syncListener = callbacks.onDspSync;
    this.overrideListener = callbacks.onYieldChange || null;
  }

  public setEnabled(next: boolean): { eq: EqSettings; master: AudioMasterSettings } {
    this.enabled = next;
    try {
      localStorage.setItem(STORAGE_KEY_AUTOPILOT, String(next));
    } catch {
      // ignore
    }

    this.clearAnalysisTimers();

    if (!next) {
      this.manualOverrideTrackId = null;
      this.overrideListener?.(false);
      const restored = audioEngine.restoreManualDspSettings();
      this.syncListener?.(restored);
      return restored;
    }

    // Re-engaging Autopilot immediately clears any prior manual yield and tunes the active track
    this.manualOverrideTrackId = null;
    this.overrideListener?.(false);
    if (this.activeTrack) {
      this.onTrackStarted(this.activeTrack);
    } else {
      audioEngine.setAutopilotEngaged(true);
    }
    return {
      eq: { ...audioEngine.eqSettings },
      master: { ...audioEngine.masterSettings },
    };
  }

  /**
   * Temporarily yields control for the current song whenever the user manually adjusts any EQ slider,
   * picks an EQ preset, toggles Mastering, or clicks Reset (Bypass). Resumes automatically on next track.
   */
  public notifyManualOverride(trackId?: string | null): void {
    const id = trackId || this.activeTrack?.id || null;
    if (!id) return;
    this.manualOverrideTrackId = id;
    this.clearAnalysisTimers();
    audioEngine.setAutopilotEngaged(false);
    this.overrideListener?.(true);
  }

  public onTrackStarted(track: Track): void {
    const isNewTrack = this.activeTrack?.id !== track.id;
    this.activeTrack = track;

    if (isNewTrack) {
      this.manualOverrideTrackId = null;
      this.overrideListener?.(false);
    }

    this.clearAnalysisTimers();

    if (!this.enabled || this.manualOverrideTrackId === track.id) {
      return;
    }

    // 1. Instant metadata-guided baseline so audio opens smoothly with zero click
    const initialPlan = this.classifyProfile(track, []);
    this.commitPlan(initialPlan, 350);

    // 2. Client-side Web Audio FFT (fftSize = 2048) spectral sampling across the first ~1.4s
    const samples: SpectralSample[] = [];
    const checkpoints = [450, 900, 1350];

    checkpoints.forEach((delayMs, idx) => {
      const timer = setTimeout(() => {
        if (!this.enabled || this.activeTrack?.id !== track.id || this.manualOverrideTrackId === track.id) {
          return;
        }
        const reading = audioEngine.analyzeSpectralEnergy();
        if (reading.active) {
          samples.push({
            subBassRatio: reading.subBassRatio,
            lowMidRatio: reading.lowMidRatio,
            vocalMidRatio: reading.vocalMidRatio,
            highRatio: reading.highRatio,
            rms: reading.rms,
          });
        }

        // Apply at most ONE ultra-smooth 800ms glide after sampling completes, only if EQ profile shifted meaningfully
        if (idx === checkpoints.length - 1 && samples.length > 0) {
          const refinedPlan = this.classifyProfile(track, samples);
          const maxEqDelta = Math.max(
            Math.abs(refinedPlan.eq.band60 - initialPlan.eq.band60),
            Math.abs(refinedPlan.eq.band230 - initialPlan.eq.band230),
            Math.abs(refinedPlan.eq.band910 - initialPlan.eq.band910),
            Math.abs(refinedPlan.eq.band3600 - initialPlan.eq.band3600),
            Math.abs(refinedPlan.eq.band8000 - initialPlan.eq.band8000),
            Math.abs(refinedPlan.eq.band14000 - initialPlan.eq.band14000)
          );
          if (maxEqDelta >= 0.5 || refinedPlan.eq.presetName !== initialPlan.eq.presetName) {
            this.commitPlan(refinedPlan, 800);
          }
        }
      }, delayMs);
      this.analysisTimers.push(timer);
    });
  }

  /**
   * Called after exiting Party Sync (or dropping below 2 devices) to cleanly restore
   * the Autopilot track tuning and stereo phase without jarring jumps.
   */
  public reapplyCurrentTrackIfEnabled(): void {
    if (!this.enabled || !this.activeTrack) return;
    if (this.manualOverrideTrackId === this.activeTrack.id) return;
    this.onTrackStarted(this.activeTrack);
  }

  private commitPlan(
    plan: {
      eq: EqSettings;
      master: Partial<AudioMasterSettings>;
      spatialWidth: number;
    },
    rampMs: number
  ): void {
    audioEngine.applyAutopilotDSP(plan.eq, plan.master, plan.spatialWidth, rampMs);
    this.syncListener?.({
      eq: { ...audioEngine.eqSettings },
      master: { ...audioEngine.masterSettings },
    });
  }

  private classifyProfile(
    track: Track,
    samples: SpectralSample[]
  ): {
    eq: EqSettings;
    master: Partial<AudioMasterSettings>;
    spatialWidth: number;
  } {
    const text = `${track.title} ${track.artist} ${track.album} ${track.language || ''}`.toLowerCase();

    const avg = this.averageSamples(samples);
    const hasSpectral = samples.length > 0;

    const isBalladKeyword =
      /(arijit|atif|shreya|jubin|armman|armaan|darshan|lofi|lo-fi|acoustic|unplugged|romantic|ballad|love|pyaar|ishq|dil|mohabbat|sad|slowed|reverb|piano|guitar|ghazal|melody|billie eilish|ed sheeran|taylor swift|adele|lana del rey)/.test(
        text
      );
    const isBassPartyKeyword =
      /(party|club|bass|edm|remix|dj|dance|hip-hop|hiphop|rap|trap|phonk|bhangra|alan walker|marshmello|david guetta|martin garrix|calvin harris|chainsmokers|the weeknd|eminem|badshah|honey singh|diljit|ap dhillon|karan aujla|shubh|electronic|workout|gym|dubstep)/.test(
        text
      );
    const isTrebleKeyword = /(live|concert|remix|nightcore|sped up|high pitch|rock|metal|punk)/.test(text);

    // Eliminate sibilance / harsh treble recordings without altering mid-song dynamics
    const isTrebleHeavy =
      (hasSpectral && (avg.highRatio >= 0.29 || (avg.highRatio >= 0.25 && avg.rms > 0.22))) ||
      (isTrebleKeyword && hasSpectral && avg.highRatio > 0.23);

    if (isTrebleHeavy) {
      return {
        eq: {
          band60: 0.5,
          band230: 0,
          band910: 0.5,
          band3600: -0.5,
          band8000: -1.8,
          band14000: -1.5,
          presetName: 'Auto · Smooth De-Harsh' satisfies AcousticProfileName,
        },
        master: {
          limiterEnabled: true,
          normalizeVolume: false,
          normalizationLevel: 'normal',
          tubeSaturation: false,
          subBassExciter: 0,
          trebleExciter: 0,
        },
        spatialWidth: 1.0,
      };
    }

    const isBassHeavy =
      isBassPartyKeyword ||
      (hasSpectral && (avg.subBassRatio >= 0.33 || (avg.subBassRatio + avg.lowMidRatio >= 0.62 && avg.rms >= 0.14)));

    if (isBassHeavy) {
      return {
        eq: {
          band60: 2.5,
          band230: -1.0,
          band910: 0,
          band3600: 0.5,
          band8000: 0.5,
          band14000: 1.5,
          presetName: 'Auto · Bass & Party' satisfies AcousticProfileName,
        },
        master: {
          limiterEnabled: true,
          normalizeVolume: false,
          normalizationLevel: 'normal',
          tubeSaturation: false,
          subBassExciter: 0,
          trebleExciter: 0,
        },
        spatialWidth: 1.0,
      };
    }

    const isVocalBallad =
      isBalladKeyword ||
      (hasSpectral && avg.vocalMidRatio >= 0.32 && avg.subBassRatio < 0.31);

    if (isVocalBallad) {
      return {
        eq: {
          band60: 1.0,
          band230: 0.5,
          band910: 1.5,
          band3600: 1.0,
          band8000: 0.5,
          band14000: 0.5,
          presetName: 'Auto · Vocal Warmth' satisfies AcousticProfileName,
        },
        master: {
          limiterEnabled: true,
          normalizeVolume: false,
          normalizationLevel: 'normal',
          tubeSaturation: false,
          subBassExciter: 0,
          trebleExciter: 0,
        },
        spatialWidth: 1.0,
      };
    }

    // Subtle transparent Hi-Fi studio curve for balanced tracks
    return {
      eq: {
        band60: 1.0,
        band230: 0,
        band910: 0.5,
        band3600: 0.8,
        band8000: 0.5,
        band14000: 0.8,
        presetName: 'Auto · Studio Balanced' satisfies AcousticProfileName,
      },
      master: {
        limiterEnabled: true,
        normalizeVolume: false,
        normalizationLevel: 'normal',
        tubeSaturation: false,
        subBassExciter: 0,
        trebleExciter: 0,
      },
      spatialWidth: 1.0,
    };
  }

  private averageSamples(samples: SpectralSample[]): SpectralSample {
    if (samples.length === 0) {
      return {
        subBassRatio: 0.25,
        lowMidRatio: 0.25,
        vocalMidRatio: 0.3,
        highRatio: 0.2,
        rms: 0.14,
      };
    }
    const total = samples.reduce(
      (acc, s) => ({
        subBassRatio: acc.subBassRatio + s.subBassRatio,
        lowMidRatio: acc.lowMidRatio + s.lowMidRatio,
        vocalMidRatio: acc.vocalMidRatio + s.vocalMidRatio,
        highRatio: acc.highRatio + s.highRatio,
        rms: acc.rms + s.rms,
      }),
      { subBassRatio: 0, lowMidRatio: 0, vocalMidRatio: 0, highRatio: 0, rms: 0 }
    );
    const n = samples.length;
    return {
      subBassRatio: total.subBassRatio / n,
      lowMidRatio: total.lowMidRatio / n,
      vocalMidRatio: total.vocalMidRatio / n,
      highRatio: total.highRatio / n,
      rms: total.rms / n,
    };
  }

  /**
   * Monitors network throughput and audio buffer health silently:
   * - Automatically drops to 160 kbps AAC when 4G/Wi-Fi weakens or buffering stalls
   * - Silently pre-caches the upcoming queue track when playback becomes healthy
   */
  public attachStreamHealthMonitor(
    audioEl: HTMLAudioElement,
    getUpcomingTrack: () => Track | null
  ): () => void {
    if (this.cleanupMonitors) {
      this.cleanupMonitors();
      this.cleanupMonitors = null;
    }

    const evaluateNetwork = () => {
      if (!this.enabled) {
        audioEngine.setNetworkBitrateDowngrade(false);
        return;
      }
      const nav = navigator as Navigator & { connection?: NetworkInformationLike };
      const conn = nav.connection;
      if (!conn) return;
      const slowType = conn.effectiveType === 'slow-2g' || conn.effectiveType === '2g' || conn.effectiveType === '3g';
      const lowDownlink = typeof conn.downlink === 'number' && conn.downlink > 0 && conn.downlink < 1.5;
      audioEngine.setNetworkBitrateDowngrade(Boolean(conn.saveData || slowType || lowDownlink));
    };

    const onWaiting = () => {
      if (!this.enabled) return;
      if (this.stallWatchTimer) clearTimeout(this.stallWatchTimer);
      this.stallWatchTimer = setTimeout(() => {
        if (!audioEl.paused && audioEl.readyState < 3 && this.enabled) {
          audioEngine.setNetworkBitrateDowngrade(true);
        }
      }, 1800);
    };

    const onHealthyPlayback = () => {
      if (this.stallWatchTimer) {
        clearTimeout(this.stallWatchTimer);
        this.stallWatchTimer = null;
      }
      if (!this.enabled) return;

      // Pre-cache the next track in queue silently when connection is steady
      const nav = navigator as Navigator & { connection?: NetworkInformationLike };
      const conn = nav.connection;
      if (!conn?.saveData) {
        const upcoming = getUpcomingTrack();
        if (upcoming && upcoming.id !== this.activeTrack?.id) {
          audioEngine.preloadNextTrack(upcoming);
        }
      }
    };

    evaluateNetwork();

    const nav = navigator as Navigator & { connection?: NetworkInformationLike };
    const conn = nav.connection;
    conn?.addEventListener?.('change', evaluateNetwork);
    audioEl.addEventListener('waiting', onWaiting);
    audioEl.addEventListener('canplaythrough', onHealthyPlayback);
    audioEl.addEventListener('playing', onHealthyPlayback);

    const teardown = () => {
      if (this.stallWatchTimer) {
        clearTimeout(this.stallWatchTimer);
        this.stallWatchTimer = null;
      }
      conn?.removeEventListener?.('change', evaluateNetwork);
      audioEl.removeEventListener('waiting', onWaiting);
      audioEl.removeEventListener('canplaythrough', onHealthyPlayback);
      audioEl.removeEventListener('playing', onHealthyPlayback);
    };

    this.cleanupMonitors = teardown;
    return teardown;
  }

  private clearAnalysisTimers(): void {
    this.analysisTimers.forEach((t) => clearTimeout(t));
    this.analysisTimers = [];
  }
}

export const adaptiveAudioEngine = new AdaptiveSoundEngine();
