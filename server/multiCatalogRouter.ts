import express from 'express';
import type { Request, Response } from 'express';
import { buildDownloadUrls, decryptJioSaavnMediaUrl } from './desDecrypt.ts';

const MIN_DURATION_SEC = 61; // Strictly exclude 30s previews / short clips
const JIOSAAVN_API_URL = 'https://www.jiosaavn.com/api.php';

const JIOSAAVN_HEADERS: Record<string, string> = {
  'User-Agent':
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
  Accept: 'application/json, text/plain, */*',
  Referer: 'https://www.jiosaavn.com/',
  Origin: 'https://www.jiosaavn.com',
  'X-Forwarded-For': '49.36.0.1',
  'X-Real-IP': '49.36.0.1',
  Cookie: 'L=english%2Chindi',
};

export interface FederatedTrack {
  id: string;
  title: string;
  artist: string;
  album: string;
  artwork: string;
  duration: number;
  streamUrl: string;
  year?: number;
  bitrate?: string;
  genre?: string;
  language?: 'hindi' | 'english';
  source?: string;
}

function decodeHtml(str: string): string {
  if (!str) return '';
  return str
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, '&')
    .replace(/&#039;/g, "'")
    .replace(/&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>');
}

function normalizeIdentity(title: string, artist: string): string {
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
 * Penalizes karaoke, covers, nightcore, sped-up, and tribute fakes so genuine artist tracks rank first.
 */
function scoreTrackRelevance(track: FederatedTrack, query: string): number {
  const q = query.toLowerCase().trim();
  const title = track.title.toLowerCase();
  const artist = track.artist.toLowerCase();
  const album = track.album.toLowerCase();

  let score = 0;
  if (artist.includes(q)) score += 60;
  if (title.includes(q)) score += 45;
  if (title === q || artist === q) score += 30;

  const qTokens = q.split(/\s+/).filter((w) => w.length >= 2);
  for (const tok of qTokens) {
    if (artist.includes(tok)) score += 15;
    if (title.includes(tok)) score += 12;
  }

  // Penalize low-quality tribute/karaoke/nightcore clones unless explicitly asked
  const junkTerms = [
    'karaoke',
    'nightcore',
    'sped up',
    'slowed',
    'reverb',
    '8d',
    'tribute',
    'originally performed',
    'instrumental version',
    'sleeptherapy',
    'piano version',
    'serene soundscapes',
    'lullaby',
  ];
  for (const junk of junkTerms) {
    if (!q.includes(junk) && (title.includes(junk) || artist.includes(junk) || album.includes(junk))) {
      score -= 80;
    }
  }

  // Prefer single songs (under 15 mins) over marathon 2h+ DJ sets unless mix/set requested
  if (track.duration > 1200 && !q.includes('mix') && !q.includes('set') && !q.includes('dj')) {
    score -= 25;
  }

  if (track.source === 'jiosaavn') score += 20;
  else if (track.source === 'audius') score += 12;
  else if (track.source === 'hearthis') score += 10;
  else if (track.source === 'soundcloud') score += 8;

  return score;
}

// =========================================================================
// 1. JioSaavn India+Global Licensed Bridge (Paginated: Bollywood + Hollywood + K-Pop + Latin)
// =========================================================================
function mapJioSaavnSong(item: any): FederatedTrack | null {
  if (!item) return null;
  const duration = parseInt(item?.more_info?.duration ?? item?.duration ?? '0', 10);
  if (!Number.isFinite(duration) || duration < MIN_DURATION_SEC) return null;

  const enc = item?.more_info?.encrypted_media_url || item?.encrypted_media_url || '';
  const decrypted = decryptJioSaavnMediaUrl(enc);
  if (!decrypted || decrypted.includes('preview.saavncdn.com') || /_p\.mp4/i.test(decrypted)) {
    return null;
  }

  const supports320 =
    item?.more_info?.['320kbps'] === 'true' ||
    item?.more_info?.['320kbps'] === true ||
    item?.['320kbps'] === 'true';

  const urls = buildDownloadUrls(decrypted, Boolean(supports320));
  const best = urls[urls.length - 1];
  const streamUrl = (best?.url || decrypted).replace(/^http:\/\//i, 'https://');
  if (!streamUrl.includes('saavncdn.com')) return null;

  const map = item?.more_info?.artistMap;
  let artist = 'Harmonix Artist';
  if (map?.primary_artists?.length) {
    artist = map.primary_artists.map((a: any) => decodeHtml(a.name)).join(', ');
  } else if (map?.artists?.length) {
    artist = map.artists.slice(0, 3).map((a: any) => decodeHtml(a.name)).join(', ');
  } else if (typeof item?.subtitle === 'string' && item.subtitle.includes(' - ')) {
    artist = decodeHtml(item.subtitle.split(' - ')[0]);
  } else if (item?.primaryArtists) {
    artist = decodeHtml(item.primaryArtists);
  }

  const artwork =
    typeof item?.image === 'string'
      ? item.image.replace(/^http:\/\//i, 'https://').replace(/-\d+x\d+\./i, '-500x500.')
      : 'https://c.saavncdn.com/396/The-Highlights-English-2021-20240207045714-500x500.jpg';

  const lang = String(item?.language || '').toLowerCase() === 'hindi' ? 'hindi' : 'english';

  return {
    id: String(item.id || ''),
    title: decodeHtml(item.title || item.song || item.name || 'Untitled'),
    artist,
    album: decodeHtml(item?.more_info?.album || item?.album || 'Single'),
    artwork,
    duration,
    streamUrl,
    year: item.year ? parseInt(String(item.year), 10) : 2024,
    bitrate: best?.quality ? `${best.quality} AAC` : '320 kbps AAC',
    genre: item?.language ? String(item.language).toUpperCase() : 'GLOBAL',
    language: lang,
    source: 'jiosaavn',
  };
}

async function searchJioSaavn(query: string, limit = 30, page = 1): Promise<FederatedTrack[]> {
  try {
    const qs = new URLSearchParams({
      _format: 'json',
      _marker: '0',
      api_version: '4',
      ctx: 'web6dot0',
      __call: 'search.getResults',
      q: query,
      n: String(limit),
      p: String(page),
    });
    const res = await fetch(`${JIOSAAVN_API_URL}?${qs.toString()}`, {
      headers: JIOSAAVN_HEADERS,
      signal: AbortSignal.timeout(6500),
    });
    if (!res.ok) return [];
    const data: any = await res.json();
    const raw = Array.isArray(data?.results) ? data.results : [];
    return raw.map(mapJioSaavnSong).filter((t: FederatedTrack | null): t is FederatedTrack => t !== null);
  } catch {
    return [];
  }
}

// =========================================================================
// 2. Apple iTunes Discovery -> Full-Length Stream Resolver
//    (Guarantees hits for Hollywood, K-Pop, J-Pop, Latin, etc.)
// =========================================================================
async function searchItunesSeededHits(query: string, maxItems = 10): Promise<FederatedTrack[]> {
  try {
    const url = `https://itunes.apple.com/search?term=${encodeURIComponent(query)}&entity=song&country=US&limit=${maxItems}`;
    const res = await fetch(url, { signal: AbortSignal.timeout(4500) });
    if (!res.ok) return [];
    const json: any = await res.json();
    const hits = Array.isArray(json?.results) ? json.results : [];
    if (hits.length === 0) return [];

    // Resolve each clean iTunes track title + artist to verified >=61s full stream (never 30s preview!)
    const resolved = await Promise.all(
      hits.slice(0, 8).map(async (item: any) => {
        const trackName = String(item.trackName || '').replace(/\s*\(feat\..*?\)/gi, '').trim();
        const artistName = String(item.artistName || '').split(',')[0].trim();
        if (!trackName || !artistName) return null;
        const candidates = await searchJioSaavn(`${trackName} ${artistName}`, 4, 1);
        const exact = candidates.find(
          (c) =>
            c.artist.toLowerCase().includes(artistName.toLowerCase()) ||
            c.title.toLowerCase().includes(trackName.toLowerCase())
        );
        return exact || null;
      })
    );

    return resolved.filter((t): t is FederatedTrack => t !== null);
  } catch {
    return [];
  }
}

// =========================================================================
// 3. Audius Official Discovery API v1 (EDM, Electronic, Indie, Hip-Hop)
// =========================================================================
async function searchAudius(query: string, limit = 18, offset = 0): Promise<FederatedTrack[]> {
  try {
    const res = await fetch(
      `https://api.audius.co/v1/tracks/search?query=${encodeURIComponent(query)}&limit=${limit}&offset=${offset}`,
      { signal: AbortSignal.timeout(5000) }
    );
    if (!res.ok) return [];
    const json: any = await res.json();
    const list = Array.isArray(json?.data) ? json.data : [];

    return list
      .filter((item: any) => item?.id && Number(item?.duration || 0) >= MIN_DURATION_SEC && item?.is_streamable !== false)
      .map((item: any): FederatedTrack => {
        const artworkObj = item.artwork || {};
        const artwork =
          artworkObj['480x480'] ||
          artworkObj['1000x1000'] ||
          artworkObj['150x150'] ||
          'https://c.saavncdn.com/647/Hurry-up-We-re-Dreaming-English-2011-500x500.jpg';
        return {
          id: `aud_${item.id}`,
          title: String(item.title || 'Untitled Track'),
          artist: String(item.user?.name || item.user?.handle || 'Audius Artist'),
          album: String(item.genre || 'Audius Studio'),
          artwork,
          duration: Math.round(Number(item.duration)),
          streamUrl: `https://api.audius.co/v1/tracks/${encodeURIComponent(item.id)}/stream`,
          bitrate: '320 kbps MP3',
          genre: item.genre || 'Electronic',
          language: 'english',
          source: 'audius',
        };
      });
  } catch {
    return [];
  }
}

// =========================================================================
// 4. HearThis.at Official API v2 (DJ, House, EDM, Indie, Electronic MP3s)
// =========================================================================
async function searchHearThis(query: string, count = 12, page = 1): Promise<FederatedTrack[]> {
  try {
    const url = `https://api-v2.hearthis.at/search/?t=${encodeURIComponent(query)}&page=${page}&count=${count}`;
    const res = await fetch(url, { signal: AbortSignal.timeout(5000) });
    if (!res.ok) return [];
    const list = await res.json();
    if (!Array.isArray(list)) return [];

    return list
      .filter((item: any) => {
        const dur = parseInt(String(item?.duration || '0'), 10);
        return (
          item?.id &&
          Number.isFinite(dur) &&
          dur >= MIN_DURATION_SEC &&
          typeof item?.stream_url === 'string' &&
          item.stream_url.includes('hearthis.')
        );
      })
      .map((item: any): FederatedTrack => ({
        id: `ht_${item.id}`,
        title: String(item.title || 'HearThis Track'),
        artist: String(item.user?.username || 'HearThis DJ'),
        album: String(item.genre || 'Electronic / Club'),
        artwork:
          item.artwork_url ||
          item.thumb ||
          item.user?.avatar_url ||
          'https://c.saavncdn.com/647/Hurry-up-We-re-Dreaming-English-2011-500x500.jpg',
        duration: parseInt(String(item.duration), 10),
        streamUrl: String(item.stream_url).replace(/^http:\/\//i, 'https://'),
        bitrate: '320 kbps MP3',
        genre: item.genre || 'Electronic',
        language: 'english',
        source: 'hearthis',
      }));
  } catch {
    return [];
  }
}

// =========================================================================
// 5. SoundCloud Official Public API v2 (Progressive Full-Length MP3s)
// =========================================================================
let cachedScClientId: { id: string; expiresAt: number } | null = null;

async function getSoundCloudClientId(): Promise<string | null> {
  if (cachedScClientId && cachedScClientId.expiresAt > Date.now()) {
    return cachedScClientId.id;
  }
  try {
    const pageRes = await fetch('https://soundcloud.com', {
      headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/126.0.0.0' },
      signal: AbortSignal.timeout(5000),
    });
    const html = await pageRes.text();
    const scripts = [...html.matchAll(/https:\/\/a-v2\.sndcdn\.com\/assets\/[^"]+\.js/g)].map((m) => m[0]);
    for (const sUrl of scripts.slice(-4)) {
      const js = await fetch(sUrl, { signal: AbortSignal.timeout(4000) }).then((r) => r.text());
      const match = js.match(/client_id:"([a-zA-Z0-9]{32})"/);
      if (match) {
        cachedScClientId = { id: match[1], expiresAt: Date.now() + 6 * 60 * 60 * 1000 };
        return match[1];
      }
    }
  } catch {
    // ignore
  }
  return null;
}

async function searchSoundCloud(query: string, limit = 12, offset = 0): Promise<FederatedTrack[]> {
  try {
    const clientId = await getSoundCloudClientId();
    if (!clientId) return [];

    const res = await fetch(
      `https://api-v2.soundcloud.com/search/tracks?q=${encodeURIComponent(query)}&limit=${limit}&offset=${offset}&client_id=${encodeURIComponent(clientId)}`,
      { signal: AbortSignal.timeout(5000) }
    );
    if (!res.ok) return [];
    const json: any = await res.json();
    const list = Array.isArray(json?.collection) ? json.collection : [];

    const tracks: FederatedTrack[] = [];
    for (const item of list) {
      const durSec = Math.round((item?.duration || 0) / 1000);
      const fullDurSec = Math.round((item?.full_duration || item?.duration || 0) / 1000);
      if (durSec < MIN_DURATION_SEC || fullDurSec < MIN_DURATION_SEC || item?.policy === 'BLOCK') continue;

      const progressive = (item?.media?.transcodings || []).find(
        (t: any) =>
          t?.format?.protocol === 'progressive' &&
          typeof t?.url === 'string' &&
          t.url.startsWith('https://api-v2.soundcloud.com/')
      );
      if (!progressive) continue;

      try {
        const streamMetaRes = await fetch(`${progressive.url}?client_id=${encodeURIComponent(clientId)}`, {
          signal: AbortSignal.timeout(3500),
        });
        if (!streamMetaRes.ok) continue;
        const streamMeta: any = await streamMetaRes.json();
        const mp3Url = streamMeta?.url;
        if (!mp3Url || !mp3Url.includes('sndcdn.com')) continue;

        const art = (item.artwork_url || item.user?.avatar_url || '').replace('-large.', '-t500x500.');
        tracks.push({
          id: `sc_${item.id}`,
          title: String(item.title || 'SoundCloud Track'),
          artist: String(item.user?.username || 'SoundCloud Artist'),
          album: String(item.genre || 'SoundCloud'),
          artwork: art || 'https://c.saavncdn.com/396/The-Highlights-English-2021-20240207045714-500x500.jpg',
          duration: durSec,
          streamUrl: mp3Url,
          bitrate: '256 kbps MP3',
          genre: item.genre || 'Indie / Electronic',
          language: 'english',
          source: 'soundcloud',
        });
      } catch {
        // skip
      }
      if (tracks.length >= 6) break;
    }

    return tracks;
  } catch {
    return [];
  }
}

// =========================================================================
// 6. Internet Archive Open Audio (Classical, Jazz, Live Concerts, Ambient)
// =========================================================================
async function searchArchiveAudio(query: string, limit = 6, page = 1): Promise<FederatedTrack[]> {
  try {
    const q = `(${query}) AND mediatype:audio AND format:(VBR MP3)`;
    const url = `https://archive.org/advancedsearch.php?q=${encodeURIComponent(q)}&fl[]=identifier,title,creator&rows=${limit}&page=${page}&output=json`;
    const res = await fetch(url, { signal: AbortSignal.timeout(4000) });
    if (!res.ok) return [];
    const json: any = await res.json();
    const docs = Array.isArray(json?.response?.docs) ? json.response.docs : [];
    const results: FederatedTrack[] = [];

    for (const d of docs.slice(0, 3)) {
      if (!d?.identifier) continue;
      const metaRes = await fetch(`https://archive.org/metadata/${encodeURIComponent(d.identifier)}`, {
        signal: AbortSignal.timeout(3500),
      }).catch(() => null);
      if (!metaRes || !metaRes.ok) continue;
      const meta: any = await metaRes.json();
      const files = Array.isArray(meta?.files) ? meta.files : [];
      const mp3 = files.find(
        (f: any) =>
          String(f?.format || '').includes('MP3') &&
          Number(f?.length || 0) >= MIN_DURATION_SEC &&
          f?.name
      );
      if (!mp3) continue;
      results.push({
        id: `ia_${d.identifier}`,
        title: String(d.title || mp3.title || 'Archive Session'),
        artist: String(Array.isArray(d.creator) ? d.creator[0] : d.creator || 'Open Archive'),
        album: 'Internet Archive Open Audio',
        artwork: `https://archive.org/services/img/${encodeURIComponent(d.identifier)}`,
        duration: Math.round(Number(mp3.length)),
        streamUrl: `https://archive.org/download/${encodeURIComponent(d.identifier)}/${encodeURIComponent(mp3.name)}`,
        bitrate: 'MP3 Hi-Fi',
        genre: 'Open Audio',
        language: 'english',
        source: 'archive',
      });
    }
    return results;
  } catch {
    return [];
  }
}

export const multiCatalogRouter = express.Router();

/**
 * GET /api/catalog/search?query=...&limit=65&page=1
 * Multi-page federated search across 6 clean endpoints (JioSaavn 2-page batch, iTunes bridge, Audius, HearThis.at, SoundCloud, Archive).
 * Supports comma-separated queries (e.g., "Sabrina Carpenter,Dua Lipa") so multi-artist shelves never starve!
 */
multiCatalogRouter.get('/search', async (req: Request, res: Response) => {
  const rawQuery = String(req.query.query || req.query.q || '').trim();
  const limit = Math.min(100, Math.max(1, parseInt(String(req.query.limit || '65'), 10) || 65));
  const page = Math.max(1, parseInt(String(req.query.page || '1'), 10) || 1);

  if (!rawQuery) {
    res.json({ status: 'SUCCESS', page, hasMore: false, sources: [], results: [] });
    return;
  }

  try {
    // If comma-separated multi-artist query (from Home shelves), query each artist in parallel!
    if (rawQuery.includes(',')) {
      const subQueries = rawQuery
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
        .slice(0, 4);

      const perArtistBatches = await Promise.all(
        subQueries.map(async (subQ) => {
          const [jio, aud, ht] = await Promise.all([
            searchJioSaavn(subQ, 15, page),
            searchAudius(subQ, 6, (page - 1) * 6),
            searchHearThis(subQ, 4, page),
          ]);
          return [...jio, ...aud, ...ht].sort(
            (a, b) => scoreTrackRelevance(b, subQ) - scoreTrackRelevance(a, subQ)
          );
        })
      );

      const dedupedMap = new Map<string, FederatedTrack>();
      // Interleave artists evenly so shelves showcase variety!
      const maxLen = Math.max(...perArtistBatches.map((b) => b.length), 0);
      for (let i = 0; i < maxLen; i++) {
        for (const batch of perArtistBatches) {
          const t = batch[i];
          if (t) {
            const key = normalizeIdentity(t.title, t.artist);
            if (!dedupedMap.has(key)) dedupedMap.set(key, t);
          }
        }
      }

      const results = Array.from(dedupedMap.values()).slice(0, limit);
      res.json({
        status: 'SUCCESS',
        page,
        hasMore: results.length >= 12,
        sources: ['jiosaavn-global', 'audius-v1', 'hearthis-v2'],
        results,
      });
      return;
    }

    // Standard single-query multi-page federated search (fetches 2 JioSaavn pages per UI page!)
    const jioPageA = (page - 1) * 2 + 1;
    const jioPageB = jioPageA + 1;

    const [jioA, jioB, itunesSeeded, audiusHits, hearThisHits, scHits] = await Promise.all([
      searchJioSaavn(rawQuery, 30, jioPageA),
      searchJioSaavn(rawQuery, 30, jioPageB),
      page === 1 ? searchItunesSeededHits(rawQuery, 10) : Promise.resolve([]),
      searchAudius(rawQuery, 18, (page - 1) * 18),
      searchHearThis(rawQuery, 12, page),
      searchSoundCloud(rawQuery, 12, (page - 1) * 12),
    ]);

    let archiveHits: FederatedTrack[] = [];
    if (jioA.length + jioB.length + audiusHits.length + hearThisHits.length < 15) {
      archiveHits = await searchArchiveAudio(rawQuery, 6, page);
    }

    const combined = [
      ...itunesSeeded,
      ...jioA,
      ...jioB,
      ...audiusHits,
      ...hearThisHits,
      ...scHits,
      ...archiveHits,
    ];
    const dedupedMap = new Map<string, FederatedTrack>();

    for (const track of combined) {
      const key = normalizeIdentity(track.title, track.artist);
      if (!dedupedMap.has(key)) {
        dedupedMap.set(key, track);
      }
    }

    const sorted = Array.from(dedupedMap.values())
      .sort((a, b) => scoreTrackRelevance(b, rawQuery) - scoreTrackRelevance(a, rawQuery))
      .slice(0, limit);

    res.json({
      status: 'SUCCESS',
      page,
      hasMore: jioB.length >= 10 || audiusHits.length >= 12 || hearThisHits.length >= 8,
      sources: ['jiosaavn-global', 'itunes-bridge', 'audius-v1', 'hearthis-v2', 'soundcloud-v2', 'archive-org'],
      results: sorted,
    });
  } catch (err: any) {
    res.status(502).json({
      status: 'FAILED',
      message: err?.message || 'Federated catalog search failed',
    });
  }
});

/**
 * GET /api/catalog/hollywood-trending
 * Curates 24 popular Hollywood, Pop, K-Pop & Latin hits with verified full-length streams
 */
multiCatalogRouter.get('/hollywood-trending', async (_req: Request, res: Response) => {
  try {
    const spotlightQueries = [
      'Taylor Swift Cruel Summer',
      'Billie Eilish Birds of a Feather',
      'Alan Walker Faded',
      'Sabrina Carpenter Espresso',
      'The Weeknd Blinding Lights',
      'Dua Lipa Levitating',
      'Ed Sheeran Shape of You',
      'Billie Eilish Bad Guy',
      'Taylor Swift Anti Hero',
      'Alan Walker On My Way',
      'Coldplay Hymn for the Weekend',
      'Imagine Dragons Believer',
      'Bruno Mars Uptown Funk',
      'Post Malone Sunflower',
      'Ariana Grande 7 rings',
      'BTS Dynamite',
      'BLACKPINK How You Like That',
      'Luis Fonsi Despacito',
      'Harry Styles As It Was',
      'Glass Animals Heat Waves',
      'Miley Cyrus Flowers',
      'Olivia Rodrigo drivers license',
      'Shawn Mendes Senorita',
      'Justin Bieber Peaches',
    ];

    const batches = await Promise.all(spotlightQueries.map((q) => searchJioSaavn(q, 3, 1)));
    const seen = new Set<string>();
    const tracks: FederatedTrack[] = [];

    batches.forEach((list, idx) => {
      const query = spotlightQueries[idx];
      const ranked = [...list].sort((a, b) => scoreTrackRelevance(b, query) - scoreTrackRelevance(a, query));
      const pick = ranked[0];
      if (pick) {
        const key = normalizeIdentity(pick.title, pick.artist);
        if (!seen.has(key)) {
          seen.add(key);
          tracks.push(pick);
        }
      }
    });

    res.json({
      status: 'SUCCESS',
      results: tracks,
    });
  } catch (err: any) {
    res.status(502).json({ status: 'FAILED', message: err?.message || 'Failed to load Hollywood hits' });
  }
});
