import express from 'express';
import type { Request, Response } from 'express';
import { buildDownloadUrls, decryptJioSaavnMediaUrl } from './desDecrypt.ts';

const JIOSAAVN_API_URL = 'https://www.jiosaavn.com/api.php';
const MIN_FULL_SONG_DURATION = 61; // Strictly exclude 30s previews / short clips

const SAAVN_HEADERS: Record<string, string> = {
  'User-Agent':
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
  Accept: 'application/json, text/plain, */*',
  Referer: 'https://www.jiosaavn.com/',
  Origin: 'https://www.jiosaavn.com',
};

function decodeHtmlEntities(str: string): string {
  if (!str) return '';
  return str
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, '&')
    .replace(/&#039;/g, "'")
    .replace(/&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>');
}

function buildImageArray(rawImage: string | undefined): Array<{ quality: string; url: string; link: string }> {
  if (!rawImage || typeof rawImage !== 'string') return [];
  const httpsImg = rawImage.replace(/^http:\/\//i, 'https://');
  const qualities = ['50x50', '150x150', '500x500'];
  return qualities.map((q) => {
    const sized = httpsImg.replace(/-\d+x\d+\.(jpg|jpeg|png|webp)/i, `-${q}.$1`);
    return { quality: q, url: sized, link: sized };
  });
}

function extractArtists(item: any): string {
  const map = item?.more_info?.artistMap;
  if (map?.primary_artists && Array.isArray(map.primary_artists) && map.primary_artists.length > 0) {
    return map.primary_artists.map((a: any) => decodeHtmlEntities(a.name)).join(', ');
  }
  if (map?.artists && Array.isArray(map.artists) && map.artists.length > 0) {
    return map.artists
      .slice(0, 3)
      .map((a: any) => decodeHtmlEntities(a.name))
      .join(', ');
  }
  if (typeof item?.subtitle === 'string' && item.subtitle.includes(' - ')) {
    return decodeHtmlEntities(item.subtitle.split(' - ')[0]);
  }
  return decodeHtmlEntities(item?.primaryArtists || item?.more_info?.music || 'Harmonix Artist');
}

function formatSong(item: any) {
  if (!item) return null;

  const duration = parseInt(item?.more_info?.duration ?? item?.duration ?? '0', 10);
  // Strictly reject 30-second clips or tracks shorter than 61 seconds
  if (!Number.isFinite(duration) || duration < MIN_FULL_SONG_DURATION) {
    return null;
  }

  const encryptedMediaUrl = item?.more_info?.encrypted_media_url || item?.encrypted_media_url || '';
  const decrypted = decryptJioSaavnMediaUrl(encryptedMediaUrl);

  // Reject missing or 30s preview URLs
  if (!decrypted || decrypted.includes('preview.saavncdn.com') || decrypted.includes('_p.mp4')) {
    return null;
  }

  const supports320 =
    item?.more_info?.['320kbps'] === 'true' ||
    item?.more_info?.['320kbps'] === true ||
    item?.['320kbps'] === 'true';

  const downloadUrl = buildDownloadUrls(decrypted, Boolean(supports320));
  if (downloadUrl.length === 0) return null;

  return {
    id: String(item.id || ''),
    name: decodeHtmlEntities(item.title || item.song || item.name || 'Untitled'),
    type: item.type || 'song',
    album: {
      id: String(item?.more_info?.album_id || item?.albumid || ''),
      name: decodeHtmlEntities(item?.more_info?.album || item?.album || 'Single'),
      url: item?.more_info?.album_url || '',
    },
    year: item.year ? String(item.year) : '',
    duration: String(duration),
    label: decodeHtmlEntities(item?.more_info?.label || ''),
    primaryArtists: extractArtists(item),
    language: item.language || 'hindi',
    hasLyrics: item?.more_info?.has_lyrics || 'false',
    url: item.perma_url || '',
    image: buildImageArray(item.image),
    downloadUrl,
  };
}

async function callJioSaavnApi(params: Record<string, string>, cookieLang = 'hindi,english'): Promise<any> {
  const qs = new URLSearchParams({
    _format: 'json',
    _marker: '0',
    api_version: '4',
    ctx: 'web6dot0',
    ...params,
  });

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 7000);

  try {
    const res = await fetch(`${JIOSAAVN_API_URL}?${qs.toString()}`, {
      signal: controller.signal,
      headers: {
        ...SAAVN_HEADERS,
        'X-Forwarded-For': '49.36.0.1',
        'X-Real-IP': '49.36.0.1',
        Cookie: `L=${encodeURIComponent(cookieLang)}`,
      },
    });
    if (!res.ok) {
      throw new Error(`JioSaavn upstream HTTP ${res.status}`);
    }
    return await res.json();
  } finally {
    clearTimeout(timeout);
  }
}

export const jiosaavnRouter = express.Router();

jiosaavnRouter.get('/health', (_req: Request, res: Response) => {
  res.json({
    status: 'SUCCESS',
    service: 'Harmonix Direct JioSaavn Bridge',
    fullLengthOnly: true,
    minDurationSec: MIN_FULL_SONG_DURATION,
  });
});

jiosaavnRouter.get('/search/songs', async (req: Request, res: Response) => {
  try {
    const query = String(req.query.query || req.query.q || '').trim();
    const limit = Math.min(40, Math.max(1, parseInt(String(req.query.limit || '20'), 10) || 20));
    const page = Math.max(1, parseInt(String(req.query.page || '1'), 10) || 1);

    if (!query) {
      res.json({ status: 'SUCCESS', data: { total: 0, start: 1, results: [] } });
      return;
    }

    const raw = await callJioSaavnApi({
      __call: 'search.getResults',
      q: query,
      n: String(limit),
      p: String(page),
    });

    const rawResults = Array.isArray(raw?.results) ? raw.results : [];
    const results = rawResults
      .map(formatSong)
      .filter((song: any) => song !== null);

    res.json({
      status: 'SUCCESS',
      data: {
        total: raw?.total || results.length,
        start: raw?.start || 1,
        results,
      },
    });
  } catch (err: any) {
    res.status(502).json({
      status: 'FAILED',
      message: err?.message || 'Failed to query JioSaavn upstream',
    });
  }
});

jiosaavnRouter.get('/search/albums', async (req: Request, res: Response) => {
  try {
    const query = String(req.query.query || req.query.q || '').trim();
    const limit = Math.min(20, Math.max(1, parseInt(String(req.query.limit || '10'), 10) || 10));
    if (!query) {
      res.json({ status: 'SUCCESS', data: { results: [] } });
      return;
    }

    const raw = await callJioSaavnApi({
      __call: 'search.getAlbumResults',
      q: query,
      n: String(limit),
      p: '1',
    });

    const rawResults = Array.isArray(raw?.results) ? raw.results : [];
    const results = rawResults.map((item: any) => ({
      id: String(item.id || ''),
      name: decodeHtmlEntities(item.title || item.name || ''),
      year: item.year || '',
      primaryArtists: extractArtists(item),
      language: item.language || '',
      url: item.perma_url || '',
      image: buildImageArray(item.image),
    }));

    res.json({ status: 'SUCCESS', data: { results } });
  } catch (err: any) {
    res.status(502).json({ status: 'FAILED', message: err?.message || 'Album search failed' });
  }
});

jiosaavnRouter.get('/search/playlists', async (req: Request, res: Response) => {
  try {
    const query = String(req.query.query || req.query.q || '').trim();
    const limit = Math.min(20, Math.max(1, parseInt(String(req.query.limit || '10'), 10) || 10));
    if (!query) {
      res.json({ status: 'SUCCESS', data: { results: [] } });
      return;
    }

    const raw = await callJioSaavnApi({
      __call: 'search.getPlaylistResults',
      q: query,
      n: String(limit),
      p: '1',
    });

    const rawResults = Array.isArray(raw?.results) ? raw.results : [];
    const results = rawResults.map((item: any) => ({
      id: String(item.id || ''),
      name: decodeHtmlEntities(item.title || item.name || ''),
      songCount: parseInt(item?.more_info?.song_count || item?.list_count || '0', 10),
      subtitle: decodeHtmlEntities(item.subtitle || ''),
      url: item.perma_url || '',
      image: buildImageArray(item.image),
    }));

    res.json({ status: 'SUCCESS', data: { results } });
  } catch (err: any) {
    res.status(502).json({ status: 'FAILED', message: err?.message || 'Playlist search failed' });
  }
});

jiosaavnRouter.get('/songs', async (req: Request, res: Response) => {
  try {
    const id = String(req.query.id || req.query.ids || '').trim();
    if (!id) {
      res.status(400).json({ status: 'FAILED', message: 'Missing id parameter' });
      return;
    }

    const raw = await callJioSaavnApi({
      __call: 'song.getDetails',
      pids: id,
    });

    const songList = Array.isArray(raw?.songs)
      ? raw.songs
      : raw && typeof raw === 'object'
        ? Object.values(raw).filter((v: any) => v && typeof v === 'object' && v.id)
        : [];

    const results = songList.map(formatSong).filter((s: any) => s !== null);
    res.json({ status: 'SUCCESS', data: results });
  } catch (err: any) {
    res.status(502).json({ status: 'FAILED', message: err?.message || 'Failed to get song details' });
  }
});

jiosaavnRouter.get('/songs/:id', async (req: Request, res: Response) => {
  try {
    const id = String(req.params.id || '').trim();
    const raw = await callJioSaavnApi({
      __call: 'song.getDetails',
      pids: id,
    });

    const songList = Array.isArray(raw?.songs)
      ? raw.songs
      : raw && typeof raw === 'object'
        ? Object.values(raw).filter((v: any) => v && typeof v === 'object' && v.id)
        : [];

    const results = songList.map(formatSong).filter((s: any) => s !== null);
    res.json({ status: 'SUCCESS', data: results });
  } catch (err: any) {
    res.status(502).json({ status: 'FAILED', message: err?.message || 'Failed to get song details' });
  }
});

jiosaavnRouter.get('/albums', async (req: Request, res: Response) => {
  try {
    const id = String(req.query.id || '').trim();
    if (!id) {
      res.status(400).json({ status: 'FAILED', message: 'Missing album id' });
      return;
    }

    const raw = await callJioSaavnApi({
      __call: 'content.getAlbumDetails',
      albumid: id,
    });

    const rawSongs = Array.isArray(raw?.list) ? raw.list : [];
    const songs = rawSongs.map(formatSong).filter((s: any) => s !== null);

    res.json({
      status: 'SUCCESS',
      data: {
        id: String(raw?.id || id),
        name: decodeHtmlEntities(raw?.title || ''),
        year: raw?.year || '',
        image: buildImageArray(raw?.image),
        songs,
      },
    });
  } catch (err: any) {
    res.status(502).json({ status: 'FAILED', message: err?.message || 'Failed to get album' });
  }
});

jiosaavnRouter.get('/playlists', async (req: Request, res: Response) => {
  try {
    const id = String(req.query.id || '').trim();
    if (!id) {
      res.status(400).json({ status: 'FAILED', message: 'Missing playlist id' });
      return;
    }

    const raw = await callJioSaavnApi({
      __call: 'playlist.getDetails',
      listid: id,
    });

    const rawSongs = Array.isArray(raw?.list) ? raw.list : [];
    const songs = rawSongs.map(formatSong).filter((s: any) => s !== null);

    res.json({
      status: 'SUCCESS',
      data: {
        id: String(raw?.id || id),
        name: decodeHtmlEntities(raw?.title || ''),
        image: buildImageArray(raw?.image),
        songs,
      },
    });
  } catch (err: any) {
    res.status(502).json({ status: 'FAILED', message: err?.message || 'Failed to get playlist' });
  }
});

jiosaavnRouter.get('/modules', async (req: Request, res: Response) => {
  try {
    const language = String(req.query.language || 'hindi,english');
    const [hindiTrending, englishTrending] = await Promise.all([
      callJioSaavnApi(
        {
          __call: 'content.getTrending',
          entity_type: 'song',
          entity_language: 'hindi',
        },
        language
      ).catch(() => []),
      callJioSaavnApi(
        {
          __call: 'content.getTrending',
          entity_type: 'song',
          entity_language: 'english',
        },
        language
      ).catch(() => []),
    ]);

    const combined = [
      ...(Array.isArray(hindiTrending) ? hindiTrending : []),
      ...(Array.isArray(englishTrending) ? englishTrending : []),
    ];

    const songs = combined.map(formatSong).filter((s: any) => s !== null);

    res.json({
      status: 'SUCCESS',
      data: {
        trending: {
          songs,
        },
      },
    });
  } catch (err: any) {
    res.status(502).json({ status: 'FAILED', message: err?.message || 'Failed to load trending modules' });
  }
});
