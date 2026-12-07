#!/usr/bin/env node
/* scripts/stage-frontend-dist.mjs — Stage the Cerberus 3D Command Center + shared sidecar modules for Tauri.
 *
 * Outputs (both gitignored under src-tauri/):
 *   - src-tauri/frontend-embed/   Vite production bundle (frontend/dist/) embedded into Tauri WebView
 *   - src-tauri/frontend-dist/    Sidecar resource mirror containing:
 *       dist/                     Vite production bundle served over loopback HTTP
 *       app/                      44 shared CommonJS modules + recipe-catalog/ required by sidecar/
 *       shared/specialties.js     Shared specialty catalog
 *
 * Usage:
 *   node scripts/stage-frontend-dist.mjs
 *   node scripts/stage-frontend-dist.mjs --check
 */
import { cpSync, rmSync, mkdirSync, existsSync, statSync, readdirSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
export const ROOT = resolve(HERE, '..');
export const SRC = join(ROOT, 'frontend');
export const VITE_DIST = join(SRC, 'dist');
export const SHARED_APP = join(SRC, 'app');
export const DEST = join(ROOT, 'src-tauri', 'frontend-dist');
export const EMBED = join(ROOT, 'src-tauri', 'frontend-embed');

function dirStats(dir) {
  let files = 0;
  let bytes = 0;
  const walk = (d) => {
    for (const name of readdirSync(d)) {
      const abs = join(d, name);
      const st = statSync(abs);
      if (st.isDirectory()) walk(abs);
      else {
        files += 1;
        bytes += st.size;
      }
    }
  };
  if (existsSync(dir)) walk(dir);
  return { files, bytes };
}

export function stage({ log = console.log } = {}) {
  if (!existsSync(join(VITE_DIST, 'index.html'))) {
    throw new Error('frontend/dist/index.html missing — run `npm run build:frontend` first.');
  }
  if (!existsSync(SHARED_APP)) {
    throw new Error('frontend/app/ missing — shared sidecar modules are required.');
  }
  const catalog = join(ROOT, 'shared', 'specialties.js');
  if (!existsSync(catalog)) {
    throw new Error('shared/specialties.js missing.');
  }

  rmSync(DEST, { recursive: true, force: true });
  rmSync(EMBED, { recursive: true, force: true });
  mkdirSync(join(DEST, 'dist'), { recursive: true });
  mkdirSync(join(DEST, 'app'), { recursive: true });
  mkdirSync(join(DEST, 'shared'), { recursive: true });
  mkdirSync(EMBED, { recursive: true });

  cpSync(VITE_DIST, EMBED, { recursive: true });
  cpSync(VITE_DIST, join(DEST, 'dist'), { recursive: true });
  cpSync(SHARED_APP, join(DEST, 'app'), { recursive: true });
  cpSync(catalog, join(DEST, 'shared', 'specialties.js'));

  const emb = dirStats(EMBED);
  const dst = dirStats(DEST);
  const mb = (b) => (b / 1048576).toFixed(2) + ' MB';
  log(`stage-frontend-dist: embedded ${emb.files} file(s) (${mb(emb.bytes)}) -> ${EMBED}`);
  log(`stage-frontend-dist: sidecar mirror ${dst.files} file(s) (${mb(dst.bytes)}) -> ${DEST}`);
  return { embed: emb, dist: dst };
}

const isMain = process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url;
if (isMain) {
  if (process.argv.includes('--check')) {
    const ok = existsSync(join(VITE_DIST, 'index.html')) && existsSync(SHARED_APP);
    if (!ok) {
      console.error('stage-frontend-dist --check: build frontend first (`npm run build:frontend`)');
      process.exit(1);
    }
    const stats = dirStats(VITE_DIST);
    console.log(`stage-frontend-dist --check: OK (${stats.files} built files in frontend/dist)`);
  } else {
    stage();
  }
}
