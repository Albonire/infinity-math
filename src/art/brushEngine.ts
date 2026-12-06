/**
 * Storybook Wax Crayon, Oil Pastel & Indigo Ink Procedural Painter.
 * Inspired by handcrafted crayon-and-ballpoint infinite zoom illustration:
 *  - colorCtx: Warm paper/canvas ground, directional dry wax crayon & oil-pastel fills,
 *              and expressive hand-drawn indigo/sepia ink outlines + pen hatching.
 *  - dataCtx:  R = tactile wax/oil pigment thickness (impasto relief),
 *              G = medium sheen (low = dry wax crayon tooth, high = smooth oil pastel),
 *              B = diegetic portal aperture cutout (0 = opaque scene, 255 = window to next era).
 */

export interface StorybookCanvas {
  size: number;
  colorCanvas: HTMLCanvasElement;
  dataCanvas: HTMLCanvasElement;
  colorCtx: CanvasRenderingContext2D;
  dataCtx: CanvasRenderingContext2D;
  rand: () => number;
}

export type Pt = readonly [number, number];

export const PAPER_CREAM = '#f5efe1';
export const INK_INDIGO = '#1c2450';

export function createStorybookCanvas(
  size: number,
  rand: () => number,
  paperHex = PAPER_CREAM
): StorybookCanvas {
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const colorCtx = colorCanvas.getContext('2d', { alpha: false })!;

  const dataCanvas = document.createElement('canvas');
  dataCanvas.width = size;
  dataCanvas.height = size;
  const dataCtx = dataCanvas.getContext('2d', { alpha: false })!;

  // Warm sunlit rag-paper / primed linen ground
  colorCtx.fillStyle = paperHex;
  colorCtx.fillRect(0, 0, size, size);

  // Subtle base cotton paper/linen tooth in heightmap (low thickness, dry matte medium, opaque)
  dataCtx.fillStyle = 'rgb(42, 48, 0)';
  dataCtx.fillRect(0, 0, size, size);

  return { size, colorCanvas, dataCanvas, colorCtx, dataCtx, rand };
}

export function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const num = parseInt(clean, 16);
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

export function mixHex(hexA: string, hexB: string, t: number): string {
  const [r1, g1, b1] = hexToRgb(hexA);
  const [r2, g2, b2] = hexToRgb(hexB);
  const r = Math.round(r1 + (r2 - r1) * t);
  const g = Math.round(g1 + (g2 - g1) * t);
  const b = Math.round(b1 + (b2 - b1) * t);
  return `#${((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1)}`;
}

export function rgbaJitter(hex: string, rand: () => number, variance = 14, alpha = 1): string {
  const [r, g, b] = hexToRgb(hex);
  const jr = Math.max(0, Math.min(255, Math.round(r + (rand() - 0.5) * 2 * variance)));
  const jg = Math.max(0, Math.min(255, Math.round(g + (rand() - 0.5) * 2 * variance)));
  const jb = Math.max(0, Math.min(255, Math.round(b + (rand() - 0.5) * 2 * variance)));
  return `rgba(${jr},${jg},${jb},${alpha.toFixed(3)})`;
}

/**
 * Draws a single textured wax-crayon / oil-pastel stroke using grainy stippled segments
 * so warm paper/linen tooth naturally peeks through.
 */
