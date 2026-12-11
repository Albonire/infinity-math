/** Objects of the history of mathematics: tablets, scrolls, books, instruments, machines. */
import { Pt, arc, circle, ellipse, rect, rotate, smooth } from '../engine/geom';
import { C, shade } from '../engine/palette';
import { Painter } from '../engine/painter';
import { TAU, lerp, rng } from '../engine/rng';
import { groundShadow } from './build';

/** Open scroll or papyrus with lines of writing (or custom text). */
export function scroll(p: Painter, x: number, y: number, w: number, h: number, o: { color?: string; lines?: string[]; ink?: string; size?: number; rot?: number } = {}): void {
  const color = o.color ?? C.cream;
  const sheet = rotate(rect(x - w / 2, y - h / 2, w, h), x, y, o.rot ?? 0);
  p.fill(sheet, color, { w: 6, p: 1, angle: 5, lit: 0.38 });
  p.outline(sheet, { ink: 'sepia', w: 1.8, p: 0.8 });
  for (const s of [-1, 1]) {
    const [cx, cy] = rotate([[x + (s * w) / 2, y]], x, y, o.rot ?? 0)[0];
    const roll = rotate(rect(cx - w * 0.05, cy - h * 0.56, w * 0.1, h * 1.12), cx, cy, o.rot ?? 0);
    p.fill(roll, shade(color, -0.12), { w: 4, p: 1, passes: 1, angle: 88 });
    p.outline(roll, { ink: 'sepia', w: 1.6, p: 0.8 });
  }
  if (o.lines) {
    const size = o.size ?? h / (o.lines.length + 1.5);
    o.lines.forEach((ln, i) => {
      const yy = y - h / 2 + size * (i + 1.1);
      p.text(ln, x, yy, { size, ink: o.ink ?? 'sepia', rot: o.rot });
    });
  } else {
    const R = rng('scroll', x, y);
    for (let i = 0; i < 6; i++) {
      const yy = y - h * 0.35 + i * h * 0.13;
      let xx = x - w * 0.38;
      while (xx < x + w * 0.36) {
        const l = 6 + R() * 18;
        p.pen([[xx, yy], [xx + l, yy]], { ink: o.ink ?? 'sepia', w: 1.4, p: 0.7, dots: false, wobble: 0.3 });
        xx += l + 5;
      }
    }
  }
}

/** Clay tablet with rows of cuneiform wedges. */
export function clayTablet(p: Painter, x: number, y: number, w: number, h: number, rot = 0, color: string = C.clay): Pt[] {
  const sh = rotate(smooth(rect(x - w / 2, y - h / 2, w, h), true, 2), x, y, rot);
  p.fill(sh, color, { w: 6, p: 1, angle: 20, lit: 0.5 });
  p.fill(rotate(smooth(rect(x - w / 2 + w * 0.5, y - h / 2, w * 0.5, h), true, 2), x, y, rot), shade(color, -0.12), { w: 5, p: 0.6, passes: 1, under: 0 });
  p.outline(sh, { ink: 'sepia', w: 1.8, p: 0.85 });
  const R = rng('cuneiform', x, y);
  const rows = Math.max(2, Math.floor(h / 22));
  for (let r = 0; r < rows; r++) {
    const yy = y - h / 2 + (r + 0.7) * (h / rows);
    let xx = x - w * 0.4;
    while (xx < x + w * 0.4) {
      wedge(p, ...rotate([[xx, yy]], x, y, rot)[0], 6 + R() * 2, rot + (R() < 0.3 ? Math.PI / 2 : 0));
      xx += 9 + R() * 8;
    }
  }
  return sh;
}

function wedge(p: Painter, x: number, y: number, s: number, rot: number): void {
  const tri = rotate([[x - s * 0.5, y - s * 0.35], [x + s * 0.5, y], [x - s * 0.5, y + s * 0.35]], x, y, rot);
  p.glaze(tri, C.cocoa, 0.7);
}

/**
 * YBC 7289: round tablet with a square, its diagonals and the sexagesimal value of the
 * square root of two (1;24,51,10) written along the diagonal. Returns the disc outline.
 */
