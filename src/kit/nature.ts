import { Pt, arc, blob, circle, ellipse, rect, scallop, smooth, spline, thicken } from '../engine/geom';
import { C, shade } from '../engine/palette';
import { Painter, Stop } from '../engine/painter';
import { Rng, TAU, lerp, rng } from '../engine/rng';

export const FULL: Pt[] = rect(-820, -820, 1640, 1640);

/** Whole-canvas sky from top to a given y, as a richly scumbled crayon-pastel gradient. */
export function sky(p: Painter, stops: Stop[], bottom = 820, o: { angle?: number; w?: number } = {}): void {
  p.bands(rect(-820, -820, 1640, bottom + 820), stops, { axis: 90, angle: o.angle ?? 3, w: o.w ?? 20, gap: 0.56, len: 360, under: 0.82, p: 0.88, vary: 0.045 });
}

/** Ridge line generator: a jagged or rolling horizon between x0 and x1. */
export function ridge(R: Rng, x0: number, x1: number, y: number, amp: number, n = 9, sharp = 0.3): Pt[] {
  const ctrl: Pt[] = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const peak = Math.sin(t * Math.PI * (1 + R() * 0.4)) * 0.4 + R() * 0.8;
    ctrl.push([lerp(x0, x1, t) + (i > 0 && i < n ? (R() - 0.5) * ((x1 - x0) / n) * 0.5 : 0), y - amp * peak]);
  }
  return sharp > 0.5 ? ctrl : spline(ctrl, 6);
}

/** Hand-drawn broken pen contour (inspired by dino-zoom): lifts the nib once or twice along long outlines. */
export function brokenContour(
  p: Painter,
  pts: Pt[],
  o: { ink?: string; w?: number; p?: number; gaps?: number; seed?: string | number } = {}
): void {
  const n = pts.length;
  if (n < 2) return;
  const gaps = o.gaps ?? (n >= 16 ? 2 : 1);
  if (n < 10 || gaps <= 0) {
    p.pen(pts, { ink: o.ink ?? 'line', w: o.w ?? 2.1, p: o.p ?? 0.76, dots: false });
    return;
  }
  const R = rng('contour', o.seed ?? '', Math.round(pts[0][0]), Math.round(pts[0][1]));
  const cuts: Array<[number, number]> = [];
  for (let g = 0; g < gaps; g++) {
    const t = (g + 0.35 + R() * 0.3) / gaps;
    const c = Math.floor(lerp(3, n - 4, t));
    const hw = Math.max(1, Math.min(2, Math.floor(n * 0.04)));
    cuts.push([Math.max(2, c - hw), Math.min(n - 2, c + hw)]);
  }
  cuts.sort((a, b) => a[0] - b[0]);
  let start = 0;
  for (const [a, b] of cuts) {
    if (a - start >= 2) p.pen(pts.slice(start, a), { ink: o.ink ?? 'line', w: o.w ?? 2.1, p: o.p ?? 0.76, dots: false });
    start = Math.max(start, b);
  }
  if (n - start >= 2) p.pen(pts.slice(start), { ink: o.ink ?? 'line', w: o.w ?? 2.1, p: o.p ?? 0.76, dots: false });
}

/** Land mass under a ridge line, filled down to `bottom` with organic broken ink ridge contour. */
export function land(
  p: Painter,
  line: Pt[],
  colors: string | Stop[],
  o: { bottom?: number; w?: number; angle?: number; outline?: boolean; p?: number; len?: number; ink?: string } = {}
): Pt[] {
  const bottom = o.bottom ?? 820;
  const shape: Pt[] = [...line, [line[line.length - 1][0], bottom], [line[0][0], bottom]];
  const stops = typeof colors === 'string' ? [{ t: 0, color: colors }] : colors;
  p.bands(shape, stops, { w: o.w ?? 18, angle: o.angle ?? 12, len: o.len ?? 140, p: o.p ?? 0.9 });
  if (o.outline !== false) brokenContour(p, line, { ink: o.ink ?? 'line', w: 2.15, p: 0.74, gaps: line.length > 20 ? 2 : 1 });
  return shape;
}