export function crayonLine(
  sc: StorybookCanvas,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  width: number,
  hex: string,
  alpha = 0.85,
  oiliness = 0.35
): void {
  const { colorCtx, dataCtx, rand } = sc;
  const dist = Math.hypot(x1 - x0, y1 - y0);
  if (dist < 0.5) return;

  const [r, g, b] = hexToRgb(hex);
  const ux = (x1 - x0) / dist;
  const uy = (y1 - y0) / dist;
  const nx = -uy;
  const ny = ux;

  // Soft pastel body pass (lets texture breathe)
  colorCtx.save();
  colorCtx.lineCap = 'round';
  colorCtx.strokeStyle = `rgba(${r},${g},${b},${(alpha * 0.42).toFixed(3)})`;
  colorCtx.lineWidth = width * 0.92;
  colorCtx.beginPath();
  colorCtx.moveTo(x0, y0);
  colorCtx.lineTo(x1, y1);
  colorCtx.stroke();

  // Layered directional wax-crayon filament dashes (skipping slightly over canvas tooth)
  const strands = Math.max(3, Math.min(7, Math.round(width * 0.55)));
  for (let s = 0; s < strands; s++) {
    const off = ((s / Math.max(1, strands - 1)) - 0.5) * width * 0.86;
    const v = (rand() - 0.5) * 24;
    const sr = Math.max(0, Math.min(255, Math.round(r + v)));
    const sg = Math.max(0, Math.min(255, Math.round(g + v)));
    const sb = Math.max(0, Math.min(255, Math.round(b + v)));
    colorCtx.strokeStyle = `rgba(${sr},${sg},${sb},${(alpha * (0.45 + rand() * 0.45)).toFixed(3)})`;
    colorCtx.lineWidth = Math.max(0.9, (width / strands) * (0.8 + rand() * 0.65));
    colorCtx.setLineDash([
      Math.max(2, width * (0.6 + rand() * 1.4)),
      Math.max(0.8, width * (0.12 + rand() * 0.38)),
    ]);
    colorCtx.lineDashOffset = rand() * 20;
    colorCtx.beginPath();
    colorCtx.moveTo(x0 + nx * off, y0 + ny * off);
    colorCtx.lineTo(x1 + nx * off, y1 + ny * off);
    colorCtx.stroke();
  }
  colorCtx.restore();

  // Synchronized impasto heightmap: R = pigment thickness, G = oiliness (crayon vs oil pastel)
  dataCtx.save();
  dataCtx.lineCap = 'round';
  const h = Math.round(105 + oiliness * 95 + rand() * 28);
  const wet = Math.round(28 + oiliness * 185);
  dataCtx.strokeStyle = `rgba(${h},${wet},0,${(alpha * 0.68).toFixed(3)})`;
  dataCtx.lineWidth = width * 0.88;
  dataCtx.setLineDash([Math.max(3, width * 1.4), Math.max(0.8, width * 0.22)]);
  dataCtx.beginPath();
  dataCtx.moveTo(x0, y0);
  dataCtx.lineTo(x1, y1);
  dataCtx.stroke();
  dataCtx.restore();
}

/**
 * Fills any closed path (polygon, hill, robe, sky band, cloud) with hand-scrubbed
 * directional wax crayon / oil-pastel strokes clipped cleanly to the shape!
 */
