import 'dotenv/config';
import express from 'express';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { jiosaavnRouter } from './server/jiosaavnRouter.ts';
import { multiCatalogRouter } from './server/multiCatalogRouter.ts';
import { attachPartySyncWebSocket } from './server/partySyncWs.ts';
import { roomsRouter } from './server/roomsRouter.ts';
import { streamRouter } from './server/streamRouter.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT) || 3000;

  app.use(express.json({ limit: '2mb' }));

  // Lightweight Wi-Fi latency & jitter probe
  app.get('/api/ping', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    res.json({ ok: true, ts: Date.now() });
  });

  // Built-in, always-available JioSaavn API bridge (full-length tracks only)
  app.use('/api/jiosaavn', jiosaavnRouter);

  // Federated multi-endpoint catalog hub (JioSaavn Global+IN, iTunes-seeded, Audius v1, SoundCloud v2, Archive)
  app.use('/api/catalog', multiCatalogRouter);

  // CORS-safe audio proxy (/api/proxy-stream) & cached stream resolver (/api/yt-stream)
  app.use('/api', streamRouter);

  // Real-time Play Together server-authoritative rooms (/api/rooms/* + SSE)
  app.use('/api/rooms', roomsRouter);

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const httpServer = http.createServer(app);
  attachPartySyncWebSocket(httpServer);

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Harmonix server listening on http://0.0.0.0:${PORT} (WebSocket /ws/party-sync ready)`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start Harmonix server:', err);
  process.exit(1);
});