export function ybc7289(p: Painter, x: number, y: number, r: number): Pt[] {
  const disc = circle(x, y, r, 48);
  p.fill(disc, C.sand, { w: Math.max(5, r * 0.08), p: 1, angle: 30, lit: 0.5 });
  p.fill(circle(x + r * 0.25, y + r * 0.25, r * 0.75, 40), C.clay, { w: Math.max(4, r * 0.06), p: 0.55, passes: 1, under: 0 });
  const s = r * 0.62;
  const sq = rotate(rect(x - s, y - s, 2 * s, 2 * s), x, y, 0.05);
  p.pen(sq, { ink: 'sepia', w: Math.max(1.5, r * 0.03), p: 0.9, closed: true });
  p.pen([sq[0], sq[2]], { ink: 'sepia', w: Math.max(1.4, r * 0.025), p: 0.85, dots: false });
  p.pen([sq[1], sq[3]], { ink: 'sepia', w: Math.max(1.4, r * 0.025), p: 0.85, dots: false });
  p.text('30', x - s * 0.55, y - s * 1.12, { size: r * 0.2, ink: 'sepia', rot: 0.05 });
  p.text('1;24,51,10', x + s * 0.05, y - s * 0.1, { size: r * 0.17, ink: 'sepia', rot: 0.8 });
  p.text('42;25,35', x, y + s * 0.55, { size: r * 0.16, ink: 'sepia', rot: 0.05 });
  p.outline(disc, { ink: 'sepia', w: Math.max(1.8, r * 0.03), p: 0.9 });
  return disc;
}

/** Open book with lines or formulas on both pages. */
export function book(p: Painter, x: number, y: number, w: number, h: number, o: { color?: string; cover?: string; left?: string[]; right?: string[]; size?: number } = {}): void {
  const cover = o.cover ?? C.brick;
  const pageC = o.color ?? C.ivory;
  const back: Pt[] = [[x - w / 2 - 6, y - h / 2 + 8], [x + w / 2 + 6, y - h / 2 + 8], [x + w / 2 + 8, y + h / 2 + 8], [x - w / 2 - 8, y + h / 2 + 8]];
  p.fill(back, cover, { w: 5, p: 1, passes: 1 });
  p.glaze([[x - w / 2 - 8, y + h / 2], [x + w / 2 + 8, y + h / 2], [x + w / 2 + 8, y + h / 2 + 8], [x - w / 2 - 8, y + h / 2 + 8]], C.night, 0.22);
  p.outline(back, { w: 1.8, p: 0.8 });
  // the edges of the pages under each side, fanned toward the spine
  for (const s of [-1, 1]) {
    for (let k = 1; k <= 3; k++) {
      p.pen([[x + s * 6, y + h / 2 + 4 + k * 1.6], [x + (s * w) / 4, y + h / 2 - 4 + k * 1.9], [x + (s * w) / 2 + s * 2, y + h / 2 + k * 1.9]], { ink: 'sepia', w: 1, p: 0.45, dots: false, smooth: 2 });
    }
  }
  // a ribbon marker hanging from the spine
  const rib: Pt[] = [[x + 2, y + h / 2 + 2], [x + 6, y + h / 2 + h * 0.18], [x + 3, y + h / 2 + h * 0.3]];
  p.wax(rib, C.red, { w: Math.max(4, w * 0.025), p: 1, hand: 0.3 });
  for (const s of [-1, 1]) {
    const pg: Pt[] = smooth(
      [
        [x, y - h / 2 + 10],
        [x + (s * w) / 4, y - h / 2],
        [x + (s * w) / 2, y - h / 2 + 4],
        [x + (s * w) / 2, y + h / 2],
        [x + (s * w) / 4, y + h / 2 - 4],
        [x, y + h / 2 + 4],
      ],
      true,
      1
    );
    p.fill(pg, pageC, { w: 5, p: 1, passes: 1, angle: 0, lit: 0.34 });
    // the page curves down into the gutter: a shadow along the spine
    p.clip(pg, () => p.glaze(rect(s < 0 ? x - w * 0.09 : x, y - h / 2, w * 0.09, h + 8), C.umber, 0.2));
    p.outline(pg, { w: 1.6, p: 0.75 });
    const lines = s < 0 ? o.left : o.right;
    const size = o.size ?? h / 9;
    if (lines) {
      lines.forEach((ln, i) => p.text(ln, x + (s * w) / 4, y - h / 2 + size * (i + 1.3), { size, ink: 'dark' }));
    } else {
      for (let i = 0; i < 7; i++) {
        const yy = y - h / 2 + 18 + i * (h - 30) / 7;
        p.pen([[x + s * 12, yy], [x + (s * w) / 2 - s * 10, yy]], { ink: 'dark', w: 1.2, p: 0.45, dots: false });
      }
    }
  }
}

