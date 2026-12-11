/** Architecture and interiors: walls, floors, columns, arches, roofs, windows, furniture. */
import { Pt, arc, ellipse, rect, rotate, smooth } from '../engine/geom';
import { C, shade } from '../engine/palette';
import { Painter } from '../engine/painter';
import { clamp, lerp, rng } from '../engine/rng';

/** Brick or block wall: crayon fill plus ballpoint mortar lines. */
export function bricks(
  p: Painter,
  shape: Pt[],
  color: string,
  o: { bw?: number; bh?: number; ink?: string; p?: number; tint?: string[]; seed?: string } = {}
): void {
  const bw = o.bw ?? 60;
  const bh = o.bh ?? 26;
  p.fill(shape, color, { w: 16, angle: 10, p: 0.95, cross: true, seed: o.seed });
  const R = rng('bricks', o.seed ?? '', shape[0][0], shape[0][1]);
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  for (const [x, y] of shape) {
    x0 = Math.min(x0, x);
    y0 = Math.min(y0, y);
    x1 = Math.max(x1, x);
    y1 = Math.max(y1, y);
  }
  p.clip(shape, () => {
    if (o.tint) {
      for (let y = y0; y < y1; y += bh) {
        const off = (Math.floor((y - y0) / bh) % 2) * bw * 0.5;
        for (let x = x0 - off; x < x1; x += bw) {
          if (R() < 0.22) p.fill(rect(x + 3, y + 3, bw - 6, bh - 6), o.tint[Math.floor(R() * o.tint.length)], { w: 6, p: 0.7, passes: 1, under: 0.3 });
        }
      }
    }
    for (let y = y0; y < y1; y += bh) {
      p.pen([[x0, y], [x1, y]], { ink: o.ink ?? 'sepia', w: 1.5, p: o.p ?? 0.45, dots: false, wobble: 0.6 });
      const off = (Math.floor((y - y0) / bh) % 2) * bw * 0.5;
      for (let x = x0 - off; x < x1; x += bw) {
        p.pen([[x, y], [x, y + bh]], { ink: o.ink ?? 'sepia', w: 1.4, p: (o.p ?? 0.45) * 0.9, dots: false, wobble: 0.3 });
      }
    }
  });
}

/** Floor in perspective: planks or tiles converging to a vanishing point. */
export function floor(
  p: Painter,
  y0: number,
  y1: number,
  color: string,
  o: { kind?: 'planks' | 'tiles'; second?: string; vx?: number; lines?: number; ink?: string } = {}
): void {
  const shape = rect(-820, y0, 1640, y1 - y0);
  p.fill(shape, color, { w: 18, angle: 4, p: 0.95, len: 160 });
  const vx = o.vx ?? 0;
  const n = o.lines ?? 18;
  p.clip(shape, () => {
    for (let i = -n; i <= n; i++) {
      const xb = vx + i * 140;
      p.pen([[lerp(vx, xb, 0.12), y0], [xb * 1.6 - vx * 0.6, y1 + 40]], { ink: o.ink ?? 'sepia', w: 1.6, p: 0.45, dots: false });
    }
    if (o.kind === 'tiles') {
      let y = y0;
      let step = 14;
      let row = 0;
      while (y < y1) {
        p.pen([[-820, y], [820, y]], { ink: o.ink ?? 'sepia', w: 1.5, p: 0.45, dots: false });
        if (o.second && row % 2 === 0) {
          for (let i = -n; i <= n; i += 2) {
            const xa = lerp(lerp(vx, vx + i * 140, 0.12), (vx + i * 140) * 1.6 - vx * 0.6, (y - y0) / (y1 + 40 - y0));
            const xb = lerp(lerp(vx, vx + (i + 1) * 140, 0.12), (vx + (i + 1) * 140) * 1.6 - vx * 0.6, (y - y0) / (y1 + 40 - y0));
            p.glaze([[xa, y], [xb, y], [xb + (xb - vx) * (step / Math.max(1, y - y0 + 40)), y + step], [xa + (xa - vx) * (step / Math.max(1, y - y0 + 40)), y + step]], o.second, 0.5);
          }
        }
        y += step;
        step *= 1.35;
        row++;
      }
    }
  });
}

/** Greek column with fluting, a capital and a base. */
export function column(p: Painter, x: number, yBase: number, h: number, w: number, color: string = C.ivory, order: 'doric' | 'ionic' = 'ionic'): void {
  p.glaze(ellipse(x + w * 0.08, yBase + 2, w * 0.78, Math.max(6, w * 0.16), 20), C.indigo, 0.18);
  const shaft: Pt[] = [
    [x - w * 0.5, yBase - h * 0.06],
    [x - w * 0.44, yBase - h * 0.9],
    [x + w * 0.44, yBase - h * 0.9],
    [x + w * 0.5, yBase - h * 0.06],
  ];
  const lSign = p.lightDir[0] <= 0 ? -1 : 1;
  p.fill(shaft, color, { w: 10, angle: 88, p: 1, lit: 0.52 });
  p.clip(shaft, () => {
    p.glaze(rect(lSign < 0 ? x - w * 0.5 : x + w * 0.18, yBase - h * 0.9, w * 0.32, h * 0.85), shade(color, 0.2), 0.38);
    const shBand: Pt[] = lSign < 0
      ? [
          [x + w * 0.14, yBase - h * 0.06],
          [x + w * 0.13, yBase - h * 0.9],
          [x + w * 0.44, yBase - h * 0.9],
          [x + w * 0.5, yBase - h * 0.06],
        ]
      : [
          [x - w * 0.5, yBase - h * 0.06],
          [x - w * 0.44, yBase - h * 0.9],
          [x - w * 0.13, yBase - h * 0.9],
          [x - w * 0.14, yBase - h * 0.06],
        ];
    p.fill(shBand, shade(color, -0.18), { w: 8, angle: 88, p: 0.82, passes: 1, under: 0.32 });
    p.glaze(shBand, C.indigo, 0.11);
    if (w >= 26) p.hatch(shBand, { angle: lSign < 0 ? 58 : 122, gap: Math.max(7, w * 0.22), ink: shade(color, -0.42), w: 1.05, p: 0.28, len: 24 });
  });
  for (let i = 1; i < 5; i++) {
    const t = i / 5 - 0.5;
    p.pen([[x + t * w * 0.95, yBase - h * 0.08], [x + t * w * 0.85, yBase - h * 0.88]], { ink: 'light', w: 1.5, p: 0.55, dots: false });
  }
  const base = rect(x - w * 0.62, yBase - h * 0.07, w * 1.24, h * 0.07);
  const cap = rect(x - w * 0.7, yBase - h, w * 1.4, h * 0.06);
  p.fill(base, color, { w: 6, p: 1 });
  p.fill(cap, color, { w: 6, p: 1 });
  if (order === 'ionic') {
    for (const s of [-1, 1]) {
      const v = ellipse(x + s * w * 0.55, yBase - h * 0.92, w * 0.16, w * 0.16, 16);
      p.fill(v, color, { w: 4, p: 1, passes: 1 });
      p.pen(arc(x + s * w * 0.55, yBase - h * 0.92, w * 0.1, w * 0.1, 0, Math.PI * 1.6, 12), { w: 1.6, p: 0.7, dots: false });
      p.outline(v, { w: 1.8, p: 0.8 });
    }
  }
  p.outline(shaft, { w: 2, p: 0.8 });
  p.outline(base, { w: 2, p: 0.8 });
  p.outline(cap, { w: 2, p: 0.8 });
}

