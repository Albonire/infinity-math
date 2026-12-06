import * as THREE from 'three';
import { MATH_ERAS } from '../data/mathEras';
import { createSeededRandom } from '../utils/zoomMath';
import {
  INK_INDIGO,
  PAPER_CREAM,
  Pt,
  StorybookCanvas,
  carveDiegeticPortal,
  crayonEllipse,
  crayonLine,
  crayonPoly,
  crayonRect,
  createStorybookCanvas,
  handLetter,
  inkEllipse,
  inkHatch,
  inkLine,
  inkPoly,
  paintCrayonSky,
} from './brushEngine';
import {
  drawMarbleColumn,
  drawPalmTree,
  drawStarfield,
  drawStoryCharacter,
  drawStoryCloud,
} from './scenicElements';

export interface EraTexturePair {
  colorTexture: THREE.CanvasTexture;
  dataTexture: THREE.CanvasTexture;
}

/**
 * Generates a tileable warm woven linen / cotton-rag paper texture:
 *  - R: Fine paper/linen tooth height
 *  - G: Organic cold-press paper grain noise
 *  - B: Soft fiber ambient occlusion
 */
export function createLinenWeaveTexture(size = 512): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d', { alpha: false })!;
  const img = ctx.createImageData(size, size);
  const data = img.data;
  const rand = createSeededRandom(314159);

  const threads = 72;
  const twoPi = Math.PI * 2;
  const warpVar = new Float32Array(threads);
  const weftVar = new Float32Array(threads);
  for (let i = 0; i < threads; i++) {
    warpVar[i] = 0.85 + rand() * 0.3;
    weftVar[i] = 0.85 + rand() * 0.3;
  }

  for (let y = 0; y < size; y++) {
    const v = y / size;
    const ty = Math.floor(v * threads) % threads;
    const fy = (v * threads) % 1;
    const weftWave = Math.sin(fy * Math.PI);

    for (let x = 0; x < size; x++) {
      const u = x / size;
      const tx = Math.floor(u * threads) % threads;
      const fx = (u * threads) % 1;
      const warpWave = Math.sin(fx * Math.PI);

      const over = ((tx + ty) & 1) === 0;
      const weave = Math.max(
        warpWave * warpVar[tx] * (over ? 1.0 : 0.55),
        weftWave * weftVar[ty] * (over ? 0.55 : 1.0)
      );
      const fiber =
        0.5 +
        0.24 * Math.sin(u * twoPi * 5 + Math.cos(v * twoPi * 3)) +
        0.24 * Math.cos(v * twoPi * 6);
      const grain = rand();

      const h = Math.max(0, Math.min(1, weave * 0.62 + grain * 0.25 + fiber * 0.13));
      const ao = Math.max(0, Math.min(1, 0.52 + (warpWave + weftWave) * 0.24));

      const idx = (y * size + x) * 4;
      data[idx] = Math.round(h * 255);
      data[idx + 1] = Math.round((grain * 0.65 + fiber * 0.35) * 255);
      data[idx + 2] = Math.round(ao * 255);
      data[idx + 3] = 255;
    }
  }

  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Paints one of the 10 full scenic storybook worlds (with landscape, architecture,
 * historical characters, context, and a diegetic central portal).
 */
export function generateEraTextures(
  eraIndex: number,
  size: number,
  maxAnisotropy: number
): EraTexturePair {
  const era = MATH_ERAS[eraIndex];
  const rand = createSeededRandom(7331 + eraIndex * 9973);
  const sc = createStorybookCanvas(size, rand, PAPER_CREAM);

  switch (eraIndex) {
    case 0:
      paintSceneIshango(sc);
      break;
    case 1:
      paintSceneBabilonia(sc);
      break;
    case 2:
      paintSceneAlejandria(sc);
      break;
    case 3:
      paintSceneCeroAlgebra(sc);
      break;
    case 4:
      paintSceneCalculo(sc);
      break;
    case 5:
      paintSceneEuler(sc);
      break;
    case 6:
      paintSceneRiemann(sc);
      break;
    case 7:
      paintSceneTuring(sc);
      break;
    case 8:
      paintSceneFractales(sc);
      break;
    case 9:
    default:
      paintScene2026(sc);
      break;
  }

  const colorTexture = new THREE.CanvasTexture(sc.colorCanvas);
  colorTexture.colorSpace = THREE.SRGBColorSpace;
  colorTexture.anisotropy = Math.min(8, maxAnisotropy);
  colorTexture.minFilter = THREE.LinearMipmapLinearFilter;
  colorTexture.magFilter = THREE.LinearFilter;
  colorTexture.needsUpdate = true;

  const dataTexture = new THREE.CanvasTexture(sc.dataCanvas);
  dataTexture.colorSpace = THREE.NoColorSpace;
  dataTexture.anisotropy = Math.min(8, maxAnisotropy);
  dataTexture.minFilter = THREE.LinearMipmapLinearFilter;
  dataTexture.magFilter = THREE.LinearFilter;
  dataTexture.needsUpdate = true;

  // Keep reference to era to silence any unused-variable lint
  void era;

  return { colorTexture, dataTexture };
}

/* ==========================================================================
   ESCENA 01 — c. 20.000 a. C. · Lago Eduardo y el hueso de Ishango
   Diegetic Portal: The luminous Full Moon rising over the twilight lake
   ========================================================================== */