export function crayonFillPath(
  sc: StorybookCanvas,
  tracePath: (ctx: CanvasRenderingContext2D) => void,
  bounds: { x: number; y: number; w: number; h: number },
  hex: string,
  opts?: {
    angle?: number;
    strokeWidth?: number;
    spacing?: number;
    alpha?: number;
    oiliness?: number;
    baseWashAlpha?: number;
    accentHex?: string;
  }
): void {
  const { colorCtx, dataCtx, rand } = sc;
  const angle = opts?.angle ?? 0.04;
  const strokeWidth = opts?.strokeWidth ?? Math.max(4, sc.size * 0.0085);
  const spacing = opts?.spacing ?? strokeWidth * 0.68;
  const alpha = opts?.alpha ?? 0.86;
  const oiliness = opts?.oiliness ?? 0.36;
  const baseWashAlpha = opts?.baseWashAlpha ?? 0.62;

  const cx = bounds.x + bounds.w * 0.5;
  const cy = bounds.y + bounds.h * 0.5;
  const diag = Math.hypot(bounds.w, bounds.h) * 0.58;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const nx = -sin;
  const ny = cos;

  // 1. Color pass clipped to shape
  colorCtx.save();
  colorCtx.beginPath();
  tracePath(colorCtx);
  colorCtx.clip();

  // Soft translucent oil-pastel under-wash so shapes read clearly without harsh gaps
  const [r, g, b] = hexToRgb(hex);
  colorCtx.fillStyle = `rgba(${r},${g},${b},${baseWashAlpha.toFixed(3)})`;
  colorCtx.fillRect(bounds.x - 4, bounds.y - 4, bounds.w + 8, bounds.h + 8);

  // Hand-scrubbed parallel crayon strokes across the shape (capped for crisp mobile & desktop generation)
  colorCtx.lineCap = 'round';
  const rawCount = Math.ceil((diag * 2) / Math.max(2.0, spacing));
  const count = Math.max(4, Math.min(44, rawCount));
  const effWidth = strokeWidth * Math.max(1, rawCount / count);
  for (let i = 0; i <= count; i++) {
    const t = i / count;
    const offset = (t - 0.5) * diag * 2 + (rand() - 0.5) * spacing * 0.45;
    const x0 = cx - cos * diag + nx * offset;
    const y0 = cy - sin * diag + ny * offset;
    const x1 = cx + cos * diag + nx * offset;
    const y1 = cy + sin * diag + ny * offset;

    const strokeHex = opts?.accentHex && rand() < 0.28 ? opts.accentHex : hex;
    colorCtx.strokeStyle = rgbaJitter(strokeHex, rand, 15, alpha * (0.48 + rand() * 0.42));
    colorCtx.lineWidth = effWidth * (0.72 + rand() * 0.48);
    colorCtx.setLineDash([
      Math.max(4, effWidth * (1.5 + rand() * 3.4)),
      Math.max(1.2, effWidth * (0.16 + rand() * 0.48)),
    ]);
    colorCtx.lineDashOffset = rand() * 40;
    colorCtx.beginPath();
    colorCtx.moveTo(x0, y0);
    colorCtx.lineTo(x1, y1);
    colorCtx.stroke();
  }
  colorCtx.restore();

  // 2. Synchronized impasto heightmap pass clipped to the exact same shape
  dataCtx.save();
  dataCtx.beginPath();
  tracePath(dataCtx);
  dataCtx.clip();

  const baseH = Math.round(88 + oiliness * 75);
  const wet = Math.round(32 + oiliness * 175);
  dataCtx.fillStyle = `rgba(${baseH},${wet},0,${(baseWashAlpha * 0.72).toFixed(3)})`;
  dataCtx.fillRect(bounds.x - 4, bounds.y - 4, bounds.w + 8, bounds.h + 8);

  dataCtx.lineCap = 'round';
  const hStride = Math.max(1, Math.floor(count / 26));
  for (let i = 0; i <= count; i += hStride) {
    const t = i / count;
    const offset = (t - 0.5) * diag * 2;
    const x0 = cx - cos * diag + nx * offset;
    const y0 = cy - sin * diag + ny * offset;
    const x1 = cx + cos * diag + nx * offset;
    const y1 = cy + sin * diag + ny * offset;
    const ridgeH = Math.min(242, Math.round(baseH + 35 + rand() * 40));
    dataCtx.strokeStyle = `rgba(${ridgeH},${wet},0,0.58)`;
    dataCtx.lineWidth = strokeWidth * 0.7;
    dataCtx.setLineDash([strokeWidth * 2.5, strokeWidth * 0.45]);
    dataCtx.beginPath();
    dataCtx.moveTo(x0, y0);
    dataCtx.lineTo(x1, y1);
    dataCtx.stroke();
  }
  dataCtx.restore();
}

export function crayonPoly(
  sc: StorybookCanvas,
  pts: ReadonlyArray<Pt>,
  hex: string,
  opts?: Parameters<typeof crayonFillPath>[4]
): void {
  if (pts.length < 3) return;
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const [x, y] of pts) {
    if (x < minX) minX = x;
    if (y < minY) minY = y;
    if (x > maxX) maxX = x;
    if (y > maxY) maxY = y;
  }
  crayonFillPath(
    sc,
    (ctx) => {
      ctx.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
      ctx.closePath();
    },
    { x: minX, y: minY, w: maxX - minX, h: maxY - minY },
    hex,
    opts
  );
}

