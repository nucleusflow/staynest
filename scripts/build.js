/**
 * STAYNEST — Static Build Script
 * Copies the pure HTML/CSS/JS application into dist/ for platform deployment.
 * No bundler, no transpiler, no framework required.
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');
const DIST = path.join(ROOT, 'dist');

const INCLUDE_FILES = [
  'index.html',
  'hotels.html',
  'hotel-details.html',
  'login.html',
  'signup.html',
  'booking.html',
  'booking-confirmation.html',
  'my-bookings.html',
  'profile.html',
  'vercel.json',
  'README.md',
];

const INCLUDE_DIRS = ['admin', 'css', 'js', 'assets', 'supabase'];

fs.rmSync(DIST, { recursive: true, force: true });
fs.mkdirSync(DIST, { recursive: true });

for (const file of INCLUDE_FILES) {
  const src = path.join(ROOT, file);
  if (fs.existsSync(src)) {
    fs.copyFileSync(src, path.join(DIST, file));
  }
}

for (const dir of INCLUDE_DIRS) {
  const src = path.join(ROOT, dir);
  if (fs.existsSync(src)) {
    fs.cpSync(src, path.join(DIST, dir), { recursive: true, force: true });
  }
}

console.log('STAYNEST static build complete -> dist/');