function paintSceneIshango(sc: StorybookCanvas): void {
  const S = sc.size;
  const lw = S * 0.0022;

  // Warm sunset-into-twilight African sky (golden peach -> apricot -> dusty lavender -> indigo)
  paintCrayonSky(sc, 0, S * 0.56, ['#273566', '#4a558c', '#c77c72', '#efaa68', '#f9d88b'], 0.3);
  drawStarfield(sc, S * 0.14, S * 0.34, 48, '#fbf4df');
  drawStoryCloud(sc, S * 0.27, S * 0.33, S * 0.19, S * 0.055, '#fde9c2', '#e89d72');
  drawStoryCloud(sc, S * 0.74, S * 0.35, S * 0.21, S * 0.06, '#fde9c2', '#e49675');

  // Distant violet-ochre savannah mountains across Lake Edward
  const hills: Pt[] = [
    [0, S * 0.56],
    [S * 0.14, S * 0.48],
    [S * 0.3, S * 0.52],
    [S * 0.48, S * 0.49],
    [S * 0.7, S * 0.47],
    [S * 0.88, S * 0.51],
    [S, S * 0.49],
    [S, S * 0.58],
    [0, S * 0.58],
  ];
  crayonPoly(sc, hills, '#8b6f7a', { angle: 0.05, baseWashAlpha: 0.76, accentHex: '#b8856c' });
  inkPoly(sc, hills.slice(0, 7), false, lw * 0.85, INK_INDIGO, 0.75);

  // Shimmering Lake Edward water with moonlight reflections
  crayonRect(sc, 0, S * 0.54, S, S * 0.14, '#4b86a8', {
    angle: 0.02,
    baseWashAlpha: 0.8,
    accentHex: '#7eb6c9',
  });
  for (let i = 0; i < 16; i++) {
    const ry = S * (0.56 + (i / 16) * 0.09);
    const rw = S * (0.04 + (1 - i / 16) * 0.11);
    crayonLine(sc, S * 0.5 - rw, ry, S * 0.5 + rw, ry, S * 0.0055, '#fce5a8', 0.82, 0.35);
  }

  // Warm ochre & terracotta lakeside foreground plain
  const shore: Pt[] = [
    [0, S * 0.64],
    [S * 0.25, S * 0.61],
    [S * 0.52, S * 0.64],
    [S * 0.78, S * 0.6],
    [S, S * 0.63],
    [S, S],
    [0, S],
  ];
  crayonPoly(sc, shore, '#d8a66a', {
    angle: 0.04,
    baseWashAlpha: 0.84,
    accentHex: '#b97848',
  });
  inkPoly(sc, shore.slice(0, 5), false, lw, INK_INDIGO, 0.82);

  // Iconic flat-topped African Acacia trees framing left and right flanks
  const drawAcacia = (bx: number, by: number, h: number) => {
    crayonLine(sc, bx, by, bx + h * 0.04, by - h, h * 0.09, '#5e4033', 0.92, 0.4);
    crayonLine(sc, bx, by - h * 0.55, bx - h * 0.28, by - h * 0.88, h * 0.055, '#5e4033', 0.9, 0.4);
    crayonLine(sc, bx + h * 0.02, by - h * 0.6, bx + h * 0.32, by - h * 0.9, h * 0.055, '#5e4033', 0.9, 0.4);
    inkLine(sc, bx - h * 0.04, by, bx, by - h, lw, INK_INDIGO);
    inkLine(sc, bx + h * 0.04, by, bx + h * 0.07, by - h, lw, INK_INDIGO);
    crayonEllipse(sc, bx, by - h * 0.96, h * 0.56, h * 0.17, '#3f6d4e', {
      baseWashAlpha: 0.85,
      accentHex: '#6d9458',
    });
    inkEllipse(sc, bx, by - h * 0.96, h * 0.56, h * 0.17, lw * 0.85, INK_INDIGO, 22);
  };
  drawAcacia(S * 0.17, S * 0.65, S * 0.18);
  drawAcacia(S * 0.84, S * 0.64, S * 0.17);

  // Warm crackling lakeside campfire: crossed logs, amber glow, layered dancing flames & sparks
  const fx = S * 0.33;
  const fy = S * 0.705;
  crayonEllipse(sc, fx, fy + S * 0.008, S * 0.075, S * 0.024, '#f3aa52', {
    alpha: 0.42,
    baseWashAlpha: 0.26,
  });
  // Crossed firewood logs
  crayonLine(sc, fx - S * 0.038, fy + S * 0.012, fx + S * 0.036, fy - S * 0.003, S * 0.012, '#69412e', 0.95, 0.45);
  crayonLine(sc, fx - S * 0.032, fy - S * 0.002, fx + S * 0.038, fy + S * 0.014, S * 0.012, '#5a3526', 0.95, 0.45);
  inkLine(sc, fx - S * 0.038, fy + S * 0.012, fx + S * 0.036, fy - S * 0.003, lw * 0.85, INK_INDIGO);
  inkLine(sc, fx - S * 0.032, fy - S * 0.002, fx + S * 0.038, fy + S * 0.014, lw * 0.85, INK_INDIGO);
  // Outer dancing vermilion flame
  const outerFlame: Pt[] = [
    [fx - S * 0.026, fy + S * 0.002],
    [fx - S * 0.022, fy - S * 0.026],
    [fx - S * 0.009, fy - S * 0.048],
    [fx + S * 0.002, fy - S * 0.032],
    [fx + S * 0.014, fy - S * 0.056],
    [fx + S * 0.026, fy - S * 0.022],
    [fx + S * 0.025, fy + S * 0.003],
  ];
  crayonPoly(sc, outerFlame, '#e45c2c', { baseWashAlpha: 0.92, oiliness: 0.55, accentHex: '#f58c38' });
  // Bright golden inner tongue
  const innerFlame: Pt[] = [
    [fx - S * 0.014, fy + S * 0.002],
    [fx - S * 0.006, fy - S * 0.03],
    [fx + S * 0.007, fy - S * 0.038],
    [fx + S * 0.014, fy + S * 0.002],
  ];
  crayonPoly(sc, innerFlame, '#fbd668', { baseWashAlpha: 0.94, oiliness: 0.65, accentHex: '#fff4c4' });
  inkPoly(sc, outerFlame, false, lw * 0.8, INK_INDIGO, 0.78);
  // Floating glowing sparks
  crayonEllipse(sc, fx - S * 0.008, fy - S * 0.068, S * 0.004, S * 0.004, '#fde38c', { baseWashAlpha: 0.95 });
  crayonEllipse(sc, fx + S * 0.018, fy - S * 0.074, S * 0.0035, S * 0.0035, '#f9a94b', { baseWashAlpha: 0.95 });

  // Characters: Paleolithic Elder holding the Ishango Bone & companion pointing to the moon
  drawStoryCharacter(sc, {
    x: S * 0.25,
    y: S * 0.71,
    scale: S * 0.145,
    facing: 1,
    skinHex: '#8d593b',
    robeHex: '#b36139',
    accentHex: '#e3bd7d',
    hairHex: '#2a2224',
    pose: 'seated',
  });
  drawStoryCharacter(sc, {
    x: S * 0.72,
    y: S * 0.705,
    scale: S * 0.15,
    facing: -1,
    skinHex: '#825034',
    robeHex: '#7d4b37',
    accentHex: '#d48d4c',
    hairHex: '#251e20',
    pose: 'pointing',
  });

  // Prominent foreground Ishango Bone held up / resting beside the fire with prime tally notches!
  const bx0 = S * 0.285;
  const by0 = S * 0.61;
  const bx1 = S * 0.365;
  const by1 = S * 0.52;
  crayonLine(sc, bx0, by0, bx1, by1, S * 0.026, '#f6ebd2', 0.96, 0.55);
  inkLine(sc, bx0 - S * 0.01, by0 - S * 0.009, bx1 - S * 0.01, by1 - S * 0.009, lw, INK_INDIGO);
  inkLine(sc, bx0 + S * 0.01, by0 + S * 0.009, bx1 + S * 0.01, by1 + S * 0.009, lw, INK_INDIGO);
  for (let n = 1; n <= 11; n++) {
    const t = n / 12;
    const px = bx0 + (bx1 - bx0) * t;
    const py = by0 + (by1 - by0) * t;
    inkLine(sc, px - S * 0.008, py - S * 0.007, px + S * 0.008, py + S * 0.007, lw * 0.85, INK_INDIGO);
  }
  handLetter(sc, '11 · 13 · 17 · 19', S * 0.73, S * 0.555, S * 0.022, '#2d2445', -0.05, 0.85);

  // Diegetic Portal: Luminous Full Moon glowing over the lake at (0.5, 0.5)
  crayonEllipse(sc, S * 0.5, S * 0.5, S * 0.165, S * 0.165, '#f9df9b', {
    alpha: 0.45,
    baseWashAlpha: 0.3,
  });
  carveDiegeticPortal(sc, '#f7e5b0', INK_INDIGO, 0.128);
}

/* ==========================================================================
   ESCENA 02 — c. 1800 a. C. · Babilonia y el Nilo (Plimpton 322 & 3-4-5)
   Diegetic Portal: Blue Lapis Lazuli Arch of the Ishtar Gate
   ========================================================================== */