/** Arched opening shape: round, pointed (gothic/islamic) or horseshoe. */
export function archShape(x: number, y: number, w: number, h: number, kind: 'round' | 'pointed' | 'horseshoe' | 'flat' = 'round'): Pt[] {
  const r = w / 2;
  const spring = y - h + r;
  if (kind === 'flat') return rect(x - r, y - h, w, h);
  if (kind === 'round') return [[x - r, y], ...arc(x, spring, r, r, Math.PI, Math.PI * 2, 20), [x + r, y]];
  if (kind === 'horseshoe') {
    const rr = r * 1.12;
    return [[x - r, y], [x - r, spring + r * 0.35], ...arc(x, spring, rr, rr * 1.05, Math.PI * 0.82, Math.PI * 2.18, 24), [x + r, spring + r * 0.35], [x + r, y]];
  }
  // pointed: two arcs meeting at the top
  const left = arc(x + r * 0.5, spring, r * 1.5, r * 1.5, Math.PI, Math.PI * 1.33, 12);
  const right = arc(x - r * 0.5, spring, r * 1.5, r * 1.5, Math.PI * 1.67, Math.PI * 2, 12);
  return [[x - r, y], ...left, ...right, [x + r, y]];
}

/** A window or doorway with a frame and something seen through it. */
export function opening(
  p: Painter,
  x: number,
  y: number,
  w: number,
  h: number,
  o: { kind?: 'round' | 'pointed' | 'horseshoe' | 'flat'; frame?: string; view?: (shape: Pt[]) => void; panes?: boolean; sill?: boolean; frameW?: number } = {}
): Pt[] {
  const shape = archShape(x, y, w, h, o.kind ?? 'round');
  const fw = o.frameW ?? Math.max(10, w * 0.12);
  const outer = archShape(x, y + fw * 0.3, w + fw * 2, h + fw * 1.3, o.kind ?? 'round');
  p.fill(outer, o.frame ?? C.ivory, { w: 8, p: 1, angle: 70 });
  p.outline(outer, { w: 2, p: 0.8 });
  if (o.view) {
    p.clip(shape, () => o.view!(shape));
  } else {
    p.fill(shape, C.sky, { w: 10, p: 1 });
  }
  if (o.panes) {
    p.wax([[x, y], [x, y - h]], o.frame ?? C.ivory, { w: Math.max(5, w * 0.04), p: 1, hand: 0 });
    for (let i = 1; i < 3; i++) p.wax([[x - w / 2, y - (h * i) / 3], [x + w / 2, y - (h * i) / 3]], o.frame ?? C.ivory, { w: Math.max(5, w * 0.04), p: 1, hand: 0 });
  }
  p.outline(shape, { w: 2.2, p: 0.85 });
  if (o.sill) {
    const s = rect(x - w / 2 - fw * 1.3, y, w + fw * 2.6, fw * 0.8);
    p.fill(s, shade(o.frame ?? C.ivory, -0.1), { w: 6, p: 1, passes: 1 });
    p.outline(s, { w: 2, p: 0.8 });
  }
  return shape;
}

/**
 * A shadow cast on the ground, away from the drawing's light: a dark core where the
 * thing touches the floor, a cool glaze that trails off on the far side, and a few
 * pen hatches in the trail.
 */
export function groundShadow(p: Painter, x: number, y: number, rx: number, ry: number): void {
  const [lx] = p.lightDir;
  // the light's sideways lean throws the shadow the other way, and longer the lower it is
  const lean = -lx;
  const trail = rx * (1 + 0.45 * Math.abs(lean));
  const cx = x + lean * rx * 0.32;
  p.glaze(ellipse(cx, y + ry * 0.08, trail, ry * 0.95, 24), C.indigo, 0.13);
  p.glaze(ellipse(x + lean * rx * 0.08, y, rx * 0.72, ry * 0.55, 20), C.indigo, 0.12);
  if (rx > 44) {
    const hx = x + lean * rx * 0.5;
    p.hatch(ellipse(hx, y + ry * 0.12, trail * 0.55, ry * 0.55, 20), { angle: lean >= 0 ? 62 : 118, gap: clamp(rx * 0.06, 4, 9), ink: 'dark', w: 1.1, p: 0.26 });
  }
}

/** Wood grain: long faint lines along a board, waving round the odd knot. */
export function woodGrain(p: Painter, box: Pt[], color: string, o: { vertical?: boolean; n?: number; seed?: string | number } = {}): void {
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  for (const [x, y] of box) {
    x0 = Math.min(x0, x);
    y0 = Math.min(y0, y);
    x1 = Math.max(x1, x);
    y1 = Math.max(y1, y);
  }
  const R = rng('grain', o.seed ?? '', x0, y0);
  const vert = o.vertical ?? y1 - y0 > x1 - x0;
  const across = vert ? x1 - x0 : y1 - y0;
  const along = vert ? y1 - y0 : x1 - x0;
  const n = o.n ?? clamp(Math.round(across / 7), 1, 7);
  const ink = shade(color, -0.32);
  p.clip(box, () => {
    for (let i = 0; i < n; i++) {
      const c = (i + 0.3 + R() * 0.4) / n;
      const amp = across * (0.04 + R() * 0.05);
      const ph = R() * 6;
      const k = 6 + R() * 5;
      const pts: Pt[] = [];
      const steps = clamp(Math.round(along / 14), 4, 28);
      for (let j = 0; j <= steps; j++) {
        const t = j / steps;
        const u = c * across + amp * Math.sin(t * k + ph);
        pts.push(vert ? [x0 + u, y0 + t * along] : [x0 + t * along, y0 + u]);
      }
      p.pen(pts, { ink, w: 1.1, p: 0.3 + R() * 0.12, dots: false, wobble: 0.3 });
    }
    if (along > 90 && R() < 0.7) {
      const t = 0.2 + R() * 0.6;
      const c = 0.3 + R() * 0.4;
      const kx = vert ? x0 + c * across : x0 + t * along;
      const ky = vert ? y0 + t * along : y0 + c * across;
      const r = Math.max(2.5, across * 0.06);
      p.pen(ellipse(kx, ky, vert ? r : r * 2.2, vert ? r * 2.2 : r, 12), { ink, w: 1.1, p: 0.4, closed: true, dots: false });
    }
  });
}

/** A turned leg (vase, beads, a foot) between two heights, as a closed outline. */
export function turnedLeg(x: number, yTop: number, yBot: number, hw: number): Pt[] {
  // height fraction, half-width multiplier: block, bead, vase, neck, bead, foot
  const prof: Array<[number, number]> = [
    [0, 1], [0.2, 1], [0.215, 0.62], [0.25, 1.12], [0.285, 0.62],
    [0.36, 0.9], [0.52, 1.22], [0.68, 0.66], [0.82, 0.74], [0.86, 1.06], [0.9, 0.7], [1, 0.9],
  ];
  const h = yBot - yTop;
  const left = prof.map(([t, m]) => [x - hw * m, yTop + t * h] as Pt);
  const right = prof.map(([t, m]) => [x + hw * m, yTop + t * h] as Pt).reverse();
  return [...left, ...right];
}

/**
 * A house: wall in light and shade, a roof of tile courses, windows with lintels
 * and sills (some shuttered), a planked door on a step, timber framing with braces.
 */
