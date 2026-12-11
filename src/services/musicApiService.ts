import { Track } from '../types/music';

const STORAGE_KEY_ENDPOINTS = 'harmonix_api_endpoints_v2';
const STORAGE_KEY_CUSTOM_ENDPOINT = 'harmonix_custom_endpoint';
const STORAGE_KEY_QUALITY = 'harmonix_audio_quality';

// Strictly enforce full-length tracks only (never 30s previews or short snippets)
export const MIN_FULL_LENGTH_DURATION_SEC = 61;

export interface ApiEndpointConfig {
  primary: string;
  fallbacks: string[];
  custom?: string;
}

export interface AlbumResult {
  id: string;
  name: string;
  artist: string;
  year: string;
  artwork: string;
}

export interface PlaylistResult {
  id: string;
  name: string;
  subtitle: string;
  songCount: number;
  artwork: string;
}

/**
 * Multi-tier JioSaavn endpoint architecture:
 * 1. '/api/jiosaavn' -> Self-hosted Harmonix JioSaavn direct bridge (never shuts down)
 * 2. 'https://jiosaavn-api-privatecvc2.vercel.app' -> Live third-party JioSaavn REST mirror
 * 3. 'https://saavn.sumit.co/api' -> Secondary third-party JioSaavn REST mirror
 */
const DEFAULT_ENDPOINTS: ApiEndpointConfig = {
  primary: '/api/jiosaavn',
  fallbacks: [
    'https://jiosaavn-api-privatecvc2.vercel.app',
    'https://saavn.sumit.co/api',
  ],
};

function decodeHtml(text: string): string {
  if (!text) return '';
  return text
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, '&')
    .replace(/&#039;/g, "'")
    .replace(/&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>');
}

export function isFullLengthStreamUrl(url: string): boolean {
  if (!url || typeof url !== 'string') return false;
  if (url.includes('preview.saavncdn.com')) return false;
  if (/_p\.mp4/i.test(url)) return false;
  if (url.startsWith('blob:') || url.startsWith('/api/')) return true;
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return false;
    const host = parsed.hostname.toLowerCase();
    return (
      host.endsWith('.saavncdn.com') ||
      host === 'saavncdn.com' ||
      host.endsWith('.sndcdn.com') ||
      host === 'sndcdn.com' ||
      host.endsWith('.audius.co') ||
      host === 'audius.co' ||
      /audius/i.test(host) ||
      host.endsWith('.hearthis.at') ||
      host === 'hearthis.at' ||
      host.endsWith('.hearthis.app') ||
      host === 'hearthis.app' ||
      host.endsWith('.archive.org') ||
      host === 'archive.org'
    );
  } catch {
    return false;
  }
}