function paintSceneBabilonia(sc: StorybookCanvas): void {
  const S = sc.size;
  const lw = S * 0.0022;

  // Sunlit golden desert sky
  paintCrayonSky(sc, 0, S * 0.56, ['#5ca4c4', '#9acbe0', '#f4d99b', '#f8e6b8'], 0.28);
  drawStoryCloud(sc, S * 0.24, S * 0.32, S * 0.17, S * 0.05, '#fcf7e8', '#ebd09b');
  drawStoryCloud(sc, S * 0.78, S * 0.31, S * 0.18, S * 0.05, '#fcf7e8', '#ebd09b');

  // Distant Stepped Mesopotamian Ziggurat (Left)
  const zigSteps = [
    [S * 0.12, S * 0.56, S * 0.2, S * 0.06],
    [S * 0.15, S * 0.5, S * 0.14, S * 0.06],
    [S * 0.18, S * 0.445, S * 0.08, S * 0.055],
  ];
  for (const [x, y, w, h] of zigSteps) {
    crayonRect(sc, x, y, w, h, '#d79b5b', { baseWashAlpha: 0.85, accentHex: '#be763f' });
    inkPoly(
      sc,
      [
        [x, y],
        [x + w, y],
        [x + w, y + h],
        [x, y + h],
      ],
      true,
      lw * 0.9,
      INK_INDIGO
    );
  }

  // Distant Sunlit Egyptian Pyramids (Right)
  const pyr1: Pt[] = [
    [S * 0.67, S * 0.56],
    [S * 0.77, S * 0.42],
    [S * 0.87, S * 0.56],
  ];
  const pyr2: Pt[] = [
    [S * 0.79, S * 0.56],
    [S * 0.86, S * 0.46],
    [S * 0.93, S * 0.56],
  ];
  crayonPoly(sc, pyr1, '#e4ba6e', { baseWashAlpha: 0.86, accentHex: '#cb9349' });
  crayonPoly(sc, pyr2, '#d5a35a', { baseWashAlpha: 0.84 });
  inkPoly(sc, pyr1, true, lw * 0.9, INK_INDIGO);
  inkLine(sc, S * 0.77, S * 0.42, S * 0.8, S * 0.56, lw * 0.8, INK_INDIGO);
  inkPoly(sc, pyr2, true, lw * 0.85, INK_INDIGO);

  // Warm sand & tiled temple courtyard ground
  crayonRect(sc, 0, S * 0.56, S, S * 0.44, '#ebd09a', {
    angle: 0.02,
    baseWashAlpha: 0.86,
    accentHex: '#d5a769',
  });
  inkLine(sc, 0, S * 0.56, S, S * 0.56, lw, INK_INDIGO, 0.75);

  // Oasis Palm Trees flanking the courtyard
  drawPalmTree(sc, S * 0.14, S * 0.66, S * 0.2, 0.08);
  drawPalmTree(sc, S * 0.87, S * 0.65, S * 0.19, -0.08);

  // Central Monumental Lapis Lazuli Ishtar Gate framing the portal
  crayonRect(sc, S * 0.33, S * 0.33, S * 0.34, S * 0.35, '#27598f', {
    angle: 0.02,
    baseWashAlpha: 0.88,
    accentHex: '#3c7ab8',
  });
  // Crenellations along top of Ishtar Gate
  for (let c = 0; c < 7; c++) {
    const cx = S * (0.335 + c * 0.048);
    crayonRect(sc, cx, S * 0.305, S * 0.032, S * 0.028, '#27598f', { baseWashAlpha: 0.9 });
    inkPoly(
      sc,
      [
        [cx, S * 0.333],
        [cx, S * 0.305],
        [cx + S * 0.032, S * 0.305],
        [cx + S * 0.032, S * 0.333],
      ],
      false,
      lw * 0.85,
      INK_INDIGO
    );
  }
  inkPoly(
    sc,
    [
      [S * 0.33, S * 0.68],
      [S * 0.33, S * 0.33],
      [S * 0.67, S * 0.33],
      [S * 0.67, S * 0.68],
    ],
    false,
    lw,
    INK_INDIGO
  );
  // Golden glazed brick relief band
  crayonLine(sc, S * 0.335, S * 0.35, S * 0.665, S * 0.35, S * 0.012, '#e6b756', 0.92, 0.5);

  // Left: Babylonian Scribe carving cuneiform on Plimpton 322 Clay Tablet
  drawStoryCharacter(sc, {
    x: S * 0.22,
    y: S * 0.72,
    scale: S * 0.15,
    facing: 1,
    skinHex: '#c88c63',
    robeHex: '#c66842',
    accentHex: '#e6be6c',
    hairHex: '#221c22',
    pose: 'writing',
  });
  // Clay tablet propped on wooden stand
  crayonRect(sc, S * 0.255, S * 0.59, S * 0.072, S * 0.088, '#c97848', { baseWashAlpha: 0.92 });
  inkPoly(
    sc,
    [
      [S * 0.255, S * 0.59],
      [S * 0.327, S * 0.59],
      [S * 0.327, S * 0.678],
      [S * 0.255, S * 0.678],
    ],
    true,
    lw,
    INK_INDIGO
  );
  for (let row = 0; row < 4; row++) {
    const ry = S * (0.608 + row * 0.018);
    inkLine(sc, S * 0.265, ry, S * 0.317, ry, lw * 0.75, INK_INDIGO, 0.75);
  }

  // Right: Two Egyptian Rope-Stretchers forming a golden knotted 3-4-5 triangle!
  drawStoryCharacter(sc, {
    x: S * 0.71,
    y: S * 0.72,
    scale: S * 0.145,
    facing: 1,
    skinHex: '#be7d52',
    robeHex: '#f4ead2',
    accentHex: '#2f6d94',
    hairHex: '#1e1b22',
    pose: 'standing',
  });
  drawStoryCharacter(sc, {
    x: S * 0.83,
    y: S * 0.72,
    scale: S * 0.145,
    facing: -1,
    skinHex: '#be7d52',
    robeHex: '#f4ead2',
    accentHex: '#d49a42',
    hairHex: '#1e1b22',
    pose: 'standing',
  });
  // Knotted 3-4-5 rope triangle between them
  const tri: Pt[] = [
    [S * 0.725, S * 0.66],
    [S * 0.815, S * 0.66],
    [S * 0.725, S * 0.565],
  ];
  inkPoly(sc, tri, true, lw * 1.2, '#b86826', 0.95);
  for (const [kx, ky] of tri) {
    crayonEllipse(sc, kx, ky, S * 0.008, S * 0.008, '#f0c259', { baseWashAlpha: 0.95 });
    inkEllipse(sc, kx, ky, S * 0.008, S * 0.008, lw * 0.75, INK_INDIGO, 10);
  }
  handLetter(sc, '3² + 4² = 5²', S * 0.78, S * 0.55, S * 0.021, INK_INDIGO, 0, 0.88);

  // Diegetic Portal: Glowing arched doorway inside the Ishtar Gate
  carveDiegeticPortal(sc, '#e6b756', INK_INDIGO, 0.128);
}

/* ==========================================================================
   ESCENA 03 — c. 300 a. C. · Alejandría: Euclides e Hipatia en la biblioteca
   Diegetic Portal: Sunlit Bronze Astrolabe & Compass Medallion
   ========================================================================== */
function paintSceneAlejandria(sc: StorybookCanvas): void {
  const S = sc.size;
  const lw = S * 0.0022;

  // Bright Mediterranean sunlit sky & sparkling Aegean sea
  paintCrayonSky(sc, 0, S * 0.48, ['#5495c9', '#8bc1e3', '#e2eff5'], 0.26);
  drawStoryCloud(sc, S * 0.3, S * 0.31, S * 0.16, S * 0.045, '#fdfaf2', '#c8dfee');
  drawStoryCloud(sc, S * 0.72, S * 0.32, S * 0.17, S * 0.048, '#fdfaf2', '#c8dfee');

  // Turquoise Aegean Sea & distant Pharos Lighthouse
  crayonRect(sc, 0, S * 0.46, S, S * 0.13, '#3b88b3', {
    angle: 0.01,
    baseWashAlpha: 0.84,
    accentHex: '#69b0cf',
  });
  // Tiny distant Pharos Lighthouse on right horizon
  crayonRect(sc, S * 0.76, S * 0.38, S * 0.032, S * 0.09, '#f3e7cf', { baseWashAlpha: 0.92 });
  crayonEllipse(sc, S * 0.776, S * 0.372, S * 0.014, S * 0.014, '#f8cc63', { baseWashAlpha: 0.95 });
  inkPoly(
    sc,
    [
      [S * 0.76, S * 0.47],
      [S * 0.76, S * 0.38],
      [S * 0.792, S * 0.38],
      [S * 0.792, S * 0.47],
    ],
    false,
    lw * 0.8,
    INK_INDIGO
  );

  // Sunlit travertine marble terrace floor with warm perspective tiles
  crayonRect(sc, 0, S * 0.58, S, S * 0.42, '#f0e2c5', {
    angle: 0.03,
    baseWashAlpha: 0.88,
    accentHex: '#dcc59e',
  });
  inkLine(sc, 0, S * 0.58, S, S * 0.58, lw, INK_INDIGO, 0.8);
  for (let i = 1; i <= 5; i++) {
    const ty = S * (0.58 + i * 0.042);
    inkLine(sc, 0, ty, S, ty, lw * 0.6, INK_INDIGO, 0.32);
  }

  // Sunlit Ionic marble columns framing the library terrace
  drawMarbleColumn(sc, S * 0.14, S * 0.24, S * 0.66, S * 0.056);
  drawMarbleColumn(sc, S * 0.86, S * 0.24, S * 0.66, S * 0.056);

  // Wooden scroll shelf on left flank with rolled papyrus scrolls
  crayonRect(sc, S * 0.18, S * 0.46, S * 0.12, S * 0.14, '#9b6a42', { baseWashAlpha: 0.88 });
  inkPoly(
    sc,
    [
      [S * 0.18, S * 0.46],
      [S * 0.3, S * 0.46],
      [S * 0.3, S * 0.6],
      [S * 0.18, S * 0.6],
    ],
    true,
    lw * 0.9,
    INK_INDIGO
  );
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 4; c++) {
      const rx = S * (0.198 + c * 0.026);
      const ry = S * (0.485 + r * 0.042);
      crayonEllipse(sc, rx, ry, S * 0.009, S * 0.011, '#f7ebd1', { baseWashAlpha: 0.95 });
      inkEllipse(sc, rx, ry, S * 0.009, S * 0.011, lw * 0.7, INK_INDIGO, 10);
    }
  }

  // Characters: Euclid (left, laurel crown & draped white/cobalt chiton) & Hypatia (right, terracotta/gold)
  drawStoryCharacter(sc, {
    x: S * 0.26,
    y: S * 0.72,
    scale: S * 0.155,
    facing: 1,
    skinHex: '#e1b590',
    robeHex: '#f5efe0',
    accentHex: '#336299',
    hairHex: '#d9d4cc',
    headwear: 'laurel',
    pose: 'writing',
  });
  drawStoryCharacter(sc, {
    x: S * 0.74,
    y: S * 0.72,
    scale: S * 0.152,
    facing: -1,
    skinHex: '#ddb08b',
    robeHex: '#c86049',
    accentHex: '#e7be6a',
    hairHex: '#352624',
    headwear: 'bun',
    pose: 'pointing',
  });

  // Hand-drawn Golden Ratio spiral & Euclidean triangles sketched on the marble terrace
  const spiralPts: Pt[] = [];
  for (let i = 0; i <= 42; i++) {
    const a = i * 0.22;
    const rad = S * 0.012 * Math.pow(1.13, i);
    if (rad > S * 0.075) break;
    spiralPts.push([S * 0.74 + Math.cos(a) * rad, S * 0.5 + Math.sin(a) * rad]);
  }
  inkPoly(sc, spiralPts, false, lw * 1.1, '#a96d28', 0.9);
  handLetter(sc, 'φ = (1 + √5)/2', S * 0.74, S * 0.42, S * 0.02, INK_INDIGO, 0.03, 0.88);

  // Diegetic Portal: Ornate Bronze Astrolabe Ring centered on the sunlit terrace
  crayonEllipse(sc, S * 0.5, S * 0.5, S * 0.165, S * 0.165, '#cfa04e', {
    alpha: 0.48,
    baseWashAlpha: 0.26,
  });
  for (let t = 0; t < 24; t++) {
    const a = (t / 24) * Math.PI * 2;
    inkLine(
      sc,
      S * 0.5 + Math.cos(a) * S * 0.145,
      S * 0.5 + Math.sin(a) * S * 0.145,
      S * 0.5 + Math.cos(a) * S * 0.162,
      S * 0.5 + Math.sin(a) * S * 0.162,
      lw * 0.9,
      INK_INDIGO
    );
  }
  carveDiegeticPortal(sc, '#d7a54c', INK_INDIGO, 0.128);
}

