import type { CSSProperties, ReactElement } from 'react';

/**
 * Small hand-drawn pieces for the interface: every line is a seeded wobbly
 * path drawn twice, the way a crayon goes over its own stroke, and the SVG
 * filter #crayon-line (in InkFilters) roughens and grains it. The same seed
 * always gives the same drawing, so nothing jitters between renders.
 */

type Pt = [number, number];

function rand(seed: number): number {
  const s = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}

/** A polyline as a smooth path, each point nudged by up to `j` units. */
export function wobble(pts: Pt[], seed: number, j: number, closed = false): string {
  const q = pts.map(([x, y], i): Pt => [x + (rand(seed + i * 7.1) - 0.5) * 2 * j, y + (rand(seed + i * 3.7 + 50) - 0.5) * 2 * j]);
  if (q.length < 3) return `M${q.map((p) => p.map((v) => v.toFixed(2)).join(' ')).join(' L')}`;
  // Catmull-Rom through the points, written as cubic Beziers
  const n = q.length;
  const at = (i: number) => (closed ? q[(i + n) % n] : q[Math.max(0, Math.min(n - 1, i))]);
  const f = (v: number) => v.toFixed(2);
  let d = `M${f(q[0][0])} ${f(q[0][1])}`;
  const last = closed ? n : n - 1;
  for (let i = 0; i < last; i++) {
    const p0 = at(i - 1);
    const p1 = at(i);
    const p2 = at(i + 1);
    const p3 = at(i + 2);
    const c1: Pt = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2: Pt = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += ` C${f(c1[0])} ${f(c1[1])} ${f(c2[0])} ${f(c2[1])} ${f(p2[0])} ${f(p2[1])}`;
  }
  return closed ? `${d} Z` : d;
}

/** A line gone over twice with the second pass a little off, as a crayon does. */
function Twice({ pts, seed, j = 0.5, closed, w = 2 }: { pts: Pt[]; seed: number; j?: number; closed?: boolean; w?: number }) {
  return (
    <>
      <path d={wobble(pts, seed, j, closed)} strokeWidth={w} />
      <path d={wobble(pts, seed + 91, j * 1.2, closed)} strokeWidth={w * 0.55} opacity={0.6} />
    </>
  );
}

export type IconName = 'prev' | 'next' | 'pause' | 'play' | 'close';

const ICONS: Record<IconName, (s: number) => ReactElement> = {
  prev: (s) => <Twice pts={[[14, 4.5], [8.5, 10.2], [14.2, 15.6]]} seed={s} />,
  next: (s) => <Twice pts={[[7, 4.5], [12.4, 10.1], [6.8, 15.6]]} seed={s} />,
  pause: (s) => (
    <>
      <Twice pts={[[7.5, 4.8], [7.4, 10], [7.6, 15.3]]} seed={s} w={2.4} />
      <Twice pts={[[13, 4.6], [13.1, 10], [12.9, 15.4]]} seed={s + 5} w={2.4} />
    </>
  ),
  play: (s) => <Twice pts={[[7, 4.4], [15.6, 10], [7.2, 15.7]]} seed={s} closed w={2.1} />,
  close: (s) => (
    <>
      <Twice pts={[[5.5, 5.5], [10.2, 10.1], [14.6, 14.7]]} seed={s} />
      <Twice pts={[[14.4, 5.4], [10, 10], [5.6, 14.6]]} seed={s + 5} />
    </>
  ),
};