export function crayonRect(
  sc: StorybookCanvas,
  x: number,
  y: number,
  w: number,
  h: number,
  hex: string,
  opts?: Parameters<typeof crayonFillPath>[4]
): void {
  crayonFillPath(
    sc,
    (ctx) => {
      ctx.rect(x, y, w, h);
    },
    { x, y, w, h },
    hex,
    opts
  );
}

export function crayonEllipse(
  sc: StorybookCanvas,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  hex: string,
  opts?: Parameters<typeof crayonFillPath>[4]
): void {
  crayonFillPath(
    sc,
    (ctx) => {
      ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    },
    { x: cx - rx, y: cy - ry, w: rx * 2, h: ry * 2 },
    hex,
    opts
  );
}

/**
 * Paints a luminous horizontal-banded wax-crayon sky (just like golden hour in dino-zoom!).
 */
export function paintCrayonSky(
  sc: StorybookCanvas,
  yTop: number,
  yBottom: number,
  paletteStops: ReadonlyArray<string>,
  oiliness = 0.28
): void {
  const { size, colorCtx, dataCtx, rand } = sc;
  const h = yBottom - yTop;
  if (h <= 1 || paletteStops.length === 0) return;

  // Base gradient wash
  const grad = colorCtx.createLinearGradient(0, yTop, 0, yBottom);
  paletteStops.forEach((col, i) => {
    grad.addColorStop(i / Math.max(1, paletteStops.length - 1), col);
  });
  colorCtx.fillStyle = grad;
  colorCtx.fillRect(0, yTop, size, h);

  // Horizontal overlapping dry-crayon sky bands with paper-tooth skips
  const bands = 24;
  for (let i = 0; i < bands; i++) {
    const t = i / bands;
    const y = yTop + t * h + (rand() - 0.5) * (h / bands) * 1.25;
    const stopPos = t * (paletteStops.length - 1);
    const idx = Math.min(paletteStops.length - 2, Math.floor(stopPos));
    const frac = stopPos - idx;
    const col = mixHex(paletteStops[idx], paletteStops[idx + 1] ?? paletteStops[idx], frac);

    const segs = 2 + Math.floor(rand() * 2);
    for (let s = 0; s < segs; s++) {
      const x0 = (s / segs) * size + (rand() - 0.5) * size * 0.12;
      const x1 = x0 + size * (0.28 + rand() * 0.36);
      crayonLine(
        sc,
        x0,
        y,
        x1,
        y + (rand() - 0.5) * size * 0.004,
        size * (0.011 + rand() * 0.014),
        col,
        0.58 + rand() * 0.3,
        oiliness
      );
    }
  }

  // Gentle sky texture in heightmap
  dataCtx.fillStyle = `rgba(75, ${Math.round(45 + oiliness * 120)}, 0, 0.25)`;
  dataCtx.fillRect(0, yTop, size, h);
}

/**
 * Hand-drawn indigo / sepia ballpoint-pen line with organic hand wobble & double-pass charm.
 */
