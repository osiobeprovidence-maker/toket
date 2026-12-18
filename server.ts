import 'dotenv/config';
import express from 'express';
import path from 'node:path';
import cors from 'cors';
import { fileURLToPath } from 'node:url';
import type { DatabaseSync } from 'node:sqlite';
import { initDatabase } from './server/db.ts';
import { createUserRouter } from './server/userRoutes.ts';
import { createAdminRouter } from './server/adminRoutes.ts';
import { createWaitlistRouter } from './server/waitlistRoutes.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export function createApp(db?: DatabaseSync) {
  const database = db ?? initDatabase();
  const app = express();

  app.set('trust proxy', 1);
  app.use(express.json({ limit: '5mb' }));
app.use(cors({ origin: ['http://localhost:5173', 'http://localhost:3000'], credentials: true }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.use('/api', createUserRouter(database));
  app.use('/api/admin', createAdminRouter(database));
  app.use('/api', createWaitlistRouter(database));

  return { app, db: database };
}

async function startServer() {
  const { app } = createApp();
  const port = Number(process.env.PORT || 3000);
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('/{*path}', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`tocket server running on http://0.0.0.0:${port}`);
  });
}

const isDirectExecution =
  process.argv[1] && path.resolve(process.argv[1]) === __filename;

if (isDirectExecution) {
  void startServer();
}
