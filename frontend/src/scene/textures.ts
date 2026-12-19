import * as THREE from 'three';

export interface ProceduralSurfaceSet {
  floorColorMap: THREE.CanvasTexture;
  floorNormalMap: THREE.CanvasTexture;
  floorRoughnessMap: THREE.CanvasTexture;
  oakFloorColorMap: THREE.CanvasTexture;
  oakFloorNormalMap: THREE.CanvasTexture;
  oakFloorRoughnessMap: THREE.CanvasTexture;
  brushedRoughnessMap: THREE.CanvasTexture;
  brushedBumpMap: THREE.CanvasTexture;
}

let cached: ProceduralSurfaceSet | null = null;

function configureRepeat(tex: THREE.CanvasTexture, repeatX: number, repeatY: number): THREE.CanvasTexture {
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

function buildFloorMaps(): {
  color: THREE.CanvasTexture;
  normal: THREE.CanvasTexture;
  roughness: THREE.CanvasTexture;
} {
  const size = 1024;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const cCtx = colorCanvas.getContext('2d')!;

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext('2d')!;

  const normalCanvas = document.createElement('canvas');
  normalCanvas.width = size;
  normalCanvas.height = size;
  const nCtx = normalCanvas.getContext('2d')!;
  nCtx.fillStyle = 'rgb(128,128,255)';
  nCtx.fillRect(0, 0, size, size);

  // Deterministic PRNG for consistent PBR surface micro-variation
  let seed = 9187;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  // Base architectural deck
  cCtx.fillStyle = '#090e16';
  cCtx.fillRect(0, 0, size, size);

  rCtx.fillStyle = '#5c5c5c'; // ~0.36 base roughness
  rCtx.fillRect(0, 0, size, size);

  // 4x4 architectural floor tiles / planked modules with subtle per-tile roughness & tone variation
  const tile = size / 4;
  for (let gx = 0; gx < 4; gx++) {
    for (let gy = 0; gy < 4; gy++) {
      const tx = gx * tile;
      const ty = gy * tile;
      const alt = (gx + gy) % 2 === 0;
      const toneJitter = Math.floor((rand() - 0.5) * 4);
      const baseR = (alt ? 13 : 10) + toneJitter;
      const baseG = (alt ? 19 : 15) + toneJitter;
      const baseB = (alt ? 29 : 23) + toneJitter;

      cCtx.fillStyle = `rgb(${baseR},${baseG},${baseB})`;
      cCtx.fillRect(tx + 3, ty + 3, tile - 6, tile - 6);

      // Subtle per-tile roughness variation
      const roughBase = (alt ? 78 : 98) + Math.floor((rand() - 0.5) * 14);
      rCtx.fillStyle = `rgb(${roughBase},${roughBase},${roughBase})`;
      rCtx.fillRect(tx + 3, ty + 3, tile - 6, tile - 6);

      // Fine brushed / grained plank micro-streaks inside each tile
      const horizontalGrain = (gx + gy) % 2 === 0;
      for (let i = 0; i < 64; i++) {
        const offset = 5 + Math.floor(rand() * (tile - 10));
        const len = 24 + Math.floor(rand() * (tile - 34));
        const start = 5 + Math.floor(rand() * (tile - len - 6));
        const bright = rand() > 0.5;

        rCtx.fillStyle = bright ? 'rgba(255,255,255,0.045)' : 'rgba(0,0,0,0.055)';
        cCtx.fillStyle = bright ? 'rgba(255,255,255,0.018)' : 'rgba(0,0,0,0.025)';
        if (horizontalGrain) {
          rCtx.fillRect(tx + start, ty + offset, len, 1);
          cCtx.fillRect(tx + start, ty + offset, len, 1);
        } else {
          rCtx.fillRect(tx + offset, ty + start, 1, len);
          cCtx.fillRect(tx + offset, ty + start, 1, len);
        }
      }

      // Subtle secondary plank/sub-panel seam bisecting each tile
      const mid = tile / 2;
      cCtx.fillStyle = 'rgba(0,0,0,0.22)';
      rCtx.fillStyle = '#888888';
      if (horizontalGrain) {
        cCtx.fillRect(tx + 4, ty + mid, tile - 8, 1);
        rCtx.fillRect(tx + 4, ty + mid, tile - 8, 1);
        cCtx.fillStyle = 'rgba(255,255,255,0.04)';
        cCtx.fillRect(tx + 4, ty + mid + 1, tile - 8, 1);
      } else {
        cCtx.fillRect(tx + mid, ty + 4, 1, tile - 8);
        rCtx.fillRect(tx + mid, ty + 4, 1, tile - 8);
        cCtx.fillStyle = 'rgba(255,255,255,0.04)';
        cCtx.fillRect(tx + mid + 1, ty + 4, 1, tile - 8);
      }

      // Beveled inner tile chamfer highlight (top/left catch-light, bottom/right shadow)
      cCtx.fillStyle = 'rgba(180, 210, 245, 0.065)';
      cCtx.fillRect(tx + 3, ty + 3, tile - 6, 2);
      cCtx.fillRect(tx + 3, ty + 3, 2, tile - 6);

      cCtx.fillStyle = 'rgba(0, 0, 0, 0.28)';
      cCtx.fillRect(tx + 3, ty + tile - 5, tile - 6, 2);
      cCtx.fillRect(tx + tile - 5, ty + 3, 2, tile - 6);

      // Polished bevel edge in roughness map
      rCtx.fillStyle = '#404040';
      rCtx.fillRect(tx + 3, ty + 3, tile - 6, 2);
      rCtx.fillRect(tx + 3, ty + 3, 2, tile - 6);

      // Corner rivet / micro-registration dots
      cCtx.fillStyle = '#24354f';
      cCtx.fillRect(tx + 10, ty + 10, 3, 3);
      cCtx.fillRect(tx + tile - 13, ty + 10, 3, 3);
      cCtx.fillRect(tx + 10, ty + tile - 13, 3, 3);
      cCtx.fillRect(tx + tile - 13, ty + tile - 13, 3, 3);
    }
  }

  // Deep beveled primary tile seams
  for (let i = 0; i <= 4; i++) {
    const p = i * tile;
    // Recessed dark groove
    cCtx.fillStyle = '#05080d';
    cCtx.fillRect(p - 2, 0, 4, size);
    cCtx.fillRect(0, p - 2, size, 4);

    // Rough matte groove interior
    rCtx.fillStyle = '#adadad';
    rCtx.fillRect(p - 2, 0, 4, size);
    rCtx.fillRect(0, p - 2, size, 4);

    // Subtle metallic lip along seam edge
    cCtx.fillStyle = '#1b283c';
    cCtx.fillRect(p + 2, 0, 1, size);
    cCtx.fillRect(0, p + 2, size, 1);

    // Beveled normal-map edges for recessed tile seams
    nCtx.fillStyle = 'rgb(96,128,255)';
    nCtx.fillRect(p - 3, 0, 2, size);
    nCtx.fillStyle = 'rgb(160,128,255)';
    nCtx.fillRect(p + 1, 0, 2, size);
    nCtx.fillStyle = 'rgb(128,96,255)';
    nCtx.fillRect(0, p - 3, size, 2);
    nCtx.fillStyle = 'rgb(128,160,255)';
    nCtx.fillRect(0, p + 1, size, 2);
  }

  // Inlaid corridor runner strips (metallic dual-track channels with brushed sheen)
  const runnerPositions = [tile * 0.5, tile * 2.5];
  for (const rp of runnerPositions) {
    // Recessed runner bed
    cCtx.fillStyle = '#0b121c';
    cCtx.fillRect(0, rp - 10, size, 20);
    rCtx.fillStyle = '#787878';
    rCtx.fillRect(0, rp - 10, size, 20);

    // Outer satin metal inlay rails
    cCtx.fillStyle = '#263954';
    cCtx.fillRect(0, rp - 8, size, 3);
    cCtx.fillRect(0, rp + 5, size, 3);
    rCtx.fillStyle = '#363636'; // smoother brushed metal inlay
    rCtx.fillRect(0, rp - 8, size, 3);
    rCtx.fillRect(0, rp + 5, size, 3);

    // Center micro-tread / directional ticks inside runner strip
    cCtx.fillStyle = 'rgba(148, 197, 255, 0.14)';
    rCtx.fillStyle = '#484848';
    for (let x = 8; x < size; x += 24) {
      cCtx.fillRect(x, rp - 1, 10, 2);
      rCtx.fillRect(x, rp - 1, 10, 2);
    }
  }

  // Subtle architectural sub-grid hairline
  cCtx.strokeStyle = 'rgba(120, 175, 235, 0.04)';
  cCtx.lineWidth = 1;
  for (let i = 1; i < 8; i += 2) {
    const p = (i * size) / 8;
    cCtx.beginPath();
    cCtx.moveTo(p, 0);
    cCtx.lineTo(p, size);
    cCtx.moveTo(0, p);
    cCtx.lineTo(size, p);
    cCtx.stroke();
  }

  const color = configureRepeat(new THREE.CanvasTexture(colorCanvas), 12, 12);
  color.colorSpace = THREE.SRGBColorSpace;
  const normal = configureRepeat(new THREE.CanvasTexture(normalCanvas), 12, 12);
  const roughness = configureRepeat(new THREE.CanvasTexture(roughCanvas), 12, 12);
  return { color, normal, roughness };
}

function buildOakFloorMaps(): {
  color: THREE.CanvasTexture;
  normal: THREE.CanvasTexture;
  roughness: THREE.CanvasTexture;
} {
  const size = 1024;
  const cCanvas = document.createElement('canvas');
  cCanvas.width = size;
  cCanvas.height = size;
  const cCtx = cCanvas.getContext('2d')!;

  const rCanvas = document.createElement('canvas');
  rCanvas.width = size;
  rCanvas.height = size;
  const rCtx = rCanvas.getContext('2d')!;

  const nCanvas = document.createElement('canvas');
  nCanvas.width = size;
  nCanvas.height = size;
  const nCtx = nCanvas.getContext('2d')!;

  cCtx.fillStyle = '#d4bd9c';
  cCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#b4b4b4';
  rCtx.fillRect(0, 0, size, size);
  nCtx.fillStyle = 'rgb(128,128,255)';
  nCtx.fillRect(0, 0, size, size);

  let seed = 7717;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  const rows = 8;
  const rowH = size / rows;
  for (let row = 0; row < rows; row++) {
    const y = row * rowH;
    const cols = 3;
    const stagger = (row % 2) * (size / cols / 2);
    for (let col = -1; col <= cols; col++) {
      const x = Math.floor(col * (size / cols) + stagger);
      const pw = Math.ceil(size / cols);
      const tone = Math.floor((rand() - 0.5) * 20);
      const baseR = 212 + tone;
      const baseG = 186 + Math.floor(tone * 0.85);
      const baseB = 149 + Math.floor(tone * 0.7);
      cCtx.fillStyle = `rgb(${baseR},${baseG},${baseB})`;
      cCtx.fillRect(x, y + 1, pw, rowH - 2);

      const roughBase = 165 + Math.floor((rand() - 0.5) * 28);
      rCtx.fillStyle = `rgb(${roughBase},${roughBase},${roughBase})`;
      rCtx.fillRect(x, y + 1, pw, rowH - 2);

      // Organic oak grain streaks
      for (let g = 0; g < 38; g++) {
        const gy = y + 3 + rand() * (rowH - 6);
        const alpha = 0.04 + rand() * 0.07;
        const dark = rand() > 0.35;
        cCtx.fillStyle = dark
          ? `rgba(110, 78, 46, ${alpha})`
          : `rgba(255, 240, 214, ${alpha * 0.8})`;
        cCtx.fillRect(x + 2, gy, pw - 4, 1 + rand() * 1.5);
        rCtx.fillStyle = dark ? 'rgba(210,210,210,0.16)' : 'rgba(130,130,130,0.14)';
        rCtx.fillRect(x + 2, gy, pw - 4, 1.5);
        nCtx.fillStyle = dark ? 'rgba(128,118,255,0.28)' : 'rgba(128,138,255,0.22)';
        nCtx.fillRect(x + 2, gy, pw - 4, 1);
      }

      // Vertical plank end-joint bevel
      cCtx.fillStyle = 'rgba(92, 66, 38, 0.45)';
      cCtx.fillRect(x, y, 2, rowH);
      rCtx.fillStyle = '#e0e0e0';
      rCtx.fillRect(x, y, 2, rowH);
      nCtx.fillStyle = 'rgb(96,128,255)';
      nCtx.fillRect(x - 1, y, 2, rowH);
      nCtx.fillStyle = 'rgb(160,128,255)';
      nCtx.fillRect(x + 1, y, 2, rowH);
    }

    // Horizontal plank seam bevel
    cCtx.fillStyle = 'rgba(90, 62, 34, 0.48)';
    cCtx.fillRect(0, y, size, 2);
    rCtx.fillStyle = '#e2e2e2';
    rCtx.fillRect(0, y, size, 2);
    nCtx.fillStyle = 'rgb(128,96,255)';
    nCtx.fillRect(0, y - 1, size, 2);
    nCtx.fillStyle = 'rgb(128,160,255)';
    nCtx.fillRect(0, y + 1, size, 2);
  }

  const color = configureRepeat(new THREE.CanvasTexture(cCanvas), 6, 6);
  color.colorSpace = THREE.SRGBColorSpace;
  const normal = configureRepeat(new THREE.CanvasTexture(nCanvas), 6, 6);
  const roughness = configureRepeat(new THREE.CanvasTexture(rCanvas), 6, 6);
  return { color, normal, roughness };
}

function buildBrushedMetalMaps(): { roughness: THREE.CanvasTexture; bump: THREE.CanvasTexture } {
  const size = 256;
  const rCanvas = document.createElement('canvas');
  rCanvas.width = size;
  rCanvas.height = size;
  const rCtx = rCanvas.getContext('2d')!;

  const bCanvas = document.createElement('canvas');
  bCanvas.width = size;
  bCanvas.height = size;
  const bCtx = bCanvas.getContext('2d')!;

  rCtx.fillStyle = '#484848';
  rCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);

  // Deterministic brushed-titanium horizontal grain lines
  let seed = 4219;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let y = 0; y < size; y++) {
    const shade = Math.floor(54 + rand() * 34);
    rCtx.fillStyle = `rgb(${shade},${shade},${shade})`;
    rCtx.fillRect(0, y, size, 1);

    const bShade = Math.floor(114 + rand() * 28);
    bCtx.fillStyle = `rgb(${bShade},${bShade},${bShade})`;
    bCtx.fillRect(0, y, size, 1);
  }

  // Architectural horizontal seam lines
  rCtx.fillStyle = '#888888';
  bCtx.fillStyle = '#505050';
  for (const y of [64, 128, 192]) {
    rCtx.fillRect(0, y, size, 2);
    bCtx.fillRect(0, y, size, 2);
  }

  return {
    roughness: configureRepeat(new THREE.CanvasTexture(rCanvas), 4, 2),
    bump: configureRepeat(new THREE.CanvasTexture(bCanvas), 4, 2),
  };
}