export function house(
  p: Painter,
  x: number,
  y: number,
  w: number,
  h: number,
  o: { wall?: string; roof?: string; roofKind?: 'gable' | 'flat' | 'step' | 'hip'; windows?: number; floors?: number; door?: boolean; timber?: boolean; seed?: string; glow?: boolean } = {}
): void {
  const R = rng('house', o.seed ?? '', Math.round(x), Math.round(y));
  const big = w >= 70;
  const wall = rect(x - w / 2, y - h, w, h);
  const wallC = o.wall ?? C.cream;
  groundShadow(p, x + w * 0.04, y + 3, w * 0.56, Math.max(5, w * 0.06));
  const lSign = p.lightDir[0] <= 0 ? -1 : 1;
  p.fill(wall, wallC, { w: 10, angle: 75, p: 0.95, lit: 0.4 });
  // Shaded far wall + sunlit key edge + deep eave shadow with diagonal ink hatching
  const wallSh = rect(lSign < 0 ? x + w * 0.18 : x - w / 2, y - h, w * 0.32, h);
  p.fill(wallSh, shade(wallC, -0.13), { w: 8, p: 0.65, passes: 1, under: 0.24 });
  p.glaze(rect(lSign < 0 ? x - w / 2 : x + w * 0.32, y - h, w * 0.18, h), C.ivory, 0.16);
  const eave = rect(x - w / 2, y - h, w, Math.max(8, h * 0.095));
  p.glaze(eave, C.indigo, 0.2);
  if (big) p.hatch(eave, { angle: 55, gap: 7.5, ink: 'dark', w: 1.0, p: 0.26 });
  // a plinth of darker stone
  p.fill(rect(x - w / 2, y - Math.max(5, h * 0.06), w, Math.max(5, h * 0.06)), shade(wallC, -0.2), { w: 5, p: 0.85, passes: 1 });
  const roofC = o.roof ?? C.brick;
  const kind = o.roofKind ?? 'gable';
  let roof: Pt[] = [];
  if (kind === 'gable') {
    roof = [[x - w / 2 - w * 0.06, y - h], [x, y - h - w * 0.55], [x + w / 2 + w * 0.06, y - h]];
  } else if (kind === 'hip') {
    roof = [[x - w / 2 - w * 0.08, y - h], [x - w * 0.25, y - h - w * 0.35], [x + w * 0.25, y - h - w * 0.35], [x + w / 2 + w * 0.08, y - h]];
  } else if (kind === 'step') {
    const sh: Pt[] = [[x - w / 2, y - h]];
    const steps = 4;
    for (let i = 0; i < steps; i++) {
      const t0 = i / steps;
      const yy = y - h - (i + 1) * w * 0.14;
      sh.push([x - w / 2 + t0 * w * 0.4, y - h - i * w * 0.14], [x - w / 2 + t0 * w * 0.4, yy]);
    }
    for (let i = steps - 1; i >= 0; i--) {
      const t0 = i / steps;
      const yy = y - h - (i + 1) * w * 0.14;
      sh.push([x + w / 2 - t0 * w * 0.4, yy], [x + w / 2 - t0 * w * 0.4, y - h - i * w * 0.14]);
    }
    sh.push([x + w / 2, y - h]);
    roof = sh;
  } else {
    roof = rect(x - w / 2 - 6, y - h - 12, w + 12, 12);
  }
  // a chimney behind the roof on some pitched houses
  if ((kind === 'gable' || kind === 'hip') && R() < (big ? 0.55 : 0.3)) {
    const cx = x + (R() < 0.5 ? -1 : 1) * w * (0.18 + R() * 0.08);
    const ch = rect(cx - w * 0.05, y - h - w * 0.5, w * 0.1, w * 0.36);
    p.fill(ch, shade(roofC, -0.12), { w: 4, p: 1, passes: 1 });
    p.fill(rect(cx - w * 0.065, y - h - w * 0.52, w * 0.13, w * 0.04), shade(roofC, -0.28), { w: 3, p: 1, passes: 1 });
    p.outline(ch, { w: 1.6, p: 0.75 });
  }
  if (kind === 'step') {
    p.fill(roof, wallC, { w: 8, angle: 75, p: 0.95 });
    // the coping on each step (only near enough to see it)
    if (big) for (let i = 1; i < roof.length - 2; i += 2) {
      const a = roof[i + 1];
      const b = roof[i + 2];
      if (a && b && Math.abs(a[1] - b[1]) < 0.5) p.wax([a, b], shade(wallC, -0.22), { w: Math.max(3, w * 0.035), p: 1, hand: 0 });
    }
    if (big || w > 50) {
      const gw = rect(x - w * 0.05, y - h - w * 0.36, w * 0.1, w * 0.14);
      p.fill(gw, o.glow ? C.butter : C.indigo, { w: 3, p: 1, passes: 1 });
      p.outline(gw, { w: 1.3, p: 0.7 });
    }
    p.outline(roof, { w: 2, p: 0.8 });
  } else {
    p.fill(roof, roofC, { w: 9, angle: 30, p: 1, cross: true, lit: 0.38 });
    if (kind === 'gable' || kind === 'hip') {
      // shade on the slope away from the light, then courses of tiles parallel to the eaves
      const apexX = kind === 'gable' ? x : lSign < 0 ? x + w * 0.25 : x - w * 0.25;
      p.clip(roof, () => {
        p.glaze(
          lSign < 0
            ? [[apexX, y - h - w * 0.6], [x + w * 0.7, y - h - w * 0.6], [x + w * 0.7, y - h + 2], [apexX + w * 0.02, y - h + 2]]
            : [[x - w * 0.7, y - h - w * 0.6], [apexX, y - h - w * 0.6], [apexX - w * 0.02, y - h + 2], [x - w * 0.7, y - h + 2]],
          C.indigo,
          0.14
        );
        const rows = clamp(Math.round((w * 0.5) / (big ? 11 : 9)), 3, 9);
        const sc = big ? 13 : 10;
        for (let r = 1; r <= rows; r++) {
          const yy = y - h - (r * w * 0.55) / (rows + 1);
          const xa = x - w / 2 - w * 0.06;
          const xb = x + w / 2 + w * 0.06;
          if (big) {
            // a row of scallops: the lower edges of the tiles
            const pts: Pt[] = [];
            const off = (r % 2) * sc * 0.5;
            for (let xx = xa - off; xx <= xb + sc; xx += sc) {
              pts.push([xx, yy - 1.5], [xx + sc * 0.25, yy + 2.2], [xx + sc * 0.75, yy + 2.2]);
            }
            p.pen(pts, { ink: shade(roofC, -0.5), w: 1.3, p: 0.68, dots: false, wobble: 0.3 });
          } else {
            // far away a course is one broken line
            p.pen([[xa, yy], [xb, yy]], { ink: shade(roofC, -0.45), w: 1.2, p: 0.45, dots: false });
          }
        }
      });
      // the bargeboards
      if (big) p.wax([roof[0], roof[1]], shade(roofC, -0.25), { w: Math.max(3, w * 0.03), p: 1, hand: 0.2 });
      if (big) p.wax([roof[roof.length - 2], roof[roof.length - 1]], shade(roofC, -0.25), { w: Math.max(3, w * 0.03), p: 1, hand: 0.2 });
    }
    p.outline(roof, { w: 2, p: 0.8 });
  }
  if (o.timber) {
    const tc = C.cocoa;
    const tw = Math.max(3, w * 0.025);
    p.pen([[x - w / 2, y - h * 0.5], [x + w / 2, y - h * 0.5]], { ink: tc, w: tw, p: 0.85, dots: false });
    for (let i = 0; i <= 4; i++) p.pen([[x - w / 2 + (i * w) / 4, y - h], [x - w / 2 + (i * w) / 4, y]], { ink: tc, w: tw, p: 0.85, dots: false });
    // braces in the outer bays
    for (const [i, s] of [[0, 1], [3, -1]] as const) {
      const xa = x - w / 2 + (i * w) / 4;
      const xb = xa + w / 4;
      p.pen(s > 0 ? [[xa, y - h * 0.5], [xb, y - h]] : [[xa, y - h], [xb, y - h * 0.5]], { ink: tc, w: tw * 0.85, p: 0.8, dots: false });
      p.pen(s > 0 ? [[xa, y], [xb, y - h * 0.5]] : [[xa, y - h * 0.5], [xb, y]], { ink: tc, w: tw * 0.85, p: 0.8, dots: false });
    }
  }
  p.outline(wall, { w: 2, p: 0.8 });
  const floors = o.floors ?? 1;
  const nw = o.windows ?? 2;
  const frameC = shade(wallC, -0.28);
  const shutterC = R.pick([C.forest, C.teal, C.cobalt, shade(roofC, -0.1)]);
  const shutters = big ? R() < 0.5 : R() < 0.25;
  for (let fl = 0; fl < floors; fl++) {
    const wy = y - h + (h / floors) * (fl + 0.3);
    const wh = (h / floors) * 0.38;
    for (let i = 0; i < nw; i++) {
      const wx = x - w / 2 + (w / (nw + 1)) * (i + 1);
      if (o.door && fl === floors - 1 && i === Math.floor(nw / 2)) continue;
      const ww = w * 0.12;
      const win = rect(wx - ww / 2, wy, ww, wh);
      const lit = o.glow && R() < 0.8;
      if (shutters && !lit) {
        for (const s of [-1, 1]) {
          const sh = rect(wx + s * ww * 0.5 + (s < 0 ? -ww * 0.5 : 0), wy, ww * 0.5, wh);
          p.fill(sh, shutterC, { w: 3, p: 1, passes: 1, angle: 90 });
          p.outline(sh, { w: 1.1, p: 0.6 });
        }
      }
      p.fill(win, lit ? C.butter : C.indigo, { w: 5, p: 1, passes: 1 });
      if (lit && big) p.glaze(rect(wx - ww / 2, wy + wh * 0.55, ww, wh * 0.45), C.marigold, 0.4);
      else if (!lit && big) p.glaze(rect(wx - ww / 2, wy, ww * 0.35, wh), C.sky, 0.25);
      // the cross of the glazing bars
      p.pen([[wx, wy], [wx, wy + wh]], { ink: frameC, w: 1.3, p: 0.75, dots: false, wobble: 0 });
      if (wh > 14) p.pen([[wx - ww / 2, wy + wh * 0.45], [wx + ww / 2, wy + wh * 0.45]], { ink: frameC, w: 1.2, p: 0.7, dots: false, wobble: 0 });
      p.outline(win, { w: 1.7, p: 0.8 });
      // a lintel above and a sill below
      if (big) {
        const lt = rect(wx - ww * 0.62, wy - Math.max(2.5, wh * 0.1), ww * 1.24, Math.max(2.5, wh * 0.1));
        p.fill(lt, frameC, { w: 3, p: 1, passes: 1 });
      }
      p.wax([[wx - ww * 0.62, wy + wh + 1], [wx + ww * 0.62, wy + wh + 1]], shade(wallC, 0.25), { w: Math.max(2.5, wh * 0.09), p: 1, hand: 0 });
      if (big) p.pen([[wx - ww * 0.62, wy + wh + 1 + wh * 0.05], [wx + ww * 0.62, wy + wh + 1 + wh * 0.05]], { w: 1.1, p: 0.6, dots: false, wobble: 0 });
    }
  }
  if (o.door) {
    const dh = h * (floors > 1 ? 0.3 : 0.5);
    const dw = w * 0.18;
    const d = archShape(x, y, dw, dh, 'round');
    p.fill(d, C.umber, { w: 5, p: 1, angle: 85 });
    p.clip(d, () => {
      for (const t of [-0.17, 0.17]) p.pen([[x + t * dw, y - dh], [x + t * dw, y]], { ink: C.cocoa, w: 1.2, p: 0.6, dots: false });
      p.glaze(rect(x + dw * 0.1, y - dh, dw * 0.4, dh), C.night, 0.18);
    });
    p.outline(d, { w: 2, p: 0.8 });
    p.dot(x + dw * 0.28, y - dh * 0.42, Math.max(1.5, dw * 0.05), C.brass);
    // a worn step
    const st = rect(x - dw * 0.7, y - 2, dw * 1.4, Math.max(4, h * 0.04));
    p.fill(st, C.stone, { w: 3, p: 1, passes: 1 });
    p.outline(st, { w: 1.2, p: 0.6 });
  }
}

