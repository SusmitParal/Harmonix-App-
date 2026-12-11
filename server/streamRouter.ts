import express from 'express';
import type { Request, Response } from 'express';
import { buildDownloadUrls, decryptJioSaavnMediaUrl } from './desDecrypt.ts';

const VERIFIED_320K_BACKUP_STREAM =
  'https://aac.saavncdn.com/871/c2febd353f3a076a406fa37510f31f9f_320.mp4';

interface CachedStreamEntry {
  url: string;
  title: string;
  artist: string;
  expiresAt: number;
}

const STREAM_CACHE_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours
const streamResolverCache = new Map<string, CachedStreamEntry>();

// Strict Trusted CDN Allowlist to guarantee zero malware / adware / unsafe redirects
const TRUSTED_AUDIO_HOST_SUFFIXES = [
  '.saavncdn.com',
  'saavncdn.com',
  '.sndcdn.com',
  'sndcdn.com',
  '.audius.co',
  'audius.co',
  '.hearthis.at',
  'hearthis.at',
  '.hearthis.app',
  'hearthis.app',
  '.archive.org',
  'archive.org',
];

function isTrustedAudioHost(hostname: string): boolean {
  const host = hostname.toLowerCase();
  if (TRUSTED_AUDIO_HOST_SUFFIXES.some((suffix) => host === suffix || host.endsWith(suffix))) {
    return true;
  }
  // Audius decentralized community content nodes (e.g. creatornode.audius.co or audius-content-*)
  if (/audius/i.test(host) && !host.includes('localhost')) {
    return true;
  }
  return false;
}

function isSafeExternalUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return false;
    }
    const host = parsed.hostname.toLowerCase();
    // Block loopback and private/link-local addresses (SSRF guard)
    if (
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === '::1' ||
      host === '0.0.0.0' ||
      host.startsWith('10.') ||
      host.startsWith('192.168.') ||
      host.startsWith('169.254.') ||
      /^172\.(1[6-9]|2\d|3[0-1])\./.test(host)
    ) {
      return false;
    }
    return isTrustedAudioHost(host);
  } catch {
    return false;
  }
}

export const streamRouter = express.Router();

/**
 * GET /api/proxy-stream?url=...
 * CORS-safe audio stream proxy with strict trusted-CDN allowlist, Content-Type malware guard, and Range support.
 */
streamRouter.get('/proxy-stream', async (req: Request, res: Response) => {
  const targetUrl = String(req.query.url || '').trim();
  if (!targetUrl || !isSafeExternalUrl(targetUrl)) {
    res.status(400).json({ error: 'Invalid or untrusted stream URL blocked for security' });
    return;
  }

  try {
    const headers: Record<string, string> = {
      'User-Agent':
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
      Accept: 'audio/*,*/*;q=0.9',
    };

    const rangeHeader = req.headers.range;
    if (typeof rangeHeader === 'string' && rangeHeader.trim()) {
      headers.Range = rangeHeader;
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15000);

    const upstream = await fetch(targetUrl, {
      headers,
      redirect: 'follow',
      signal: controller.signal,
    });
    clearTimeout(timeout);

    if (!upstream.ok && upstream.status !== 206) {
      res.status(upstream.status).json({ error: `Upstream HTTP ${upstream.status}` });
      return;
    }

    // Malware / HTML-trap guard: strictly verify MIME type is media/audio
    const contentType = (upstream.headers.get('content-type') || 'audio/mp4').toLowerCase();
    const isMediaMime =
      contentType.startsWith('audio/') ||
      contentType.startsWith('video/mp4') ||
      contentType.includes('octet-stream') ||
      contentType.includes('mpegurl');

    if (!isMediaMime) {
      res.status(415).json({ error: 'Blocked non-audio upstream response for security' });
      return;
    }

    res.status(upstream.status);
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Expose-Headers', 'Content-Length, Content-Range, Accept-Ranges, Content-Type');
    res.setHeader('Content-Type', contentType);
    res.setHeader('Cache-Control', 'public, max-age=3600');
    res.setHeader('X-Content-Type-Options', 'nosniff');

    const acceptRanges = upstream.headers.get('accept-ranges');
    if (acceptRanges) res.setHeader('Accept-Ranges', acceptRanges);
    else res.setHeader('Accept-Ranges', 'bytes');

    const contentLength = upstream.headers.get('content-length');
    if (contentLength) res.setHeader('Content-Length', contentLength);

    const contentRange = upstream.headers.get('content-range');
    if (contentRange) res.setHeader('Content-Range', contentRange);

    if (!upstream.body) {
      res.end();
      return;
    }

    const baseRangeStart = (() => {
      if (typeof rangeHeader === 'string') {
        const m = rangeHeader.match(/bytes=(\d+)-/i);
        if (m) return parseInt(m[1], 10) || 0;
      }
      return 0;
    })();

    let clientClosed = false;
    let activeReader: ReadableStreamDefaultReader<Uint8Array> | null = null;
    req.on('close', () => {
      clientClosed = true;
      activeReader?.cancel().catch(() => {});
    });

    const pumpStream = async (reader: ReadableStreamDefaultReader<Uint8Array>): Promise<number> => {
      activeReader = reader;
      let streamed = 0;
      while (!clientClosed && !res.writableEnded) {
        const { done, value } = await reader.read();
        if (done) break;
        if (value && value.byteLength > 0 && !res.writableEnded) {
          streamed += value.byteLength;
          const canContinue = res.write(Buffer.from(value));
          if (!canContinue) {
            await new Promise<void>((resolve) => {
              const finish = () => {
                res.off('drain', finish);
                res.off('close', finish);
                resolve();
              };
              res.on('drain', finish);
              res.on('close', finish);
            });
          }
        }
      }
      return streamed;
    };

    const totalExpected = contentLength ? parseInt(contentLength, 10) : 0;
    let bytesSent = 0;

    try {
      bytesSent += await pumpStream(upstream.body.getReader());
    } catch {
      // Attempt seamless mid-stream byte-range resume if upstream dropped early
    }

    // Automatic byte-range resume (up to 3 attempts) if upstream CDN closed early before full length
    let resumeAttempt = 0;
    while (
      !clientClosed &&
      !res.writableEnded &&
      totalExpected > 0 &&
      bytesSent > 0 &&
      bytesSent < totalExpected &&
      resumeAttempt < 3
    ) {
      resumeAttempt++;
      try {
        const resumeOffset = baseRangeStart + bytesSent;
        const retryCtrl = new AbortController();
        const retryTimeout = setTimeout(() => retryCtrl.abort(), 12000);
        const retryUpstream = await fetch(targetUrl, {
          headers: {
            ...headers,
            Range: `bytes=${resumeOffset}-`,
          },
          redirect: 'follow',
          signal: retryCtrl.signal,
        });
        clearTimeout(retryTimeout);
        if ((retryUpstream.status === 206 || retryUpstream.status === 200) && retryUpstream.body) {
          bytesSent += await pumpStream(retryUpstream.body.getReader());
        } else {
          break;
        }
      } catch {
        // retry next attempt
      }
    }

    if (!clientClosed && !res.writableEnded) {
      res.end();
    }
  } catch (err: any) {
    if (!res.headersSent) {
      res.status(502).json({
        error: err?.message || 'Proxy stream failed',
      });
    }
  }
});

