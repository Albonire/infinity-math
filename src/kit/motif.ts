/**
 * What runs through every drawing: a small snail whose shell is a logarithmic
 * spiral, the same shape at every size, like the zoom itself; and five notches cut
 * side by side, as on the Ishango bone. Each drawing hides both somewhere.
 */
import { Pt, ellipse, smooth } from '../engine/geom';
import { C, shade } from '../engine/palette';
import { Painter } from '../engine/painter';
import { TAU, hashKeys, seeded } from '../engine/rng';

/** Name of the layers and of the tap group the snail is drawn in. */
export const SNAIL = 'snail';
/** Name of the layer of the notches. */
export const TALLY = 'tally';

/**
 * The snail, at (x, y) on the ground, s the radius of its shell, facing f.
 * It creeps back and forth very slowly, its eye stalks lean toward the pointer,
 * and a tap sends it into its shell for a moment.
 */
export function snail(p: Painter, x: number, y: number, s: number, o: { f?: 1 | -1; rho?: number; shell?: string; body?: string } = {}): void {
  const prev = p.layerName;
  const f = o.f ?? 1;
  const rho = o.rho ?? 1;
  const R = seeded(hashKeys(['snail', x, y]));
  const crawl: [number, number, number, number] = [s * 0.5, s * 0.04, 90, R()];
  const body = o.body ?? '#c9b48a';
  const shellC = o.shell ?? C.ochre;
  // the shell's centre sits above the back of the foot
  const cx = x - f * s * 0.15;
  const cy = y - s * 1.05;

  // the foot and head, which pull in when touched
  p.layer(`${SNAIL}:body`, { rho, anim: { pivot: [x, y], wander: crawl, group: SNAIL, shy: true } });
  const foot = smooth(
    [
      [x - f * s * 1.25, y],
      [x - f * s * 1.0, y - s * 0.32],
      [x + f * s * 0.9, y - s * 0.42],
      [x + f * s * 1.35, y - s * 0.75],
      [x + f * s * 1.7, y - s * 0.6],
      [x + f * s * 1.75, y - s * 0.12],
      [x + f * s * 1.5, y + s * 0.02],
    ],
    true,
    2
  );
  p.glaze(ellipse(x + f * s * 0.2, y + s * 0.08, s * 1.7, s * 0.16, 16), C.indigo, 0.2);
  p.fill(foot, body, { w: Math.max(2, s * 0.18), p: 1, passes: 1, angle: 10 });
  p.clip(foot, () => p.glaze(ellipse(x, y - s * 0.05, s * 2, s * 0.14, 14), shade(body, -0.25), 0.4));
  // a silver trail behind
  p.wax([[x - f * s * 1.3, y + s * 0.02], [x - f * s * 3.4, y + s * 0.06]], C.mist, { w: Math.max(2, s * 0.14), p: 0.45, hand: 0.3 });
  p.outline(foot, { w: Math.max(1, s * 0.07), p: 0.75 });

  // eye stalks: they lean toward the pointer, and go in with the head
  const hx = x + f * s * 1.45;
  const hy = y - s * 0.7;
  p.layer(`${SNAIL}:eyes`, { rho, anim: { pivot: [hx, hy], wander: crawl, group: SNAIL, shy: true, look: { at: [hx, hy - s * 0.8], r: s * 0.2 } } });
  for (const k of [-0.18, 0.22]) {
    const tip: Pt = [hx + f * s * (0.35 + k), hy - s * (0.95 - Math.abs(k) * 0.4)];
    p.pen([[hx + f * s * k * 0.3, hy], tip], { ink: shade(body, -0.35), w: Math.max(1, s * 0.09), p: 0.9, dots: false, wobble: 0 });
    p.dot(tip[0], tip[1], Math.max(1, s * 0.09), 'dark', 0.95);
  }

  // the shell: a spiral whose turns grow by the same ratio each time
  p.layer(SNAIL, { rho, anim: { pivot: [x, y], wander: crawl, group: SNAIL, shy: false } });
  const turns = 3.2;
  const b = Math.log(2.6) / TAU;
  const r1 = s;
  const pts: Pt[] = [];
  const n = 90;
  for (let i = 0; i <= n; i++) {
    const th = (i / n) * turns * TAU;
    const r = r1 * Math.exp(b * (th - turns * TAU));
    pts.push([cx + f * Math.cos(th + Math.PI) * r, cy + Math.sin(th + Math.PI) * r * 0.95]);
  }
  const outer = ellipse(cx, cy, s * 1.02, s * 0.97, 24);
  p.fill(outer, shellC, { w: Math.max(2, s * 0.2), p: 1, passes: 1, angle: 40 });
  p.clip(outer, () => {
    p.glaze(ellipse(cx - f * s * 0.3, cy - s * 0.35, s * 0.5, s * 0.35, 14), shade(shellC, 0.45), 0.5);
    p.glaze(ellipse(cx + f * s * 0.35, cy + s * 0.45, s * 0.8, s * 0.45, 14), shade(shellC, -0.3), 0.45);
  });
  p.pen(pts, { ink: shade(shellC, -0.55), w: Math.max(1, s * 0.1), p: 0.9, dots: false, smooth: 1 });
  p.outline(outer, { w: Math.max(1, s * 0.08), p: 0.8 });
  p.hot(SNAIL, ellipse(x + f * s * 0.2, y - s * 0.7, s * 2.4, s * 1.4, 16));
  p.layer(prev);
}

/** Five notches cut side by side, about h long, turned by rot (radians). */
export function tally(p: Painter, x: number, y: number, h: number, o: { rot?: number; ink?: string; rho?: number } = {}): void {
  const prev = p.layerName;
  p.layer(TALLY, { rho: o.rho ?? 1 });
  const rot = o.rot ?? 0;
  const c = Math.cos(rot);
  const s = Math.sin(rot);
  const R = seeded(hashKeys(['tally', x, y]));
  const gap = h * 0.22;
  for (let i = 0; i < 5; i++) {
    const u = (i - 2) * gap;
    const len = h * (0.88 + R() * 0.24);
    const a: Pt = [x + u * c + (len / 2) * s, y + u * s - (len / 2) * c];
    const e: Pt = [x + u * c - (len / 2) * s + (R() - 0.5) * h * 0.06, y + u * s + (len / 2) * c];
    p.pen([a, e], { ink: o.ink ?? 'dark', w: Math.max(1.2, h * 0.07), p: 0.85, dots: false, wobble: 0.2 });
  }
  p.layer(prev);
}
