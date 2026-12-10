export type DrivingIntensity = 'stationary' | 'traffic' | 'cruising' | 'highway';

export interface SonicHorizonState {
  speedKmh: number;
  intensity: DrivingIntensity;
  suggestedQuery: string;
}

export class SonicHorizonService {
  public computeIntensityFromSpeed(speedMetersPerSec: number | null): SonicHorizonState {
    const speedKmh = speedMetersPerSec && speedMetersPerSec > 0 ? Math.round(speedMetersPerSec * 3.6) : 0;

    if (speedKmh <= 2) {
      return {
        speedKmh: 0,
        intensity: 'stationary',
        suggestedQuery: 'Ambient Yoga 🧘',
      };
    }
    if (speedKmh < 15) {
      return {
        speedKmh,
        intensity: 'traffic',
        suggestedQuery: 'Lo-Fi Chill Focus',
      };
    }
    if (speedKmh <= 85) {
      return {
        speedKmh,
        intensity: 'cruising',
        suggestedQuery: 'Smooth Highway Drive',
      };
    }
    return {
      speedKmh,
      intensity: 'highway',
      suggestedQuery: 'Dynamic Cardio Workout ⚡',
    };
  }
}

export const sonicHorizonService = new SonicHorizonService();
