import { EqSettings } from '../types/music';

/**
 * Dormant / Modular Background Audio Adaptation Engines:
 * - Audio Anchor: Acoustic ambient noise ducking calculation
 * - Biometric Velocity: Heart-rate velocity scaling (kept locked at 1.0x for clean stereo stability)
 * - Sonic Mirror: Genre-aware EQ shaping helper
 * - Mood-Shift: Tempo-aware crossfade envelope computation
 */
export class SilentAudioEnginesService {
  public computeAudioAnchorGain(ambientDb: number): number {
    // Smoothly elevates gain floor when ambient noise increases, capped safely <= 1.0
    const normalized = Math.max(0, Math.min(1, (ambientDb - 35) / 50));
    return Number((0.82 + normalized * 0.18).toFixed(2));
  }

  public computeBiometricVelocity(_heartRateBpm: number): number {
    // Playback rate intentionally locked at 1.0x for pitch-accurate stereo stability
    return 1.0;
  }

  public getSonicMirrorEq(genre: string): Partial<EqSettings> {
    const g = (genre || '').toLowerCase();
    if (g.includes('electronic') || g.includes('synth') || g.includes('dance')) {
      return { band60: 3.5, band230: 1.0, band910: -0.5, band3600: 1.5, band14000: 2.5 };
    }
    if (g.includes('acoustic') || g.includes('instrumental') || g.includes('vocal')) {
      return { band60: 1.0, band230: 1.0, band910: 2.0, band3600: 2.5, band14000: 1.5 };
    }
    return { band60: 0, band230: 0, band910: 0, band3600: 0, band14000: 0 };
  }

  public computeMoodShiftCrossfadeMs(fromTempoBpm: number, toTempoBpm: number): number {
    const diff = Math.abs(fromTempoBpm - toTempoBpm);
    return Math.min(4500, Math.max(1200, Math.round(1500 + diff * 35)));
  }
}

export const silentAudioEngines = new SilentAudioEnginesService();