// Verified full-length JioSaavn catalog (all tracks >= 147s, 320 kbps AAC/MP4, zero 30s previews)
export const CURATED_CATALOG: Track[] = [
  // --- Picked for You: Arijit Singh & Melodic Hits ---
  {
    id: 'rjkrTnma',
    title: 'Kesariya',
    artist: 'Pritam, Arijit Singh, Amitabh Bhattacharya',
    album: 'Brahmāstra',
    duration: 268,
    genre: 'Bollywood / Romance',
    bitrate: '320 kbps AAC',
    year: 2022,
    artwork: 'https://c.saavncdn.com/871/Brahmastra-Original-Motion-Picture-Soundtrack-Hindi-2022-20221006155213-500x500.jpg',
    streamUrl: 'https://aac.saavncdn.com/871/c2febd353f3a076a406fa37510f31f9f_320.mp4',
  },
  {
    id: 'aRZbUYD7',
    title: 'Tum Hi Ho',
    artist: 'Mithoon, Arijit Singh',
    album: 'Aashiqui 2',
    duration: 262,
    genre: 'Acoustic Soul',
    bitrate: '320 kbps AAC',
    year: 2013,
    artwork: 'https://c.saavncdn.com/430/Aashiqui-2-Hindi-2013-500x500.jpg',
    streamUrl: 'https://aac.saavncdn.com/430/5c5ea5cc00e3bff45616013226f376fe_320.mp4',
  },
  {
    id: 'uiEWT3kP',
    title: 'Channa Mereya',
    artist: 'Pritam, Arijit Singh',
    album: 'Ae Dil Hai Mushkil',
    duration: 289,
    genre: 'Melodic Ballad',
    bitrate: '320 kbps AAC',
    year: 2016,
    artwork: 'https://c.saavncdn.com/257/Ae-Dil-Hai-Mushkil-Hindi-2016-500x500.jpg',
    streamUrl: 'https://aac.saavncdn.com/597/6da0627cfcc4b937160f664841e4572d_320.mp4',
  },
  {
    id: 'cuJqnSZr',
    title: 'Hawayein',
    artist: 'Pritam, Arijit Singh',
    album: 'Jab Harry Met Sejal',
    duration: 289,
    genre: 'Romantic',
    bitrate: '320 kbps AAC',
    year: 2017,
    artwork: 'https://c.saavncdn.com/423/Arijit-Singh-All-Time-Best-Hindi-Hit-Love-Songs-Collection-Hindi-2026-20261008160834-500x500.jpg',
    streamUrl: 'https://aac.saavncdn.com/423/6aea1a20329cc974b77f9bef13a37f64_320.mp4',
  },
  {
    id: '_rJmbKSP',
    title: 'Shayad',
    artist: 'Pritam, Arijit Singh',
    album: 'Love Aaj Kal',
    duration: 247,
    genre: 'Ballad',
    bitrate: '320 kbps AAC',
    year: 2020,
    artwork: 'https://c.saavncdn.com/862/Love-Aaj-Kal-Hindi-2020-20200214140423-500x500.jpg',
    streamUrl: 'https://aac.saavncdn.com/862/e277c1b441b562640c6b264aa3335a83_320.mp4',
  },

  // --- Trending Global ---
  {
    id: 'pizXlfUB',
    title: 'Blinding Lights',
    artist: 'The Weeknd',
    album: 'After Hours',
    duration: 204,
    genre: 'Synthwave / Pop',
    bitrate: '320 kbps AAC',
    year: 2021,
    artwork: 'https://c.saavncdn.com/396/The-Highlights-English-2021-20240207045714-500x500.jpg',
    streamUrl: 'https://aac.saavncdn.com/396/eca27e31e93211051fa0de18160ea825_320.mp4',
  },
  {
    id: 'TcDP-KUl',
    title: 'Starboy',
    artist: 'The Weeknd',
    album: 'Starboy',
    duration: 230,
    genre: 'Electro R&B',
    bitrate: '320 kbps AAC',
    year: 2021,
    artwork: 'https://c.saavncdn.com/396/The-Highlights-English-2021-20240207045714-500x500.jpg',
    streamUrl: 'https://aac.saavncdn.com/396/b4e570050007b056c662f2a98c9f28ec_320.mp4',
  },
  {
    id: 'n3D96OBP',
    title: 'As It Was',
    artist: 'Harry Styles',
    album: "Harry's House",
    duration: 167,
    genre: 'Indie Pop',
    bitrate: '320 kbps AAC',
    year: 2022,
    artwork: 'https://c.saavncdn.com/720/As-It-Was-English-2022-20220401035858-500x500.jpg',
    streamUrl: 'https://aac.saavncdn.com/720/ae1594f81fac092f502317bc4e25a5b2_320.mp4',
  },
  {
    id: 'b3M8628c',
    title: 'Heat Waves',
    artist: 'Glass Animals',
    album: 'Dreamland',
    duration: 238,
    genre: 'Psychedelic Pop',
    bitrate: '320 kbps AAC',
    year: 2020,
    artwork: 'https://c.saavncdn.com/535/Hits-en-Ingl-s-English-2026-20261006232031-500x500.jpg',
    streamUrl: 'https://aac.saavncdn.com/535/7e12089da8df01061fdfa24fc3ffdebd_320.mp4',
  },

  // --- Studio Electronic & Melodic Master ---
  {
    id: 'wW3g85C5',
    title: 'Apna Bana Le',
    artist: 'Sachin-Jigar, Arijit Singh',
    album: 'Bhediya',
    duration: 261,
    genre: 'Melodic Pop',
    bitrate: '320 kbps AAC',
    year: 2022,
    artwork: 'https://c.saavncdn.com/340/Arijit-Singh-Bollywood-Hits-Hindi-2026-20260406180757-500x500.jpg',
    streamUrl: 'https://aac.saavncdn.com/340/c967df84d44726a98e4eb4c3d76eb243_320.mp4',
  },
  {
    id: 'yDnFw7my',
    title: 'Chaleya',
    artist: 'Anirudh Ravichander, Arijit Singh, Shilpa Rao',
    album: 'Jawan',
    duration: 200,
    genre: 'Pop / Dance',
    bitrate: '320 kbps AAC',
    year: 2023,
    artwork: 'https://c.saavncdn.com/179/World-Music-Day-Best-Of-Bollywood-Hits-Hindi-2026-20260622111029-500x500.jpg',
    streamUrl: 'https://aac.saavncdn.com/179/1be373323edc90024d93873d85f644ec_320.mp4',
  },
  {
    id: 'eCaKjCac',
    title: 'Midnight City',
    artist: 'M83',
    album: "Hurry Up, We're Dreaming",
    duration: 244,
    genre: 'Synthwave / Electronic',
    bitrate: '320 kbps AAC',
    year: 2011,
    artwork: 'https://c.saavncdn.com/647/Hurry-up-We-re-Dreaming-English-2011-500x500.jpg',
    streamUrl: 'https://aac.saavncdn.com/647/4233e42b9ce366d904cdd5fe23eeb3f0_320.mp4',
  },

  // --- Chill Lo-Fi & Ambient ---
  {
    id: 'xOJcPRbX',
    title: 'Lo-Fi Chill Beats',
    artist: 'Brabo Beatz, MC Lu',
    album: 'Vibe & Paz, Vol. 1',
    duration: 147,
    genre: 'Lo-Fi Chill',
    bitrate: '320 kbps AAC',
    year: 2021,
    artwork: 'https://c.saavncdn.com/084/Vibe-Paz-Vol-1-Unknown-2021-20210405021754-500x500.jpg',
    streamUrl: 'https://aac.saavncdn.com/084/e589edd480323fa300252c657490ada1_320.mp4',
  },

  // --- Acoustic & Vocal Unplugged ---
  {
    id: 'ieq2pz5G',
    title: 'Acoustic Guitar Instrumental',
    artist: 'Jazz Guitar Music Zone',
    album: 'Relaxing Moment with Guitar Jazz',
    duration: 267,
    genre: 'Acoustic / Instrumental',
    bitrate: '320 kbps AAC',
    year: 2022,
    artwork: 'https://c.saavncdn.com/932/Relaxing-Moment-with-Guitar-Jazz-Music-Unknown-2022-20221006175422-500x500.jpg',
    streamUrl: 'https://aac.saavncdn.com/932/13d918bf8216403f2142f7844289c3a8_320.mp4',
  },
];