/* ==========================================================================
   ESCENA 04 — s. VIII – IX · India y Bagdad: el Cero y el Álgebra
   Diegetic Portal: Eight-Pointed Moorish Rose Window of the House of Wisdom
   ========================================================================== */
function paintSceneCeroAlgebra(sc: StorybookCanvas): void {
  const S = sc.size;
  const lw = S * 0.0022;

  // Starlit deep lapis night sky above the courtyard dome
  paintCrayonSky(sc, 0, S * 0.56, ['#18294f', '#254378', '#3e6396'], 0.34);
  drawStarfield(sc, S * 0.18, S * 0.44, 65, '#fdf3d2');

  // Warm sandstone & turquoise-tiled courtyard wall of the House of Wisdom
  crayonRect(sc, 0, S * 0.38, S, S * 0.26, '#e6cfa8', {
    baseWashAlpha: 0.88,
    accentHex: '#d5b584',
  });
  // Turquoise glazed ceramic frieze strip
  crayonRect(sc, 0, S * 0.38, S, S * 0.042, '#2a8584', {
    baseWashAlpha: 0.9,
    accentHex: '#47a8a3',
  });
  inkLine(sc, 0, S * 0.38, S, S * 0.38, lw, INK_INDIGO);
  inkLine(sc, 0, S * 0.422, S, S * 0.422, lw, INK_INDIGO);

  // Glowing hanging brass lanterns on left & right arches
  const drawLantern = (lx: number, ly: number) => {
    inkLine(sc, lx, S * 0.24, lx, ly - S * 0.025, lw * 0.9, INK_INDIGO);
    crayonEllipse(sc, lx, ly, S * 0.036, S * 0.036, '#f7cf6c', { alpha: 0.45, baseWashAlpha: 0.32 });
    crayonEllipse(sc, lx, ly, S * 0.017, S * 0.025, '#f2b84b', { baseWashAlpha: 0.94 });
    inkEllipse(sc, lx, ly, S * 0.017, S * 0.025, lw * 0.9, INK_INDIGO, 14);
  };
  drawLantern(S * 0.24, S * 0.34);
  drawLantern(S * 0.76, S * 0.34);

  // Courtyard tiled mosaic floor
  crayonRect(sc, 0, S * 0.62, S, S * 0.38, '#d9b583', {
    baseWashAlpha: 0.88,
    accentHex: '#c6935d',
  });
  inkLine(sc, 0, S * 0.62, S, S * 0.62, lw, INK_INDIGO);

  // Left: Brahmagupta contemplating a luminous golden Shunya (0) medallion
  drawStoryCharacter(sc, {
    x: S * 0.24,
    y: S * 0.725,
    scale: S * 0.148,
    facing: 1,
    skinHex: '#9f6b47',
    robeHex: '#d47c34',
    accentHex: '#f5d47b',
    hairHex: '#241e22',
    pose: 'seated',
  });
  crayonEllipse(sc, S * 0.28, S * 0.52, S * 0.044, S * 0.044, '#f6d475', {
    baseWashAlpha: 0.82,
    accentHex: '#df9d3a',
  });
  inkEllipse(sc, S * 0.28, S * 0.52, S * 0.044, S * 0.044, lw, INK_INDIGO, 22);
  handLetter(sc, '0', S * 0.28, S * 0.522, S * 0.046, INK_INDIGO, 0, 0.95);

  // Right: Al-Juarismi in a saffron turban writing al-jabr beside a brass balance scale
  drawStoryCharacter(sc, {
    x: S * 0.75,
    y: S * 0.725,
    scale: S * 0.15,
    facing: -1,
    skinHex: '#c58f65',
    robeHex: '#256c73',
    accentHex: '#e8b34c',
    headwear: 'turban',
    pose: 'writing',
  });
  // Brass balance scale on wooden table
  const bx = S * 0.695;
  const by = S * 0.575;
  inkLine(sc, bx, by + S * 0.04, bx, by - S * 0.04, lw * 1.2, INK_INDIGO);
  inkLine(sc, bx - S * 0.042, by - S * 0.032, bx + S * 0.042, by - S * 0.032, lw * 1.1, '#c88c2e');
  crayonEllipse(sc, bx - S * 0.042, by + S * 0.004, S * 0.018, S * 0.008, '#e3ad46', { baseWashAlpha: 0.92 });
  crayonEllipse(sc, bx + S * 0.042, by + S * 0.004, S * 0.018, S * 0.008, '#e3ad46', { baseWashAlpha: 0.92 });
  handLetter(sc, 'ax² + bx = c', S * 0.74, S * 0.49, S * 0.02, INK_INDIGO, 0, 0.9);

  // Diegetic Portal: Eight-pointed geometric Islamic star surrounding the center window
  const starR = S * 0.185;
  for (let layer = 0; layer < 2; layer++) {
    const off = layer * (Math.PI / 4);
    const pts: Pt[] = [];
    for (let i = 0; i < 4; i++) {
      const a = off + (i * Math.PI) / 2;
      pts.push([S * 0.5 + Math.cos(a) * starR, S * 0.5 + Math.sin(a) * starR]);
    }
    crayonPoly(sc, pts, layer === 0 ? '#2a8584' : '#e0a542', { alpha: 0.72, baseWashAlpha: 0.55 });
    inkPoly(sc, pts, true, lw, INK_INDIGO, 0.9);
  }
  carveDiegeticPortal(sc, '#e8b955', INK_INDIGO, 0.128);
}

/* ==========================================================================
   ESCENA 05 — 1666 · El huerto de Newton y los cuadernos de Leibniz
   Diegetic Portal: Brass Telescope / Optical Prism Lens on the scholar's desk
   ========================================================================== */