/**
 * A table: turned legs (the far pair darker and shorter), an apron under the top,
 * a top whose upper face catches the light and runs with grain, a hatched shadow.
 */
export function table(p: Painter, x: number, y: number, w: number, h: number, color: string = C.umber, cloth?: string): Pt[] {
  const R = rng('table', Math.round(x), Math.round(y));
  groundShadow(p, x, y + 5, w * 0.52, Math.max(12, h * 0.095));
  const top = rect(x - w / 2, y - h, w, h * 0.12);
  const hw = Math.max(4, w * 0.026);
  // the far legs, set in and lifted, in shadow
  for (const s of [-1, 1]) {
    const leg = turnedLeg(x + s * w * 0.33, y - h * 0.9, y - h * 0.07, hw * 0.85);
    p.fill(leg, shade(color, -0.3), { w: 4, angle: 88, p: 1, passes: 1 });
    p.outline(leg, { w: 1.4, p: 0.6 });
  }
  // a stretcher between the near legs
  p.wax([[x - w * 0.42, y - h * 0.22], [x + w * 0.42, y - h * 0.22]], shade(color, -0.18), { w: Math.max(4, h * 0.035), p: 1, hand: 0.1 });
  for (const s of [-1, 1]) {
    const lx = x + s * w * 0.42;
    const leg = turnedLeg(lx, y - h * 0.9, y, hw);
    p.fill(leg, shade(color, -0.1), { w: 5, angle: 88, p: 1, passes: 1 });
    p.clip(leg, () => {
      p.glaze(rect(lx - hw * 1.3, y - h * 0.9, hw * 0.7, h * 0.9), shade(color, 0.35), 0.4);
      p.glaze(rect(lx + hw * 0.35, y - h * 0.9, hw, h * 0.9), C.night, 0.22);
    });
    p.outline(leg, { w: 1.6, p: 0.8 });
  }
  // the apron, with a bead along its lower edge
  const apron = rect(x - w * 0.46, y - h * 0.9, w * 0.92, h * 0.11);
  p.fill(apron, shade(color, -0.06), { w: 5, angle: 3, p: 1, passes: 1 });
  p.glaze(rect(x - w * 0.46, y - h * 0.9, w * 0.92, h * 0.035), C.night, 0.25);
  p.pen([[x - w * 0.45, y - h * 0.8], [x + w * 0.45, y - h * 0.8]], { ink: shade(color, -0.4), w: 1.3, p: 0.6, dots: false, wobble: 0.2 });
  p.outline(apron, { w: 1.5, p: 0.7 });
  // the top: upper face in light, front edge in shade
  p.fill(top, color, { w: 7, angle: 5, p: 1, lit: 0.35 });
  p.fill(rect(x - w / 2, y - h + h * 0.07, w, h * 0.05), shade(color, -0.14), { w: 4, p: 0.9, passes: 1 });
  p.glaze(rect(x - w / 2 + 2, y - h + 2, w - 4, Math.max(4, h * 0.035)), shade(color, 0.24), 0.4);
  woodGrain(p, rect(x - w / 2, y - h, w, h * 0.07), color, { vertical: false, n: 2, seed: R() });
  p.pen([[x - w / 2, y - h + h * 0.07], [x + w / 2, y - h + h * 0.07]], { w: 1.2, p: 0.6, dots: false, wobble: 0.2 });
  p.outline(top, { w: 2, p: 0.85 });
  if (cloth) {
    const cl: Pt[] = [[x - w / 2 - 6, y - h], [x + w / 2 + 6, y - h], [x + w / 2 + 10, y - h * 0.55], [x - w / 2 - 10, y - h * 0.55]];
    p.fill(cl, cloth, { w: 7, angle: 80, p: 1 });
    p.clip(cl, () => {
      // folds where it falls over the edge, a border band near the hem
      for (let i = 1; i < 8; i++) {
        const fx = x - w / 2 + (i * w) / 8 + (R() - 0.5) * 10;
        p.wax([[fx, y - h * 0.9], [fx + (fx - x) * 0.02, y - h * 0.55]], shade(cloth, -0.2), { w: 5, p: 0.45, hand: 0.3 });
        p.wax([[fx + 6, y - h * 0.92], [fx + 6 + (fx - x) * 0.02, y - h * 0.55]], shade(cloth, 0.22), { w: 4, p: 0.4, hand: 0.3 });
      }
      p.wax([[x - w / 2 - 12, y - h * 0.62], [x + w / 2 + 12, y - h * 0.62]], shade(cloth, 0.35), { w: Math.max(4, h * 0.03), p: 0.9, hand: 0.2 });
    });
    p.glaze(rect(x - w / 2 - 8, y - h * 0.65, w + 16, h * 0.1), shade(cloth, -0.18), 0.22);
    p.outline(cl, { w: 2, p: 0.8 });
    // a scalloped hem
    const hem: Pt[] = [];
    for (let xx = x - w / 2 - 10; xx <= x + w / 2 + 10; xx += 14) hem.push([xx, y - h * 0.55], [xx + 7, y - h * 0.55 + 4]);
    p.pen(hem, { w: 1.4, p: 0.7, dots: false });
  }
  return top;
}