/** Drawing compass (dividers) standing with legs apart: a handle, a hinge with its screw, steel points. */
export function compass(p: Painter, x: number, y: number, len: number, spread = 0.45, rot = 0, color: string = C.brass): void {
  const top: Pt = rotate([[x, y - len]], x, y, rot)[0];
  const lw = Math.max(3, len * 0.05);
  for (const s of [-1, 1]) {
    const foot = rotate([[x + s * Math.sin(spread) * len, y - len + Math.cos(spread) * len]], x, y, rot)[0];
    const knee: Pt = [lerp(top[0], foot[0], 0.84), lerp(top[1], foot[1], 0.84)];
    // brass leg, tapering, then the steel point
    p.wax([top, knee], color, { w: lw, p: 1, hand: 0 });
    p.wax([top, knee], shade(color, s < 0 ? 0.35 : -0.25), { w: lw * 0.35, p: 0.8, hand: 0 });
    p.wax([knee, foot], C.slate, { w: lw * 0.55, p: 1, hand: 0 });
    p.pen([top, foot], { w: 1.4, p: 0.7, dots: false, wobble: 0 });
  }
  const hr = Math.max(4, len * 0.085);
  p.fill(ellipse(top[0], top[1], hr, hr, 16), shade(color, -0.08), { w: 3, p: 1, passes: 1 });
  p.outline(ellipse(top[0], top[1], hr, hr, 16), { w: 1.4, p: 0.8 });
  p.pen([[top[0] - hr * 0.5, top[1]], [top[0] + hr * 0.5, top[1]]], { ink: 'dark', w: 1.1, p: 0.7, dots: false, wobble: 0 });
  const hand = rotate([[x, y - len - hr * 2.4]], x, y, rot)[0];
  p.wax([[top[0], top[1] - hr * 0.8], hand], shade(color, -0.15), { w: hr * 0.7, p: 1, hand: 0 });
  p.spot(hand[0], hand[1], hr * 0.5, shade(color, 0.1));
}

/** Astrolabe: a brass disc with rete, scales and star pointers. Returns its rim. */
export function astrolabe(p: Painter, x: number, y: number, r: number, o: { hollow?: boolean } = {}): Pt[] {
  const rim = circle(x, y, r * 1.12, 64);
  const inner = circle(x, y, r, 64);
  p.fill(rim, C.brass, { w: Math.max(6, r * 0.06), p: 1, angle: 40, lit: 0.5 });
  // the throne (kursi) with its ring
  const throne = smooth([[x - r * 0.25, y - r * 1.08], [x - r * 0.18, y - r * 1.32], [x, y - r * 1.4], [x + r * 0.18, y - r * 1.32], [x + r * 0.25, y - r * 1.08]], false, 2);
  p.fill(throne.concat([[x, y - r]]), C.brass, { w: 5, p: 1, passes: 1 });
  p.outline(throne.concat([[x, y - r]]), { w: 2, p: 0.85 });
  p.outline(circle(x, y - r * 1.5, r * 0.11, 20), { ink: C.bronze, w: Math.max(3, r * 0.03), p: 1 });
  for (let i = 0; i < 72; i++) {
    const a = (i / 72) * TAU;
    const l = i % 6 === 0 ? 0.1 : 0.05;
    p.pen([[x + Math.cos(a) * r * 1.11, y + Math.sin(a) * r * 1.11], [x + Math.cos(a) * r * (1.11 - l), y + Math.sin(a) * r * (1.11 - l)]], { ink: 'sepia', w: 1.3, p: 0.75, dots: false, wobble: 0 });
  }
  p.outline(rim, { w: 2.4, p: 0.9 });
  if (!o.hollow) {
    p.fill(inner, C.gold, { w: 8, p: 1 });
    for (let k = 1; k < 4; k++) p.outline(circle(x, y + r * 0.1 * k, r * (1 - k * 0.2), 40), { ink: 'sepia', w: 1.3, p: 0.6 });
  }
  return inner;
}

