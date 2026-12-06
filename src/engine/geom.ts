import { Rng, TAU, lerp } from './rng';

export type Pt = [number, number];

export function ellipse(cx: number, cy: number, rx: number, ry: number, n = 40, rot = 0): Pt[] {
  const pts: Pt[] = [];
  const c = Math.cos(rot);
  const s = Math.sin(rot);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU;
    const x = Math.cos(a) * rx;
    const y = Math.sin(a) * ry;
    pts.push([cx + x * c - y * s, cy + x * s + y * c]);
  }
  return pts;
}

export function circle(cx: number, cy: number, r: number, n = 40): Pt[] {
  return ellipse(cx, cy, r, r, n);
}

/** Organic closed shape: an ellipse whose radius wanders smoothly. */
export function blob(cx: number, cy: number, rx: number, ry: number, R: Rng, wobble = 0.12, n = 32): Pt[] {
  const k = 3 + Math.floor(R() * 3);
  const ph = [R() * TAU, R() * TAU, R() * TAU];
  const pts: Pt[] = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU;
    const m =
      1 +
      wobble * (0.6 * Math.sin(a * k + ph[0]) + 0.3 * Math.sin(a * (k + 2) + ph[1]) + 0.2 * Math.sin(a * 7 + ph[2]));
    pts.push([cx + Math.cos(a) * rx * m, cy + Math.sin(a) * ry * m]);
  }
  return pts;
}

/** Puffy cloud / tree-crown outline: scalloped bumps around an ellipse. */
export function scallop(cx: number, cy: number, rx: number, ry: number, bumps: number, R: Rng, depth = 0.18): Pt[] {
  const pts: Pt[] = [];
  const per = 6;
  const n = bumps * per;
  const off = R() * TAU;
  for (let i = 0; i < n; i++) {
    const a = off + (i / n) * TAU;
    const local = (i % per) / per;
    const bump = Math.sin(local * Math.PI);
    const m = 1 - depth + depth * bump * (0.8 + 0.4 * R());
    pts.push([cx + Math.cos(a) * rx * m, cy + Math.sin(a) * ry * m]);
  }
  return pts;
}

export function rect(x: number, y: number, w: number, h: number): Pt[] {
  return [
    [x, y],
    [x + w, y],
    [x + w, y + h],
    [x, y + h],
  ];
}

export function arc(cx: number, cy: number, rx: number, ry: number, a0: number, a1: number, n = 24): Pt[] {
  const pts: Pt[] = [];
  for (let i = 0; i <= n; i++) {
    const a = lerp(a0, a1, i / n);
    pts.push([cx + Math.cos(a) * rx, cy + Math.sin(a) * ry]);
  }
  return pts;
}

/** Chaikin corner cutting. */
export function smooth(pts: Pt[], closed = false, iterations = 2): Pt[] {
  let out = pts;
  for (let it = 0; it < iterations; it++) {
    const next: Pt[] = [];
    const n = out.length;
    if (n < 3) return out;
    const lim = closed ? n : n - 1;
    if (!closed) next.push(out[0]);
    for (let i = 0; i < lim; i++) {
      const a = out[i];
      const b = out[(i + 1) % n];
      next.push([a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25]);
      next.push([a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75]);
    }
    if (!closed) next.push(out[n - 1]);
    out = next;
  }
  return out;
}

/** Catmull-Rom spline through control points. */
export function spline(ctrl: Pt[], perSeg = 8): Pt[] {
  if (ctrl.length < 3) return ctrl.slice();
  const pts: Pt[] = [];
  for (let i = 0; i < ctrl.length - 1; i++) {
    const p0 = ctrl[Math.max(0, i - 1)];
    const p1 = ctrl[i];
    const p2 = ctrl[i + 1];
    const p3 = ctrl[Math.min(ctrl.length - 1, i + 2)];
    for (let j = 0; j < perSeg; j++) {
      const t = j / perSeg;
      const t2 = t * t;
      const t3 = t2 * t;
      const f = (a: number, b: number, c: number, d: number) =>
        0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
      pts.push([f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])]);
    }
  }
  pts.push(ctrl[ctrl.length - 1]);
  return pts;
}

export function bbox(pts: Pt[]): { x0: number; y0: number; x1: number; y1: number } {
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  for (const [x, y] of pts) {
    if (x < x0) x0 = x;
    if (y < y0) y0 = y;
    if (x > x1) x1 = x;
    if (y > y1) y1 = y;
  }
  return { x0, y0, x1, y1 };
}

export function translate(pts: Pt[], dx: number, dy: number): Pt[] {
  return pts.map(([x, y]) => [x + dx, y + dy] as Pt);
}

export function mirrorX(pts: Pt[], cx: number): Pt[] {
  return pts.map(([x, y]) => [2 * cx - x, y] as Pt);
}

export function rotate(pts: Pt[], cx: number, cy: number, a: number): Pt[] {
  const c = Math.cos(a);
  const s = Math.sin(a);
  return pts.map(([x, y]) => {
    const dx = x - cx;
    const dy = y - cy;
    return [cx + dx * c - dy * s, cy + dx * s + dy * c] as Pt;
  });
}

/**
 * Turns a centre line with per-point widths into a closed outline, used for limbs,
 * sleeves, branches and anything else that should be drawn as a filled tapered shape.
 */
export function thicken(line: Pt[], widths: number | number[]): Pt[] {
  const n = line.length;
  const left: Pt[] = [];
  const right: Pt[] = [];
  for (let i = 0; i < n; i++) {
    const a = line[Math.max(0, i - 1)];
    const b = line[Math.min(n - 1, i + 1)];
    let dx = b[0] - a[0];
    let dy = b[1] - a[1];
    const len = Math.hypot(dx, dy) || 1;
    dx /= len;
    dy /= len;
    const w = (Array.isArray(widths) ? widths[Math.min(i, widths.length - 1)] : widths) / 2;
    left.push([line[i][0] - dy * w, line[i][1] + dx * w]);
    right.push([line[i][0] + dy * w, line[i][1] - dx * w]);
  }
  return left.concat(right.reverse());
}

/** Resamples a polyline at roughly even spacing. */
export function resample(pts: Pt[], step: number, closed = false): Pt[] {
  const src = closed ? pts.concat([pts[0]]) : pts;
  const out: Pt[] = [src[0]];
  let carry = 0;
  for (let i = 1; i < src.length; i++) {
    const a = src[i - 1];
    const b = src[i];
    const seg = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (seg === 0) continue;
    let d = step - carry;
    while (d <= seg) {
      const t = d / seg;
      out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
      d += step;
    }
    carry = seg - (d - step);
  }
  const last = src[src.length - 1];
  const tail = out[out.length - 1];
  if (!closed && (tail[0] !== last[0] || tail[1] !== last[1])) out.push(last);
  return out;
}

export function lerpPt(a: Pt, b: Pt, t: number): Pt {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
}

/** Two-bone inverse kinematics: returns the elbow (or knee) for a limb reaching from root to target. */
export function ik(root: Pt, target: Pt, l1: number, l2: number, bend: number): Pt {
  const dx = target[0] - root[0];
  const dy = target[1] - root[1];
  const d = Math.min(l1 + l2 - 0.001, Math.max(Math.abs(l1 - l2) + 0.001, Math.hypot(dx, dy)));
  const a = Math.atan2(dy, dx);
  const cosA = (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d);
  const off = Math.acos(Math.max(-1, Math.min(1, cosA))) * bend;
  return [root[0] + Math.cos(a + off) * l1, root[1] + Math.sin(a + off) * l1];
}