class MusicApiService {
  private config: ApiEndpointConfig;
  private lastWorkingEndpoint: string = DEFAULT_ENDPOINTS.primary;

  constructor() {
    this.config = this.loadConfig();
  }

  private loadConfig(): ApiEndpointConfig {
    try {
      // Remove legacy dead v1 config if present
      localStorage.removeItem('harmonix_api_endpoints');
      const stored = localStorage.getItem(STORAGE_KEY_ENDPOINTS);
      const custom = localStorage.getItem(STORAGE_KEY_CUSTOM_ENDPOINT);
      if (stored) {
        const parsed = JSON.parse(stored);
        return { ...parsed, custom: custom || undefined };
      }
      if (custom) {
        return { ...DEFAULT_ENDPOINTS, custom };
      }
    } catch {
      // Fallback to default
    }
    return { ...DEFAULT_ENDPOINTS };
  }

  public getConfig(): ApiEndpointConfig {
    return { ...this.config };
  }

  public getLastWorkingEndpoint(): string {
    return this.lastWorkingEndpoint;
  }

  public setCustomEndpoint(url: string | null): void {
    if (url && url.trim().length > 0) {
      const cleanUrl = url.trim().replace(/\/+$/, '');
      this.config.custom = cleanUrl;
      localStorage.setItem(STORAGE_KEY_CUSTOM_ENDPOINT, cleanUrl);
    } else {
      delete this.config.custom;
      localStorage.removeItem(STORAGE_KEY_CUSTOM_ENDPOINT);
    }
  }

  public resetEndpoints(): void {
    this.config = { ...DEFAULT_ENDPOINTS };
    localStorage.removeItem(STORAGE_KEY_ENDPOINTS);
    localStorage.removeItem(STORAGE_KEY_CUSTOM_ENDPOINT);
  }

  /**
   * Tests an endpoint to measure latency and verify full-length JSON response
   */
  public async testEndpoint(endpointUrl: string): Promise<{ success: boolean; latencyMs: number; error?: string }> {
    const start = performance.now();
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 5000);
      const clean = endpointUrl.replace(/\/+$/, '');
      const testPath = clean === '/api/jiosaavn'
        ? '/api/jiosaavn/search/songs?query=kesariya&limit=2'
        : `${clean}/search/songs?query=kesariya&limit=2`;

      const res = await fetch(testPath, {
        signal: controller.signal,
      });
      clearTimeout(timeoutId);