/** Puffy storybook cloud with warm sunlit crest and crayon-scumbled underside. */
export function cloud(p: Painter, x: number, y: number, w: number, h: number, o: { under?: string; body?: string; seed?: string; ink?: boolean } = {}): void {
  const R = rng('cloud', x, y, o.seed ?? '');
  const parts = 4 + Math.floor(R() * 2);
  const shapes: Pt[][] = [];
  for (let i = 0; i < parts; i++) {
    const t = parts === 1 ? 0.5 : i / (parts - 1);
    const cx = x - w / 2 + w * (0.14 + 0.72 * t);
    const rr = h * (0.42 + 0.42 * Math.sin(t * Math.PI)) * (0.84 + R() * 0.24);
    shapes.push(blob(cx, y - rr * 0.34, rr * 1.24, rr * 0.94, R, 0.1));
  }
  const base = blob(x, y + h * 0.09, w * 0.5, h * 0.28, R, 0.09, 26);
  const underC = o.under ?? C.peach;
  const bodyC = o.body ?? C.ivory;
  p.glaze(base, underC, 0.4);
  for (const s of shapes) p.fill(s, underC, { w: 10, p: 0.74, angle: 8, passes: 1, under: 0.46, edge: 3.4 });
  for (const s of shapes) {
    const top = s.map(([sx, sy]) => [sx - w * 0.015, sy - h * 0.11] as Pt);
    p.fill(top, bodyC, { w: 10, p: 0.88, angle: 12, under: 0.6, edge: 3.2 });
  }
  const crest = shapes[Math.floor(parts / 2)];
  const rim = crest.map(([sx, sy]) => [lerp(sx, x - w * 0.06, 0.38), lerp(sy, y - h * 0.62, 0.38)] as Pt);
  p.glaze(rim, shade(bodyC, 0.18), 0.38);
  // Loose sketchy crayon underside wisps
  p.wax([[x - w * 0.38, y + h * 0.08], [x + w * 0.36, y + h * 0.1]], shade(underC, -0.1), { w: Math.max(4, h * 0.12), p: 0.52, hand: 0.7, alpha: 0.68 });
  if (o.ink !== false) {
    p.pen(crest.slice(Math.floor(crest.length * 0.54), Math.floor(crest.length * 0.92)), { ink: 'light', w: 1.55, p: 0.44, dots: false });
  }
}

/** Long horizontal streak clouds like a crayon dragged sideways. */
export function streak(p: Painter, x: number, y: number, len: number, o: { color?: string; under?: string; n?: number; h?: number; p?: number } = {}): void {
  const R = rng('streak', x, y);
  const n = o.n ?? 5;
  const h = o.h ?? 8;
  for (let i = 0; i < n; i++) {
    const t = i / Math.max(1, n - 1);
    const l = len * (1 - Math.abs(t - 0.4) * 1.1) * (0.7 + R() * 0.5);
    const yy = y + (i - n / 2) * h;
    const xx = x + (R() - 0.5) * len * 0.3;
    if (o.under && i >= n / 2) p.wax([[xx - l / 2, yy + h * 0.5], [xx + l / 2, yy + h * 0.5]], o.under, { w: h * 1.2, p: 0.8 });
    p.wax([[xx - l / 2, yy], [xx + l / 2, yy + (R() - 0.5) * 3]], o.color ?? C.ivory, { w: h * 1.3, p: o.p ?? 0.95 });
  }
}

export function stars(p: Painter, region: { x0: number; y0: number; x1: number; y1: number }, n: number, seed = 'stars'): void {
  const R = rng(seed);
  for (let i = 0; i < n; i++) {
    const x = lerp(region.x0, region.x1, R());
    const y = lerp(region.y0, region.y1, R() * R());
    const s = 2 + R() * 4;
    if (R() < 0.18) {
      p.pen([[x - s * 2.5, y], [x + s * 2.5, y]], { ink: C.butter, w: 2, p: 0.9, dots: false, wobble: 0 });
      p.pen([[x, y - s * 2.5], [x, y + s * 2.5]], { ink: C.butter, w: 2, p: 0.9, dots: false, wobble: 0 });
      p.spot(x, y, s * 0.8, C.ivory);
    } else {
      p.spot(x, y, s * 0.6, R() < 0.5 ? C.ivory : C.butter, 1);
    }
  }
}