function paintSceneCalculo(sc: StorybookCanvas): void {
  const S = sc.size;
  const lw = S * 0.0022;

  // Warm golden-hour English autumn countryside sky (echoing dino-zoom's golden magic!)
  paintCrayonSky(sc, 0, S * 0.54, ['#f7c676', '#fad88f', '#fcebc0', '#d8e7d4'], 0.28);
  drawStoryCloud(sc, S * 0.28, S * 0.31, S * 0.17, S * 0.048, '#fffaf0', '#f4c587');
  drawStoryCloud(sc, S * 0.74, S * 0.32, S * 0.18, S * 0.052, '#fffaf0', '#f0bf84');

  // Rolling emerald & golden-ochre hills
  const hillBack: Pt[] = [
    [0, S * 0.55],
    [S * 0.22, S * 0.47],
    [S * 0.5, S * 0.52],
    [S * 0.78, S * 0.46],
    [S, S * 0.53],
    [S, S * 0.65],
    [0, S * 0.65],
  ];
  crayonPoly(sc, hillBack, '#8ab06b', { baseWashAlpha: 0.82, accentHex: '#b4c46a' });
  inkPoly(sc, hillBack.slice(0, 5), false, lw * 0.85, INK_INDIGO, 0.75);

  // Foreground sunlit orchard meadow
  crayonRect(sc, 0, S * 0.57, S, S * 0.43, '#729e5a', {
    angle: 0.04,
    baseWashAlpha: 0.85,
    accentHex: '#9cbc65',
  });
  inkLine(sc, 0, S * 0.57, S, S * 0.57, lw, INK_INDIGO, 0.75);

  // Gnarled Apple Tree on the left flank heavy with crimson apples
  crayonLine(sc, S * 0.16, S * 0.73, S * 0.19, S * 0.45, S * 0.042, '#7d5034', 0.94, 0.45);
  crayonLine(sc, S * 0.18, S * 0.52, S * 0.28, S * 0.43, S * 0.024, '#7d5034', 0.92, 0.42);
  inkLine(sc, S * 0.142, S * 0.73, S * 0.17, S * 0.46, lw, INK_INDIGO);
  inkLine(sc, S * 0.178, S * 0.73, S * 0.21, S * 0.46, lw, INK_INDIGO);
  // Lush autumn-green canopy
  crayonEllipse(sc, S * 0.21, S * 0.4, S * 0.14, S * 0.095, '#4c874a', {
    baseWashAlpha: 0.86,
    accentHex: '#84a84e',
  });
  inkEllipse(sc, S * 0.21, S * 0.4, S * 0.14, S * 0.095, lw * 0.9, INK_INDIGO, 26);

  // Crimson apples + falling apple tracing a dashed crayon trajectory curve!
  const apples: Pt[] = [
    [S * 0.15, S * 0.39],
    [S * 0.23, S * 0.36],
    [S * 0.29, S * 0.41],
    [S * 0.275, S * 0.515], // Falling apple!
  ];
  for (const [ax, ay] of apples) {
    crayonEllipse(sc, ax, ay, S * 0.011, S * 0.011, '#d6453a', { baseWashAlpha: 0.96 });
    inkEllipse(sc, ax, ay, S * 0.011, S * 0.011, lw * 0.75, INK_INDIGO, 12);
  }
  inkLine(sc, S * 0.285, S * 0.425, S * 0.275, S * 0.502, lw * 0.85, INK_INDIGO, 0.75);

  // Young Isaac Newton sitting beneath the apple tree reading/sketching
  drawStoryCharacter(sc, {
    x: S * 0.23,
    y: S * 0.72,
    scale: S * 0.148,
    facing: 1,
    skinHex: '#ebc4a2',
    robeHex: '#943a3a',
    accentHex: '#f2e8d4',
    hairHex: '#6b472f',
    pose: 'seated',
  });

  // Right Flank: Gottfried Leibniz at an outdoor wooden terrace desk sketching ∫ f(x) dx
  crayonRect(sc, S * 0.67, S * 0.62, S * 0.16, S * 0.095, '#9d683f', { baseWashAlpha: 0.9 });
  inkPoly(
    sc,
    [
      [S * 0.67, S * 0.62],
      [S * 0.83, S * 0.62],
      [S * 0.83, S * 0.715],
      [S * 0.67, S * 0.715],
    ],
    true,
    lw,
    INK_INDIGO
  );
  // Parchment sheet with integral curve
  crayonRect(sc, S * 0.68, S * 0.54, S * 0.11, S * 0.078, '#fbf4e2', { baseWashAlpha: 0.94 });
  inkPoly(
    sc,
    [
      [S * 0.68, S * 0.54],
      [S * 0.79, S * 0.54],
      [S * 0.79, S * 0.618],
      [S * 0.68, S * 0.618],
    ],
    true,
    lw * 0.85,
    INK_INDIGO
  );
  drawStoryCharacter(sc, {
    x: S * 0.8,
    y: S * 0.72,
    scale: S * 0.152,
    facing: -1,
    skinHex: '#e8c09c',
    robeHex: '#35567c',
    accentHex: '#e3bd6b',
    hairHex: '#593d2b',
    pose: 'writing',
  });
  handLetter(sc, '∫ f(x) dx', S * 0.735, S * 0.578, S * 0.022, INK_INDIGO, -0.04, 0.92);

  // Brass Telescope Tripod legs holding the central portal lens
  inkLine(sc, S * 0.44, S * 0.62, S * 0.39, S * 0.76, lw * 1.4, '#7d522c');
  inkLine(sc, S * 0.56, S * 0.62, S * 0.61, S * 0.76, lw * 1.4, '#7d522c');
  inkLine(sc, S * 0.5, S * 0.64, S * 0.5, S * 0.77, lw * 1.4, '#7d522c');

  // Diegetic Portal: Round Brass Telescope Optical Lens at (0.5, 0.5)
  carveDiegeticPortal(sc, '#d6a149', INK_INDIGO, 0.128);
}

/* ==========================================================================
   ESCENA 06 — 1736 · Königsberg: Euler y los siete puentes
   Diegetic Portal: Cartographer's Compass Rose framing Kneiphof Island
   ========================================================================== */
function paintSceneEuler(sc: StorybookCanvas): void {
  const S = sc.size;
  const lw = S * 0.0022;

  // Crisp pastel Baltic sky over 18th-century Königsberg
  paintCrayonSky(sc, 0, S * 0.45, ['#7fb3d1', '#b7d7e6', '#f7edd5'], 0.25);
  drawStoryCloud(sc, S * 0.24, S * 0.3, S * 0.15, S * 0.045, '#fdfaf2', '#d2e2eb');
  drawStoryCloud(sc, S * 0.78, S * 0.31, S * 0.16, S * 0.045, '#fdfaf2', '#d2e2eb');

  // Winding Teal Pregel River flowing across the scene
  crayonRect(sc, 0, S * 0.44, S, S * 0.32, '#478b9c', {
    angle: 0.02,
    baseWashAlpha: 0.85,
    accentHex: '#6eb0bc',
  });

  // Left & Right Stone Quays with charming steep red-roofed Prussian townhouses
  crayonRect(sc, 0, S * 0.38, S * 0.32, S * 0.14, '#e3d0b0', { baseWashAlpha: 0.9 });
  crayonRect(sc, S * 0.68, S * 0.38, S * 0.32, S * 0.14, '#e3d0b0', { baseWashAlpha: 0.9 });
  crayonRect(sc, 0, S * 0.62, S, S * 0.38, '#d9c59e', { baseWashAlpha: 0.88, accentHex: '#c4ab82' });

  const drawTownhouse = (hx: number, hy: number, hw: number, hh: number, wallHex: string) => {
    crayonRect(sc, hx, hy, hw, hh, wallHex, { baseWashAlpha: 0.92 });
    const roof: Pt[] = [
      [hx - hw * 0.08, hy],
      [hx + hw * 0.5, hy - hh * 0.55],
      [hx + hw * 1.08, hy],
    ];
    crayonPoly(sc, roof, '#c85a43', { baseWashAlpha: 0.92 });
    inkPoly(
      sc,
      [
        [hx, hy],
        [hx + hw, hy],
        [hx + hw, hy + hh],
        [hx, hy + hh],
      ],
      true,
      lw * 0.85,
      INK_INDIGO
    );
    inkPoly(sc, roof, true, lw * 0.85, INK_INDIGO);
    // Warm lit windows
    crayonRect(sc, hx + hw * 0.25, hy + hh * 0.3, hw * 0.18, hh * 0.26, '#f8d882', { baseWashAlpha: 0.95 });
    crayonRect(sc, hx + hw * 0.58, hy + hh * 0.3, hw * 0.18, hh * 0.26, '#f8d882', { baseWashAlpha: 0.95 });
  };
  drawTownhouse(S * 0.13, S * 0.37, S * 0.072, S * 0.095, '#f2e5c9');
  drawTownhouse(S * 0.21, S * 0.385, S * 0.075, S * 0.08, '#e8cfa6');
  drawTownhouse(S * 0.71, S * 0.38, S * 0.074, S * 0.088, '#f0e1c4');
  drawTownhouse(S * 0.795, S * 0.365, S * 0.078, S * 0.102, '#e2c49b');

  // Iconic Arched Red-Brick Bridges spanning the Pregel River!
  const bridges: Array<[number, number, number]> = [
    [S * 0.21, S * 0.54, S * 0.085],
    [S * 0.31, S * 0.57, S * 0.078],
    [S * 0.69, S * 0.57, S * 0.078],
    [S * 0.79, S * 0.54, S * 0.085],
  ];
  for (const [bx, by, bw] of bridges) {
    crayonLine(sc, bx - bw * 0.5, by, bx + bw * 0.5, by, S * 0.022, '#c55b42', 0.94, 0.45);
    inkLine(sc, bx - bw * 0.5, by - S * 0.011, bx + bw * 0.5, by - S * 0.011, lw, INK_INDIGO);
    inkLine(sc, bx - bw * 0.5, by + S * 0.011, bx + bw * 0.5, by + S * 0.011, lw, INK_INDIGO);
  }

  // Tiny storybook sailboat gliding on the river
  const sx = S * 0.32;
  const sy = S * 0.51;
  crayonPoly(
    sc,
    [
      [sx, sy],
      [sx + S * 0.014, sy - S * 0.032],
      [sx + S * 0.024, sy],
    ],
    '#fcf6e8',
    { baseWashAlpha: 0.95 }
  );
  inkPoly(
    sc,
    [
      [sx, sy],
      [sx + S * 0.014, sy - S * 0.032],
      [sx + S * 0.024, sy],
    ],
    true,
    lw * 0.75,
    INK_INDIGO
  );

  // Character: Leonhard Euler in tricorn hat walking along the foreground quay with notebook
  drawStoryCharacter(sc, {
    x: S * 0.26,
    y: S * 0.72,
    scale: S * 0.155,
    facing: 1,
    skinHex: '#ecc5a4',
    robeHex: '#2f5878',
    accentHex: '#d99e48',
    headwear: 'tricorn',
    pose: 'writing',
  });

  // Topological 4-node Königsberg Graph & Euler's identity sketched on right foreground parchment
  const nodes: Pt[] = [
    [S * 0.74, S * 0.61],
    [S * 0.74, S * 0.71],
    [S * 0.69, S * 0.66],
    [S * 0.8, S * 0.66],
  ];
  inkLine(sc, nodes[0][0], nodes[0][1], nodes[2][0], nodes[2][1], lw, INK_INDIGO);
  inkLine(sc, nodes[1][0], nodes[1][1], nodes[2][0], nodes[2][1], lw, INK_INDIGO);
  inkLine(sc, nodes[2][0], nodes[2][1], nodes[3][0], nodes[3][1], lw, INK_INDIGO);
  inkLine(sc, nodes[0][0], nodes[0][1], nodes[3][0], nodes[3][1], lw, INK_INDIGO);
  inkLine(sc, nodes[1][0], nodes[1][1], nodes[3][0], nodes[3][1], lw, INK_INDIGO);
  for (const [nx, ny] of nodes) {
    crayonEllipse(sc, nx, ny, S * 0.01, S * 0.01, '#d15743', { baseWashAlpha: 0.95 });
    inkEllipse(sc, nx, ny, S * 0.01, S * 0.01, lw * 0.8, INK_INDIGO, 12);
  }
  handLetter(sc, 'e^(iπ) + 1 = 0', S * 0.76, S * 0.56, S * 0.022, INK_INDIGO, 0, 0.92);

  // Diegetic Portal: Cartographer's Compass Rose framing the center of the river
  for (let p = 0; p < 8; p++) {
    const a = (p / 8) * Math.PI * 2;
    const tipR = p % 2 === 0 ? S * 0.175 : S * 0.156;
    const pts: Pt[] = [
      [S * 0.5 + Math.cos(a - 0.12) * S * 0.135, S * 0.5 + Math.sin(a - 0.12) * S * 0.135],
      [S * 0.5 + Math.cos(a) * tipR, S * 0.5 + Math.sin(a) * tipR],
      [S * 0.5 + Math.cos(a + 0.12) * S * 0.135, S * 0.5 + Math.sin(a + 0.12) * S * 0.135],
    ];
    crayonPoly(sc, pts, p % 2 === 0 ? '#d89b44' : '#3a6c82', { baseWashAlpha: 0.9 });
    inkPoly(sc, pts, true, lw * 0.85, INK_INDIGO);
  }
  carveDiegeticPortal(sc, '#d89b44', INK_INDIGO, 0.128);
}