/** Rete drawn over a portal: the open star map of an astrolabe. */
export function rete(p: Painter, x: number, y: number, r: number): void {
  const R = rng('rete', x, y);
  p.outline(circle(x + r * 0.12, y - r * 0.05, r * 0.62, 40), { ink: C.bronze, w: Math.max(3, r * 0.035), p: 1 });
  p.pen([[x - r, y], [x + r, y]], { ink: C.bronze, w: Math.max(3, r * 0.03), p: 0.95, dots: false, wobble: 0 });
  p.pen([[x, y - r], [x, y + r]], { ink: C.bronze, w: Math.max(3, r * 0.03), p: 0.95, dots: false, wobble: 0 });
  for (let i = 0; i < 9; i++) {
    const a = R() * TAU;
    const d = r * (0.45 + R() * 0.5);
    const tip: Pt = [x + Math.cos(a) * d, y + Math.sin(a) * d];
    const base: Pt = [x + Math.cos(a) * d * 0.7, y + Math.sin(a) * d * 0.7];
    p.pen(smooth([base, [lerp(base[0], tip[0], 0.5) + 6, lerp(base[1], tip[1], 0.5) - 6], tip], false, 1), { ink: C.bronze, w: Math.max(2.5, r * 0.025), p: 1, dots: false });
    p.dot(tip[0], tip[1], Math.max(2.5, r * 0.025), C.bronze);
  }
}

/** Balance scale. */
export function balance(p: Painter, x: number, y: number, s: number, tilt = 0.08, leftLoad = '', rightLoad = ''): void {
  p.wax([[x, y], [x, y - s]], C.bronze, { w: s * 0.05, p: 1, hand: 0 });
  const base = ellipse(x, y, s * 0.25, s * 0.06, 16);
  p.fill(base, C.bronze, { w: 4, p: 1, passes: 1 });
  p.outline(base, { w: 1.8, p: 0.8 });
  const L: Pt = [x - s * 0.55 * Math.cos(tilt), y - s - s * 0.55 * Math.sin(tilt)];
  const Rr: Pt = [x + s * 0.55 * Math.cos(tilt), y - s + s * 0.55 * Math.sin(tilt)];
  p.wax([L, Rr], C.brass, { w: s * 0.04, p: 1, hand: 0 });
  p.pen([L, Rr], { w: 1.5, p: 0.7, dots: false, wobble: 0 });
  for (const [pt, load] of [
    [L, leftLoad],
    [Rr, rightLoad],
  ] as Array<[Pt, string]>) {
    const pan = [...arc(pt[0], pt[1] + s * 0.42, s * 0.2, s * 0.08, 0, Math.PI, 12)] as Pt[];
    p.pen([pt, [pt[0] - s * 0.2, pt[1] + s * 0.42]], { w: 1.3, p: 0.7, dots: false, wobble: 0 });
    p.pen([pt, [pt[0] + s * 0.2, pt[1] + s * 0.42]], { w: 1.3, p: 0.7, dots: false, wobble: 0 });
    p.fill(pan, C.brass, { w: 4, p: 1, passes: 1 });
    p.outline(pan, { w: 1.6, p: 0.8 });
    if (load) p.text(load, pt[0], pt[1] + s * 0.3, { size: s * 0.16, ink: 'dark' });
  }
}

/** Gear wheel. Returns the outline. */
export function gear(p: Painter, x: number, y: number, r: number, teeth: number, color: string = C.brass, rot = 0, o: { hub?: boolean; spokes?: number } = {}): Pt[] {
  const pts: Pt[] = [];
  const n = teeth * 4;
  for (let i = 0; i < n; i++) {
    const a = rot + (i / n) * TAU;
    const k = i % 4;
    const rr = k === 1 || k === 2 ? r : r * 0.86;
    pts.push([x + Math.cos(a) * rr, y + Math.sin(a) * rr]);
  }
  p.fill(pts, color, { w: Math.max(4, r * 0.08), p: 1, angle: 30, lit: 0.45 });
  p.fill(circle(x + r * 0.2, y + r * 0.2, r * 0.7, 30), shade(color, -0.15), { w: 4, p: 0.5, passes: 1, under: 0 });
  p.outline(pts, { w: Math.max(1.5, r * 0.025), p: 0.85 });
  if (o.spokes) {
    for (let i = 0; i < o.spokes; i++) {
      const a = rot + (i / o.spokes) * TAU;
      p.pen([[x + Math.cos(a) * r * 0.2, y + Math.sin(a) * r * 0.2], [x + Math.cos(a) * r * 0.72, y + Math.sin(a) * r * 0.72]], { w: Math.max(1.5, r * 0.03), p: 0.7, dots: false });
    }
    p.outline(circle(x, y, r * 0.74, 30), { w: Math.max(1.4, r * 0.02), p: 0.6 });
  }
  if (o.hub !== false) {
    const hub = circle(x, y, r * 0.18, 16);
    p.fill(hub, shade(color, -0.2), { w: 4, p: 1, passes: 1 });
    p.outline(hub, { w: 1.6, p: 0.8 });
  }
  return pts;
}