/** Water surface: horizontal crayon bands with light streaks and ink ripples. */
export function water(
  p: Painter,
  shape: Pt[],
  stops: Stop[],
  o: { glints?: string; ripples?: number; region?: { x0: number; x1: number; y0: number; y1: number }; seed?: string } = {}
): void {
  p.bands(shape, stops, { axis: 90, angle: 2, w: 12, len: 90, p: 0.9, under: 0.8 });
  const R = rng('water', o.seed ?? '');
  const reg = o.region;
  if (!reg) return;
  const n = o.ripples ?? 30;
  p.wind(0.3);
  for (let i = 0; i < n; i++) {
    const y = lerp(reg.y0, reg.y1, Math.pow(R(), 0.8));
    const depth = (y - reg.y0) / Math.max(1, reg.y1 - reg.y0);
    const x = lerp(reg.x0, reg.x1, R());
    const l = 20 + depth * 70 * (0.5 + R());
    p.wax([[x - l / 2, y], [x + l / 2, y]], o.glints ?? C.ivory, { w: 4 + depth * 4, p: 0.8, hand: 0.3 });
    if (R() < 0.35) p.pen([[x - l * 0.3, y + 6], [x + l * 0.4, y + 6]], { ink: 'light', w: 1.6, p: 0.6, dots: false });
  }
  p.wind(0);
}

/** Mirror-like streak reflection of a light source on water. */
export function glitter(p: Painter, x: number, y0: number, y1: number, width: number, colors: string[]): void {
  const R = rng('glitter', x, y0);
  for (let y = y0; y < y1; y += 9) {
    const t = (y - y0) / Math.max(1, y1 - y0);
    const w = width * (1 - t * 0.5) * (0.5 + R() * 0.7);
    const c = colors[Math.floor(R() * colors.length)];
    p.wax([[x - w / 2 + (R() - 0.5) * 20, y], [x + w / 2 + (R() - 0.5) * 20, y]], c, { w: 8, p: 0.95, hand: 0.2 });
  }
}

// ------------------------------------------------------------------ vegetation

export function grassTufts(p: Painter, region: { x0: number; x1: number; y0: number; y1: number }, n: number, colors: string[], seed = 'grass', h = 22): void {
  p.with({ wind: 0.55 }, () => {
    const R = rng(seed);
    for (let i = 0; i < n; i++) {
      const x = lerp(region.x0, region.x1, R());
      const y = lerp(region.y0, region.y1, R());
      const depth = (y - region.y0) / Math.max(1, region.y1 - region.y0);
      const hh = h * (0.5 + depth) * (0.6 + R() * 0.6);
      const c = colors[Math.floor(R() * colors.length)];
      const blades = 3 + Math.floor(R() * 3);
      for (let b = 0; b < blades; b++) {
        const dx = (b - blades / 2) * 3;
        const lean = (R() - 0.5) * hh * 0.7;
        p.wax([[x + dx, y], [x + dx + lean * 0.5, y - hh * 0.6], [x + dx + lean, y - hh]], c, { w: 3 + depth * 2, p: 0.95, hand: 0.4 });
      }
    }
  });
}

export function flowers(p: Painter, region: { x0: number; x1: number; y0: number; y1: number }, n: number, colors: string[], seed = 'flowers'): void {
  p.with({ wind: 0.4 }, () => {
    const R = rng(seed);
    for (let i = 0; i < n; i++) {
      const x = lerp(region.x0, region.x1, R());
      const y = lerp(region.y0, region.y1, R());
      const depth = (y - region.y0) / Math.max(1, region.y1 - region.y0);
      const r = 3 + depth * 6;
      p.wax([[x, y], [x + (R() - 0.5) * 4, y + r * 2.2]], C.leaf, { w: 2 + depth * 1.5, p: 0.9, hand: 0.3 });
      p.spot(x, y, r, colors[Math.floor(R() * colors.length)]);
      if (r > 6) p.spot(x, y, r * 0.35, C.marigold);
    }
  });
}