/* ==========================================================================
   ESCENA 07 — 1854 · Gotinga: Riemann, Noether y los espacios curvos
   Diegetic Portal: Circular Hyperbolic Dome Observatory Window
   ========================================================================== */
function paintSceneRiemann(sc: StorybookCanvas): void {
  const S = sc.size;
  const lw = S * 0.0022;

  // Starry swirling non-Euclidean indigo cosmos visible through observatory arch
  paintCrayonSky(sc, 0, S * 0.44, ['#1b2c5c', '#2e4b8c', '#4f6ea8'], 0.32);
  drawStarfield(sc, S * 0.16, S * 0.4, 58, '#fbf1d0');

  // Curved hyperbolic coordinate grid arcs glowing softly across the observatory dome
  for (let i = -3; i <= 3; i++) {
    const r = S * (0.28 + Math.abs(i) * 0.07);
    inkEllipse(sc, S * 0.5 + i * S * 0.12, S * 0.38, r, r * 0.55, lw * 0.7, '#f2d388', 28, 0.45);
  }

  // Warm paneled 19th-century European lecture hall walls & wooden floor
  crayonRect(sc, 0, S * 0.36, S, S * 0.28, '#e8d7bc', { baseWashAlpha: 0.88, accentHex: '#d7be99' });
  crayonRect(sc, 0, S * 0.62, S, S * 0.38, '#a6754d', { baseWashAlpha: 0.88, accentHex: '#8c5e3c' });
  inkLine(sc, 0, S * 0.62, S, S * 0.62, lw, INK_INDIGO);

  // Left: Slate-Green Chalkboard with curved hyperbolic triangle & saddle surface
  crayonRect(sc, S * 0.13, S * 0.41, S * 0.2, S * 0.16, '#2c544b', {
    baseWashAlpha: 0.94,
    accentHex: '#3c6e62',
  });
  inkPoly(
    sc,
    [
      [S * 0.13, S * 0.41],
      [S * 0.33, S * 0.41],
      [S * 0.33, S * 0.57],
      [S * 0.13, S * 0.57],
    ],
    true,
    lw * 1.2,
    '#6e492e'
  );
  // Chalk curved hyperbolic triangle & Aleph on board
  inkEllipse(sc, S * 0.23, S * 0.49, S * 0.055, S * 0.052, lw * 0.85, '#f6efe0', 22, 0.9);
  crayonLine(sc, S * 0.19, S * 0.51, S * 0.27, S * 0.47, S * 0.004, '#f3ca6e', 0.9, 0.2);
  crayonLine(sc, S * 0.2, S * 0.45, S * 0.26, S * 0.52, S * 0.004, '#e68393', 0.9, 0.2);
  handLetter(sc, 'ℵ₀ < 𝔠', S * 0.23, S * 0.44, S * 0.019, '#fbf4e2', 0, 0.92);

  // Bernhard Riemann teaching at the chalkboard
  drawStoryCharacter(sc, {
    x: S * 0.28,
    y: S * 0.725,
    scale: S * 0.155,
    facing: -1,
    skinHex: '#eac4a2',
    robeHex: '#2f3d59',
    accentHex: '#c7645c',
    hairHex: '#4a3529',
    pose: 'pointing',
  });

  // Right: Emmy Noether at wooden study desk examining symmetric geometric rings & crystals
  crayonRect(sc, S * 0.68, S * 0.61, S * 0.17, S * 0.1, '#8c5d3b', { baseWashAlpha: 0.92 });
  inkPoly(
    sc,
    [
      [S * 0.68, S * 0.61],
      [S * 0.85, S * 0.61],
      [S * 0.85, S * 0.71],
      [S * 0.68, S * 0.71],
    ],
    true,
    lw,
    INK_INDIGO
  );
  drawStoryCharacter(sc, {
    x: S * 0.77,
    y: S * 0.725,
    scale: S * 0.152,
    facing: -1,
    skinHex: '#ecc7a8',
    robeHex: '#8d435a',
    accentHex: '#f0dfbe',
    hairHex: '#4f382e',
    headwear: 'bun',
    pose: 'writing',
  });
  // Glowing symmetric crystal polyhedron floating above notebook
  const crys: Pt[] = [
    [S * 0.72, S * 0.49],
    [S * 0.755, S * 0.525],
    [S * 0.72, S * 0.56],
    [S * 0.685, S * 0.525],
  ];
  crayonPoly(sc, crys, '#e6b85c', { baseWashAlpha: 0.85, accentHex: '#f7e1a0' });
  inkPoly(sc, crys, true, lw * 0.9, INK_INDIGO);
  inkLine(sc, S * 0.72, S * 0.49, S * 0.72, S * 0.56, lw * 0.75, INK_INDIGO);

  // Diegetic Portal: Ornate Circular Observatory Rose Frame with Poincaré arcs
  crayonEllipse(sc, S * 0.5, S * 0.5, S * 0.165, S * 0.165, '#3b5d99', {
    alpha: 0.45,
    baseWashAlpha: 0.25,
  });
  carveDiegeticPortal(sc, '#c98e46', INK_INDIGO, 0.128);
}

/* ==========================================================================
   ESCENA 08 — 1936 – 1948 · Bletchley y Bell Labs: Turing, Ada y la era binaria
   Diegetic Portal: Glowing Brass Rotor Dial & Oscilloscope Circle
   ========================================================================== */