/** Blackboard with chalk lines of text. */
export function blackboard(p: Painter, x: number, y: number, w: number, h: number, lines: string[], o: { color?: string; size?: number; frame?: string; align?: CanvasTextAlign } = {}): Pt[] {
  const frame = rect(x - w / 2 - 12, y - h / 2 - 12, w + 24, h + 24);
  p.fill(frame, o.frame ?? C.umber, { w: 6, p: 1, angle: 0 });
  p.outline(frame, { w: 2, p: 0.8 });
  const board = rect(x - w / 2, y - h / 2, w, h);
  p.fill(board, o.color ?? '#2f4a3e', { w: 16, p: 1, angle: 20, cross: true, under: 0.9 });
  const R = rng('chalk', x, y);
  for (let i = 0; i < (o.color ? 0 : 10); i++) {
    const cx = x + (R() - 0.5) * w * 0.9;
    const cy = y + (R() - 0.5) * h * 0.9;
    p.wax([[cx - 40, cy], [cx + 40, cy + (R() - 0.5) * 10]], '#6d8a7c', { w: 16, p: 0.4, alpha: 0.5 });
  }
  const size = o.size ?? Math.min(h / (lines.length + 1), 40);
  const align = o.align ?? 'left';
  lines.forEach((ln, i) => {
    const tx = align === 'left' ? x - w / 2 + 24 : x;
    p.text(ln, tx, y - h / 2 + size * (i + 1), { size, ink: '#f4f1e6', align, alpha: 0.95 });
  });
  p.outline(board, { w: 1.6, p: 0.6 });
  return board;
}

export function candle(p: Painter, x: number, y: number, s: number, o: { halo?: boolean } = {}): void {
  p.glaze(ellipse(x, y + 2, s * 0.5, s * 0.12, 16), C.cocoa, 0.2);
  p.glow(1);
  if (o.halo !== false) candleHalo(p, x, y, s);
  const body = rect(x - s * 0.18, y - s, s * 0.36, s);
  p.fill(body, C.ivory, { w: 4, p: 1, passes: 1, angle: 88 });
  p.glaze(rect(x + s * 0.03, y - s, s * 0.15, s), C.sand, 0.45);
  // melted wax drip & wick
  p.wax([[x - s * 0.1, y - s], [x - s * 0.11, y - s * 0.72]], C.cream, { w: Math.max(3, s * 0.08), p: 0.95, hand: 0.15 });
  p.pen([[x, y - s], [x, y - s * 1.07]], { ink: 'dark', w: 1.4, p: 0.85, dots: false, wobble: 0 });
  p.outline(body, { w: 1.5, p: 0.8 });
  const outer = smooth([[x, y - s * 1.58], [x + s * 0.15, y - s * 1.18], [x, y - s * 1.03], [x - s * 0.15, y - s * 1.18]], true, 2);
  const mid = smooth([[x, y - s * 1.46], [x + s * 0.1, y - s * 1.18], [x, y - s * 1.05], [x - s * 0.1, y - s * 1.18]], true, 2);
  const core = ellipse(x, y - s * 1.17, s * 0.055, s * 0.11, 12);
  p.fill(outer, C.tangerine, { w: 3, p: 1, passes: 1 });
  p.fill(mid, C.marigold, { w: 3, p: 1, passes: 1 });
  p.fill(core, C.ivory, { w: 2, p: 1, passes: 1 });
  p.glow(0);
  const plate = ellipse(x, y, s * 0.46, s * 0.1, 16);
  p.fill(plate, C.brass, { w: 3, p: 1, passes: 1 });
  p.outline(plate, { w: 1.5, p: 0.8 });
}

/** The warm light around a candle flame, for drawing in a layer behind whoever sits by it. */
export function candleHalo(p: Painter, x: number, y: number, s: number): void {
  p.with({ glow: 1 }, () => p.light(x, y - s * 1.45, s * 5.2, C.marigold, 0.36));
}

/**
 * Barrel seen from its end, slightly in perspective: bulging staves, iron hoops
 * with rivets. Returns the end disc, for the scene to fill (and to draw the head on).
 */