/** Palm tree with a curved trunk and drooping fronds. */
export function palm(p: Painter, x: number, y: number, h: number, lean = 0.15, seed = 'palm'): void {
  const R = rng(seed, x, y);
  p.glaze(ellipse(x + h * 0.04, y + 3, h * 0.2, h * 0.045, 20), C.cocoa, 0.18);
  const top: Pt = [x + lean * h, y - h];
  const trunk = spline([[x, y], [x + lean * h * 0.2, y - h * 0.4], [x + lean * h * 0.65, y - h * 0.75], top], 6);
  const widths = trunk.map((_, i) => lerp(h * 0.075, h * 0.045, i / (trunk.length - 1)));
  const shape = thicken(trunk, widths);
  p.fill(shape, C.umber, { w: 8, angle: 80, p: 0.95 });
  p.clip(shape, () => {
    p.wax(trunk.map(([tx, ty]) => [tx - h * 0.02, ty] as Pt), shade(C.umber, 0.18), { w: h * 0.035, p: 0.55, hand: 0.15 });
  });
  for (let i = 1; i < trunk.length - 1; i += 2) {
    const [tx, ty] = trunk[i];
    const ww = widths[i] * 0.55;
    p.pen([[tx - ww, ty - 3], [tx + ww, ty + 3]], { ink: 'sepia', w: 1.8, p: 0.7, dots: false });
  }
  p.outline(shape, { w: 2, p: 0.75 });
  p.wind(0.8);
  const fronds = 7 + Math.floor(R() * 3);
  for (let i = 0; i < fronds; i++) {
    const a = -Math.PI / 2 + (i / (fronds - 1) - 0.5) * Math.PI * 1.25 + (R() - 0.5) * 0.25;
    const len = h * (0.42 + R() * 0.18);
    const mid: Pt = [top[0] + Math.cos(a) * len * 0.55, top[1] + Math.sin(a) * len * 0.35 - len * 0.12];
    const end: Pt = [top[0] + Math.cos(a) * len, top[1] + Math.sin(a) * len * 0.5 + len * 0.28];
    const spine = spline([top, mid, end], 8);
    const leaf = thicken(spine, spine.map((_, k) => Math.sin((k / (spine.length - 1)) * Math.PI) * len * 0.22 + 2));
    p.fill(leaf, R() < 0.5 ? C.leaf : C.moss, { w: 7, angle: (a * 180) / Math.PI + 90, p: 0.95 });
    for (let k = 2; k < spine.length - 1; k += 1) {
      const [sx, sy] = spine[k];
      const s = Math.sin((k / (spine.length - 1)) * Math.PI) * len * 0.12;
      p.wax([[sx, sy], [sx + Math.cos(a + 1.2) * s, sy + Math.sin(a + 1.2) * s + s * 0.5]], C.pine, { w: 3, p: 0.9, hand: 0 });
      p.wax([[sx, sy], [sx + Math.cos(a - 1.2) * s, sy + Math.sin(a - 1.2) * s + s * 0.5]], C.grass, { w: 3, p: 0.9, hand: 0 });
    }
    p.pen(spine, { w: 1.8, p: 0.75, dots: false });
  }
  for (let i = 0; i < 4; i++) p.spot(top[0] + (R() - 0.5) * 18, top[1] + 8 + R() * 8, 7, C.bark);
  p.wind(0);
}

