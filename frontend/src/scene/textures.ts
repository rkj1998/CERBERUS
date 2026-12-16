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
  const size = 512;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const cCtx = colorCanvas.getContext('2d')!;

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext('2d')!;

  // Base dark obsidian deck
  cCtx.fillStyle = '#080c13';
  cCtx.fillRect(0, 0, size, size);

  rCtx.fillStyle = '#5c5c5c'; // ~0.36 base roughness
  rCtx.fillRect(0, 0, size, size);

  // Subtle alternating panel sheen variation (4x4 architectural floor tiles)
  const tile = size / 4;
  for (let gx = 0; gx < 4; gx++) {
    for (let gy = 0; gy < 4; gy++) {
      const alt = (gx + gy) % 2 === 0;
      cCtx.fillStyle = alt ? '#0a1019' : '#080d15';
      cCtx.fillRect(gx * tile + 2, gy * tile + 2, tile - 4, tile - 4);

      rCtx.fillStyle = alt ? '#4e4e4e' : '#646464';
      rCtx.fillRect(gx * tile + 2, gy * tile + 2, tile - 4, tile - 4);

      // Fine brushed micro-grain inside each panel
      for (let i = 0; i < 36; i++) {
        const y = gy * tile + 3 + ((i * 19 + gx * 11) % (tile - 6));
        rCtx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.045)';
        rCtx.fillRect(gx * tile + 3, y, tile - 6, 1);
      }

      // Corner rivet / micro-circuit registration dots
      cCtx.fillStyle = '#1b2940';
      cCtx.fillRect(gx * tile + 6, gy * tile + 6, 3, 3);
      cCtx.fillRect((gx + 1) * tile - 9, (gy + 1) * tile - 9, 3, 3);
    }
  }

  // Etched panel seams
  cCtx.strokeStyle = '#172234';
  cCtx.lineWidth = 2;
  rCtx.strokeStyle = '#9a9a9a'; // rougher inside beveled groove
  rCtx.lineWidth = 3;
  for (let i = 0; i <= 4; i++) {
    const p = i * tile;
    cCtx.beginPath();
    cCtx.moveTo(p, 0);
    cCtx.lineTo(p, size);
    cCtx.moveTo(0, p);
    cCtx.lineTo(size, p);
    cCtx.stroke();

    rCtx.beginPath();
    rCtx.moveTo(p, 0);
    rCtx.lineTo(p, size);
    rCtx.moveTo(0, p);
    rCtx.lineTo(size, p);
    rCtx.stroke();
  }

  // Subtle inner hairline sub-grid
  cCtx.strokeStyle = 'rgba(56, 189, 248, 0.045)';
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