export function getProceduralSurfaces(): ProceduralSurfaceSet {
  if (cached) return cached;
  const floor = buildFloorMaps();
  const oak = buildOakFloorMaps();
  const brushed = buildBrushedMetalMaps();
  cached = {
    floorColorMap: floor.color,
    floorNormalMap: floor.normal,
    floorRoughnessMap: floor.roughness,
    oakFloorColorMap: oak.color,
    oakFloorNormalMap: oak.normal,
    oakFloorRoughnessMap: oak.roughness,
    brushedRoughnessMap: brushed.roughness,
    brushedBumpMap: brushed.bump,
  };
  return cached;
}

let cachedBrandMarkTex: THREE.Texture | null = null;

export function getBrandMarkTexture(): THREE.Texture {
  if (cachedBrandMarkTex) return cachedBrandMarkTex;
  const loader = new THREE.TextureLoader();
  const tex = loader.load('/brand/cereberus-mark.png');
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  cachedBrandMarkTex = tex;
  return tex;
}

export interface MonitorScreenTextureSet {
  code: THREE.CanvasTexture;
  telemetry: THREE.CanvasTexture;
  charts: THREE.CanvasTexture;
}

let cachedMonitorScreens: MonitorScreenTextureSet | null = null;

function createCodeScreenTexture(): THREE.CanvasTexture {
  const w = 512;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#07111e';
  ctx.fillRect(0, 0, w, h);

  // Top tab bar
  ctx.fillStyle = '#0e1d30';
  ctx.fillRect(0, 0, w, 24);
  ctx.fillStyle = '#38bdf8';
  ctx.fillRect(58, 0, 108, 2);
  ctx.fillStyle = '#64748b';
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.arc(14 + i * 14, 12, 3.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(58, 6, 108, 12);
  ctx.fillRect(174, 7, 82, 10);

  // Left sidebar explorer
  ctx.fillStyle = '#0a1626';
  ctx.fillRect(0, 24, 92, h - 42);
  ctx.fillStyle = '#1e3a5f';
  ctx.fillRect(91, 24, 1, h - 42);
  const treeWidths = [56, 44, 62, 38, 52, 48, 34, 58];
  treeWidths.forEach((tw, idx) => {
    ctx.fillStyle = idx === 2 ? '#38bdf8' : '#334155';
    ctx.fillRect(12 + (idx % 3 === 1 ? 8 : 0), 38 + idx * 18, tw, 6);
  });

  // Syntax-highlighted code lines
  const palette = ['#7dd3fc', '#34d399', '#fbbf24', '#94a3b8', '#c084fc'];
  let y = 40;
  for (let row = 0; row < 14; row++) {
    ctx.fillStyle = '#334155';
    ctx.fillRect(102, y, 16, 5);

    const indent = ((row * 7) % 4) * 14;
    let x = 128 + indent;
    const tokens = 2 + (row % 3);
    for (let tok = 0; tok < tokens; tok++) {
      const tw = 26 + ((row * 17 + tok * 29) % 72);
      ctx.fillStyle = palette[(row + tok * 2) % palette.length];
      ctx.globalAlpha = tok === 0 ? 0.92 : 0.72;
      ctx.fillRect(x, y, Math.min(tw, w - x - 18), 6);
      x += tw + 10;
      if (x > w - 34) break;
    }
    ctx.globalAlpha = 1;
    y += 13;
  }

  // Bottom status bar
  ctx.fillStyle = '#0c233a';
  ctx.fillRect(0, h - 18, w, 18);
  ctx.fillStyle = '#22d3ee';
  ctx.fillRect(10, h - 12, 48, 6);
  ctx.fillStyle = '#10b981';
  ctx.fillRect(w - 64, h - 12, 52, 6);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

function createTelemetryScreenTexture(): THREE.CanvasTexture {
  const w = 512;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#07111c';
  ctx.fillRect(0, 0, w, h);

  // Subtle grid
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.1)';
  ctx.lineWidth = 1;
  for (let gx = 32; gx < w; gx += 48) {
    ctx.beginPath();
    ctx.moveTo(gx, 52);
    ctx.lineTo(gx, h - 22);
    ctx.stroke();
  }
  for (let gy = 56; gy < h - 16; gy += 36) {
    ctx.beginPath();
    ctx.moveTo(16, gy);
    ctx.lineTo(w - 16, gy);
    ctx.stroke();
  }

  // KPI header pills
  const pillColors = ['#38bdf8', '#10b981', '#fbbf24', '#a78bfa'];
  for (let i = 0; i < 4; i++) {
    const px = 16 + i * 122;
    ctx.fillStyle = '#0f2033';
    ctx.fillRect(px, 14, 110, 30);
    ctx.fillStyle = pillColors[i];
    ctx.fillRect(px, 14, 4, 30);
    ctx.fillStyle = pillColors[i];
    ctx.fillRect(px + 14, 24, 52, 7);
    ctx.fillStyle = '#475569';
    ctx.fillRect(px + 14, 35, 34, 4);
  }

  // Histogram bars on right
  const bars = [0.42, 0.68, 0.54, 0.85, 0.62, 0.92, 0.74, 0.58, 0.81, 0.49];
  bars.forEach((b, i) => {
    const bh = b * 126;
    const bx = 278 + i * 21;
    const grad = ctx.createLinearGradient(0, h - 28 - bh, 0, h - 28);
    grad.addColorStop(0, '#22d3ee');
    grad.addColorStop(1, '#0c4a6e');
    ctx.fillStyle = grad;
    ctx.fillRect(bx, h - 28 - bh, 14, bh);
  });

  // Glowing sparkline curve on left
  const pts = [0.65, 0.58, 0.62, 0.44, 0.5, 0.34, 0.39, 0.25, 0.31, 0.18, 0.24, 0.14];
  ctx.beginPath();
  pts.forEach((v, i) => {
    const sx = 22 + i * 21;
    const sy = 62 + v * 150;
    if (i === 0) ctx.moveTo(sx, sy);
    else ctx.lineTo(sx, sy);
  });
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 3;
  ctx.stroke();

  // Fill under curve
  ctx.lineTo(22 + (pts.length - 1) * 21, h - 28);
  ctx.lineTo(22, h - 28);
  ctx.closePath();
  ctx.fillStyle = 'rgba(56, 189, 248, 0.16)';
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

function createChartsScreenTexture(): THREE.CanvasTexture {
  const w = 512;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#08121f';
  ctx.fillRect(0, 0, w, h);

  // Donut gauge on left
  const cx = 104;
  const cy = 112;
  ctx.lineWidth = 18;
  ctx.strokeStyle = '#1e293b';
  ctx.beginPath();
  ctx.arc(cx, cy, 56, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = '#10b981';
  ctx.beginPath();
  ctx.arc(cx, cy, 56, -Math.PI * 0.5, Math.PI * 0.72);
  ctx.stroke();

  ctx.strokeStyle = '#38bdf8';
  ctx.beginPath();
  ctx.arc(cx, cy, 56, Math.PI * 0.76, Math.PI * 1.25);
  ctx.stroke();

  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(cx - 22, cy - 8, 44, 10);
  ctx.fillStyle = '#64748b';
  ctx.fillRect(cx - 14, cy + 8, 28, 5);

  // Dual trend curves top-right
  const drawCurve = (vals: number[], color: string) => {
    ctx.beginPath();
    vals.forEach((v, i) => {
      const px = 200 + i * 32;
      const py = 36 + v * 84;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.strokeStyle = color;
    ctx.lineWidth = 2.6;
    ctx.stroke();
  };
  drawCurve([0.75, 0.62, 0.68, 0.45, 0.52, 0.3, 0.36, 0.22, 0.16, 0.2], '#38bdf8');
  drawCurve([0.85, 0.78, 0.72, 0.7, 0.58, 0.55, 0.48, 0.44, 0.39, 0.34], '#fbbf24');

  // Tabular ledger rows bottom-right
  for (let r = 0; r < 5; r++) {
    const ry = 144 + r * 19;
    ctx.fillStyle = r % 2 === 0 ? '#0e1e32' : '#0a1626';
    ctx.fillRect(200, ry, 294, 15);
    ctx.fillStyle = '#64748b';
    ctx.fillRect(210, ry + 5, 68, 5);
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(306, ry + 5, 52, 5);
    ctx.fillStyle = r === 1 ? '#fbbf24' : '#10b981';
    ctx.fillRect(422, ry + 5, 56, 5);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

export function getMonitorScreenTextures(): MonitorScreenTextureSet {
  if (cachedMonitorScreens) return cachedMonitorScreens;
  cachedMonitorScreens = {
    code: createCodeScreenTexture(),
    telemetry: createTelemetryScreenTexture(),
    charts: createChartsScreenTexture(),
  };
  return cachedMonitorScreens;
}

let cachedWovenRugTex: THREE.CanvasTexture | null = null;

export function getWovenRugTexture(): THREE.CanvasTexture {
  if (cachedWovenRugTex) return cachedWovenRugTex;
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#7c6a57';
  ctx.fillRect(0, 0, size, size);

  let seed = 3137;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  // Warm woven textile crosshatch
  for (let y = 0; y < size; y += 4) {
    const shade = 116 + Math.floor((rand() - 0.5) * 18);
    ctx.fillStyle = `rgba(${shade + 12}, ${shade - 2}, ${shade - 18}, 0.55)`;
    ctx.fillRect(0, y, size, 2);
  }
  for (let x = 0; x < size; x += 6) {
    ctx.fillStyle = rand() > 0.5 ? 'rgba(255,248,235,0.09)' : 'rgba(30,22,16,0.12)';
    ctx.fillRect(x, 0, 2, size);
  }

  // Architectural inset border frame
  ctx.strokeStyle = 'rgba(245, 222, 179, 0.36)';
  ctx.lineWidth = 8;
  ctx.strokeRect(24, 24, size - 48, size - 48);
  ctx.strokeStyle = 'rgba(58, 42, 28, 0.35)';
  ctx.lineWidth = 3;
  ctx.strokeRect(40, 40, size - 80, size - 80);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  cachedWovenRugTex = tex;
  return tex;
}

let cachedWoodSlatTex: THREE.CanvasTexture | null = null;

export function getWoodSlatTexture(): THREE.CanvasTexture {
  if (cachedWoodSlatTex) return cachedWoodSlatTex;
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  // Dark acoustic felt backing
  ctx.fillStyle = '#14110f';
  ctx.fillRect(0, 0, size, size);

  // Vertical walnut/oak acoustic slats
  const slatCount = 16;
  const step = size / slatCount;
  for (let i = 0; i < slatCount; i++) {
    const x = i * step + 2;
    const w = step - 5;
    const tone = i % 3 === 0 ? '#78563a' : i % 3 === 1 ? '#6b4c33' : '#856143';
    ctx.fillStyle = tone;
    ctx.fillRect(x, 0, w, size);
    // Subtle left catch-light edge
    ctx.fillStyle = 'rgba(255, 232, 200, 0.16)';
    ctx.fillRect(x, 0, 2, size);
    // Subtle right shadow edge
    ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
    ctx.fillRect(x + w - 1, 0, 1, size);
  }

  const tex = configureRepeat(new THREE.CanvasTexture(canvas), 2, 1);
  tex.colorSpace = THREE.SRGBColorSpace;
  cachedWoodSlatTex = tex;
  return tex;
}

const cachedSkyTextures: { light: THREE.CanvasTexture | null; dark: THREE.CanvasTexture | null } = {
  light: null,
  dark: null,
};

export function getSkyHorizonTexture(isLight: boolean): THREE.CanvasTexture {
  const key = isLight ? 'light' : 'dark';
  if (cachedSkyTextures[key]) return cachedSkyTextures[key]!;

  const w = 1024;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 0, h);
  if (isLight) {
    grad.addColorStop(0.0, '#60a5fa');
    grad.addColorStop(0.32, '#bfdbfe');
    grad.addColorStop(0.5, '#fef3c7');
    grad.addColorStop(0.62, '#e2e8f0');
    grad.addColorStop(1.0, '#cbd5e1');
  } else {
    grad.addColorStop(0.0, '#050812');
    grad.addColorStop(0.3, '#0f1c33');
    grad.addColorStop(0.49, '#1e3a5f');
    grad.addColorStop(0.56, '#334155');
    grad.addColorStop(1.0, '#0b101b');
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Subtle horizon glow band
  const sunGlow = ctx.createRadialGradient(w * 0.28, h * 0.48, 10, w * 0.28, h * 0.48, 260);
  if (isLight) {
    sunGlow.addColorStop(0, 'rgba(255, 251, 235, 0.85)');
    sunGlow.addColorStop(1, 'rgba(255, 251, 235, 0)');
  } else {
    sunGlow.addColorStop(0, 'rgba(56, 189, 248, 0.26)');
    sunGlow.addColorStop(1, 'rgba(56, 189, 248, 0)');
  }
  ctx.fillStyle = sunGlow;
  ctx.fillRect(0, 0, w, h);

  // Stylized distant city skyline silhouette along horizon
  let seed = isLight ? 2027 : 8081;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  const horizonY = h * 0.56;
  let bx = 0;
  while (bx < w) {
    const bw = 14 + Math.floor(rand() * 34);
    const bh = 18 + Math.floor(rand() * 68);
    ctx.fillStyle = isLight ? 'rgba(148, 163, 184, 0.42)' : 'rgba(11, 18, 32, 0.82)';
    ctx.fillRect(bx, horizonY - bh, bw - 2, bh + 18);
    if (!isLight) {
      // Subtle lit twilight skyline windows
      for (let wy = horizonY - bh + 6; wy < horizonY - 4; wy += 9) {
        for (let wx = bx + 3; wx < bx + bw - 6; wx += 7) {
          if (rand() > 0.62) {
            ctx.fillStyle = rand() > 0.3 ? 'rgba(253, 230, 138, 0.5)' : 'rgba(125, 211, 252, 0.45)';
            ctx.fillRect(wx, wy, 3, 4);
          }
        }
      }
    }
    bx += bw;
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  cachedSkyTextures[key] = tex;
  return tex;
}

export interface BotanicalLeafTextureSet {
  monstera: THREE.CanvasTexture;
  fiddle: THREE.CanvasTexture;
  snake: THREE.CanvasTexture;
}

let cachedLeafTextures: BotanicalLeafTextureSet | null = null;

function createMonsteraLeafTex(): THREE.CanvasTexture {
  const s = 256;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, s, s);

  const grad = ctx.createLinearGradient(0, s, 0, 20);
  grad.addColorStop(0, '#14532d');
  grad.addColorStop(0.6, '#15803d');
  grad.addColorStop(1, '#22c55e');

  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(s * 0.5, s * 0.94);
  ctx.bezierCurveTo(s * 0.08, s * 0.78, s * 0.06, s * 0.28, s * 0.5, s * 0.06);
  ctx.bezierCurveTo(s * 0.94, s * 0.28, s * 0.92, s * 0.78, s * 0.5, s * 0.94);
  ctx.closePath();
  ctx.fill();

  // Fenestration cutouts
  ctx.globalCompositeOperation = 'destination-out';
  for (const [side, yPct] of [
    [-1, 0.34],
    [-1, 0.52],
    [-1, 0.68],
    [1, 0.3],
    [1, 0.48],
    [1, 0.65],
  ]) {
    ctx.beginPath();
    ctx.ellipse(s * (0.5 + side * 0.31), s * yPct, 36, 9, side * -0.25, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalCompositeOperation = 'source-over';

  // Midrib vein
  ctx.strokeStyle = '#4ade80';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(s * 0.5, s * 0.95);
  ctx.lineTo(s * 0.5, s * 0.14);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createFiddleLeafTex(): THREE.CanvasTexture {
  const s = 256;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, s, s);

  const grad = ctx.createLinearGradient(0, s, 0, 12);
  grad.addColorStop(0, '#166534');
  grad.addColorStop(0.65, '#15803d');
  grad.addColorStop(1, '#16a34a');

  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(s * 0.5, s * 0.94);
  ctx.bezierCurveTo(s * 0.22, s * 0.78, s * 0.28, s * 0.52, s * 0.14, s * 0.3);
  ctx.bezierCurveTo(s * 0.1, s * 0.12, s * 0.35, s * 0.04, s * 0.5, s * 0.08);
  ctx.bezierCurveTo(s * 0.65, s * 0.04, s * 0.9, s * 0.12, s * 0.86, s * 0.3);
  ctx.bezierCurveTo(s * 0.72, s * 0.52, s * 0.78, s * 0.78, s * 0.5, s * 0.94);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = 'rgba(134, 239, 172, 0.55)';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(s * 0.5, s * 0.94);
  ctx.lineTo(s * 0.5, s * 0.12);
  ctx.stroke();
  for (let i = 0; i < 4; i++) {
    const vy = s * (0.3 + i * 0.15);
    ctx.beginPath();
    ctx.moveTo(s * 0.5, vy + 10);
    ctx.lineTo(s * 0.24, vy - 14);
    ctx.moveTo(s * 0.5, vy + 10);
    ctx.lineTo(s * 0.76, vy - 14);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createSnakeLeafTex(): THREE.CanvasTexture {
  const s = 256;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, s, s);

  // Upright sword blade
  ctx.fillStyle = '#166534';
  ctx.beginPath();
  ctx.moveTo(s * 0.36, s * 0.98);
  ctx.quadraticCurveTo(s * 0.28, s * 0.45, s * 0.5, s * 0.04);
  ctx.quadraticCurveTo(s * 0.72, s * 0.45, s * 0.64, s * 0.98);
  ctx.closePath();
  ctx.fill();

  // Variegated pale yellow-green edges
  ctx.strokeStyle = '#a3e635';
  ctx.lineWidth = 10;
  ctx.stroke();

  // Horizontal snake-plant banding
  ctx.fillStyle = 'rgba(134, 239, 172, 0.22)';
  for (let y = 36; y < s - 16; y += 26) {
    ctx.fillRect(s * 0.38, y, s * 0.24, 9);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function getBotanicalLeafTextures(): BotanicalLeafTextureSet {
  if (cachedLeafTextures) return cachedLeafTextures;
  cachedLeafTextures = {
    monstera: createMonsteraLeafTex(),
    fiddle: createFiddleLeafTex(),
    snake: createSnakeLeafTex(),
  };
  return cachedLeafTextures;
}
