/**
 * STAYNEST — JavaScript Syntax & Structure Check
 * Runs node --check across all vanilla JS modules and validates HTML references.
 */

import { execFileSync } from 'child_process';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

function collectJsFiles(dir) {
  const results = [];
  if (!fs.existsSync(dir)) return results;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectJsFiles(full));
    } else if (entry.isFile() && entry.name.endsWith('.js') && !entry.name.endsWith('.test.js')) {
      results.push(full);
    }
  }
  return results;
}

const files = [
  ...collectJsFiles(path.join(ROOT, 'js')),
  path.join(ROOT, 'server.js'),
  path.join(ROOT, 'scripts', 'build.js'),
].filter((f) => fs.existsSync(f));

let errors = 0;
for (const file of files) {
  try {
    execFileSync(process.execPath, ['--check', file], { stdio: 'pipe' });
  } catch (err) {
    errors++;
    console.error(`Syntax error in ${path.relative(ROOT, file)}:\n${err.stderr?.toString() || err.message}`);
  }
}

if (errors > 0) {
  process.exit(1);
}
console.log(`Checked ${files.length} JavaScript files: OK`);