export function inkLine(
  sc: StorybookCanvas,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  width?: number,
  inkHex = INK_INDIGO,
  alpha = 0.92
): void {
  const { colorCtx, dataCtx, rand, size } = sc;
  const lw = width ?? Math.max(1.4, size * 0.0024);
  const dist = Math.hypot(x1 - x0, y1 - y0);
  if (dist < 0.5) return;

  const steps = Math.max(2, Math.min(18, Math.ceil(dist / (size * 0.028))));
  const nx = -(y1 - y0) / dist;
  const ny = (x1 - x0) / dist;

  colorCtx.save();
  colorCtx.lineCap = 'round';
  colorCtx.lineJoin = 'round';

  for (let pass = 0; pass < 2; pass++) {
    colorCtx.strokeStyle = rgbaJitter(inkHex, rand, 8, pass === 0 ? alpha : alpha * 0.45);
    colorCtx.lineWidth = pass === 0 ? lw : lw * 0.65;
    colorCtx.beginPath();
    for (let s = 0; s <= steps; s++) {
      const t = s / steps;
      const jitter =
        s === 0 || s === steps ? 0 : (rand() - 0.5) * lw * (pass === 0 ? 0.95 : 1.5);
      const px = x0 + (x1 - x0) * t + nx * jitter;
      const py = y0 + (y1 - y0) * t + ny * jitter;
      if (s === 0) colorCtx.moveTo(px, py);
      else colorCtx.lineTo(px, py);
    }
    colorCtx.stroke();
  }
  colorCtx.restore();

  // Slight recessed pen groove in heightmap
  dataCtx.save();
  dataCtx.strokeStyle = 'rgba(135, 95, 0, 0.45)';
  dataCtx.lineWidth = lw * 1.1;
  dataCtx.beginPath();
  dataCtx.moveTo(x0, y0);
  dataCtx.lineTo(x1, y1);
  dataCtx.stroke();
  dataCtx.restore();
}

export function inkPoly(
  sc: StorybookCanvas,
  pts: ReadonlyArray<Pt>,
  closed = true,
  width?: number,
  inkHex = INK_INDIGO,
  alpha = 0.92
): void {
  if (pts.length < 2) return;
  for (let i = 0; i < pts.length - 1; i++) {
    inkLine(sc, pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], width, inkHex, alpha);
  }
  if (closed && pts.length > 2) {
    inkLine(
      sc,
      pts[pts.length - 1][0],
      pts[pts.length - 1][1],
      pts[0][0],
      pts[0][1],
      width,
      inkHex,
      alpha
    );
  }
}

export function inkEllipse(
  sc: StorybookCanvas,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  width?: number,
  inkHex = INK_INDIGO,
  segments = 32,
  alpha = 0.9
): void {
  const pts: Pt[] = [];
  for (let i = 0; i <= segments; i++) {
    const a = (i / segments) * Math.PI * 2;
    const wob = 1 + (sc.rand() - 0.5) * 0.025;
    pts.push([cx + Math.cos(a) * rx * wob, cy + Math.sin(a) * ry * wob]);
  }
  inkPoly(sc, pts, false, width, inkHex, alpha);
}

/**
 * Hand-drawn diagonal pen hatching strokes for storybook shadow depth.
 */
export function inkHatch(
  sc: StorybookCanvas,
  x: number,
  y: number,
  w: number,
  h: number,
  count = 8,
  inkHex = INK_INDIGO,
  alpha = 0.55
): void {
  const lw = Math.max(1.0, sc.size * 0.0017);
  for (let i = 0; i < count; i++) {
    const t = i / Math.max(1, count - 1);
    const sx = x + t * w;
    const sy = y + (sc.rand() - 0.5) * h * 0.15;
    inkLine(sc, sx, sy, sx - h * 0.35, sy + h, lw, inkHex, alpha);
  }
}

/**
 * Hand-lettered ink/chalk calligraphy integrated gently inside blackboards, scrolls, or tablets.
 */
export function handLetter(
  sc: StorybookCanvas,
  text: string,
  x: number,
  y: number,
  fontSize: number,
  hex = INK_INDIGO,
  rotation = 0,
  alpha = 0.92
): void {
  const { colorCtx, dataCtx } = sc;
  colorCtx.save();
  colorCtx.translate(x, y);
  colorCtx.rotate(rotation);
  colorCtx.font = `italic 600 ${Math.round(fontSize)}px Georgia, "Times New Roman", serif`;
  colorCtx.textAlign = 'center';
  colorCtx.textBaseline = 'middle';
  const [r, g, b] = hexToRgb(hex);
  colorCtx.fillStyle = `rgba(${r},${g},${b},${alpha.toFixed(3)})`;
  colorCtx.fillText(text, 0, 0);
  colorCtx.restore();

  dataCtx.save();
  dataCtx.translate(x, y);
  dataCtx.rotate(rotation);
  dataCtx.font = `italic 600 ${Math.round(fontSize)}px Georgia, "Times New Roman", serif`;
  dataCtx.textAlign = 'center';
  dataCtx.textBaseline = 'middle';
  dataCtx.fillStyle = 'rgba(170, 75, 0, 0.72)';
  dataCtx.fillText(text, 0, 0);
  dataCtx.restore();
}