/** Round or oval leafy crown on a trunk (generic, apple, acacia, cypress, banyan). */
export function tree(
  p: Painter,
  x: number,
  y: number,
  h: number,
  o: { kind?: 'round' | 'acacia' | 'cypress' | 'apple' | 'oak' | 'pine'; colors?: string[]; trunk?: string; seed?: string; fruit?: string } = {}
): Pt[] {
  const R = rng('tree', x, y, o.seed ?? '');
  const kind = o.kind ?? 'round';
  const colors = o.colors ?? [C.leaf, C.moss, C.grass];
  const trunkC = o.trunk ?? C.bark;
  const tw = h * (kind === 'cypress' ? 0.05 : kind === 'pine' ? 0.06 : 0.08);
  const crownY = y - h * (kind === 'acacia' ? 0.82 : kind === 'cypress' ? 0.12 : 0.6);
  // the shadow falls away from the light of the drawing
  const sx = -p.lightDir[0];
  p.glaze(ellipse(x + sx * h * 0.12, y + 3, h * (kind === 'cypress' ? 0.16 : 0.28), h * 0.05, 20), C.indigo, 0.15);
  // no two trees grow straight up the same way: each leans a little its own way
  const lean = kind === 'cypress' || kind === 'pine' ? (R() - 0.5) * h * 0.03 : (R() - 0.5) * h * 0.14;
  const cx = x + lean;
  const trunk: Pt[] = [
    [x - tw, y],
    [cx - tw * 0.6, crownY + 10],
    [cx + tw * 0.6, crownY + 10],
    [x + tw, y],
  ];
  p.fill(trunk, trunkC, { w: 7, angle: 85, p: 0.95 });
  p.clip(trunk, () => {
    p.glaze(rect(Math.min(x, cx) + sx * tw * 0.05, crownY, tw * 1.6, y - crownY + 4), shade(trunkC, -0.22), 0.34);
    p.pen([[x - tw * 0.22, y - 4], [cx - tw * 0.15, crownY + 14]], { ink: 'sepia', w: 1.3, p: 0.45, dots: false });
  });
  p.outline(trunk, { w: 2, p: 0.7 });
  // an acacia forks into two to four limbs of its own lengths, each holding up a pad
  const tips: Pt[] = [];
  if (kind === 'acacia') {
    const n = 2 + Math.floor(R() * 3);
    for (let i = 0; i < n; i++) {
      const s = i % 2 ? 1 : -1;
      const spread = h * (0.12 + R() * 0.2);
      const from: Pt = [lerp(x, cx, 0.7), crownY + h * (0.14 + R() * 0.14)];
      const to: Pt = [cx + s * spread, crownY - h * (R() * 0.06)];
      const br = spline([from, [lerp(from[0], to[0], 0.45) + (R() - 0.5) * h * 0.04, lerp(from[1], to[1], 0.6)], to], 6);
      const sh = thicken(br, br.map((_, j) => lerp(tw * 1.1, tw * 0.35, j / (br.length - 1))));
      p.fill(sh, trunkC, { w: 6, p: 0.95 });
      p.outline(sh, { w: 1.8, p: 0.7 });
      tips.push(to);
    }
  }
  let crowns: Pt[][] = [];
  if (kind === 'acacia') {
    const wide = 0.38 + R() * 0.2;
    crowns = [scallop(cx + (R() - 0.5) * h * 0.08, crownY - h * 0.05, h * wide, h * (0.08 + R() * 0.05), 8 + Math.floor(R() * 3), R, 0.25)];
    for (const [tx, ty] of tips) crowns.push(scallop(tx, ty - h * 0.05, h * (0.13 + R() * 0.1), h * (0.05 + R() * 0.03), 6, R, 0.28));
  } else if (kind === 'cypress') {
    const sh: Pt[] = [];
    for (let i = 0; i <= 24; i++) {
      const t = i / 24;
      const a = t * TAU;
      const rr = h * 0.14 * Math.sin(Math.min(1, (Math.sin(a / 2) * 1.05)) * Math.PI * 0.5);
      sh.push([cx + Math.cos(a - Math.PI / 2) * rr * (1 + (R() - 0.5) * 0.15), crownY - h * 0.44 - Math.sin(a - Math.PI / 2) * h * 0.46]);
    }
    crowns = [smooth(sh, true, 1)];
  } else if (kind === 'pine') {
    for (let i = 0; i < 4; i++) {
      const ty = crownY + h * 0.1 - i * h * 0.2;
      const ww = h * (0.3 - i * 0.06);
      crowns.push([
        [cx - ww, ty + h * 0.05],
        [cx, ty - h * 0.25],
        [cx + ww, ty + h * 0.05],
      ]);
    }
  } else {
    const rx = h * (kind === 'oak' ? 0.42 : 0.34);
    const ry = h * (kind === 'oak' ? 0.32 : 0.34);
    crowns = [scallop(cx, crownY - ry * 0.3, rx, ry, 9, R, 0.2)];
    for (let i = 0; i < 3; i++) {
      crowns.push(scallop(cx + (R() - 0.5) * rx, crownY - ry * 0.3 + (R() - 0.6) * ry, rx * 0.45, ry * 0.4, 6, R, 0.25));
    }
  }
  p.wind(kind === 'cypress' ? 0.25 : 0.4);
  crowns.forEach((c, i) => {
    p.fill(c, colors[i % colors.length], { w: 12, angle: 30 + R() * 50, p: 0.95, cross: true });
  });
  // Cool shadow on the side away from the light, pen hatching in it, and a warm lit side
  const main = crowns[0];
  const [lx, ly] = p.lightDir;
  p.clip(main, () => {
    const shaded = main.map(([qx, qy]) => [qx - lx * h * 0.12, qy - ly * h * 0.18] as Pt);
    p.glaze(shaded, shade(colors[0], -0.32), 0.28);
    p.glaze(shaded, C.indigo, 0.1);
    if (h >= 120) {
      p.hatch(shaded, { angle: 56, gap: Math.max(8, h * 0.055), ink: shade(colors[0], -0.48), w: 1.15, p: 0.34, len: Math.max(18, h * 0.12) });
    }
    const lit = main.map(([qx, qy]) => [lerp(qx, cx + lx * h * 0.2, 0.42), lerp(qy, crownY - h * 0.1 + ly * h * 0.22, 0.42)] as Pt);
    p.fill(lit, shade(colors[1 % colors.length], 0.24), { w: 9, p: 0.62, passes: 1, under: 0 });
    p.glaze(lit, C.butter, 0.14);
  });
  p.outline(main, { w: 2.0, p: 0.76 });
  if (kind === 'apple' || o.fruit) {
    for (let i = 0; i < 14; i++) {
      const a = R() * TAU;
      const d = Math.sqrt(R()) * 0.8;
      const fx = cx + Math.cos(a) * h * 0.3 * d;
      const fy = crownY - h * 0.1 + Math.sin(a) * h * 0.28 * d;
      p.spot(fx, fy, h * 0.025, o.fruit ?? C.red);
      p.dot(fx - h * 0.006, fy - h * 0.008, 1.5, 'white', 0.8);
    }
  }
  p.wind(0);
  return main;
}

