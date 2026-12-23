import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import { createApiApp } from './server/app.ts';

const PORT = Number(process.env.PORT) || 3000;
const isProd = process.env.NODE_ENV === 'production';

async function startServer() {
  const app = createApiApp();

  // Always serve service worker & manifest fresh with correct MIME types
  app.get('/sw.js', (_req, res, next) => {
    res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
    res.setHeader('Service-Worker-Allowed', '/');
    const swPath = isProd
      ? path.resolve(process.cwd(), 'dist', 'sw.js')
      : path.resolve(process.cwd(), 'public', 'sw.js');
    if (fs.existsSync(swPath)) {
      res.sendFile(swPath);
      return;
    }
    next();
  });

  app.get('/manifest.webmanifest', (_req, res, next) => {
    res.setHeader('Content-Type', 'application/manifest+json; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache');
    const manifestPath = isProd
      ? path.resolve(process.cwd(), 'dist', 'manifest.webmanifest')
      : path.resolve(process.cwd(), 'public', 'manifest.webmanifest');
    if (fs.existsSync(manifestPath)) {
      res.sendFile(manifestPath);
      return;
    }
    next();
  });

  app.get('/admin-manifest.webmanifest', (_req, res, next) => {
    res.setHeader('Content-Type', 'application/manifest+json; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache');
    const manifestPath = isProd
      ? path.resolve(process.cwd(), 'dist', 'admin-manifest.webmanifest')
      : path.resolve(process.cwd(), 'public', 'admin-manifest.webmanifest');
    if (fs.existsSync(manifestPath)) {
      res.sendFile(manifestPath);
      return;
    }
    next();
  });

  const applyAdminHtmlMeta = (html: string): string =>
    html
      .replace(
        'href="/manifest.webmanifest"',
        'href="/admin-manifest.webmanifest"',
      )
      .replace(
        '<meta name="apple-mobile-web-app-title" content="InstantCuts" />',
        '<meta name="apple-mobile-web-app-title" content="IC Admin" />',
      )
      .replace(
        '<title>Instant Cuts — Cinematic Reels &amp; Business Websites</title>',
        '<title>Instant Cuts Admin</title>',
      );

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.get(['/admin', '/admin/*'], async (req, res, next) => {
      try {
        const rawHtml = fs.readFileSync(path.resolve(process.cwd(), 'index.html'), 'utf8');
        const transformed = await vite.transformIndexHtml(req.originalUrl, rawHtml);
        res.status(200).setHeader('Content-Type', 'text/html; charset=utf-8');
        res.end(applyAdminHtmlMeta(transformed));
      } catch (err) {
        next(err);
      }
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (req, res) => {
      if (req.path.startsWith('/api/')) {
        res.status(404).json({ error: 'API route not found.' });
        return;
      }
      const indexHtmlPath = path.join(distDir, 'index.html');
      if (req.path === '/admin' || req.path.startsWith('/admin/')) {
        const html = fs.readFileSync(indexHtmlPath, 'utf8');
        res.status(200).setHeader('Content-Type', 'text/html; charset=utf-8');
        res.end(applyAdminHtmlMeta(html));
        return;
      }
      res.sendFile(indexHtmlPath);
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Instant Cuts server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
