import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  DB_PATH,
  getDb,
  purgeExpiredSessions,
  runAutoBackup,
  startAutoBackupScheduler,
} from './src/server/db.ts';
import { createApiRouter } from './src/server/routes.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  const app = express();
  const port = Number(process.env.PORT || 3000);

  // Initialize SQLite database, clean expired sessions, and start auto-backup
  const db = getDb();
  purgeExpiredSessions(db);
  try {
    const backupFile = await runAutoBackup();
    console.log(`[Backup] Backup otomatis awal tersimpan di: ${backupFile}`);
  } catch (err) {
    console.error('[Backup] Gagal membuat backup awal:', err);
  }
  startAutoBackupScheduler();

  const sessionCleanupTimer = setInterval(() => {
    try {
      purgeExpiredSessions();
    } catch {
      // ignore periodic cleanup errors
    }
  }, 60 * 60 * 1000);
  sessionCleanupTimer.unref();

  app.use(express.json({ limit: '15mb' }));
  app.use(express.urlencoded({ extended: true, limit: '15mb' }));

  app.use('/api', createApiRouter());
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'Endpoint API tidak ditemukan.' });
  });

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
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build belum tersedia.');
      }
    });
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`e-Rapor Kelas Olahraga berjalan di http://localhost:${port}`);
    console.log(`Lokasi database SQLite: ${DB_PATH}`);
  });
}

startServer().catch((err) => {
  console.error('Gagal menjalankan server:', err);
  process.exit(1);
});