/** A 20 x 20 icon drawn in crayon, in the current text colour. */
export function CrayonIcon({ name, size = 20 }: { name: IconName; size?: number }) {
  const seed = name.length * 17 + name.charCodeAt(0);
  return (
    <svg className="crayon-icon" width={size} height={size} viewBox="0 0 20 20" aria-hidden="true" focusable="false">
      <g fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" filter="url(#crayon-line)">
        {ICONS[name](seed)}
      </g>
    </svg>
  );
}

/**
 * A loop scribbled round something, drawn on from nothing when it appears
 * (give it a new key to draw it again). It fills its box.
 */
export function ScribbleRing({ seed = 1, className }: { seed?: number; className?: string }) {
  // a bit more than one turn, so the ends overlap like a quick circle by hand
  const pts: Pt[] = [];
  const turns = 1.18;
  const steps = 14;
  for (let i = 0; i <= steps; i++) {
    const a = -2.1 + (i / steps) * turns * Math.PI * 2;
    const r = 1 + (i / steps) * 0.12;
    pts.push([20 + Math.cos(a) * 15.5 * r, 20 + Math.sin(a) * 13.5 * r]);
  }
  return (
    <svg className={`scribble-ring ${className ?? ''}`} viewBox="0 0 40 40" aria-hidden="true" focusable="false">
      <path d={wobble(pts, seed * 13, 1.1)} pathLength={1} fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" filter="url(#crayon-line)" />
    </svg>
  );
}

/** A wavy crayon underline that draws itself across its box. */
export function Underline({ seed = 3, className }: { seed?: number; className?: string }) {
  const pts: Pt[] = [];
  for (let i = 0; i <= 8; i++) pts.push([2 + i * 24.5, 6 + Math.sin(i * 1.3 + seed) * 1.6]);
  return (
    <svg className={`crayon-underline ${className ?? ''}`} viewBox="0 0 200 12" preserveAspectRatio="none" aria-hidden="true" focusable="false">
      <path d={wobble(pts, seed * 7, 0.8)} pathLength={1} fill="none" stroke="currentColor" strokeWidth={3} strokeLinecap="round" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

/** Points along the edge of a w x h sheet, torn: small irregular teeth. */
function tornRect(w: number, h: number, seed: number, tooth: number): Pt[] {
  const out: Pt[] = [];
  const side = (x0: number, y0: number, x1: number, y1: number, k: number) => {
    const len = Math.hypot(x1 - x0, y1 - y0);
    const n = Math.max(2, Math.round(len / 9));
    const nx = -(y1 - y0) / len;
    const ny = (x1 - x0) / len;
    for (let i = 0; i < n; i++) {
      const t = i / n;
      const d = (rand(seed + k * 100 + i) - 0.5) * tooth;
      out.push([x0 + (x1 - x0) * t + nx * d, y0 + (y1 - y0) * t + ny * d]);
    }
  };
  side(0, 0, w, 0, 1);
  side(w, 0, w, h, 2);
  side(w, h, 0, h, 3);
  side(0, h, 0, 0, 4);
  return out;
}

/**
 * A scrap of paper with a crayon outline, held on by tape: drawn in an SVG
 * that stretches to its parent, so put it first inside a positioned box.
 */
export function PaperScrap({
  seed = 1,
  tape = true,
  ratio = 4,
  height = 100,
  tooth = 2.6,
  className,
  style,
}: {
  seed?: number;
  tape?: boolean;
  /** Width over height of the box it will fill, so the torn teeth are not stretched. */
  ratio?: number;
  /** Rough height of that box in CSS pixels, so the teeth come out about pixel sized. */
  height?: number;
  tooth?: number;
  className?: string;
  style?: CSSProperties;
}) {
  const H = height;
  const W = Math.round(H * ratio);
  const edge = tornRect(W, H, seed, tooth);
  const d = `M${edge.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join(' L')} Z`;
  return (
    <span className={`paper-scrap ${className ?? ''}`} style={style} aria-hidden="true">
      <svg viewBox={`-2 -2 ${W + 4} ${H + 4}`} preserveAspectRatio="none" focusable="false">
        <path d={d} className="paper-fill" />
        <path d={d} className="paper-edge" fill="none" vectorEffect="non-scaling-stroke" filter="url(#crayon-line)" />
      </svg>
      {tape && (
        <>
          <span className="tape tape-l" />
          <span className="tape tape-r" />
        </>
      )}
    </span>
  );
}
