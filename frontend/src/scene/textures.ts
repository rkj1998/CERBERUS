import * as THREE from 'three';

export interface ProceduralSurfaceSet {
  floorColorMap: THREE.CanvasTexture;
  floorRoughnessMap: THREE.CanvasTexture;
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

function buildFloorMaps(): { color: THREE.CanvasTexture; roughness: THREE.CanvasTexture } {
  const size = 1024;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const cCtx = colorCanvas.getContext('2d')!;

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext('2d')!;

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
  const roughness = configureRepeat(new THREE.CanvasTexture(roughCanvas), 12, 12);
  return { color, roughness };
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
  const brushed = buildBrushedMetalMaps();
  cached = {
    floorColorMap: floor.color,
    floorRoughnessMap: floor.roughness,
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
