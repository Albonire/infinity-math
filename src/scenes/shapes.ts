/** Outlines shared by the drawings, mostly for portals. */
import { Pt, smooth } from '../engine/geom';
import { rng } from '../engine/rng';

/** A closed organic outline: an ellipse whose radius wanders smoothly. */
export function organic(cx: number, cy: number, rx: number, ry: number, seed: string, wobble = 0.08, n = 72): Pt[] {
  const R = rng('organic', seed);
  const k = 5;
  const amp = Array.from({ length: k }, () => (R() - 0.5) * 2 * wobble);
  const ph = Array.from({ length: k }, () => R() * Math.PI * 2);
  const out: Pt[] = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    let r = 1;
    for (let j = 0; j < k; j++) r += (amp[j] * Math.sin(a * (j + 2) + ph[j])) / (j + 1);
    out.push([cx + Math.cos(a) * rx * r, cy + Math.sin(a) * ry * r]);
  }
  return out;
}

/** Rounded rectangle centred at (cx, cy). */
export function roundRect(cx: number, cy: number, w: number, h: number, r: number, per = 8): Pt[] {
  const x0 = cx - w / 2;
  const y0 = cy - h / 2;
  const x1 = cx + w / 2;
  const y1 = cy + h / 2;
  const out: Pt[] = [];
  const corner = (ox: number, oy: number, a0: number) => {
    for (let i = 0; i <= per; i++) {
      const a = a0 + (i / per) * (Math.PI / 2);
      out.push([ox + Math.cos(a) * r, oy + Math.sin(a) * r]);
    }
  };
  corner(x1 - r, y1 - r, 0);
  corner(x0 + r, y1 - r, Math.PI / 2);
  corner(x0 + r, y0 + r, Math.PI);
  corner(x1 - r, y0 + r, Math.PI * 1.5);
  return out;
}

/** Signed area (positive when counter-clockwise in y-down coordinates is clockwise on screen). */
function area(poly: Pt[]): number {
  let a = 0;
  for (let i = 0; i < poly.length; i++) {
    const [x0, y0] = poly[i];
    const [x1, y1] = poly[(i + 1) % poly.length];
    a += x0 * y1 - x1 * y0;
  }
  return a / 2;
}

/**
 * Moves every edge of a closed outline d units outward (negative d: inward),
 * with mitred corners (capped at 3d so sharp tips do not shoot off).
 */
export function offset(poly: Pt[], d: number): Pt[] {
  const s = area(poly) > 0 ? 1 : -1;
  const n = poly.length;
  // outward unit normal of the edge from poly[i] to poly[i + 1]
  const normals = poly.map((p, i) => {
    const q = poly[(i + 1) % n];
    const l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
    return [((q[1] - p[1]) / l) * s, (-(q[0] - p[0]) / l) * s] as Pt;
  });
  return poly.map((p, i) => {
    const n0 = normals[(i - 1 + n) % n];
    const n1 = normals[i];
    let mx = n0[0] + n1[0];
    let my = n0[1] + n1[1];
    const ml = Math.hypot(mx, my);
    if (ml < 1e-9) return [p[0] + n1[0] * d, p[1] + n1[1] * d] as Pt;
    mx /= ml;
    my /= ml;
    const cos = mx * n1[0] + my * n1[1];
    const k = Math.min(3, 1 / Math.max(cos, 1e-3));
    return [p[0] + mx * d * k, p[1] + my * d * k] as Pt;
  });
}

export function inside(poly: Pt[], x: number, y: number): boolean {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i];
    const [xj, yj] = poly[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
}

/** Distance from (x, y) to the outline; negative when the point is outside. */
export function clearance(poly: Pt[], x: number, y: number): number {
  let best = Infinity;
  for (let i = 0; i < poly.length; i++) {
    const [ax, ay] = poly[i];
    const [bx, by] = poly[(i + 1) % poly.length];
    const dx = bx - ax;
    const dy = by - ay;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
    best = Math.min(best, Math.hypot(x - ax - t * dx, y - ay - t * dy));
  }
  return inside(poly, x, y) ? best : -best;
}

/** Closed polyline from straight corners, lightly rounded. */
export function softPoly(corners: Pt[], iterations = 2): Pt[] {
  return smooth(corners, true, iterations);
}
