import dotenv from 'dotenv';
dotenv.config();

import express from 'express';
import path from 'path';
import fs from 'fs';
import { initDatabase } from './server/db.ts';
import { seedAllData } from './server/seed/index.ts';
import { apiLimiter } from './server/middleware.ts';
import { authRouter } from './server/routes/auth.ts';
import { studentRouter } from './server/routes/student.ts';
import { adminRouter } from './server/routes/admin.ts';

// Initialize SQLite schema & idempotent 800-question bank + env admin
initDatabase();
seedAllData();

const app = express();
const PORT = Number(process.env.PORT || 3000);

app.set('trust proxy', 1);
app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true }));

// Security headers (no X-Frame-Options to remain compatible with preview iframe)
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

// Rate-limit API routes
app.use('/api', apiLimiter);

// Mount API routers
app.use('/api', authRouter);
app.use('/api', studentRouter);
app.use('/api/admin', adminRouter);

// API 404 fallback
app.use('/api/*', (_req, res) => {
  res.status(404).json({ error: 'API endpoint not found.' });
});

// Global error handler (handles multer errors gracefully)
app.use((err: any, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  if (err?.code === 'LIMIT_FILE_SIZE') {
    res.status(400).json({ error: 'Uploaded file exceeds the maximum allowed size.' });
    return;
  }
  console.error('Server error:', err);
  res.status(err?.status || 500).json({ error: err?.message || 'An unexpected server error occurred.' });
});

async function startServer() {
  const isProd = process.env.NODE_ENV === 'production' || fs.existsSync(path.resolve(process.cwd(), 'dist', 'index.html'));

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Muryar Gaskiya JAMB Success server running on http://localhost:${PORT}`);
  });
}

startServer();