/** A stool: a thick round seat, turned legs splayed out, a rung. */
export function stool(p: Painter, x: number, y: number, w: number, h: number, color: string = C.umber): void {
  groundShadow(p, x, y + 3, w * 0.56, Math.max(7, w * 0.14));
  const hw = Math.max(3, w * 0.055);
  // the far leg, in shadow
  const back = turnedLeg(x, y - h, y - h * 0.08, hw * 0.85);
  p.fill(back, shade(color, -0.3), { w: 3, p: 1, passes: 1, angle: 88 });
  p.wax([[x - w * 0.4, y - h * 0.36], [x + w * 0.4, y - h * 0.36]], shade(color, -0.18), { w: Math.max(4, w * 0.07), p: 0.95, hand: 0.15 });
  for (const s of [-1, 1]) {
    const leg = turnedLeg(0, 0, h, hw);
    // splay: shear the leg outward toward the foot
    const lx = x + s * w * 0.36;
    const sheared = leg.map(([a, b]) => [lx + a + s * (b / h) * w * 0.1, y - h + b] as Pt);
    p.fill(sheared, shade(color, -0.1), { w: 4, angle: 88, p: 1, passes: 1 });
    p.outline(sheared, { w: 1.5, p: 0.75 });
  }
  const sy = y - h;
  const sh = h * 0.12;
  const side = rect(x - w / 2, sy - sh * 0.4, w, sh);
  p.fill(side, shade(color, -0.12), { w: 4, p: 1, passes: 1 });
  const face = ellipse(x, sy - sh * 0.4, w / 2, Math.max(3, sh * 0.55), 22);
  p.fill(face, color, { w: 5, p: 1, passes: 1 });
  p.glaze(ellipse(x - w * 0.12, sy - sh * 0.5, w * 0.26, Math.max(2, sh * 0.25), 16), shade(color, 0.3), 0.4);
  p.outline([...arc(x, sy - sh * 0.4, w / 2, Math.max(3, sh * 0.55), Math.PI, Math.PI * 2, 14), [x + w / 2, sy + sh * 0.6], [x - w / 2, sy + sh * 0.6]], { w: 1.8, p: 0.8, closed: true });
}

/**
 * A shelf: a frame with a planked back, each shelf with the shadow of the board
 * above. Books vary in height and width, carry bands and labels, now and then lean
 * or lie in a stack; scrolls carry their hanging tags; tablets their wedges.
 * 'stacks' is how Arabic codices were kept: lying flat, one on another, the tail
 * edge facing out (often with the title inked on it).
 */
