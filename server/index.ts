import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import cookieParser from 'cookie-parser';

// Load local .env automatically if present (Node 24 built-in)
const envPath = path.join(process.cwd(), '.env');
if (fs.existsSync(envPath) && typeof process.loadEnvFile === 'function') {
  process.loadEnvFile(envPath);
}
import { initDatabase, type DatabaseInitOptions } from './db.js';
import { RealtimeHub } from './sse.js';
import { CompetitionService } from './competition.js';
import { createAuthRouter } from './routes/auth.js';
import { createDisplayRouter } from './routes/display.js';
import { createManagerRouter } from './routes/manager.js';

export interface AppInstance {
  app: express.Express;
  db: ReturnType<typeof initDatabase>;
  hub: RealtimeHub;
  service: CompetitionService;
  close: () => void;
}

export function createApp(options: DatabaseInitOptions & { clockFn?: () => Date } = {}): AppInstance {
  const db = initDatabase(options);
  const hub = new RealtimeHub();
  const service = new CompetitionService(db, hub, { clockFn: options.clockFn });

  const app = express();
  app.use(express.json({ limit: '1mb' }));
  app.use(cookieParser());

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, time: new Date().toISOString() });
  });

  app.use('/api/auth', createAuthRouter(db));
  app.use('/api/display', createDisplayRouter(service, hub));
  app.use('/api/manager', createManagerRouter(db, service, hub));

  // Serve compiled Vite frontend in production if dist/ exists
  const projectRoot = options.projectRoot ?? process.cwd();
  const distDir = path.join(projectRoot, 'dist');
  if (fs.existsSync(distDir)) {
    app.use(express.static(distDir));
    app.get(/^(?!\/api\/).*/, (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  return {
    app,
    db,
    hub,
    service,
    close: () => {
      hub.closeAll();
      db.close();
    },
  };
}

// Start server when executed directly
const isDirectRun =
  process.argv[1] &&
  (process.argv[1].endsWith('index.ts') || process.argv[1].endsWith('index.js'));

if (isDirectRun) {
  const port = Number.parseInt(process.env.PORT ?? '3001', 10);
  const host = process.env.HOST ?? '0.0.0.0';
  const instance = createApp();

  const server = instance.app.listen(port, host, () => {
    console.log(
      `[Sleigh Run] Server listening on http://${host === '0.0.0.0' ? 'localhost' : host}:${port}`,
    );
    console.log(`[Sleigh Run] Dedicated TV route: http://localhost:${port}/tv`);
  });

  const shutdown = () => {
    instance.close();
    server.close(() => process.exit(0));
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}