/** Reeds / papyrus clump. */
export function reeds(p: Painter, x: number, y: number, h: number, n: number, o: { papyrus?: boolean; seed?: string; colors?: string[] } = {}): void {
  p.with({ wind: 0.75 }, () => {
    const R = rng('reeds', x, y, o.seed ?? '');
    const colors = o.colors ?? [C.moss, C.leaf, C.olive, C.grass];
    for (let i = 0; i < n; i++) {
      const bx = x + (R() - 0.5) * h * 0.6;
      const hh = h * (0.6 + R() * 0.5);
      const lean = (R() - 0.5) * hh * 0.25;
      const top: Pt = [bx + lean, y - hh];
      const c = colors[Math.floor(R() * colors.length)];
      p.wax([[bx, y], [bx + lean * 0.4, y - hh * 0.5], top], c, { w: 4, p: 0.95, hand: 0.3 });
      if (o.papyrus) {
        for (let k = 0; k < 9; k++) {
          const a = -Math.PI / 2 + (k / 8 - 0.5) * 2.2;
          p.wax([top, [top[0] + Math.cos(a) * hh * 0.14, top[1] + Math.sin(a) * hh * 0.12]], C.grass, { w: 2.5, p: 0.95, hand: 0 });
        }
      } else if (R() < 0.5) {
        p.wax([[top[0], top[1] + 4], [top[0], top[1] + hh * 0.12]], C.umber, { w: 7, p: 1, hand: 0 });
      }
      if (R() < 0.3) p.pen([[bx, y], top], { w: 1.5, p: 0.6, dots: false });
    }
  });
}

export function bush(p: Painter, x: number, y: number, w: number, h: number, colors: string[] = [C.moss, C.leaf], seed = 'bush', berries?: string): void {
  p.with({ wind: 0.22 }, () => {
    const R = rng('bush', x, y, seed);
    p.glaze(ellipse(x + w * 0.04, y + 2, w * 0.48, Math.max(4, h * 0.12), 14), C.indigo, 0.16);
    const sh = scallop(x, y - h * 0.45, w / 2, h / 2, 7, R, 0.22).map(([a, b]) => [a, Math.min(b, y)] as Pt);
    p.fill(sh, colors[0], { w: 10, angle: 40, p: 0.95, cross: true });
    p.clip(sh, () => {
      const underSh = sh.map(([a, b]) => [a + w * 0.06, b + h * 0.22] as Pt);
      p.glaze(underSh, shade(colors[0], -0.32), 0.28);
      if (w >= 70) p.hatch(underSh, { angle: 54, gap: Math.max(7, w * 0.08), ink: shade(colors[0], -0.45), w: 1.05, p: 0.3 });
    });
    const top = scallop(x - w * 0.08, y - h * 0.62, w * 0.32, h * 0.26, 5, R, 0.3);
    p.fill(top, colors[1] ?? colors[0], { w: 8, p: 0.9, passes: 1 });
    p.glaze(top, C.butter, 0.12);
    p.outline(sh, { w: 1.9, p: 0.74 });
    if (berries) for (let i = 0; i < 8; i++) p.spot(x + (R() - 0.5) * w * 0.7, y - h * (0.2 + R() * 0.6), 4, berries);
  });
}

