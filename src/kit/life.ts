import { Pt, ellipse, smooth } from '../engine/geom';
import { C, shade } from '../engine/palette';
import { Painter } from '../engine/painter';
import { rng } from '../engine/rng';

/**
 * Small living things that drift through a drawing on their own slow,
 * unrepeating paths. Each one gets its own layer, then drawing returns to the
 * layer that was current before the call.
 */

type Region = { x0: number; x1: number; y0: number; y1: number };

/** A butterfly that wanders over a region and flutters as it goes. */
export function butterfly(
  p: Painter,
  name: string,
  x: number,
  y: number,
  s: number,
  o: { color?: string; spot?: string; rho?: number; range?: [number, number]; period?: number; phase?: number } = {}
): void {
  const back = p.layerName;
  const R = rng('butterfly', name);
  const ph = o.phase ?? R();
  const [ax, ay] = o.range ?? [s * 7, s * 3];
  p.layer(name, {
    rho: o.rho ?? 1,
    anim: { pivot: [x, y], wander: [ax, ay, o.period ?? 16 + R() * 8, ph], rot: [0.22, 0.42 + R() * 0.12, ph] },
  });
  const color = o.color ?? C.marigold;
  const spot = o.spot ?? shade(color, -0.3);
  for (const side of [-1, 1]) {
    // fore wing tilted up, hind wing smaller and lower
    const fore = ellipse(x + side * s * 0.55, y - s * 0.32, s * 0.6, s * 0.42, 14, side * -0.5);
    const hind = ellipse(x + side * s * 0.4, y + s * 0.3, s * 0.36, s * 0.3, 12, side * 0.4);
    p.fill(hind, shade(color, -0.08), { w: 3, p: 1, angle: 40 });
    p.fill(fore, color, { w: 3, p: 1, angle: 40 });
    p.spot(x + side * s * 0.7, y - s * 0.4, s * 0.13, spot);
    p.outline(fore, { w: 1.1, p: 0.8 });
    p.outline(hind, { w: 1.1, p: 0.8 });
  }
  p.wax([[x, y - s * 0.35], [x, y + s * 0.45]], C.night, { w: s * 0.16, p: 1, hand: 0.2 });
  p.pen(smooth([[x, y - s * 0.35], [x - s * 0.18, y - s * 0.75], [x - s * 0.3, y - s * 0.85]], false, 2), { w: 0.8, p: 0.8, dots: false });
  p.pen(smooth([[x, y - s * 0.35], [x + s * 0.18, y - s * 0.75], [x + s * 0.3, y - s * 0.85]], false, 2), { w: 0.8, p: 0.8, dots: false });
  p.layer(back);
}

/** Fireflies: warm points that wander and glow in and out, in a few unsynchronised groups. */
export function fireflies(p: Painter, name: string, region: Region, n: number, o: { rho?: number; color?: string; groups?: number } = {}): void {
  const back = p.layerName;
  const R = rng('fireflies', name);
  const groups = o.groups ?? 3;
  const color = o.color ?? '#ffe27a';
  for (let g = 0; g < groups; g++) {
    const cx = (region.x0 + region.x1) / 2;
    const cy = (region.y0 + region.y1) / 2;
    p.layer(`${name}:${g}`, {
      rho: o.rho ?? 1,
      anim: { pivot: [cx, cy], wander: [40 + R() * 30, 24 + R() * 18, 18 + R() * 10, R()], pulse: [3.4 + R() * 2.6, R(), 0.12] },
    });
    p.with({ glow: 1 }, () => {
      for (let i = g; i < n; i += groups) {
        const x = region.x0 + R() * (region.x1 - region.x0);
        const y = region.y0 + R() * (region.y1 - region.y0);
        p.light(x, y, 26, color, 0.5);
        p.spot(x, y, 3.2, '#fff6c8', 1);
      }
    });
  }
  p.layer(back);
}

/** Dust turning slowly in a beam of light, or chalk dust by a board. */
export function motes(p: Painter, name: string, region: Region | Pt[], n: number, o: { rho?: number; color?: string; groups?: number; size?: number } = {}): void {
  const back = p.layerName;
  const R = rng('motes', name);
  const groups = o.groups ?? 2;
  const color = o.color ?? C.ivory;
  const size = o.size ?? 2.4;
  const pick = (): Pt => {
    if (Array.isArray(region)) {
      // inside a quadrilateral beam: blend the two long edges
      const [a, b, c, d] = region;
      const u = R();
      const v = R();
      const top: Pt = [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u];
      const bot: Pt = [d[0] + (c[0] - d[0]) * u, d[1] + (c[1] - d[1]) * u];
      return [top[0] + (bot[0] - top[0]) * v, top[1] + (bot[1] - top[1]) * v];
    }
    return [region.x0 + R() * (region.x1 - region.x0), region.y0 + R() * (region.y1 - region.y0)];
  };
  for (let g = 0; g < groups; g++) {
    const pts = Array.from({ length: Math.ceil(n / groups) }, pick);
    const cx = pts.reduce((s, q) => s + q[0], 0) / pts.length;
    const cy = pts.reduce((s, q) => s + q[1], 0) / pts.length;
    p.layer(`${name}:${g}`, {
      rho: o.rho ?? 1,
      anim: { pivot: [cx, cy], wander: [10 + R() * 10, 14 + R() * 10, 22 + R() * 12, R()], rot: [0.05, 30 + R() * 10, R()], pulse: [7 + R() * 5, R(), 0.35] },
    });
    for (const [x, y] of pts) p.spot(x, y, size * (0.6 + R() * 0.8), color, 0.9);
  }
  p.layer(back);
}
