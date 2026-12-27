/**
 * STAYNEST — Local Static Development & Production Server
 * Pure Node.js + Express server that serves HTML, CSS, Vanilla JS, and assets.
 * Note: For Vercel deployment, this file is NOT required—Vercel serves the
 * static HTML/CSS/JS files directly using vercel.json.
 */

import express from 'express';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const ROOT_DIR = path.resolve(__dirname);

// Basic security headers appropriate for preview & iframe hosting
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

// Explicitly deny access to private/config files
const BLOCKED_PREFIXES = ['/.env', '/.git', '/node_modules', '/scripts', '/server.js', '/package.json', '/package-lock.json', '/bun.lock'];
app.use((req, res, next) => {
  const reqPath = req.path.toLowerCase();
  if (BLOCKED_PREFIXES.some((prefix) => reqPath === prefix || reqPath.startsWith(prefix + '/'))) {
    return res.status(404).send('Not found');
  }
  next();
});

// Serve static HTML, CSS, JS, and assets directly from project root
const ALLOWED_STATIC_DIRS = ['/css', '/js', '/assets', '/admin', '/supabase'];
for (const dir of ALLOWED_STATIC_DIRS) {
  const fullDir = path.join(ROOT_DIR, dir.slice(1));
  if (fs.existsSync(fullDir)) {
    app.use(dir, express.static(fullDir, { extensions: ['html'] }));
  }
}

// Serve root-level HTML pages cleanly (with or without .html extension)
app.get('/:page', (req, res, next) => {
  const page = req.params.page;
  if (!page || page.includes('..') || page.includes('/')) {
    return next();
  }
  const fileName = page.endsWith('.html') ? page : `${page}.html`;
  const resolved = path.resolve(ROOT_DIR, fileName);
  if (!resolved.startsWith(ROOT_DIR + path.sep)) {
    return res.status(400).send('Invalid path');
  }
  if (fs.existsSync(resolved) && fs.statSync(resolved).isFile()) {
    return res.sendFile(resolved);
  }
  return next();
});

app.get('/', (req, res) => {
  res.sendFile(path.join(ROOT_DIR, 'index.html'));
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`STAYNEST server running at http://localhost:${PORT}`);
});