function paintSceneTuring(sc: StorybookCanvas): void {
  const S = sc.size;
  const lw = S * 0.0022;

  // Warm sunlit/lamp-lit mid-century workshop walls
  paintCrayonSky(sc, 0, S * 0.6, ['#d9ccb4', '#ebe0cb', '#f4ebd8'], 0.26);

  // Warm hanging brass desk lamp pools
  crayonEllipse(sc, S * 0.25, S * 0.48, S * 0.15, S * 0.14, '#fae09a', {
    alpha: 0.45,
    baseWashAlpha: 0.3,
  });
  crayonEllipse(sc, S * 0.75, S * 0.48, S * 0.15, S * 0.14, '#fae09a', {
    alpha: 0.45,
    baseWashAlpha: 0.3,
  });

  // Framed portrait vignette of Ada Lovelace on the upper left wall
  crayonRect(sc, S * 0.15, S * 0.31, S * 0.082, S * 0.095, '#e8cfa4', { baseWashAlpha: 0.9 });
  inkPoly(
    sc,
    [
      [S * 0.15, S * 0.31],
      [S * 0.232, S * 0.31],
      [S * 0.232, S * 0.405],
      [S * 0.15, S * 0.405],
    ],
    true,
    lw,
    '#7d532d'
  );
  crayonEllipse(sc, S * 0.191, S * 0.348, S * 0.018, S * 0.022, '#e8be9c', { baseWashAlpha: 0.9 });
  crayonEllipse(sc, S * 0.191, S * 0.382, S * 0.025, S * 0.018, '#3d587d', { baseWashAlpha: 0.9 });
  inkEllipse(sc, S * 0.191, S * 0.348, S * 0.018, S * 0.022, lw * 0.7, INK_INDIGO, 14);

  // Long oak engineering workbench across the foreground
  crayonRect(sc, 0, S * 0.61, S, S * 0.39, '#b58458', {
    angle: 0.02,
    baseWashAlpha: 0.9,
    accentHex: '#9c6c43',
  });
  inkLine(sc, 0, S * 0.61, S, S * 0.61, lw * 1.1, INK_INDIGO);

  // Flowing Binary Turing Tape Ribbon winding across the desk!
  const bits = '1011001011010110';
  const cellW = S * 0.044;
  for (let i = 0; i < bits.length; i++) {
    const cx = S * 0.13 + i * cellW;
    const cy = S * 0.655 + Math.sin(i * 0.55) * S * 0.012;
    crayonRect(sc, cx, cy - S * 0.02, cellW * 0.94, S * 0.042, bits[i] === '1' ? '#f9f1df' : '#e6d3ad', {
      baseWashAlpha: 0.94,
    });
    inkPoly(
      sc,
      [
        [cx, cy - S * 0.02],
        [cx + cellW * 0.94, cy - S * 0.02],
        [cx + cellW * 0.94, cy + S * 0.022],
        [cx, cy + S * 0.022],
      ],
      true,
      lw * 0.8,
      INK_INDIGO
    );
    handLetter(sc, bits[i], cx + cellW * 0.47, cy + S * 0.002, S * 0.022, bits[i] === '1' ? '#c54935' : INK_INDIGO, 0, 0.92);
  }

  // Left: Alan Turing leaning intently over the binary tape machine
  drawStoryCharacter(sc, {
    x: S * 0.25,
    y: S * 0.72,
    scale: S * 0.155,
    facing: 1,
    skinHex: '#edc7a6',
    robeHex: '#5a6b5e',
    accentHex: '#d99e4b',
    hairHex: '#5c402c',
    pose: 'writing',
  });

  // Right: Claude Shannon tuning an oscilloscope showing teal Shannon entropy waves
  crayonRect(sc, S * 0.68, S * 0.42, S * 0.165, S * 0.125, '#3b4e5c', { baseWashAlpha: 0.92 });
  crayonRect(sc, S * 0.695, S * 0.435, S * 0.135, S * 0.085, '#1f3f42', { baseWashAlpha: 0.95 });
  inkPoly(
    sc,
    [
      [S * 0.68, S * 0.42],
      [S * 0.845, S * 0.42],
      [S * 0.845, S * 0.545],
      [S * 0.68, S * 0.545],
    ],
    true,
    lw,
    INK_INDIGO
  );
  // Sinusoidal entropy wave inside screen
  const wavePts: Pt[] = [];
  for (let w = 0; w <= 24; w++) {
    const t = w / 24;
    wavePts.push([
      S * (0.7 + t * 0.125),
      S * (0.478 + Math.sin(t * Math.PI * 4) * 0.026 * Math.sin(t * Math.PI)),
    ]);
  }
  inkPoly(sc, wavePts, false, lw * 1.1, '#79e0c4', 0.95);
  handLetter(sc, 'H = −∑ p log₂ p', S * 0.76, S * 0.39, S * 0.019, INK_INDIGO, 0, 0.88);

  drawStoryCharacter(sc, {
    x: S * 0.77,
    y: S * 0.72,
    scale: S * 0.152,
    facing: -1,
    skinHex: '#ebbfa0',
    robeHex: '#435d80',
    accentHex: '#cf5b40',
    hairHex: '#332926',
    pose: 'pointing',
  });

  // Diegetic Portal: Large Brass Enigma/Turing Rotor Dial centered on the workbench
  for (let g = 0; g < 16; g++) {
    const a = (g / 16) * Math.PI * 2;
    crayonLine(
      sc,
      S * 0.5 + Math.cos(a) * S * 0.138,
      S * 0.5 + Math.sin(a) * S * 0.138,
      S * 0.5 + Math.cos(a) * S * 0.162,
      S * 0.5 + Math.sin(a) * S * 0.162,
      S * 0.014,
      '#cfa048',
      0.92,
      0.55
    );
  }
  carveDiegeticPortal(sc, '#d6a549', INK_INDIGO, 0.128);
}

/* ==========================================================================
   ESCENA 09 — 1980 · El universo fractal: Mandelbrot y el caos
   Diegetic Portal: Swirling Golden-Teal Fractal Nautilus Vortex
   ========================================================================== */
function paintSceneFractales(sc: StorybookCanvas): void {
  const S = sc.size;
  const lw = S * 0.0022;

  // Radiant storybook sunset sky where clouds curl into Lorenz butterfly & fractal billows
  paintCrayonSky(sc, 0, S * 0.54, ['#3a6d9c', '#74a8c4', '#f2b179', '#fae09b'], 0.3);

  // Swirling Lorenz Butterfly wind ribbons painted in warm coral & gold across the sky!
  let lx = 0.1;
  let ly = 0;
  let lz = 0;
  const lorenzPts: Pt[] = [];
  for (let i = 0; i < 360; i++) {
    const dx = 10 * (ly - lx);
    const dy = lx * (28 - lz) - ly;
    const dz = lx * ly - (8 / 3) * lz;
    lx += dx * 0.008;
    ly += dy * 0.008;
    lz += dz * 0.008;
    if (i > 35 && i % 2 === 0) {
      lorenzPts.push([S * 0.74 + lx * S * 0.0044, S * 0.39 + (24 - lz) * S * 0.0038]);
    }
  }
  inkPoly(sc, lorenzPts, false, lw * 0.9, '#d65b3a', 0.85);

  // Painted Mandelbrot cardioid cloud silhouette in upper-left sunset sky
  const cardPts: Pt[] = [];
  for (let i = 0; i <= 36; i++) {
    const t = (i / 36) * Math.PI * 2;
    const x = 0.5 * Math.cos(t) - 0.25 * Math.cos(2 * t);
    const y = 0.5 * Math.sin(t) - 0.25 * Math.sin(2 * t);
    cardPts.push([S * 0.26 + x * S * 0.11, S * 0.38 + y * S * 0.11]);
  }
  crayonPoly(sc, cardPts, '#f7d586', { baseWashAlpha: 0.78, accentHex: '#e88b5a' });
  crayonEllipse(sc, S * 0.185, S * 0.38, S * 0.025, S * 0.025, '#f7d586', { baseWashAlpha: 0.85 });
  inkPoly(sc, cardPts, true, lw * 0.85, INK_INDIGO, 0.8);
  inkEllipse(sc, S * 0.185, S * 0.38, S * 0.025, S * 0.025, lw * 0.8, INK_INDIGO, 16);

  // Turquoise ocean with curling fractal wave crests
  crayonRect(sc, 0, S * 0.52, S, S * 0.16, '#2f8a96', {
    angle: 0.02,
    baseWashAlpha: 0.86,
    accentHex: '#63b5ba',
  });
  for (let w = 0; w < 6; w++) {
    const wx = S * (0.14 + w * 0.14);
    const wy = S * (0.56 + (w % 2) * 0.025);
    inkEllipse(sc, wx, wy, S * 0.025, S * 0.012, lw * 0.8, '#fbf4e2', 14, 0.85);
  }

  // Lush coastal cliff & boardwalk foreground with self-similar green fractal ferns
  const cliff: Pt[] = [
    [0, S * 0.62],
    [S * 0.36, S * 0.65],
    [S * 0.64, S * 0.65],
    [S, S * 0.61],
    [S, S],
    [0, S],
  ];
  crayonPoly(sc, cliff, '#588c5c', { baseWashAlpha: 0.88, accentHex: '#84ad58' });
  inkPoly(sc, cliff.slice(0, 4), false, lw, INK_INDIGO);

  // Hand-drawn Fractal Fern fronds in foreground corners
  const drawFern = (fx: number, fy: number, len: number, dir: number) => {
    const ex = fx + dir * len * 0.55;
    const ey = fy - len;
    inkLine(sc, fx, fy, ex, ey, lw * 1.1, '#1e4a38');
    for (let k = 1; k <= 7; k++) {
      const t = k / 8;
      const px = fx + (ex - fx) * t;
      const py = fy + (ey - fy) * t;
      const flen = (1 - t) * len * 0.42;
      crayonLine(sc, px, py, px - flen * 0.7, py - flen * 0.3, S * 0.009, '#398055', 0.9, 0.3);
      crayonLine(sc, px, py, px + flen * 0.7, py - flen * 0.3, S * 0.009, '#4c9c64', 0.9, 0.3);
    }
  };
  drawFern(S * 0.14, S * 0.75, S * 0.16, 1);
  drawFern(S * 0.86, S * 0.75, S * 0.16, -1);

  // Characters: Benoît Mandelbrot on cliffside & curious child pointing at the fractal clouds
  drawStoryCharacter(sc, {
    x: S * 0.25,
    y: S * 0.725,
    scale: S * 0.152,
    facing: 1,
    skinHex: '#ebc4a4',
    robeHex: '#3d587c',
    accentHex: '#e6b157',
    hairHex: '#d4cec4',
    pose: 'pointing',
  });
  drawStoryCharacter(sc, {
    x: S * 0.75,
    y: S * 0.725,
    scale: S * 0.118,
    facing: -1,
    skinHex: '#dfa984',
    robeHex: '#d96743',
    accentHex: '#f5d46e',
    hairHex: '#332422',
    pose: 'pointing',
  });
  handLetter(sc, 'zₙ₊₁ = zₙ² + c', S * 0.25, S * 0.5, S * 0.022, INK_INDIGO, -0.04, 0.9);

  // Diegetic Portal: Swirling Nautilus Spiral Vortex at (0.5, 0.5)
  for (let arm = 0; arm < 6; arm++) {
    const baseA = (arm / 6) * Math.PI * 2;
    const pts: Pt[] = [];
    for (let s = 0; s <= 12; s++) {
      const a = baseA + s * 0.16;
      const r = S * (0.132 + s * 0.0055);
      pts.push([S * 0.5 + Math.cos(a) * r, S * 0.5 + Math.sin(a) * r]);
    }
    inkPoly(sc, pts, false, lw * 1.1, arm % 2 === 0 ? '#e39a3b' : '#2a7f82', 0.92);
  }
  carveDiegeticPortal(sc, '#e6a547', INK_INDIGO, 0.128);
}

