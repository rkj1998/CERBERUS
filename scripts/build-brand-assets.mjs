#!/usr/bin/env node
/* scripts/build-brand-assets.mjs — Generate high-DPI transparent CEREBERUS brand assets,
 * browser favicon, and Tauri desktop icons (PNG + multi-size ICO) from the source neon logo.
 *
 * Usage:
 *   node scripts/build-brand-assets.mjs
 */
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, '..');
const RAW_LOGO = join(ROOT, 'frontend', 'public', 'cereberus-logo-raw.jpeg');
const BRAND_DIR = join(ROOT, 'frontend', 'public', 'brand');
const PUBLIC_DIR = join(ROOT, 'frontend', 'public');
const TAURI_ICONS_DIR = join(ROOT, 'src-tauri', 'icons');

/**
 * Key black background pixels to clean alpha transparency using luminance/saturation
 * while un-premultiplying RGB so cyan-to-violet neon glow stays vivid on dark & light themes.
 */
function keyBlackToAlpha(rgbBuf, width, height, channels) {
  const rgba = Buffer.alloc(width * height * 4);
  const blackFloor = 14;
  const fullAlphaAt = 215;

  for (let i = 0; i < width * height; i++) {
    const r = rgbBuf[i * channels];
    const g = rgbBuf[i * channels + 1];
    const b = rgbBuf[i * channels + 2];

    const maxC = Math.max(r, g, b);
    const minC = Math.min(r, g, b);
    const luma = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    const chroma = maxC - minC;
    // Combine max channel, luma, and chroma so neon colored glow retains rich opacity
    const signal = Math.max(maxC, luma + chroma * 0.35);

    let aNorm = 0;
    if (signal > blackFloor) {
      const t = Math.min(1, (signal - blackFloor) / (fullAlphaAt - blackFloor));
      // Smooth power curve preserves fine circuit filaments and soft outer neon halo
      aNorm = Math.pow(t, 0.78);
    }

    const outIdx = i * 4;
    if (aNorm <= 0.004) {
      rgba[outIdx] = 0;
      rgba[outIdx + 1] = 0;
      rgba[outIdx + 2] = 0;
      rgba[outIdx + 3] = 0;
    } else {
      // Un-premultiply against pure black background (clamped for noise control)
      const invA = Math.min(4.2, 1 / Math.max(0.24, aNorm));
      rgba[outIdx] = Math.min(255, Math.round(r * invA));
      rgba[outIdx + 1] = Math.min(255, Math.round(g * invA));
      rgba[outIdx + 2] = Math.min(255, Math.round(b * invA));
      rgba[outIdx + 3] = Math.min(255, Math.round(aNorm * 255));
    }
  }
  return rgba;
}