export function fern(p: Painter, x: number, y: number, h: number, dir: number, color: string = C.leaf, seed = 'fern'): void {
  p.with({ wind: 0.6 }, () => {
    const R = rng('fern', x, y, seed);
    const spine = spline([[x, y], [x + dir * h * 0.25, y - h * 0.6], [x + dir * h * 0.6, y - h * 0.85]], 10);
    p.wax(spine, C.moss, { w: 3, p: 1, hand: 0.2 });
    for (let i = 1; i < spine.length - 1; i++) {
      const t = i / spine.length;
      const l = h * 0.22 * (1 - t) + 4;
      const [sx, sy] = spine[i];
      for (const s of [-1, 1]) {
        const a = Math.atan2(spine[i + 1][1] - sy, spine[i + 1][0] - sx) + s * 1.1;
        p.wax([[sx, sy], [sx + Math.cos(a) * l, sy + Math.sin(a) * l]], R() < 0.5 ? color : shade(color, 0.15), { w: 4, p: 0.95, hand: 0 });
      }
    }
  });
}

export function birds(p: Painter, x: number, y: number, n: number, spread: number, seed = 'birds'): void {
  const R = rng(seed, x, y);
  for (let i = 0; i < n; i++) {
    const bx = x + (R() - 0.5) * spread;
    const by = y + (R() - 0.5) * spread * 0.35;
    const s = 6 + R() * 8;
    p.pen(
      [
        [bx - s, by - s * 0.3],
        [bx - s * 0.4, by - s * 0.5],
        [bx, by],
        [bx + s * 0.4, by - s * 0.5],
        [bx + s, by - s * 0.3],
      ],
      { ink: 'dark', w: 2, p: 0.8, dots: false, wobble: 0, smooth: 1 }
    );
  }
}

/** Pebbles / stones scattered on the ground. */
export function pebbles(p: Painter, region: { x0: number; x1: number; y0: number; y1: number }, n: number, colors: string[], seed = 'pebbles'): void {
  const R = rng(seed);
  for (let i = 0; i < n; i++) {
    const x = lerp(region.x0, region.x1, R());
    const y = lerp(region.y0, region.y1, R());
    const depth = (y - region.y0) / Math.max(1, region.y1 - region.y0);
    const s = 4 + depth * 10 * (0.5 + R());
    const sh = blob(x, y, s * 1.3, s * 0.8, R, 0.15, 14);
    p.fill(sh, colors[Math.floor(R() * colors.length)], { w: 5, p: 0.9, passes: 1 });
    if (s > 8) p.outline(sh, { ink: 'sepia', w: 1.5, p: 0.6 });
  }
}

/** Moon or sun disc with crater/cheek shading. */
export function disc(p: Painter, x: number, y: number, r: number, color: string, shadeColor: string, o: { craters?: boolean } = {}): void {
  const d = circle(x, y, r, 48);
  p.fill(d, color, { w: 12, angle: 28, p: 0.96, under: 0.92 });
  p.clip(d, () => {
    // soft crescent limb shading stays cleanly inside the disc (no fried-egg overhang)
    p.glaze(ellipse(x + r * 0.36, y + r * 0.26, r * 0.92, r * 0.92, 36), shadeColor, 0.36);
    p.glaze(ellipse(x - r * 0.28, y - r * 0.26, r * 0.56, r * 0.5, 28), shade(color, 0.16), 0.32);
    if (o.craters) {
      const R = rng('craters', x, y);
      for (let i = 0; i < 6; i++) {
        const a = R() * TAU;
        const dd = (0.16 + R() * 0.52) * r;
        const cx = x + Math.cos(a) * dd;
        const cy = y + Math.sin(a) * dd;
        const crx = r * (0.08 + R() * 0.09);
        const cry = crx * (0.76 + R() * 0.2);
        p.fill(blob(cx, cy, crx, cry, R, 0.18, 16), shadeColor, { w: 5, p: 0.52, passes: 1, under: 0.2 });
        p.pen(arc(cx, cy, crx * 0.9, cry * 0.9, Math.PI * 0.85, Math.PI * 1.9, 10), { ink: 'sepia', w: 1.2, p: 0.35, dots: false });
      }
    }
  });
  p.outline(d, { w: 2.1, p: 0.72 });
}

export function arcLine(cx: number, cy: number, r: number, a0: number, a1: number): Pt[] {
  return arc(cx, cy, r, r, a0, a1, 30);
}