/* ==========================================================================
   ESCENA 10 — 2026 · Hoy: demostración formal e inteligencia matemática
   Diegetic Portal: Radiant 2026 Crystal Astrolabe Lens looping seamlessly to c. 20.000 a. C.!
   ========================================================================== */
function paintScene2026(sc: StorybookCanvas): void {
  const S = sc.size;
  const lw = S * 0.0022;

  // Luminous contemporary morning dawn sky visible through glass pavilion skylights
  paintCrayonSky(sc, 0, S * 0.54, ['#7bb4d8', '#b8dceb', '#f7e5c6', '#f9d2a7'], 0.26);
  drawStoryCloud(sc, S * 0.24, S * 0.3, S * 0.16, S * 0.045, '#fffdf7', '#f5d2a8');
  drawStoryCloud(sc, S * 0.77, S * 0.3, S * 0.17, S * 0.045, '#fffdf7', '#f5d2a8');

  // Contemporary warm-timber & glass pavilion architectural beams arching overhead
  inkLine(sc, S * 0.08, S * 0.28, S * 0.92, S * 0.28, lw * 1.6, '#8f623d');
  crayonLine(sc, S * 0.12, S * 0.28, S * 0.12, S * 0.64, S * 0.022, '#b37f52', 0.92, 0.45);
  crayonLine(sc, S * 0.88, S * 0.28, S * 0.88, S * 0.64, S * 0.022, '#b37f52', 0.92, 0.45);
  inkLine(sc, S * 0.109, S * 0.28, S * 0.109, S * 0.64, lw, INK_INDIGO);
  inkLine(sc, S * 0.891, S * 0.28, S * 0.891, S * 0.64, lw, INK_INDIGO);

  // Botanical terrace greenery visible outside the glass wall
  crayonEllipse(sc, S * 0.17, S * 0.56, S * 0.09, S * 0.055, '#599464', { baseWashAlpha: 0.86, accentHex: '#84b86c' });
  crayonEllipse(sc, S * 0.83, S * 0.56, S * 0.09, S * 0.055, '#599464', { baseWashAlpha: 0.86, accentHex: '#84b86c' });

  // Sunlit light-oak pavilion floor
  crayonRect(sc, 0, S * 0.6, S, S * 0.4, '#efe2c8', {
    angle: 0.02,
    baseWashAlpha: 0.9,
    accentHex: '#dfca9f',
  });
  inkLine(sc, 0, S * 0.6, S, S * 0.6, lw, INK_INDIGO);

  // Left: Translucent glass whiteboard showing a glowing Lean Formal Proof Tree!
  crayonRect(sc, S * 0.15, S * 0.37, S * 0.18, S * 0.17, '#f8f5ec', {
    alpha: 0.78,
    baseWashAlpha: 0.72,
  });
  inkPoly(
    sc,
    [
      [S * 0.15, S * 0.37],
      [S * 0.33, S * 0.37],
      [S * 0.33, S * 0.54],
      [S * 0.15, S * 0.54],
    ],
    true,
    lw,
    INK_INDIGO
  );
  // Formal proof derivation tree on glass board
  const tRoot: Pt = [S * 0.24, S * 0.51];
  const tL: Pt = [S * 0.2, S * 0.45];
  const tR: Pt = [S * 0.28, S * 0.45];
  const tLeaves: Pt[] = [
    [S * 0.175, S * 0.4],
    [S * 0.225, S * 0.4],
    [S * 0.255, S * 0.4],
    [S * 0.305, S * 0.4],
  ];
  inkLine(sc, tRoot[0], tRoot[1], tL[0], tL[1], lw, '#c8842e');
  inkLine(sc, tRoot[0], tRoot[1], tR[0], tR[1], lw, '#c8842e');
  inkLine(sc, tL[0], tL[1], tLeaves[0][0], tLeaves[0][1], lw * 0.9, INK_INDIGO);
  inkLine(sc, tL[0], tL[1], tLeaves[1][0], tLeaves[1][1], lw * 0.9, INK_INDIGO);
  inkLine(sc, tR[0], tR[1], tLeaves[2][0], tLeaves[2][1], lw * 0.9, INK_INDIGO);
  inkLine(sc, tR[0], tR[1], tLeaves[3][0], tLeaves[3][1], lw * 0.9, INK_INDIGO);
  for (const [nx, ny] of [tRoot, tL, tR, ...tLeaves]) {
    crayonEllipse(sc, nx, ny, S * 0.008, S * 0.008, '#e39e3d', { baseWashAlpha: 0.95 });
    inkEllipse(sc, nx, ny, S * 0.008, S * 0.008, lw * 0.7, INK_INDIGO, 10);
  }

  // Modern collaborating mathematicians on left & right!
  drawStoryCharacter(sc, {
    x: S * 0.27,
    y: S * 0.725,
    scale: S * 0.154,
    facing: -1,
    skinHex: '#c48660',
    robeHex: '#2f6c78',
    accentHex: '#f4d182',
    hairHex: '#231d21',
    headwear: 'bun',
    pose: 'pointing',
  });
  drawStoryCharacter(sc, {
    x: S * 0.74,
    y: S * 0.725,
    scale: S * 0.154,
    facing: -1,
    skinHex: '#e6be9a',
    robeHex: '#cc5d43',
    accentHex: '#f6ebd2',
    hairHex: '#3b2b24',
    pose: 'writing',
  });

  // Right: Luminous multidimensional geometric manifold ribbons above studio desk
  const mx = S * 0.76;
  const my = S * 0.455;
  for (let rib = 0; rib < 4; rib++) {
    const pts: Pt[] = [];
    for (let i = 0; i <= 28; i++) {
      const a = (i / 28) * Math.PI * 2;
      const rx = S * (0.068 + Math.sin(a * 2 + rib) * 0.014);
      const ry = S * (0.048 + Math.cos(a * 3 - rib) * 0.012);
      pts.push([mx + Math.cos(a) * rx, my + Math.sin(a) * ry]);
    }
    inkPoly(sc, pts, true, lw * 0.95, rib % 2 === 0 ? '#326396' : '#d68236', 0.88);
  }
  handLetter(sc, 'Lean ⊢ ∀ P  ·  2026', S * 0.5, S * 0.328, S * 0.025, INK_INDIGO, 0, 0.92);

  // Diegetic Portal: Radiant 2026 Crystal Astrolabe Lens that opens right back into the Full Moon of c. 20.000 a. C.!
  crayonEllipse(sc, S * 0.5, S * 0.5, S * 0.165, S * 0.165, '#f6d88b', {
    alpha: 0.42,
    baseWashAlpha: 0.25,
  });
  inkHatch(sc, S * 0.42, S * 0.65, S * 0.16, S * 0.025, 9, INK_INDIGO, 0.28);
  carveDiegeticPortal(sc, '#e8b959', INK_INDIGO, 0.128);
}