export function shelf(p: Painter, x: number, y: number, w: number, h: number, rows: number, kind: 'books' | 'stacks' | 'scrolls' | 'tablets' | 'jars', seed = 'shelf'): void {
  const R = rng(seed, x, y);
  groundShadow(p, x, y + 4, w * 0.56, 10);
  const frame = rect(x - w / 2, y - h, w, h);
  p.fill(frame, C.umber, { w: 9, angle: 85, p: 1, lit: 0.32 });
  for (const s of [-1, 1]) {
    const post = rect(s < 0 ? x - w / 2 : x + w / 2 - 9, y - h, 9, h);
    p.glaze(post, s < 0 ? shade(C.umber, 0.3) : C.night, s < 0 ? 0.35 : 0.2);
    woodGrain(p, post, C.umber, { vertical: true, n: 1, seed: `${seed}${s}` });
  }
  p.outline(frame, { w: 2, p: 0.8 });
  const cornice = rect(x - w / 2 - 8, y - h - 10, w + 16, 12);
  p.fill(cornice, shade(C.umber, 0.12), { w: 5, p: 1, passes: 1 });
  p.pen([[x - w / 2 - 8, y - h - 3], [x + w / 2 + 8, y - h - 3]], { ink: shade(C.umber, -0.4), w: 1.1, p: 0.55, dots: false, wobble: 0 });
  p.outline(cornice, { w: 1.6, p: 0.78 });
  const rh = h / rows;
  const BOOKS = [C.red, C.cobalt, C.leaf, C.ochre, C.plum, C.teal, C.brick, C.forest, C.rust];
  for (let r = 0; r < rows; r++) {
    const by = y - h + (r + 1) * rh - 6;
    const inner = rect(x - w / 2 + 8, y - h + r * rh + 6, w - 16, rh - 12);
    p.fill(inner, C.cocoa, { w: 6, p: 1, passes: 1 });
    p.clip(inner, () => {
      for (let k = 1; k < 4; k++) p.pen([[x - w / 2 + (k * w) / 4, y - h + r * rh], [x - w / 2 + (k * w) / 4, by + 6]], { ink: shade(C.cocoa, -0.35), w: 1, p: 0.5, dots: false, wobble: 0 });
    });
    let cx = x - w / 2 + 12;
    const end = x + w / 2 - 12;
    let lean = false;
    let stacked = false;
    let gapped = false;
    while (cx < end - 8) {
      if (kind === 'books') {
        const roll = R();
        if (roll < 0.07 && !stacked && end - cx > rh * 0.7) {
          stacked = true;
          // a short stack lying flat
          const n = 2 + Math.floor(R() * 2);
          let sy = by;
          const sw = Math.min(end - cx, rh * (0.5 + R() * 0.2), (w - 24) * 0.34);
          for (let k = 0; k < n; k++) {
            const th = 7 + R() * 5;
            const b = rect(cx + (R() - 0.5) * 4, sy - th, sw - R() * 6, th);
            p.fill(b, R.pick(BOOKS), { w: 3, p: 1, passes: 1, angle: 2 });
            p.pen([[b[0][0] + 3, sy - th * 0.5], [b[1][0] - 3, sy - th * 0.5]], { ink: C.gold, w: 1, p: 0.5, dots: false, wobble: 0 });
            p.outline(b, { w: 1.1, p: 0.65 });
            sy -= th;
          }
          cx += sw + 3;
          continue;
        }
        if (roll < 0.12 && !gapped && end - cx > 30) {
          gapped = true;
          cx += 5 + R() * 7;
          lean = true;
          continue;
        }
        const bw = Math.min(9 + R() * 13, end - cx);
        const bh = rh * (0.55 + R() * 0.32);
        if (bw < 7) break;
        const col = R.pick(BOOKS);
        let b: Pt[] = rect(cx, by - bh, bw, bh);
        if (lean) {
          // leaning back on its neighbour across the gap it left
          b = rotate(b, cx + bw, by, 0.22);
          lean = false;
        }
        p.fill(b, col, { w: 4, angle: 88, p: 1, passes: 1 });
        p.clip(b, () => {
          p.glaze(rect(cx - 4, by - bh - 6, bw * 0.3 + 4, bh + 12), shade(col, 0.35), 0.35);
          // bands across the spine, and a label on some
          const band = R() < 0.6 ? C.gold : shade(col, -0.4);
          for (const t of [0.12, 0.86]) p.pen([[cx - 6, by - bh * (1 - t)], [cx + bw + 6, by - bh * (1 - t)]], { ink: band, w: 1.2, p: 0.7, dots: false, wobble: 0 });
          if (R() < 0.22) p.fill(rect(cx + bw * 0.25, by - bh * 0.6, bw * 0.5, bh * 0.12), shade(col, 0.55), { w: 2, p: 0.9, passes: 1 });
        });
        p.outline(b, { w: 1.2, p: 0.7 });
        cx += bw + 1;
      } else if (kind === 'stacks') {
        const pw = Math.min(end - cx, 26 + R() * 22);
        if (pw < 16) break;
        let sy = by;
        const top = by - rh * (0.45 + R() * 0.35);
        while (sy - 6 > top) {
          const th = Math.min(sy - top, 6 + R() * 6);
          const dx = (R() - 0.5) * 4;
          const bk = rect(cx + dx, sy - th, pw - 2 - R() * 5, th);
          const board = R.pick(BOOKS);
          // the boards above and below, the block of pages between them
          p.fill(bk, board, { w: 3, p: 1, passes: 1, angle: 2 });
          const pages = rect(bk[0][0] + 1, sy - th + Math.min(2, th * 0.25), bk[1][0] - bk[0][0] - 2, th - Math.min(4, th * 0.5));
          p.fill(pages, R() < 0.5 ? C.cream : C.wheat, { w: 2, p: 1, passes: 1, angle: 2 });
          if (R() < 0.45) p.pen([[pages[0][0] + 4, sy - th * 0.5], [pages[0][0] + 4 + (pw - 12) * (0.3 + R() * 0.4), sy - th * 0.5]], { ink: 'sepia', w: 1, p: 0.6, dots: false, wobble: 0.4 });
          p.outline(bk, { w: 1, p: 0.6 });
          sy -= th;
        }
        cx += pw + 4 + R() * 6;
      } else if (kind === 'scrolls') {
        const rr = rh * (0.13 + R() * 0.05);
        const sc = ellipse(cx + rr, by - rr, rr, rr, 12);
        p.fill(sc, R.pick([C.cream, C.sand, C.wheat]), { w: 3, p: 1, passes: 1 });
        p.outline(sc, { w: 1.3, p: 0.7, ink: 'sepia' });
        p.pen(arc(cx + rr, by - rr, rr * 0.55, rr * 0.55, 0, Math.PI * 1.5, 8), { ink: 'sepia', w: 1, p: 0.5, dots: false });
        p.dot(cx + rr, by - rr, rr * 0.22, 'sepia', 0.7);
        if (R() < 0.45) {
          // the tag that names the roll, hanging on a thread
          const tx = cx + rr * (1.3 + R() * 0.5);
          const ty = by - rr * 0.4;
          p.pen([[cx + rr, by - rr * 1.2], [tx, ty]], { ink: 'sepia', w: 0.9, p: 0.5, dots: false });
          const tg = rotate(rect(tx - 4, ty, 8, 12), tx, ty, 0.15);
          p.fill(tg, R.pick([C.red, C.ivory, C.ochre]), { w: 2, p: 1, passes: 1 });
          p.outline(tg, { w: 0.9, p: 0.6 });
        }
        cx += rr * 2 + 2;
        if (R() < 0.35) {
          const s2 = ellipse(cx - rr, by - rr * 3, rr, rr, 12);
          p.fill(s2, C.cream, { w: 3, p: 1, passes: 1 });
          p.outline(s2, { w: 1.3, p: 0.7, ink: 'sepia' });
          p.dot(cx - rr, by - rr * 3, rr * 0.22, 'sepia', 0.7);
        }
      } else if (kind === 'tablets') {
        const tw = 26 + R() * 14;
        const th = rh * (0.5 + R() * 0.3);
        if (cx + tw > end) break;
        const t = rect(cx, by - th, tw, th);
        p.fill(t, R.pick([C.clay, C.sand, C.ochre]), { w: 4, p: 1, passes: 1 });
        p.outline(t, { w: 1.4, p: 0.7, ink: 'sepia' });
        for (let k = 0; k < 3; k++) {
          for (let m = 0; m < 4; m++) p.pen([[cx + 5 + m * (tw - 10) / 4, by - th + 6 + k * 8], [cx + 8 + m * (tw - 10) / 4, by - th + 9 + k * 8]], { ink: 'sepia', w: 1.3, p: 0.65, dots: false, wobble: 0 });
        }
        cx += tw + 4;
      } else {
        const jw = 18 + R() * 14;
        const jh = rh * (0.4 + R() * 0.35);
        if (cx + jw > end) break;
        const j = smooth([[cx, by], [cx - 3, by - jh * 0.6], [cx + jw * 0.2, by - jh], [cx + jw * 0.8, by - jh], [cx + jw + 3, by - jh * 0.6], [cx + jw, by]], true, 1);
        p.fill(j, R.pick([C.terracotta, C.teal, C.ochre, C.cobalt]), { w: 4, p: 1, passes: 1 });
        p.outline(j, { w: 1.4, p: 0.7 });
        cx += jw + 6;
      }
    }
    // the shadow of the board above falls on what stands below it
    p.glaze(rect(x - w / 2 + 8, y - h + r * rh + 6, w - 16, rh * 0.16), C.night, 0.3);
    p.hatch(rect(x - w / 2 + 8, y - h + r * rh + 6, w - 16, rh * 0.12), { angle: 70, gap: 5, ink: 'dark', w: 1, p: 0.3 });
    p.wax([[x - w / 2, by + 6], [x + w / 2, by + 6]], C.umber, { w: 9, p: 1, hand: 0 });
    p.pen([[x - w / 2 + 9, by + 2], [x + w / 2 - 9, by + 2]], { ink: shade(C.umber, 0.35), w: 1.2, p: 0.6, dots: false, wobble: 0 });
  }
}

/**
 * A hanging lamp of pierced brass: chain, domed cap with a finial, a body whose
 * holes let the flame's light out, ribs, and a drop below.
 */
