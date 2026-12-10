export interface WeatherVibeContext {
  condition: string;
  vibeQuery: string;
  temperatureC?: number;
}

const DEFAULT_VIBES: WeatherVibeContext[] = [
  { condition: 'Clear Evening', vibeQuery: 'Late Night Synthwave Chill', temperatureC: 22 },
  { condition: 'Light Breeze', vibeQuery: 'Acoustic Sunset Unplugged', temperatureC: 24 },
  { condition: 'Mist & Clouds', vibeQuery: 'Stormy Rainfall Acoustic 🌧️', temperatureC: 19 },
];

export async function getWeatherVibe(): Promise<WeatherVibeContext> {
  if (typeof navigator === 'undefined' || !navigator.geolocation) {
    return DEFAULT_VIBES[0];
  }

  try {
    const pos = await new Promise<GeolocationPosition>((resolve, reject) => {
      navigator.geolocation.getCurrentPosition(resolve, reject, {
        timeout: 3500,
        maximumAge: 10 * 60 * 1000,
      });
    });

    const { latitude, longitude } = pos.coords;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3500);

    const res = await fetch(
      `https://api.open-meteo.com/v1/forecast?latitude=${latitude.toFixed(2)}&longitude=${longitude.toFixed(2)}&current=temperature_2m,weather_code`,
      { signal: controller.signal }
    );
    clearTimeout(timer);

    if (res.ok) {
      const data = await res.json();
      const code = Number(data?.current?.weather_code ?? 0);
      const temp = Number(data?.current?.temperature_2m ?? 22);

      if (code >= 51 && code <= 99) {
        return {
          condition: 'Rain / Storm',
          vibeQuery: 'Stormy Rainfall Acoustic 🌧️',
          temperatureC: temp,
        };
      }
      if (code >= 1 && code <= 48) {
        return {
          condition: 'Cloudy Breeze',
          vibeQuery: 'Lo-Fi Chill Beats',
          temperatureC: temp,
        };
      }
      return {
        condition: 'Clear Skies',
        vibeQuery: temp > 27 ? 'Tropical Sunset Dance' : 'Golden Hour Acoustic',
        temperatureC: temp,
      };
    }
  } catch {
    // Graceful silent fallback when geolocation is denied or offline
  }

  return DEFAULT_VIBES[new Date().getHours() % DEFAULT_VIBES.length];
}