      const latency = Math.round(performance.now() - start);
      if (res.ok) {
        const json = await res.json();
        const songs = json?.data?.results || json?.results || [];
        if (Array.isArray(songs) && songs.length > 0) {
          return { success: true, latencyMs: latency };
        }
        return { success: false, latencyMs: latency, error: 'Returned empty track list' };
      }
      return { success: false, latencyMs: latency, error: `HTTP ${res.status}: ${res.statusText}` };
    } catch (err: unknown) {
      const latency = Math.round(performance.now() - start);
      return { success: false, latencyMs: latency, error: err instanceof Error ? err.message : 'Network failure' };
    }
  }

  /**
   * Dispatches fetch requests with automatic fallback across configured endpoints
   */
  private async fetchWithFallback<T>(path: string): Promise<T | null> {
    const endpointsToTry: string[] = [];
    if (this.config.custom) {
      endpointsToTry.push(this.config.custom);
    }
    endpointsToTry.push(this.config.primary);
    endpointsToTry.push(...this.config.fallbacks);

    const normalizedPath = path.startsWith('/') ? path : `/${path}`;

    for (const endpoint of endpointsToTry) {
      try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 5000);

        const cleanBase = endpoint.replace(/\/+$/, '');
        const url = `${cleanBase}${normalizedPath}`;
        const res = await fetch(url, {
          signal: controller.signal,
          headers: { Accept: 'application/json' },
        });
        clearTimeout(timeoutId);

        if (res.ok) {
          const data = await res.json();
          if (data && (data.data || data.results || data.status === 'SUCCESS' || Array.isArray(data))) {
            this.lastWorkingEndpoint = endpoint;
            return data as T;
          }
        }
      } catch (e) {
        console.warn(`Endpoint ${endpoint} failed, trying next mirror:`, e);
      }
    }

    return null;
  }

  /**
   * Picks the desired bitrate URL from JioSaavn downloadUrl array according to user quality preference
   */
  private pickStreamUrl(downloadUrls: any[]): { url: string; bitrateLabel: string } {
    if (!Array.isArray(downloadUrls) || downloadUrls.length === 0) {
      return { url: '', bitrateLabel: '320 kbps High-Res' };
    }

    // Filter out any 30s preview URLs
    const valid = downloadUrls.filter((d) => {
      const link = d?.url || d?.link || '';
      return isFullLengthStreamUrl(link);
    });

    if (valid.length === 0) {
      return { url: '', bitrateLabel: '320 kbps High-Res' };
    }

    const parseKbps = (q: any): number => {
      const m = String(q?.quality || '').match(/(\d+)/);
      return m ? parseInt(m[1], 10) : 0;
    };
    const sorted = [...valid].sort((a, b) => parseKbps(b) - parseKbps(a));

    let preferredQuality = '320kbps';
    try {
      const pref = localStorage.getItem(STORAGE_KEY_QUALITY) || '320k';
      if (pref === '160k') preferredQuality = '160kbps';
      else preferredQuality = '320kbps';
    } catch {
      // default 320kbps
    }

    const match = sorted.find((d) => String(d.quality || '').toLowerCase() === preferredQuality);
    const chosen = match || sorted[0];
    const url = (chosen.url || chosen.link || '').replace(/^http:\/\//i, 'https://');
    const bitrateLabel = chosen.quality ? `${chosen.quality} AAC` : '320 kbps High-Res';

    return { url, bitrateLabel };
  }

  /**
   * Transforms raw JioSaavn song item into a verified full-length Harmonix Track.
   * Returns null if the track is a 30s preview or lacks a valid full-length stream.
   */
  private mapApiSongToTrack(item: any): Track | null {
    if (!item) return null;

    const duration = parseInt(item.duration, 10);
    // Reject 30-second previews or invalid durations
    if (!Number.isFinite(duration) || duration < MIN_FULL_LENGTH_DURATION_SEC) {
      return null;
    }

    const downloadUrls = item.downloadUrl || item.download_url || [];
    const { url: streamUrl, bitrateLabel } = this.pickStreamUrl(downloadUrls);

    if (!isFullLengthStreamUrl(streamUrl)) {
      return null;
    }

    const images = item.image || item.images || [];
    let artwork = 'https://c.saavncdn.com/871/Brahmastra-Original-Motion-Picture-Soundtrack-Hindi-2022-20221006155213-500x500.jpg';
    if (Array.isArray(images) && images.length > 0) {
      const lastImg = images[images.length - 1];
      artwork = lastImg?.url || lastImg?.link || artwork;
    } else if (typeof images === 'string' && images.startsWith('http')) {
      artwork = images.replace(/-\d+x\d+\./i, '-500x500.');
    }
    artwork = artwork.replace(/^http:\/\//i, 'https://');

    const title = decodeHtml(item.name || item.title || 'Untitled Track');

    let artist = 'Harmonix Artist';
    if (typeof item.primaryArtists === 'string' && item.primaryArtists.trim()) {
      artist = decodeHtml(item.primaryArtists);
    } else if (Array.isArray(item.artists?.primary) && item.artists.primary.length > 0) {
      artist = item.artists.primary.map((a: any) => decodeHtml(a.name)).join(', ');
    } else if (typeof item.singers === 'string' && item.singers.trim()) {
      artist = decodeHtml(item.singers);
    }

    const album = decodeHtml(item.album?.name || (typeof item.album === 'string' ? item.album : 'Single'));

    const idHash = String(item.id || title)
      .split('')
      .reduce((acc, ch) => acc + ch.charCodeAt(0), 0);

    return {
      id: String(item.id || `saavn_${idHash}`),
      title,
      artist,
      album,
      artwork,
      duration,
      streamUrl,
      year: item.year ? parseInt(item.year, 10) : 2024,
      bitrate: bitrateLabel,
      genre: item.language ? String(item.language).toUpperCase() : undefined,
    };
  }

  /**
   * Resolves a fresh full-length stream URL for a track by JioSaavn ID
   */
  public async resolveStreamById(songId: string): Promise<string | null> {
    if (!songId) return null;
    try {
      const res = await this.fetchWithFallback<any>(`/songs?id=${encodeURIComponent(songId)}`);
      const list = Array.isArray(res?.data) ? res.data : Array.isArray(res) ? res : [];
      for (const item of list) {
        const mapped = this.mapApiSongToTrack(item);
        if (mapped && isFullLengthStreamUrl(mapped.streamUrl)) {
          return mapped.streamUrl;
        }
      }
    } catch {
      // ignore
    }
    return null;
  }

  /**
   * Search full-length songs across federated multi-endpoint catalog
   * (JioSaavn Global+IN, iTunes-seeded Hollywood bridge, Audius v1, HearThis.at, SoundCloud v2, Archive.org)
   */
  public async searchPaged(query: string, page = 1): Promise<{ tracks: Track[]; hasMore: boolean }> {
    const q = query.trim();
    if (!q) return { tracks: [], hasMore: false };

    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 10000);
      const res = await fetch(
        `/api/catalog/search?query=${encodeURIComponent(q)}&limit=65&page=${page}`,
        {
          signal: controller.signal,
          headers: { Accept: 'application/json' },
        }
      );
      clearTimeout(timeoutId);

      if (res.ok) {
        const data = await res.json();
        const tracks = Array.isArray(data?.results) ? (data.results as Track[]) : [];
        const verified = tracks.filter(
          (t) => t && t.duration >= MIN_FULL_LENGTH_DURATION_SEC && isFullLengthStreamUrl(t.streamUrl)
        );
        if (verified.length > 0) {
          return { tracks: verified, hasMore: Boolean(data?.hasMore) };
        }
      }
    } catch {
      // Fall back to direct JioSaavn chain
    }

    if (page === 1) {
      try {
        const apiData = await this.fetchWithFallback<any>(
          `/search/songs?query=${encodeURIComponent(q)}&limit=30`
        );
        const rawResults = apiData?.data?.results || apiData?.results || [];
        if (Array.isArray(rawResults) && rawResults.length > 0) {
          const fullLengthTracks = rawResults
            .map((item: any) => this.mapApiSongToTrack(item))
            .filter((t: Track | null): t is Track => t !== null);

          if (fullLengthTracks.length > 0) {
            return { tracks: fullLengthTracks, hasMore: false };
          }
        }
      } catch {
        // Fall back to curated full-length catalog
      }

      const qLower = q.toLowerCase();
      const localMatches = CURATED_CATALOG.filter(
        (t) =>
          t.duration >= MIN_FULL_LENGTH_DURATION_SEC &&
          (t.title.toLowerCase().includes(qLower) ||
            t.artist.toLowerCase().includes(qLower) ||
            t.album.toLowerCase().includes(qLower) ||
            t.genre?.toLowerCase().includes(qLower))
      );
      return { tracks: localMatches, hasMore: false };
    }

    return { tracks: [], hasMore: false };
  }

  public async search(query: string, page = 1): Promise<Track[]> {
    const { tracks } = await this.searchPaged(query, page);
    return tracks;
  }

  /**
   * Search JioSaavn Albums
   */
  public async searchAlbums(query: string): Promise<AlbumResult[]> {
    const q = query.trim();
    if (!q) return [];

    const apiData = await this.fetchWithFallback<any>(
      `/search/albums?query=${encodeURIComponent(q)}&limit=12`
    );
    const rawResults = apiData?.data?.results || apiData?.results || [];
    if (!Array.isArray(rawResults)) return [];

    return rawResults.map((item: any) => {
      const images = item.image || [];
      const lastImg = Array.isArray(images) && images.length > 0 ? images[images.length - 1] : null;
      return {
        id: String(item.id || ''),
        name: decodeHtml(item.name || item.title || 'Album'),
        artist: decodeHtml(
          item.primaryArtists ||
            (Array.isArray(item.artists?.primary) ? item.artists.primary.map((a: any) => a.name).join(', ') : '') ||
            'Various Artists'
        ),
        year: String(item.year || ''),
        artwork: (lastImg?.url || lastImg?.link || CURATED_CATALOG[0].artwork).replace(/^http:\/\//i, 'https://'),
      };
    });
  }

  /**
   * Search JioSaavn Playlists
   */
  public async searchPlaylists(query: string): Promise<PlaylistResult[]> {
    const q = query.trim();
    if (!q) return [];

    const apiData = await this.fetchWithFallback<any>(
      `/search/playlists?query=${encodeURIComponent(q)}&limit=12`
    );
    const rawResults = apiData?.data?.results || apiData?.results || [];
    if (!Array.isArray(rawResults)) return [];

    return rawResults.map((item: any) => {
      const images = item.image || [];
      const lastImg = Array.isArray(images) && images.length > 0 ? images[images.length - 1] : null;
      return {
        id: String(item.id || ''),
        name: decodeHtml(item.name || item.title || 'Playlist'),
        subtitle: decodeHtml(item.subtitle || 'JioSaavn Playlist'),
        songCount: parseInt(item.songCount || '0', 10) || 0,
        artwork: (lastImg?.url || lastImg?.link || CURATED_CATALOG[0].artwork).replace(/^http:\/\//i, 'https://'),
      };
    });
  }

  /**
   * Fetch full-length songs inside an album
   */
  public async getAlbumTracks(albumId: string): Promise<Track[]> {
    const apiData = await this.fetchWithFallback<any>(`/albums?id=${encodeURIComponent(albumId)}`);
    const rawSongs = apiData?.data?.songs || apiData?.songs || [];
    if (!Array.isArray(rawSongs)) return [];
    return rawSongs
      .map((item: any) => this.mapApiSongToTrack(item))
      .filter((t: Track | null): t is Track => t !== null);
  }

  /**
   * Fetch full-length songs inside a playlist
   */
  public async getPlaylistTracks(playlistId: string): Promise<Track[]> {
    const apiData = await this.fetchWithFallback<any>(`/playlists?id=${encodeURIComponent(playlistId)}`);
    const rawSongs = apiData?.data?.songs || apiData?.songs || [];
    if (!Array.isArray(rawSongs)) return [];
    return rawSongs
      .map((item: any) => this.mapApiSongToTrack(item))
      .filter((t: Track | null): t is Track => t !== null);
  }

  /**
   * Home shelves getters (full-length tracks only)
   */
  public async getHollywoodTrendingTracks(): Promise<Track[]> {
    try {
      const res = await fetch('/api/catalog/hollywood-trending', {
        signal: AbortSignal.timeout(9000),
      });
      if (res.ok) {
        const data = await res.json();
        const list = Array.isArray(data?.results) ? (data.results as Track[]) : [];
        const valid = list.filter(
          (t) => t && t.duration >= MIN_FULL_LENGTH_DURATION_SEC && isFullLengthStreamUrl(t.streamUrl)
        );
        if (valid.length >= 5) return valid;
      }
    } catch {
      // Fallback below
    }
    return this.search('Taylor Swift Billie Eilish Alan Walker');
  }

  public async getTrendingTracks(): Promise<Track[]> {
    try {
      const apiData = await this.fetchWithFallback<any>('/modules?language=hindi,english');
      const trendingSongs = apiData?.data?.trending?.songs || [];
      if (Array.isArray(trendingSongs) && trendingSongs.length > 0) {
        const mapped = trendingSongs
          .map((item: any) => this.mapApiSongToTrack(item))
          .filter((t: Track | null): t is Track => t !== null);
        if (mapped.length > 0) {
          return mapped.slice(0, 12);
        }
      }
    } catch {
      // Fallback
    }
    return CURATED_CATALOG.slice(5, 10);
  }

  public async getPickedForYou(): Promise<Track[]> {
    try {
      const results = await this.search('Arijit Singh');
      if (results.length >= 4) return results.slice(0, 10);
    } catch {
      // Fallback
    }
    return CURATED_CATALOG.slice(0, 5);
  }

  public async getElectronicMasterTracks(): Promise<Track[]> {
    try {
      const results = await this.search('Alan Walker');
      if (results.length >= 4) return results.slice(0, 10);
    } catch {
      // Fallback
    }
    return CURATED_CATALOG.filter(
      (t) =>
        t.genre?.includes('Synthwave') ||
        t.genre?.includes('Electro') ||
        t.genre?.includes('Dance')
    );
  }

  public async getChillLofiTracks(): Promise<Track[]> {
    try {
      const results = await this.search('Billie Eilish');
      if (results.length >= 3) return results.slice(0, 10);
    } catch {
      // Fallback
    }
    return CURATED_CATALOG.filter((t) => t.genre?.includes('Lo-Fi') || t.genre?.includes('Ambient'));
  }

  public async getAcousticVocalTracks(): Promise<Track[]> {
    try {
      const results = await this.search('Taylor Swift');
      if (results.length >= 3) return results.slice(0, 10);
    } catch {
      // Fallback
    }
    return CURATED_CATALOG.filter((t) => t.genre?.includes('Acoustic') || t.genre?.includes('Instrumental'));
  }

  /**
   * Spotify-style Never-Ending Radio / Autoplay recommendations:
   * Fetches fresh, full-length tracks matched to the current song's artist, mood, and genre
   * while rotating paginated queries and filtering out already-played or queued tracks.
   */
  public async getAutoplayRecommendations(
    seedTrack: Track | null,
    excludeTracks: Track[],
    batchNumber = 0
  ): Promise<Track[]> {
    const excludeIds = new Set<string>(excludeTracks.map((t) => t.id));
    const excludeKeys = new Set<string>(
      excludeTracks.map((t) => normalizeTrackIdentity(t.title, t.artist))
    );

    const primaryArtist = (seedTrack?.artist || 'Arijit Singh').split(',')[0].trim();
    const seedText = `${seedTrack?.title || ''} ${seedTrack?.artist || ''} ${seedTrack?.genre || ''} ${seedTrack?.language || ''}`.toLowerCase();

    let radioSeeds: string[];
    if (/(arijit|pritam|atif|shreya|jubin|armaan|darshan|sachin|vishal|hindi|bollywood)/.test(seedText)) {
      radioSeeds = [
        primaryArtist,
        'Atif Aslam',
        'Jubin Nautiyal',
        'Shreya Ghoshal',
        'Pritam hits',
        'Armaan Malik',
        'Darshan Raval',
        'Mohit Chauhan',
        'KK hits',
        'Bollywood romantic hits',
      ];
    } else if (/(diljit|ap dhillon|karan aujla|shubh|badshah|honey singh|sidhu|punjabi)/.test(seedText)) {
      radioSeeds = [
        primaryArtist,
        'AP Dhillon',
        'Karan Aujla',
        'Diljit Dosanjh',
        'Shubh',
        'Harrdy Sandhu',
        'Guru Randhawa',
        'Punjabi top hits',
      ];
    } else if (/(alan walker|marshmello|kygo|martin garrix|calvin harris|david guetta|avicii|chainsmokers|edm|synth|electro|dance)/.test(seedText)) {
      radioSeeds = [
        primaryArtist,
        'Alan Walker',
        'Marshmello',
        'Kygo',
        'Martin Garrix',
        'The Chainsmokers',
        'Calvin Harris',
        'Avicii',
        'David Guetta',
      ];
    } else if (/(taylor swift|billie eilish|weeknd|harry styles|dua lipa|ed sheeran|olivia rodrigo|ariana|justin bieber|charlie puth|english|pop)/.test(seedText)) {
      radioSeeds = [
        primaryArtist,
        'The Weeknd',
        'Taylor Swift',
        'Billie Eilish',
        'Dua Lipa',
        'Harry Styles',
        'Ed Sheeran',
        'Olivia Rodrigo',
        'Charlie Puth',
        'Shawn Mendes',
      ];
    } else if (/(lofi|lo-fi|acoustic|instrumental|ambient|chill|guitar|piano)/.test(seedText)) {
      radioSeeds = [
        primaryArtist,
        'lofi chill beats',
        'acoustic guitar instrumental',
        'chillhop study',
        'midnight lofi',
        'indian acoustic unplugged',
      ];
    } else {
      radioSeeds = [
        primaryArtist,
        seedTrack?.genre || 'trending hits',
        'Arijit Singh',
        'The Weeknd',
        'Taylor Swift',
        'Alan Walker',
        'Top Hits 2024',
      ];
    }

    const q1 = radioSeeds[batchNumber % radioSeeds.length];
    const q2 = radioSeeds[(batchNumber + 3) % radioSeeds.length];
    const pageHint = 1 + Math.floor(batchNumber / Math.max(1, radioSeeds.length));

    const collected: Track[] = [];
    const tryAdd = (candidate: Track) => {
      if (!candidate || candidate.duration < MIN_FULL_LENGTH_DURATION_SEC) return;
      if (!isFullLengthStreamUrl(candidate.streamUrl)) return;
      const key = normalizeTrackIdentity(candidate.title, candidate.artist);
      if (excludeIds.has(candidate.id) || excludeKeys.has(key)) return;
      excludeIds.add(candidate.id);
      excludeKeys.add(key);
      collected.push({ ...candidate, isAutoplay: true });
    };

    try {
      const [batchA, batchB] = await Promise.allSettled([
        this.search(q1, pageHint),
        q2 !== q1 ? this.search(q2, 1) : Promise.resolve([] as Track[]),
      ]);

      if (batchA.status === 'fulfilled') batchA.value.forEach(tryAdd);
      if (batchB.status === 'fulfilled') batchB.value.forEach(tryAdd);
    } catch {
      // Fall back to curated offline/local catalog below
    }

    // Lightly shuffle fresh recommendations so every autoplay session feels organic
    for (let i = collected.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [collected[i], collected[j]] = [collected[j], collected[i]];
    }

    if (collected.length < 8) {
      const fallbackPool = [...CURATED_CATALOG];
      for (let i = fallbackPool.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [fallbackPool[i], fallbackPool[j]] = [fallbackPool[j], fallbackPool[i]];
      }
      fallbackPool.forEach(tryAdd);
    }

    // Extreme fallback: if every curated track has been heard offline with no internet, cycle cleanly
    if (collected.length === 0) {
      const lastId = seedTrack?.id;
      const recycle = CURATED_CATALOG.filter((t) => t.id !== lastId);
      for (let i = recycle.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [recycle[i], recycle[j]] = [recycle[j], recycle[i]];
      }
      return recycle.slice(0, 10).map((t) => ({ ...t, isAutoplay: true }));
    }

    return collected.slice(0, 16);
  }

  /**
   * Alias used by PlaylistGenerator, MoodMixer, and PlayTogetherTab
   */
  public async searchTracks(query: string): Promise<Track[]> {
    return this.search(query);
  }
}

export function normalizeTrackIdentity(title: string, artist: string): string {
  const cleanTitle = (title || '')
    .replace(/\s*[\(\[].*?[\)\]]/g, '')
    .replace(/[^\w\s]/g, '')
    .toLowerCase()
    .trim();
  const primaryArtist = (artist || '')
    .split(',')[0]
    .replace(/[^\w\s]/g, '')
    .toLowerCase()
    .trim();
  return `${cleanTitle}::${primaryArtist}`;
}

/**
 * Strict Home Deduplication & 5-Track Minimum Rule:
 * Ensures zero duplicate tracks appear anywhere across Home shelves,
 * and drops any shelf with fewer than 5 unique tracks.
 */
export function filterHomeSongs(
  shelves: Array<{ id: string; title: string; subtitle: string; tracks: Track[] }>
): Array<{ id: string; title: string; subtitle: string; tracks: Track[] }> {
  const seenKeys = new Set<string>();
  const result: Array<{ id: string; title: string; subtitle: string; tracks: Track[] }> = [];

  for (const shelf of shelves) {
    const uniqueTracks: Track[] = [];
    for (const t of shelf.tracks) {
      const key = normalizeTrackIdentity(t.title, t.artist);
      if (!seenKeys.has(key)) {
        seenKeys.add(key);
        uniqueTracks.push(t);
      }
    }
    if (uniqueTracks.length >= 5) {
      result.push({
        ...shelf,
        tracks: uniqueTracks,
      });
    }
  }

  return result;
}

export const musicApiService = new MusicApiService();
export const searchTracks = (query: string) => musicApiService.searchTracks(query);