export function barrelEnd(p: Painter, x: number, y: number, r: number, depth: number): Pt[] {
  const shape: Pt[] = [...arc(x - depth, y, r * 0.35, r * 0.92, Math.PI * 0.5, Math.PI * 1.5, 16), [x, y - r], [x, y + r]];
  groundShadow(p, x - depth * 0.4, y + r + 2, depth + r * 0.5, Math.max(5, r * 0.12));
  p.fill(shape, C.umber, { w: 8, p: 1, angle: 0 });
  p.clip(shape, () => {
    // the staves bulge: their seams bow out toward the middle
    for (let i = 1; i < 6; i++) {
      const v = -1 + (i * 2) / 6;
      p.pen([[x - depth * 1.02, y + v * r * 0.9], [x - depth * 0.55, y + v * r * 1.02], [x, y + v * r]], { ink: 'sepia', w: 1.5, p: 0.5, dots: false, smooth: 2 });
    }
    p.glaze(rect(x - depth * 1.2, y - r, depth * 1.3, r * 0.4), shade(C.umber, 0.35), 0.3);
    p.glaze(rect(x - depth * 1.2, y + r * 0.45, depth * 1.3, r * 0.6), C.night, 0.22);
  });
  for (const t of [0.15, 0.7]) {
    const hx = lerp(x, x - depth, t);
    p.wax([[hx, y - r * 0.99], [hx - depth * 0.08, y], [hx, y + r * 0.99]], C.slate, { w: r * 0.1, p: 1, hand: 0 });
    for (const v of [-0.6, 0, 0.6]) p.dot(hx - depth * 0.04 * (1 - Math.abs(v)), y + v * r, Math.max(1.4, r * 0.03), C.charcoal, 0.9);
  }
  p.outline(shape, { w: 2, p: 0.8 });
  const end = ellipse(x, y, r * 0.42, r, 48);
  return end;
}

/** Glass prism, side view (a triangle with a light edge). */
export function prism(p: Painter, x: number, y: number, s: number): Pt[] {
  p.glaze(ellipse(x, y + s * 0.43, s * 0.62, s * 0.1, 18), C.indigo, 0.16);
  const tri: Pt[] = [[x - s * 0.6, y + s * 0.4], [x, y - s * 0.65], [x + s * 0.6, y + s * 0.4]];
  p.glaze(tri, C.mist, 0.72);
  p.clip(tri, () => {
    p.glaze([[x, y - s * 0.65], [x + s * 0.6, y + s * 0.4], [x + s * 0.08, y + s * 0.4]], C.aqua, 0.25);
    p.wax([[x - s * 0.38, y + s * 0.3], [x - s * 0.04, y - s * 0.48]], C.white, { w: Math.max(4, s * 0.08), p: 0.75, hand: 0.1 });
    p.wax([[x - s * 0.16, y + s * 0.3], [x + s * 0.06, y - s * 0.22]], C.ivory, { w: Math.max(3, s * 0.05), p: 0.55, hand: 0.1 });
  });
  p.outline(tri, { w: 2, p: 0.88 });
  return tri;
}

/** Desk globe on a stand, the sphere itself returned so a scene can carve it. */
export function globeStand(p: Painter, x: number, y: number, r: number): void {
  const base = ellipse(x, y + r * 1.55, r * 0.55, r * 0.12, 20);
  p.wax([[x, y + r * 1.05], [x, y + r * 1.5]], C.bronze, { w: r * 0.1, p: 1, hand: 0 });
  p.fill(base, C.umber, { w: 6, p: 1, passes: 1 });
  p.outline(base, { w: 2, p: 0.8 });
  const mer = arc(x, y, r * 1.12, r * 1.12, -Math.PI * 0.55, Math.PI * 0.75, 30);
  p.wax(mer, C.brass, { w: r * 0.07, p: 1, hand: 0 });
  p.pen(mer, { w: 1.6, p: 0.8, dots: false });
}