/**
 * Carves the central diegetic portal window cleanly into the BLUE channel of `dataCtx`
 * so the next historical world lives naturally inside this scene's focal object
 * (Moon, Ishtar Arch, Astrolabe, Rose Window, Telescope Lens, Compass Rose, etc.).
 * Radius 0.118..0.138 fits cleanly inside the projected bounds of the nested next layer (0.145).
 */
export function carveDiegeticPortal(
  sc: StorybookCanvas,
  rimColorHex: string,
  inkHex = INK_INDIGO,
  radiusNorm = 0.128
): void {
  const { size, dataCtx, rand } = sc;
  const cx = size * 0.5;
  const cy = size * 0.5;
  const rInner = size * (radiusNorm * 0.86);
  const rOuter = size * (radiusNorm * 1.04);

  // Subtle hand-drawn crayon & ink bezel hugging the diegetic portal frame
  const segs = 40;
  for (let i = 0; i < segs; i++) {
    const a0 = (i / segs) * Math.PI * 2;
    const a1 = ((i + 1.15) / segs) * Math.PI * 2;
    const rr = rOuter + size * 0.005;
    crayonLine(
      sc,
      cx + Math.cos(a0) * rr,
      cy + Math.sin(a0) * rr,
      cx + Math.cos(a1) * rr,
      cy + Math.sin(a1) * rr,
      size * 0.011,
      rimColorHex,
      0.86,
      0.52
    );
  }
  inkEllipse(sc, cx, cy, rOuter + size * 0.009, rOuter + size * 0.009, size * 0.0032, inkHex, 44, 0.92);
  inkEllipse(sc, cx, cy, rOuter - size * 0.002, rOuter - size * 0.002, size * 0.0022, inkHex, 44, 0.75);

  // Write smooth organic aperture into BLUE channel only (preserves R impasto & G oiliness)
  dataCtx.save();
  dataCtx.globalCompositeOperation = 'lighter';
  const maskGrad = dataCtx.createRadialGradient(cx, cy, rInner * 0.9, cx, cy, rOuter);
  maskGrad.addColorStop(0, 'rgb(0, 0, 255)');
  maskGrad.addColorStop(0.72, 'rgb(0, 0, 235)');
  maskGrad.addColorStop(1, 'rgb(0, 0, 0)');
  dataCtx.fillStyle = maskGrad;
  dataCtx.beginPath();
  dataCtx.arc(cx, cy, rOuter, 0, Math.PI * 2);
  dataCtx.fill();

  // Delicate organic hand-drawn edge feathering
  for (let i = 0; i < 28; i++) {
    const a = (i / 28) * Math.PI * 2;
    const bx = cx + Math.cos(a) * rInner * (0.96 + rand() * 0.08);
    const by = cy + Math.sin(a) * rInner * (0.96 + rand() * 0.08);
    const br = size * (0.008 + rand() * 0.006);
    const g2 = dataCtx.createRadialGradient(bx, by, 0, bx, by, br);
    g2.addColorStop(0, 'rgba(0,0,255,0.75)');
    g2.addColorStop(1, 'rgba(0,0,255,0)');
    dataCtx.fillStyle = g2;
    dataCtx.beginPath();
    dataCtx.arc(bx, by, br, 0, Math.PI * 2);
    dataCtx.fill();
  }
  dataCtx.restore();
}