export function lantern(p: Painter, x: number, y: number, s: number, color: string = C.brass, glow = true): void {
  p.glow(glow ? 1.0 : 0);
  if (glow) {
    p.light(x, y, s * 6.4, C.marigold, 0.46);
    p.light(x, y, s * 2.5, C.lemon, 0.52);
    p.light(x, y, s * 1.15, C.ivory, 0.36);
  }
  // the chain: little links in turn face-on and edge-on
  const top = y - s * 3;
  for (let yy = top; yy < y - s * 1.3; yy += s * 0.28) {
    const face = Math.round((yy - top) / (s * 0.28)) % 2 === 0;
    p.pen(ellipse(x, yy + s * 0.12, face ? s * 0.08 : s * 0.02, s * 0.13, 8), { ink: 'dark', w: 1.2, p: 0.75, closed: true, dots: false, wobble: 0 });
  }
  const cap = smooth([[x - s * 0.7, y - s * 0.85], [x - s * 0.45, y - s * 1.2], [x, y - s * 1.35], [x + s * 0.45, y - s * 1.2], [x + s * 0.7, y - s * 0.85]], true, 1);
  p.fill(cap, shade(color, -0.12), { w: 4, p: 1, passes: 1 });
  p.outline(cap, { w: 1.6, p: 0.85 });
  p.spot(x, y - s * 1.42, s * 0.1, shade(color, -0.2));
  const body = smooth([[x - s * 0.6, y - s * 0.9], [x - s * 0.8, y], [x - s * 0.5, y + s * 0.8], [x + s * 0.5, y + s * 0.8], [x + s * 0.8, y], [x + s * 0.6, y - s * 0.9]], true, 1);
  p.fill(body, color, { w: 5, p: 1, passes: 1 });
  p.clip(body, () => {
    p.glaze(rect(x + s * 0.2, y - s, s, s * 2), C.night, 0.2);
    // ribs, and between them the pierced holes lit from inside
    for (const t of [-0.45, 0, 0.45]) p.pen([[x + t * s * 0.9, y - s * 0.9], [x + t * s * 1.25, y], [x + t * s * 0.8, y + s * 0.8]], { ink: shade(color, -0.35), w: 1.2, p: 0.7, dots: false, smooth: 2 });
    for (let k = 0; k < 4; k++) {
      for (const t of [-0.22, 0.22]) {
        const hx = x + t * s * (1.1 - Math.abs(k - 1.5) * 0.12);
        const hy = y - s * 0.55 + k * s * 0.38;
        if (glow) p.dot(hx, hy, s * 0.07, C.lemon, 1);
        else p.dot(hx, hy, s * 0.06, 'dark', 0.8);
      }
    }
  });
  p.outline(body, { w: 1.8, p: 0.85 });
  const drop = smooth([[x - s * 0.18, y + s * 0.8], [x, y + s * 1.25], [x + s * 0.18, y + s * 0.8]], true, 1);
  p.fill(drop, shade(color, -0.12), { w: 3, p: 1, passes: 1 });
  p.outline(drop, { w: 1.3, p: 0.8 });
  p.glow(0);
}

/**
 * A rug in perspective: a border band with a running motif, a field with a
 * medallion and scattered flowers, fringes at the ends.
 */
export function rug(p: Painter, x: number, y: number, w: number, h: number, colors: string[]): void {
  const R = rng('rug', Math.round(x), Math.round(y));
  const c0 = colors[0];
  const c1 = colors[1] ?? c0;
  const c2 = colors[2] ?? c0;
  const sh: Pt[] = [[x - w / 2 + h * 0.4, y - h / 2], [x + w / 2 - h * 0.4, y - h / 2], [x + w / 2, y + h / 2], [x - w / 2, y + h / 2]];
  const at = (q: Pt[], u: number, v: number): Pt => {
    // bilinear point on the quad: u across (left to right), v down (back to front)
    const a = [lerp(q[0][0], q[1][0], u), lerp(q[0][1], q[1][1], u)];
    const b = [lerp(q[3][0], q[2][0], u), lerp(q[3][1], q[2][1], u)];
    return [lerp(a[0], b[0], v), lerp(a[1], b[1], v)];
  };
  // fringes at both ends, under the rug
  for (const end of [0, 1]) {
    for (let k = 0; k <= 14; k++) {
      const v = k / 14;
      const a = at(sh, end, v);
      const dir = end === 0 ? -1 : 1;
      p.pen([a, [a[0] + dir * (8 + v * 6), a[1] + 1]], { ink: shade(C.cream, -0.1), w: 1.4, p: 0.7, dots: false });
    }
  }
  p.fill(sh, c0, { w: 10, angle: 5, p: 1 });
  const quad = (u0: number, v0: number, u1: number, v1: number): Pt[] => [at(sh, u0, v0), at(sh, u1, v0), at(sh, u1, v1), at(sh, u0, v1)];
  const inner = quad(0.06, 0.2, 0.94, 0.8);
  // the border band: a running zigzag between two guard lines
  const band = (v: number, u0: number, u1: number) => {
    const pts: Pt[] = [];
    const n = Math.max(8, Math.round(w / 26));
    for (let k = 0; k <= n; k++) pts.push(at(sh, lerp(u0, u1, k / n), v + (k % 2 ? 0.045 : -0.045)));
    p.pen(pts, { ink: C.cream, w: 1.6, p: 0.8, dots: false, wobble: 0.2 });
  };
  band(0.1, 0.03, 0.97);
  band(0.9, 0.03, 0.97);
  p.fill(inner, c1, { w: 8, p: 1 });
  p.clip(inner, () => {
    // little flowers over the field
    for (let k = 0; k < 18; k++) {
      const q = at(sh, 0.1 + R() * 0.8, 0.26 + R() * 0.48);
      if (Math.abs(q[0] - x) < w * 0.2) continue;
      p.dot(q[0], q[1], Math.max(2, h * 0.018), R() < 0.5 ? c2 : C.cream, 0.9);
    }
  });
  const med: Pt[] = [at(sh, 0.5, 0.26), at(sh, 0.72, 0.5), at(sh, 0.5, 0.74), at(sh, 0.28, 0.5)];
  p.fill(med, c2, { w: 6, p: 1 });
  const medIn: Pt[] = [at(sh, 0.5, 0.36), at(sh, 0.62, 0.5), at(sh, 0.5, 0.64), at(sh, 0.38, 0.5)];
  p.fill(medIn, c0, { w: 4, p: 1, passes: 1 });
  p.outline(med, { w: 1.5, p: 0.7 });
  p.outline(medIn, { w: 1.2, p: 0.6 });
  p.outline(sh, { w: 2, p: 0.8 });
  p.outline(inner, { w: 1.6, p: 0.6 });
}