/** Laptop, three-quarter view. */
export function laptop(p: Painter, x: number, y: number, w: number, lines: string[]): void {
  const h = w * 0.62;
  const screen: Pt[] = [[x - w / 2, y - h], [x + w / 2, y - h * 1.02], [x + w / 2 - 6, y], [x - w / 2 + 6, y]];
  p.fill(screen, C.charcoal, { w: 6, p: 1, passes: 1 });
  const glass = screen.map(([a, b]) => [lerp(a, x, 0.07), lerp(b, y - h / 2, 0.1)] as Pt);
  p.fill(glass, '#1d2a44', { w: 6, p: 1, passes: 1, under: 0.95 });
  p.light(x, y - h / 2, w * 0.7, C.sky, 0.18);
  const longest = Math.max(...lines.map((l) => l.length));
  const size = Math.min((h * 0.8) / (lines.length + 1), (w * 0.8) / (longest * 0.56));
  p.clip(glass, () => lines.forEach((ln, i) => {
    const color = ln.startsWith('--') ? C.olive : ln.startsWith('theorem') || ln.startsWith('lemma') ? C.lilac : i === lines.length - 1 ? C.lime : '#e8f0ff';
    p.text(ln, glass[0][0] + 14, y - h + size * (i + 1.2), { size, ink: color, align: 'left', font: "'Patrick Hand', monospace", weight: 400 });
  }));
  p.outline(screen, { w: 2, p: 0.85 });
  const kb: Pt[] = [[x - w / 2 + 6, y], [x + w / 2 - 6, y], [x + w / 2 + w * 0.1, y + w * 0.22], [x - w / 2 - w * 0.1, y + w * 0.22]];
  p.glaze(ellipse(x, y + w * 0.23, w * 0.6, w * 0.06, 18), C.indigo, 0.18);
  p.fill(kb, C.ash, { w: 5, p: 1, passes: 1 });
  p.glaze(kb, C.sky, 0.14);
  p.hatch(kb.map(([a, b]) => [lerp(a, x, 0.12), lerp(b, y + w * 0.1, 0.3)] as Pt), { angle: 0, gap: 5, ink: 'dark', p: 0.35 });
  p.outline(kb, { w: 2, p: 0.85 });
}

/** A string of fairy lights along a curve. */
export function fairyLights(p: Painter, pts: Pt[], colors: string[]): void {
  p.pen(pts, { ink: 'dark', w: 1.6, p: 0.7, dots: false });
  for (let i = 1; i < pts.length - 1; i += 2) {
    const [x, y] = pts[i];
    p.light(x, y + 6, 26, colors[i % colors.length], 0.35);
    p.spot(x, y + 6, 5, colors[i % colors.length]);
  }
}

export function potPlant(p: Painter, x: number, y: number, s: number, leaf: string = C.leaf): void {
  const R = rng('plant', x, y);
  const rimY = y - s * 0.6;
  const leafInk = shade(leaf, -0.48);
  const potInk = shade(C.terracotta, -0.48);
  // Dark rich potting soil peeking above the rim
  p.fill(ellipse(x, rimY, s * 0.38, s * 0.08, 16), C.bark, { w: 4, p: 0.95, passes: 1 });
  // Back shaded fronds, then front sunlit fronds with graceful arch & central midribs
  for (let i = 0; i < 11; i++) {
    const t = i / 10;
    const a = -Math.PI / 2 + (t - 0.5) * 2.15 + (R() - 0.5) * 0.2;
    const l = s * (0.68 + 0.45 * Math.sin(t * Math.PI) + R() * 0.25);
    const sx = x + (t - 0.5) * s * 0.34;
    const sy = rimY + s * 0.02;
    const droop = Math.abs(Math.cos(a)) * l * 0.24;
    const mid: Pt = [sx + Math.cos(a) * l * 0.52, sy + Math.sin(a) * l * 0.56 - l * 0.08];
    const tip: Pt = [sx + Math.cos(a) * l, sy + Math.sin(a) * l + droop];
    const nx = -Math.sin(a);
    const ny = Math.cos(a);
    const hw = s * (0.1 + R() * 0.055);
    const leafShape = smooth(
      [
        [sx, sy],
        [mid[0] + nx * hw, mid[1] + ny * hw],
        tip,
        [mid[0] - nx * hw, mid[1] - ny * hw],
      ],
      true,
      2
    );
    const col = i < 4 ? shade(leaf, -0.14) : i % 2 === 0 ? leaf : shade(leaf, 0.14);
    p.fill(leafShape, col, { w: 4, p: 0.95, passes: 1, angle: (a * 180) / Math.PI });
    p.pen(smooth([[sx, sy], mid, tip], false, 2), { ink: shade(col, -0.26), w: 1.2, p: 0.58, dots: false });
    p.outline(leafShape, { ink: leafInk, w: 1.35, p: 0.68 });
  }
  groundShadow(p, x, y + 4, s * 0.48, s * 0.1);
  const pot: Pt[] = [[x - s * 0.4, rimY], [x + s * 0.4, rimY], [x + s * 0.3, y], [x - s * 0.3, y]];
  p.fill(pot, C.terracotta, { w: 5, p: 1, passes: 1, angle: 80, lit: 0.48 });
  p.clip(pot, () => {
    p.glaze(rect(x + s * 0.08, rimY, s * 0.35, s * 0.62), shade(C.terracotta, -0.24), 0.34);
    p.glaze(rect(x - s * 0.36, rimY, s * 0.2, s * 0.62), shade(C.terracotta, 0.18), 0.26);
    p.glaze(rect(x - s * 0.42, rimY, s * 0.84, s * 0.12), shade(C.terracotta, -0.32), 0.28);
  });
  p.outline(pot, { ink: potInk, w: 1.7, p: 0.82 });
  const lip = rect(x - s * 0.44, y - s * 0.66, s * 0.88, s * 0.11);
  p.fill(lip, shade(C.terracotta, 0.08), { w: 4, p: 1, passes: 1 });
  p.outline(lip, { ink: potInk, w: 1.55, p: 0.8 });
}

