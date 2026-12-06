/** Architecture and interiors: walls, floors, columns, arches, roofs, windows, furniture. */
import { Pt, arc, ellipse, rect, smooth } from '../engine/geom';
import { C, shade } from '../engine/palette';
import { Painter } from '../engine/painter';
import { lerp, rng } from '../engine/rng';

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
  p.fill(shaft, color, { w: 10, angle: 88, p: 1 });
  p.clip(shaft, () => {
    p.glaze(rect(x - w * 0.5, yBase - h * 0.9, w * 0.34, h * 0.85), shade(color, 0.16), 0.32);
    p.fill(
      [
        [x + w * 0.15, yBase - h * 0.06],
        [x + w * 0.14, yBase - h * 0.9],
        [x + w * 0.44, yBase - h * 0.9],
        [x + w * 0.5, yBase - h * 0.06],
      ],
      shade(color, -0.14),
      { w: 8, angle: 88, p: 0.8, passes: 1, under: 0.3 }
    );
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

/** Simple house: wall, gable or flat roof, a door and windows. */
export function house(
  p: Painter,
  x: number,
  y: number,
  w: number,
  h: number,
  o: { wall?: string; roof?: string; roofKind?: 'gable' | 'flat' | 'step' | 'hip'; windows?: number; floors?: number; door?: boolean; timber?: boolean; seed?: string; glow?: boolean } = {}
): void {
  const wall = rect(x - w / 2, y - h, w, h);
  const wallC = o.wall ?? C.cream;
  p.glaze(ellipse(x, y + 3, w * 0.54, Math.max(6, w * 0.06), 18), C.indigo, 0.16);
  p.fill(wall, wallC, { w: 10, angle: 75, p: 0.95 });
  p.fill(rect(x + w * 0.2, y - h, w * 0.3, h), shade(wallC, -0.11), { w: 8, p: 0.6, passes: 1, under: 0.2 });
  p.glaze(rect(x - w / 2, y - h, w, Math.max(8, h * 0.07)), C.indigo, 0.14);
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
  if (kind === 'step') {
    p.fill(roof, wallC, { w: 8, angle: 75, p: 0.95 });
    p.outline(roof, { w: 2, p: 0.8 });
  } else {
    p.fill(roof, roofC, { w: 9, angle: 30, p: 1, cross: true });
    p.outline(roof, { w: 2, p: 0.8 });
    if (kind === 'gable' || kind === 'hip') {
      for (let i = 1; i < 5; i++) {
        const t = i / 5;
        p.pen([[lerp(roof[0][0], roof[1][0], t), lerp(roof[0][1], roof[1][1], t)], [lerp(roof[roof.length - 1][0], roof[roof.length - 2][0], t), lerp(roof[roof.length - 1][1], roof[roof.length - 2][1], t)]], { ink: 'sepia', w: 1.4, p: 0.4, dots: false });
      }
    }
  }
  if (o.timber) {
    p.pen([[x - w / 2, y - h * 0.5], [x + w / 2, y - h * 0.5]], { ink: C.cocoa, w: 4, p: 0.8, dots: false });
    for (let i = 0; i <= 4; i++) p.pen([[x - w / 2 + (i * w) / 4, y - h], [x - w / 2 + (i * w) / 4, y]], { ink: C.cocoa, w: 4, p: 0.8, dots: false });
  }
  p.outline(wall, { w: 2, p: 0.8 });
  const floors = o.floors ?? 1;
  const nw = o.windows ?? 2;
  for (let fl = 0; fl < floors; fl++) {
    const wy = y - h + (h / floors) * (fl + 0.3);
    const wh = (h / floors) * 0.38;
    for (let i = 0; i < nw; i++) {
      const wx = x - w / 2 + (w / (nw + 1)) * (i + 1);
      if (o.door && fl === floors - 1 && i === Math.floor(nw / 2)) continue;
      const win = rect(wx - w * 0.06, wy, w * 0.12, wh);
      p.fill(win, o.glow ? C.butter : C.indigo, { w: 5, p: 1, passes: 1 });
      p.outline(win, { w: 1.8, p: 0.8 });
      p.pen([[wx, wy], [wx, wy + wh]], { w: 1.4, p: 0.6, dots: false, wobble: 0 });
    }
  }
  if (o.door) {
    const d = archShape(x, y, w * 0.18, h * (floors > 1 ? 0.3 : 0.5), 'round');
    p.fill(d, C.umber, { w: 5, p: 1, angle: 85 });
    p.outline(d, { w: 2, p: 0.8 });
  }
}

export function table(p: Painter, x: number, y: number, w: number, h: number, color: string = C.umber, cloth?: string): Pt[] {
  p.glaze(ellipse(x, y + 5, w * 0.52, Math.max(12, h * 0.095), 24), C.indigo, 0.18);
  const top = rect(x - w / 2, y - h, w, h * 0.12);
  for (const s of [-1, 1]) {
    const leg = rect(x + s * w * 0.42 - w * 0.025, y - h * 0.9, w * 0.05, h * 0.9);
    p.fill(leg, shade(color, -0.12), { w: 5, angle: 88, p: 1, passes: 1 });
    p.glaze(rect(x + s * w * 0.42 - w * 0.025, y - h * 0.9, w * 0.05, h * 0.12), C.cocoa, 0.28);
    p.outline(leg, { w: 1.8, p: 0.8 });
  }
  p.fill(top, color, { w: 7, angle: 5, p: 1 });
  p.glaze(rect(x - w / 2 + 2, y - h + 2, w - 4, Math.max(4, h * 0.035)), shade(color, 0.2), 0.36);
  p.outline(top, { w: 2, p: 0.85 });
  if (cloth) {
    const cl: Pt[] = [[x - w / 2 - 6, y - h], [x + w / 2 + 6, y - h], [x + w / 2 + 10, y - h * 0.55], [x - w / 2 - 10, y - h * 0.55]];
    p.fill(cl, cloth, { w: 7, angle: 80, p: 1 });
    p.glaze(rect(x - w / 2 - 8, y - h * 0.65, w + 16, h * 0.1), shade(cloth, -0.18), 0.22);
    p.outline(cl, { w: 2, p: 0.8 });
  }
  return top;
}

export function stool(p: Painter, x: number, y: number, w: number, h: number, color: string = C.umber): void {
  p.glaze(ellipse(x, y + 3, w * 0.56, Math.max(7, w * 0.14), 18), C.indigo, 0.2);
  for (const s of [-1, 1]) p.wax([[x + s * w * 0.35, y - h], [x + s * w * 0.45, y]], shade(color, -0.12), { w: w * 0.12, p: 1, hand: 0.2 });
  p.wax([[x - w * 0.4, y - h * 0.36], [x + w * 0.4, y - h * 0.36]], shade(color, -0.18), { w: Math.max(4, w * 0.08), p: 0.95, hand: 0.15 });
  const seat = rect(x - w / 2, y - h - h * 0.12, w, h * 0.14);
  p.fill(seat, color, { w: 5, p: 1, passes: 1 });
  p.glaze(rect(x - w / 2 + 2, y - h - h * 0.12 + 1, w - 4, Math.max(3, h * 0.04)), shade(color, 0.2), 0.32);
  p.outline(seat, { w: 1.8, p: 0.8 });
}

export function shelf(p: Painter, x: number, y: number, w: number, h: number, rows: number, kind: 'books' | 'scrolls' | 'tablets' | 'jars', seed = 'shelf'): void {
  const R = rng(seed, x, y);
  p.glaze(ellipse(x, y + 4, w * 0.54, 10, 18), C.indigo, 0.2);
  const frame = rect(x - w / 2, y - h, w, h);
  p.fill(frame, C.umber, { w: 9, angle: 85, p: 1 });
  p.outline(frame, { w: 2, p: 0.8 });
  const cornice = rect(x - w / 2 - 8, y - h - 10, w + 16, 12);
  p.fill(cornice, shade(C.umber, 0.12), { w: 5, p: 1, passes: 1 });
  p.outline(cornice, { w: 1.6, p: 0.78 });
  const rh = h / rows;
  for (let r = 0; r < rows; r++) {
    const by = y - h + (r + 1) * rh - 6;
    const inner = rect(x - w / 2 + 8, y - h + r * rh + 6, w - 16, rh - 12);
    p.fill(inner, C.cocoa, { w: 6, p: 1, passes: 1 });
    let cx = x - w / 2 + 12;
    while (cx < x + w / 2 - 20) {
      if (kind === 'books') {
        const bw = 10 + R() * 12;
        const bh = rh * (0.55 + R() * 0.3);
        const book = rect(cx, by - bh, bw, bh);
        p.fill(book, R.pick([C.red, C.cobalt, C.leaf, C.ochre, C.plum, C.teal, C.brick]), { w: 4, angle: 88, p: 1, passes: 1 });
        p.outline(book, { w: 1.3, p: 0.7 });
        cx += bw + 1;
      } else if (kind === 'scrolls') {
        const rr = rh * 0.16;
        const sc = ellipse(cx + rr, by - rr, rr, rr, 12);
        p.fill(sc, R.pick([C.cream, C.sand, C.wheat]), { w: 3, p: 1, passes: 1 });
        p.outline(sc, { w: 1.3, p: 0.7, ink: 'sepia' });
        p.dot(cx + rr, by - rr, rr * 0.3, 'sepia', 0.7);
        cx += rr * 2 + 2;
        if (R() < 0.3) {
          const s2 = ellipse(cx - rr, by - rr * 3, rr, rr, 12);
          p.fill(s2, C.cream, { w: 3, p: 1, passes: 1 });
          p.outline(s2, { w: 1.3, p: 0.7, ink: 'sepia' });
        }
      } else if (kind === 'tablets') {
        const tw = 26 + R() * 14;
        const th = rh * (0.5 + R() * 0.3);
        const t = rect(cx, by - th, tw, th);
        p.fill(t, R.pick([C.clay, C.sand, C.ochre]), { w: 4, p: 1, passes: 1 });
        p.outline(t, { w: 1.4, p: 0.7, ink: 'sepia' });
        for (let k = 0; k < 3; k++) p.pen([[cx + 4, by - th + 6 + k * 8], [cx + tw - 4, by - th + 6 + k * 8]], { ink: 'sepia', w: 1.2, p: 0.6, dots: false });
        cx += tw + 4;
      } else {
        const jw = 18 + R() * 14;
        const jh = rh * (0.4 + R() * 0.35);
        const j = smooth([[cx, by], [cx - 3, by - jh * 0.6], [cx + jw * 0.2, by - jh], [cx + jw * 0.8, by - jh], [cx + jw + 3, by - jh * 0.6], [cx + jw, by]], true, 1);
        p.fill(j, R.pick([C.terracotta, C.teal, C.ochre, C.cobalt]), { w: 4, p: 1, passes: 1 });
        p.outline(j, { w: 1.4, p: 0.7 });
        cx += jw + 6;
      }
    }
    p.wax([[x - w / 2, by + 6], [x + w / 2, by + 6]], C.umber, { w: 9, p: 1, hand: 0 });
  }
}

/** Hanging or standing lamp glow. */
export function lantern(p: Painter, x: number, y: number, s: number, color: string = C.brass, glow = true): void {
  p.glow(glow ? 0.9 : 0);
  if (glow) p.light(x, y, s * 5, C.marigold, 0.35);
  p.pen([[x, y - s * 3], [x, y - s * 0.9]], { ink: 'dark', w: 2, p: 0.8, dots: false, wobble: 0 });
  const body = smooth([[x - s * 0.6, y - s * 0.9], [x - s * 0.8, y], [x - s * 0.5, y + s * 0.8], [x + s * 0.5, y + s * 0.8], [x + s * 0.8, y], [x + s * 0.6, y - s * 0.9]], true, 1);
  p.fill(body, color, { w: 5, p: 1, passes: 1 });
  p.fill(ellipse(x, y, s * 0.35, s * 0.45, 12), C.lemon, { w: 4, p: 1, passes: 1 });
  p.outline(body, { w: 1.8, p: 0.85 });
  p.glow(0);
}

export function rug(p: Painter, x: number, y: number, w: number, h: number, colors: string[]): void {
  const sh: Pt[] = [[x - w / 2 + h * 0.4, y - h / 2], [x + w / 2 - h * 0.4, y - h / 2], [x + w / 2, y + h / 2], [x - w / 2, y + h / 2]];
  p.fill(sh, colors[0], { w: 10, angle: 5, p: 1 });
  const inner = sh.map(([a, b]) => [lerp(a, x, 0.12), lerp(b, y, 0.25)] as Pt);
  p.fill(inner, colors[1] ?? colors[0], { w: 8, p: 1 });
  const core = sh.map(([a, b]) => [lerp(a, x, 0.45), lerp(b, y, 0.55)] as Pt);
  p.fill(core, colors[2] ?? colors[0], { w: 6, p: 1 });
  p.outline(sh, { w: 2, p: 0.8 });
  p.outline(inner, { w: 1.6, p: 0.6 });
}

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
}