/** A curtain on a rod with rings: folds in light and shade, a tie-back with a tassel. */
export function curtain(p: Painter, x0: number, x1: number, y0: number, y1: number, color: string): void {
  const sh: Pt[] = [[x0, y0], [x1, y0], [lerp(x0, x1, 0.65), lerp(y0, y1, 0.55)], [lerp(x0, x1, 0.75), y1], [x0, y1]];
  const draped = smooth(sh, true, 2);
  p.fill(draped, color, { w: 8, angle: 85, p: 1 });
  p.clip(draped, () => {
    for (let i = 1; i < 4; i++) {
      const fx0 = lerp(x0, x1, i / 4.6);
      const fx1 = lerp(x0, x1, i / 5.4) * 0.9 + x0 * 0.1;
      p.wax([[fx0 - 5, y0], [fx1 - 5, y1]], shade(color, 0.18), { w: 8, p: 0.42, hand: 0.2 });
      p.wax([[fx0 + 4, y0], [fx1 + 4, y1]], shade(color, -0.22), { w: 7, p: 0.36, hand: 0.2 });
      p.pen([[fx0, y0], [fx1, y1]], { ink: 'dark', w: 1.3, p: 0.35, dots: false });
    }
  });
  p.outline(draped, { w: 2, p: 0.8 });
  // where the tie-back gathers it, and the tassel hanging from it
  const ty = lerp(y0, y1, 0.55);
  const tx = lerp(x0, x1, 0.62);
  p.wax([[x0 + (x1 - x0) * 0.02, ty - 4], [tx + 4, ty + 2]], C.gold, { w: 6, p: 1, hand: 0.1 });
  p.pen([[x0 + (x1 - x0) * 0.02, ty - 1], [tx + 4, ty + 5]], { ink: shade(C.gold, -0.4), w: 1, p: 0.6, dots: false });
  const ts = smooth([[tx - 2, ty + 4], [tx - 6, ty + 26], [tx + 8, ty + 26], [tx + 4, ty + 4]], true, 1);
  p.fill(ts, C.gold, { w: 3, p: 1, passes: 1 });
  p.outline(ts, { w: 1.1, p: 0.7 });
  // the rod and its rings
  p.wax([[x0 - 12, y0 - 2], [x1 + 12, y0 - 2]], C.bronze, { w: 6, p: 1, hand: 0 });
  for (let k = 0; k <= 5; k++) p.pen(ellipse(lerp(x0 + 6, x1 - 6, k / 5), y0 - 2, 3, 6, 8), { ink: shade(C.bronze, -0.35), w: 1.2, p: 0.8, closed: true, dots: false, wobble: 0 });
  p.dot(x0 - 14, y0 - 2, 5, C.bronze, 1);
  p.dot(x1 + 14, y0 - 2, 5, C.bronze, 1);
}

/**
 * A cast-iron column radiator: rounded sections side by side, each with its light
 * and shade, the bottom loops, feet, and the pipe that feeds it with its valve.
 */
export function radiator(p: Painter, x: number, y: number, w: number, h: number, color: string = C.ash): Pt[] {
  const n = Math.max(4, Math.round(w / 20));
  const sw = w / n;
  groundShadow(p, x + w / 2, y + 3, w * 0.55, Math.max(5, h * 0.06));
  // the feed pipe and its valve, behind the left end
  p.wax([[x - 4, y - h * 0.2], [x - 16, y - h * 0.2], [x - 16, y + 12]], shade(color, -0.15), { w: 8, p: 1, hand: 0 });
  p.spot(x - 16, y - h * 0.32, 7, C.brass);
  p.pen([[x - 24, y - h * 0.38], [x - 8, y - h * 0.38]], { ink: 'dark', w: 2, p: 0.8, dots: false, wobble: 0 });
  const body = rect(x, y - h, w, h);
  for (let i = 0; i < n; i++) {
    const sx = x + i * sw;
    const sec = smooth([[sx + 1, y - h + sw * 0.4], [sx + sw * 0.5, y - h], [sx + sw - 1, y - h + sw * 0.4], [sx + sw - 1, y - sw * 0.4], [sx + sw * 0.5, y], [sx + 1, y - sw * 0.4]], true, 2);
    p.fill(sec, color, { w: 4, angle: 90, p: 1, passes: 1 });
    p.clip(sec, () => {
      p.glaze(rect(sx, y - h, sw * 0.32, h), shade(color, 0.4), 0.45);
      p.glaze(rect(sx + sw * 0.62, y - h, sw * 0.4, h), C.night, 0.22);
    });
    p.outline(sec, { w: 1.3, p: 0.7 });
  }
  // the bar that joins the sections near the top and the bottom
  for (const t of [0.12, 0.88]) p.pen([[x + 2, y - h * (1 - t)], [x + w - 2, y - h * (1 - t)]], { ink: shade(color, -0.4), w: 1.2, p: 0.55, dots: false, wobble: 0 });
  for (const fx of [x + sw * 0.5, x + w - sw * 0.5]) {
    const foot = rect(fx - sw * 0.35, y - 1, sw * 0.7, 8);
    p.fill(foot, shade(color, -0.25), { w: 3, p: 1, passes: 1 });
    p.outline(foot, { w: 1.1, p: 0.7 });
  }
  return body;
}

/**
 * A mug seen a little from above: the rim an ellipse with tea inside, a handle,
 * the body in light and shade. Returns the body outline.
 */
export function mug(p: Painter, x: number, y: number, w: number, h: number, color: string = C.ivory, tea: string = C.umber): Pt[] {
  const rx = w / 2;
  const ry = Math.max(3, w * 0.16);
  groundShadow(p, x + w * 0.1, y + 1, w * 0.62, Math.max(3, ry * 0.7));
  // the handle first, so the body covers its roots
  p.pen(smooth([[x + rx - 2, y - h * 0.78], [x + rx + w * 0.32, y - h * 0.74], [x + rx + w * 0.3, y - h * 0.3], [x + rx - 2, y - h * 0.26]], false, 2), { ink: shade(color, -0.25), w: Math.max(3, w * 0.12), p: 1, dots: false });
  p.pen(smooth([[x + rx - 2, y - h * 0.78], [x + rx + w * 0.32, y - h * 0.74], [x + rx + w * 0.3, y - h * 0.3], [x + rx - 2, y - h * 0.26]], false, 2), { w: 1.2, p: 0.7, dots: false });
  const body: Pt[] = [...arc(x, y - h, rx, ry, Math.PI, Math.PI * 2, 12), ...arc(x, y - ry * 0.3, rx * 0.96, ry, 0, Math.PI, 12)];
  p.fill(body, color, { w: 4, angle: 85, p: 1, passes: 1 });
  p.clip(body, () => {
    p.glaze(rect(x - rx, y - h - ry, w * 0.28, h + ry * 2), shade(color, 0.45), 0.4);
    p.glaze(rect(x + rx * 0.35, y - h - ry, rx, h + ry * 2), C.night, 0.18);
  });
  p.outline(body, { w: 1.5, p: 0.8 });
  const rim = ellipse(x, y - h, rx, ry, 18);
  p.fill(rim, shade(color, -0.12), { w: 3, p: 1, passes: 1 });
  p.fill(ellipse(x, y - h + ry * 0.15, rx * 0.84, ry * 0.7, 16), tea, { w: 3, p: 1, passes: 1 });
  p.outline(rim, { w: 1.4, p: 0.8 });
  return body;
}

/** A small padlock: a shackle and a body with its keyhole. */
export function padlock(p: Painter, x: number, y: number, s: number): void {
  p.pen(arc(x, y - s * 0.5, s * 0.32, s * 0.42, Math.PI, Math.PI * 2, 10), { ink: C.slate, w: Math.max(2, s * 0.12), p: 1, dots: false, wobble: 0 });
  const b = smooth([[x - s * 0.5, y - s * 0.5], [x + s * 0.5, y - s * 0.5], [x + s * 0.5, y + s * 0.35], [x - s * 0.5, y + s * 0.35]], true, 1);
  p.fill(b, C.brass, { w: 3, p: 1, passes: 1 });
  p.glaze(rect(x - s * 0.5, y - s * 0.5, s * 0.3, s * 0.85), shade(C.brass, 0.4), 0.4);
  p.outline(b, { w: 1.2, p: 0.8 });
  p.dot(x, y - s * 0.12, s * 0.09, 'dark', 0.9);
  p.pen([[x, y - s * 0.08], [x, y + s * 0.12]], { ink: 'dark', w: 1.1, p: 0.8, dots: false, wobble: 0 });
}