/** Sailing ship, side view. */
export function ship(p: Painter, x: number, y: number, s: number, o: { sail?: string; hull?: string; f?: number; lateen?: boolean; sails?: number } = {}): void {
  const f = o.f ?? 1;
  const hull: Pt[] = smooth(
    [
      [x - f * s * 0.6, y - s * 0.22],
      [x - f * s * 0.45, y],
      [x + f * s * 0.45, y],
      [x + f * s * 0.7, y - s * 0.28],
    ],
    false,
    2
  );
  const hullShape = hull.concat([[x - f * s * 0.6, y - s * 0.22]]);
  const masts = o.sails ?? 1;
  for (let m = 0; m < masts; m++) {
    const mx = x + f * s * (masts === 1 ? 0.05 : -0.2 + m * 0.4);
    const mh = s * (masts === 1 ? 1.0 : 0.95 - Math.abs(m - (masts - 1) / 2) * 0.15);
    p.wax([[mx, y - s * 0.15], [mx, y - s * 0.15 - mh]], C.bark, { w: Math.max(3, s * 0.035), p: 1, hand: 0 });
    let sail: Pt[];
    if (o.lateen) {
      sail = smooth([[mx - f * s * 0.45, y - s * 0.3], [mx + f * s * 0.05, y - s * 0.15 - mh], [mx + f * s * 0.2, y - s * 0.35]], true, 1);
    } else {
      // a square sail on its yard, bellied by the wind
      const top = y - s * 0.15 - mh * 0.9;
      const bot = y - s * 0.35;
      const hw = s * 0.32;
      const belly = f * s * 0.07;
      sail = [];
      for (let i = 0; i <= 6; i++) sail.push([mx - hw + (2 * hw * i) / 6, top + Math.sin((Math.PI * i) / 6) * s * 0.02]);
      for (let i = 1; i <= 6; i++) {
        const t = i / 6;
        sail.push([mx + hw + s * 0.03 * t + belly * Math.sin(Math.PI * t), top + (bot - top) * t]);
      }
      for (let i = 1; i < 6; i++) {
        const t = i / 6;
        sail.push([mx + hw + s * 0.03 - 2 * (hw + s * 0.03) * t, bot + Math.sin(Math.PI * t) * s * 0.06]);
      }
      for (let i = 0; i <= 6; i++) {
        const t = i / 6;
        sail.push([mx - hw - s * 0.03 * (1 - t) + belly * Math.sin(Math.PI * (1 - t)), bot + (top - bot) * t]);
      }
      p.wax([[mx - hw - s * 0.05, top], [mx + hw + s * 0.05, top]], C.bark, { w: Math.max(2.5, s * 0.03), p: 1, hand: 0.3 });
    }
    p.fill(sail, o.sail ?? C.ivory, { w: 6, p: 1, angle: 80, lit: 0.5 });
    p.outline(sail, { w: 1.8, p: 0.85 });
  }
  p.fill(hullShape, o.hull ?? C.umber, { w: 6, p: 1, angle: 5, lit: 0.42 });
  p.outline(hullShape, { w: 2, p: 0.85 });
  p.pen([[x - s * 0.65, y + 4], [x + s * 0.7, y + 4]], { ink: 'light', w: 1.6, p: 0.6, dots: false });
}

export { shade };