function findBoundingBox(rgba, width, height, yStart = 0, yEnd = height - 1, alphaThreshold = 18) {
  let minX = width;
  let minY = height;
  let maxX = -1;
  let maxY = -1;

  for (let y = Math.max(0, yStart); y <= Math.min(height - 1, yEnd); y++) {
    for (let x = 0; x < width; x++) {
      const a = rgba[(y * width + x) * 4 + 3];
      if (a >= alphaThreshold) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (maxX < minX || maxY < minY) return null;
  return { left: minX, top: minY, width: maxX - minX + 1, height: maxY - minY + 1 };
}

function findVerticalBands(rgba, width, height, alphaThreshold = 26) {
  const bands = [];
  let inBand = false;
  let start = 0;
  for (let y = 0; y < height; y++) {
    let rowHasPixel = false;
    for (let x = 0; x < width; x++) {
      if (rgba[(y * width + x) * 4 + 3] >= alphaThreshold) {
        rowHasPixel = true;
        break;
      }
    }
    if (rowHasPixel && !inBand) {
      inBand = true;
      start = y;
    } else if (!rowHasPixel && inBand) {
      inBand = false;
      bands.push([start, y - 1]);
    }
  }
  if (inBand) bands.push([start, height - 1]);
  return bands;
}

/**
 * Encode multiple PNG buffers into a single modern Windows .ico container (Vista+ PNG-in-ICO).
 */
function encodeIcoFromPngs(frames) {
  const count = frames.length;
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0); // reserved
  header.writeUInt16LE(1, 2); // type 1 = ICO
  header.writeUInt16LE(count, 4);

  const dirEntries = [];
  let offset = 6 + count * 16;

  for (const { size, png } of frames) {
    const entry = Buffer.alloc(16);
    entry.writeUInt8(size >= 256 ? 0 : size, 0);
    entry.writeUInt8(size >= 256 ? 0 : size, 1);
    entry.writeUInt8(0, 2); // palette
    entry.writeUInt8(0, 3); // reserved
    entry.writeUInt16LE(1, 4); // color planes
    entry.writeUInt16LE(32, 6); // bpp
    entry.writeUInt32LE(png.length, 8);
    entry.writeUInt32LE(offset, 12);
    dirEntries.push(entry);
    offset += png.length;
  }

  return Buffer.concat([header, ...dirEntries, ...frames.map((f) => f.png)]);
}

/**
 * Build a crisp dark-obsidian squircle desktop/favicon icon with the neon hound mark centered.
 */
async function renderAppIconPng(markPngBuf, size) {
  const radius = Math.round(size * 0.22);
  const strokeW = Math.max(1, Math.round(size * 0.025));
  const bgSvg = Buffer.from(
    `<svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <radialGradient id="g" cx="50%" cy="46%" r="54%">
          <stop offset="0%" stop-color="#0f1f36" />
          <stop offset="62%" stop-color="#080d17" />
          <stop offset="100%" stop-color="#05080f" />
        </radialGradient>
        <linearGradient id="rim" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#38bdf8" stop-opacity="0.55" />
          <stop offset="100%" stop-color="#a855f7" stop-opacity="0.55" />
        </linearGradient>
      </defs>
      <rect x="${strokeW / 2}" y="${strokeW / 2}" width="${size - strokeW}" height="${size - strokeW}" rx="${radius}" ry="${radius}" fill="url(#g)" stroke="url(#rim)" stroke-width="${strokeW}" />
    </svg>`
  );

  const innerSize = Math.round(size * 0.84);
  const resizedMark = await sharp(markPngBuf)
    .resize(innerSize, innerSize, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .png()
    .toBuffer();

  const pad = Math.round((size - innerSize) / 2);
  return sharp(bgSvg)
    .composite([{ input: resizedMark, left: pad, top: pad }])
    .png()
    .toBuffer();
}

async function main() {
  if (!existsSync(RAW_LOGO)) {
    throw new Error(`Missing source logo at ${RAW_LOGO}`);
  }
  mkdirSync(BRAND_DIR, { recursive: true });
  mkdirSync(TAURI_ICONS_DIR, { recursive: true });

  const { data, info } = await sharp(RAW_LOGO)
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const rgba = keyBlackToAlpha(data, info.width, info.height, info.channels);
  const bands = findVerticalBands(rgba, info.width, info.height);
  console.log(`build-brand-assets: source ${info.width}x${info.height}, detected bands:`, bands);

  // 1. Full lockup (emblem + CEREBERUS wordmark), cleanly cropped with subtle padding
  const fullBox = findBoundingBox(rgba, info.width, info.height, 0, info.height - 1, 14);
  if (!fullBox) throw new Error('Could not detect foreground bounds in source logo.');

  const fullPad = 18;
  const fullExtract = {
    left: Math.max(0, fullBox.left - fullPad),
    top: Math.max(0, fullBox.top - fullPad),
    width: Math.min(info.width - Math.max(0, fullBox.left - fullPad), fullBox.width + fullPad * 2),
    height: Math.min(info.height - Math.max(0, fullBox.top - fullPad), fullBox.height + fullPad * 2),
  };

  const fullPng = await sharp(rgba, { raw: { width: info.width, height: info.height, channels: 4 } })
    .extract(fullExtract)
    .resize({ width: 960, withoutEnlargement: false, kernel: sharp.kernel.lanczos3 })
    .png({ compressionLevel: 9 })
    .toBuffer();
  writeFileSync(join(BRAND_DIR, 'cereberus-full.png'), fullPng);
  console.log(`build-brand-assets: wrote brand/cereberus-full.png (${fullPng.length} bytes)`);

  // 2. Square emblem-only mark (Band 0 = three-headed circuit hound above the wordmark gap)
  const emblemEndY = bands.length >= 2 ? Math.floor((bands[0][1] + bands[1][0]) / 2) : Math.floor(info.height * 0.7);
  const markBox = findBoundingBox(rgba, info.width, info.height, 0, emblemEndY, 14);
  if (!markBox) throw new Error('Could not detect emblem bounds in source logo.');

  const markCropped = await sharp(rgba, { raw: { width: info.width, height: info.height, channels: 4 } })
    .extract(markBox)
    .resize(448, 448, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 }, kernel: sharp.kernel.lanczos3 })
    .extend({
      top: 32,
      bottom: 32,
      left: 32,
      right: 32,
      background: { r: 0, g: 0, b: 0, alpha: 0 },
    })
    .png({ compressionLevel: 9 })
    .toBuffer();
  writeFileSync(join(BRAND_DIR, 'cereberus-mark.png'), markCropped);
  console.log(`build-brand-assets: wrote brand/cereberus-mark.png (${markCropped.length} bytes, 512x512)`);

  // 3. Browser favicon (64x64 squircle badge) & Tauri desktop icons
  const faviconPng = await renderAppIconPng(markCropped, 64);
  writeFileSync(join(PUBLIC_DIR, 'favicon.png'), faviconPng);

  const tauriPngTargets = [
    { file: '32x32.png', size: 32 },
    { file: '64x64.png', size: 64 },
    { file: '128x128.png', size: 128 },
    { file: '128x128@2x.png', size: 256 },
    { file: 'icon.png', size: 512 },
  ];
  for (const t of tauriPngTargets) {
    const buf = await renderAppIconPng(markCropped, t.size);
    writeFileSync(join(TAURI_ICONS_DIR, t.file), buf);
  }

  // Multi-resolution Windows icon.ico (16, 32, 48, 64, 128, 256)
  const icoSizes = [16, 32, 48, 64, 128, 256];
  const icoFrames = [];
  for (const size of icoSizes) {
    icoFrames.push({ size, png: await renderAppIconPng(markCropped, size) });
  }
  const icoBuf = encodeIcoFromPngs(icoFrames);
  writeFileSync(join(TAURI_ICONS_DIR, 'icon.ico'), icoBuf);

  console.log(
    `build-brand-assets: updated favicon.png + src-tauri/icons/{32x32,64x64,128x128,128x128@2x,icon}.png & icon.ico (${icoBuf.length} bytes)`
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