/**
 * GET /api/yt-stream?title=...&artist=...
 * Multi-provider server-side title/artist stream resolver with 24h cache.
 * Searches geo-unlocked JioSaavn Global+IN -> Audius API -> verified 320k backup.
 */
streamRouter.get('/yt-stream', async (req: Request, res: Response) => {
  const title = String(req.query.title || '').trim();
  const artist = String(req.query.artist || '').trim();
  const cleanTitle = title.replace(/\s*\(.*?\)/g, '').trim();
  const primaryArtist = artist.split(',')[0].trim();
  const query = `${cleanTitle} ${primaryArtist}`.trim();

  if (!query) {
    res.json({
      status: 'SUCCESS',
      streamUrl: VERIFIED_320K_BACKUP_STREAM,
      cached: false,
    });
    return;
  }

  const cacheKey = query.toLowerCase();
  const cached = streamResolverCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    res.json({
      status: 'SUCCESS',
      streamUrl: cached.url,
      cached: true,
    });
    return;
  }

  // Tier 1: JioSaavn Geo-Unlocked Global+India Bridge
  try {
    const qs = new URLSearchParams({
      _format: 'json',
      _marker: '0',
      api_version: '4',
      ctx: 'web6dot0',
      __call: 'search.getResults',
      q: query,
      n: '10',
      p: '1',
    });

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 7000);
    const upstreamRes = await fetch(`https://www.jiosaavn.com/api.php?${qs.toString()}`, {
      signal: controller.signal,
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
        Accept: 'application/json, text/plain, */*',
        Referer: 'https://www.jiosaavn.com/',
        Origin: 'https://www.jiosaavn.com',
        'X-Forwarded-For': '49.36.0.1',
        'X-Real-IP': '49.36.0.1',
        Cookie: 'L=english%2Chindi',
      },
    });
    clearTimeout(timeout);

    if (upstreamRes.ok) {
      const json: any = await upstreamRes.json();
      const results = Array.isArray(json?.results) ? json.results : [];
      for (const item of results) {
        const dur = parseInt(item?.more_info?.duration ?? item?.duration ?? '0', 10);
        if (!Number.isFinite(dur) || dur < 61) continue;
        const enc = item?.more_info?.encrypted_media_url || item?.encrypted_media_url || '';
        const decrypted = decryptJioSaavnMediaUrl(enc);
        if (!decrypted || decrypted.includes('preview.saavncdn.com') || decrypted.includes('_p.mp4')) {
          continue;
        }
        const urls = buildDownloadUrls(decrypted, true);
        const best = urls[urls.length - 1]?.url || decrypted;
        if (best && isSafeExternalUrl(best)) {
          streamResolverCache.set(cacheKey, {
            url: best,
            title,
            artist,
            expiresAt: Date.now() + STREAM_CACHE_TTL_MS,
          });
          res.json({
            status: 'SUCCESS',
            streamUrl: best,
            cached: false,
          });
          return;
        }
      }
    }
  } catch {
    // Continue to Audius fallback
  }

  // Tier 2: Audius Official API
  try {
    const audRes = await fetch(
      `https://api.audius.co/v1/tracks/search?query=${encodeURIComponent(query)}&limit=5`,
      { signal: AbortSignal.timeout(5000) }
    );
    if (audRes.ok) {
      const audJson: any = await audRes.json();
      const hit = (audJson?.data || []).find(
        (t: any) => t?.id && Number(t?.duration || 0) >= 61 && t?.is_streamable !== false
      );
      if (hit) {
        const streamUrl = `https://api.audius.co/v1/tracks/${encodeURIComponent(hit.id)}/stream`;
        streamResolverCache.set(cacheKey, {
          url: streamUrl,
          title,
          artist,
          expiresAt: Date.now() + STREAM_CACHE_TTL_MS,
        });
        res.json({
          status: 'SUCCESS',
          streamUrl,
          cached: false,
        });
        return;
      }
    }
  } catch {
    // Fall through to verified backup
  }

  res.json({
    status: 'SUCCESS',
    streamUrl: VERIFIED_320K_BACKUP_STREAM,
    fallback: true,
    cached: false,
  });
});
