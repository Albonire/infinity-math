import { Pt, arc, blob, circle, ellipse, rect, smooth, spline, thicken } from '../engine/geom';
import { C, shade } from '../engine/palette';
import { Painter } from '../engine/painter';
import { rng } from '../engine/rng';
import { birds, disc, flowers, grassTufts, land, pebbles, reeds, ridge, sky, stars, streak, tree, water, glitter } from '../kit/nature';
import { person } from '../kit/people';
import { fireflies, steam } from '../kit/life';
import { SceneDef, portalOf } from './types';
import { offset, organic } from './shapes';
import { snail, tally } from '../kit/motif';

const ID = 'ishango';
const P = portalOf(ID);

/** The mouth of a rock shelter above the shore, worn round all the way. */
const MOUTH: Pt[] = organic(P.x, P.y - 6, 222, 196, 'ishango-cave', 0.07);

function hut(p: Painter, x: number, y: number, s: number): void {
  p.glaze(ellipse(x + s * 0.08, y + 4, s * 1.04, s * 0.16, 20), C.cocoa, 0.22);
  const dome = smooth(
    [
      [x - s, y],
      [x - s * 0.95, y - s * 0.5],
      [x - s * 0.5, y - s * 0.92],
      [x, y - s * 1.02],
      [x + s * 0.5, y - s * 0.92],
      [x + s * 0.95, y - s * 0.5],
      [x + s, y],
    ],
    true,
    2
  );
  p.fill(dome, C.wheat, { w: 9, angle: 80, p: 1, cross: true });
  p.clip(dome, () => {
    p.glaze(rect(x + s * 0.12, y - s * 1.05, s, s * 1.1), C.umber, 0.22);
    p.glaze(ellipse(x - s * 0.32, y - s * 0.62, s * 0.42, s * 0.34, 16), C.ivory, 0.28);
  });
  const R = rng('hut', x);
  for (let i = 0; i < 26; i++) {
    const a = Math.PI + (i / 25) * Math.PI;
    p.pen(
      [
        [x + Math.cos(a) * s * 0.2, y - s * 0.95 - Math.sin(a) * -s * 0.02],
        [x + Math.cos(a) * s * (0.92 + R() * 0.08), y + Math.sin(a) * s * 0.95 * (0.9 + R() * 0.1) + s * 0.02],
      ],
      { ink: 'sepia', w: 1.6, p: 0.55, dots: false }
    );
  }
  const door = smooth([[x - s * 0.22, y], [x - s * 0.2, y - s * 0.42], [x + s * 0.2, y - s * 0.42], [x + s * 0.22, y]], false, 2);
  p.fill(door.concat([[x + s * 0.22, y], [x - s * 0.22, y]]), C.cocoa, { w: 6, p: 1 });
  p.outline(dome, { w: 2.2, p: 0.8 });
}

function hippo(p: Painter, x: number, y: number, s: number, f = 1): void {
  // only the top shows: back, head, eye bumps, ears and nostrils above the waterline
  const wl = y + s * 0.1;
  const hump = ellipse(x - f * s * 0.62, y + s * 0.08, s * 0.5, s * 0.2, 20);
  const head = blob(x + f * s * 0.1, y, s * 0.48, s * 0.22, rng('hippo', x), 0.05, 24);
  const muzzle = ellipse(x + f * s * 0.55, y + s * 0.02, s * 0.26, s * 0.19, 18);
  const eye = ellipse(x + f * s * 0.02, y - s * 0.22, s * 0.11, s * 0.1, 12);
  const ears = [-1, 1].map((k) => ellipse(x - f * s * 0.2 + k * s * 0.07, y - s * 0.26, s * 0.05, s * 0.08, 10, k * 0.3));
  const nostrils = [0, 1].map((k) => ellipse(x + f * s * (0.56 + k * 0.12), y - s * 0.14, s * 0.06, s * 0.045, 10));
  p.clip(rect(x - s * 1.4, y - s, s * 2.8, wl - (y - s)), () => {
    const piece = (sh: Pt[], color: string) => {
      p.fill(sh, color, { w: 5, p: 1 });
      p.outline(sh, { w: 1.6, p: 0.75 });
    };
    for (const e of ears) piece(e, shade(C.slate, -0.1));
    piece(hump, shade(C.slate, -0.06));
    piece(head, C.slate);
    piece(eye, C.slate);
    piece(muzzle, shade(C.slate, 0.06));
    p.fill(ellipse(x + f * s * 0.62, y + s * 0.08, s * 0.16, s * 0.08, 12), C.blush, { w: 3, p: 0.7, passes: 1 });
    for (const n of nostrils) p.fill(n, shade(C.slate, 0.1), { w: 2, p: 1, passes: 1 });
    for (const n of nostrils) p.dot(n[0][0] - f * s * 0.05, y - s * 0.14, 1.6, 'dark');
    p.dot(x + f * s * 0.05, y - s * 0.23, 2.4, 'dark');
    p.dot(x + f * s * 0.065, y - s * 0.245, 0.9, 'white');
  });
  // the waterline and its ripples
  for (let k = 0; k < 3; k++) {
    const rx = s * (0.75 + k * 0.28);
    p.pen(arc(x - f * s * 0.1, wl, rx, s * (0.07 + k * 0.03), 0, Math.PI, 18), { ink: 'light', w: 1.8 - k * 0.4, p: 0.7 - k * 0.15, dots: false });
  }
  p.pen([[x - f * s * 1.1, wl], [x + f * s * 0.85, wl]], { ink: 'white', w: 2, p: 0.6, dots: false });
}

/**
 * An African fish eagle gliding toward us, seen from below: dark wings held a little
 * up, fingered at the tips, white head and tail, chestnut body. (x, y) is its body,
 * s half its wingspan.
 */
function fishEagle(p: Painter, x: number, y: number, s: number): void {
  const dark = shade(C.cocoa, -0.25);
  const ink = { ink: 'sepia' as const, w: 1.8, p: 0.85 };
  for (const k of [-1, 1]) {
    const X = (u: number) => x + k * u * s;
    const Y = (v: number) => y + v * s;
    // leading edge up and out, primaries spread like fingers, trailing edge back in
    const wing: Pt[] = [[X(0.06), Y(-0.1)], [X(0.36), Y(-0.24)], [X(0.66), Y(-0.28)]];
    // five primaries spread like fingers, from the leading edge round to the trailing one
    for (let i = 0; i < 5; i++) {
      const a = -0.55 + i * 0.27;
      wing.push([X(0.7 + Math.cos(a) * 0.3), Y(-0.12 + Math.sin(a) * 0.3)], [X(0.7 + Math.cos(a + 0.12) * 0.17), Y(-0.12 + Math.sin(a + 0.12) * 0.17)]);
    }
    wing.push([X(0.6), Y(0.12)], [X(0.36), Y(0.17)], [X(0.08), Y(0.2)]);
    const w = smooth(wing, true, 1);
    p.glaze(w, dark, 0.9);
    p.fill(w, dark, { w: 6, p: 1, angle: k > 0 ? 160 : 20 });
    // the paler band of the flight feathers underneath
    p.wax(spline([[X(0.12), Y(0.12)], [X(0.38), Y(0.08)], [X(0.6), Y(0.04)]], 5), shade(C.slate, 0.05), { w: s * 0.06, p: 0.55, hand: 0.3 });
    p.outline(w, ink);
  }
  const tail = smooth([[x - s * 0.08, y + s * 0.18], [x - s * 0.13, y + s * 0.4], [x + s * 0.13, y + s * 0.4], [x + s * 0.08, y + s * 0.18]], true, 2);
  p.fill(tail, C.ivory, { w: 4, p: 1, passes: 1 });
  p.outline(tail, ink);
  const body = ellipse(x, y + s * 0.06, s * 0.1, s * 0.19, 20);
  p.glaze(body, C.rust, 0.9);
  p.fill(body, C.rust, { w: 4, p: 1, angle: 90 });
  // yellow feet tucked under the tail
  for (const k of [-1, 1]) p.wax([[x + k * s * 0.04, y + s * 0.2], [x + k * s * 0.05, y + s * 0.26]], C.marigold, { w: s * 0.03, p: 1, hand: 0.1 });
  const head = ellipse(x, y - s * 0.13, s * 0.085, s * 0.12, 18);
  p.fill(head, C.ivory, { w: 4, p: 1, passes: 1 });
  p.fill([[x - s * 0.03, y - s * 0.23], [x + s * 0.03, y - s * 0.23], [x, y - s * 0.29]], C.marigold, { w: 2, p: 1, passes: 1 });
  p.dot(x - s * 0.035, y - s * 0.17, s * 0.012, 'dark');
  p.dot(x + s * 0.035, y - s * 0.17, s * 0.012, 'dark');
  p.outline(body, ink);
  p.outline(head, ink);
}

function canoe(p: Painter, x: number, y: number, s: number): void {
  const hull = smooth(
    [
      [x - s, y - s * 0.12],
      [x - s * 0.7, y + s * 0.1],
      [x + s * 0.7, y + s * 0.1],
      [x + s, y - s * 0.12],
      [x + s * 0.6, y - s * 0.02],
      [x - s * 0.6, y - s * 0.02],
    ],
    true,
    2
  );
  person(p, { x: x - s * 0.35, y: y + s * 0.02, h: s * 0.75, facing: 1, skin: C.skin4, outfit: 'wrap', color: C.ochre, hair: 'crop', hairColor: C.cocoa, hands: { l: [x - s * 0.1, y - s * 0.35], r: [x + s * 0.05, y - s * 0.4] }, seed: 'c1' });
  p.pen([[x - s * 0.1, y - s * 0.6], [x + s * 0.35, y + s * 0.35]], { ink: 'sepia', w: 3, p: 0.9 });
  person(p, { x: x + s * 0.45, y: y + s * 0.02, h: s * 0.7, facing: -1, skin: C.skin5, outfit: 'wrap', color: C.terracotta, hair: 'short', hairColor: C.cocoa, hands: { l: [x + s * 0.2, y - s * 0.2], r: [x + s * 0.65, y - s * 0.32] }, seed: 'c2' });
  p.fill(hull, C.umber, { w: 6, p: 1, angle: 5 });
  p.outline(hull, { w: 2, p: 0.85 });
}

function fire(p: Painter, x: number, y: number, s: number): void {
  p.glaze(ellipse(x, y + s * 0.14, s * 1.15, s * 0.26, 20), C.cocoa, 0.26);
  p.light(x, y - s * 0.4, s * 5.2, C.marigold, 0.34);
  p.light(x, y + s * 0.05, s * 2.2, C.tangerine, 0.28);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI;
    const l = s * 0.92;
    p.wax([[x - Math.cos(a) * l, y + s * 0.15 - Math.sin(a) * s * 0.1], [x + Math.cos(a) * l * 0.4, y - s * 0.1]], C.bark, { w: s * 0.18, p: 1, hand: 0.2 });
  }
  p.glaze(ellipse(x, y + s * 0.04, s * 0.56, s * 0.16, 16), C.red, 0.42);
  const R = rng('fire', x);
  const flame = (sc: number, color: string) => {
    const pts: Pt[] = [
      [x - s * 0.6 * sc, y],
      [x - s * 0.5 * sc, y - s * 0.6 * sc],
      [x - s * 0.2 * sc, y - s * 1.2 * sc],
      [x + (R() - 0.5) * s * 0.2, y - s * 1.75 * sc],
      [x + s * 0.25 * sc, y - s * 1.05 * sc],
      [x + s * 0.55 * sc, y - s * 0.5 * sc],
      [x + s * 0.6 * sc, y],
    ];
    const sh = smooth(pts, true, 2);
    p.fill(sh, color, { w: 6, p: 1, angle: 80, under: 0.9 });
    return sh;
  };
  const outer = flame(1.04, C.tangerine);
  flame(0.74, C.marigold);
  flame(0.46, C.lemon);
  p.fill(ellipse(x, y - s * 0.28, s * 0.18, s * 0.26, 14), C.ivory, { w: 3, p: 1, passes: 1 });
  p.outline(outer, { ink: 'red', w: 1.8, p: 0.65 });
  for (let i = 0; i < 8; i++) p.spot(x + (R() - 0.5) * s * 1.5, y - s * (1.75 + R() * 1.35), 2.8, i % 2 ? C.marigold : C.lemon);
}

/** The Ishango bone with notch groups 11, 13, 17, 19 along one side and a quartz tip. */
function ishangoBone(p: Painter, x: number, y: number, len: number, rot: number): void {
  const c = Math.cos(rot);
  const s = Math.sin(rot);
  const T = (u: number, v: number): Pt => [x + u * c - v * s, y + u * s + v * c];
  const w = len * 0.1;
  const outline = smooth(
    [T(-len / 2, -w * 0.6), T(-len * 0.3, -w * 0.45), T(len * 0.3, -w * 0.4), T(len / 2, -w * 0.55), T(len / 2 + w * 0.2, 0), T(len / 2, w * 0.55), T(len * 0.3, w * 0.4), T(-len * 0.3, w * 0.45), T(-len / 2, w * 0.6), T(-len / 2 - w * 0.25, 0)],
    true,
    2
  );
  p.fill(outline, C.cream, { w: 6, p: 1, angle: (rot * 180) / Math.PI });
  p.fill(outline.map(([a, b]) => [a, b + w * 0.12] as Pt), C.sand, { w: 5, p: 0.6, passes: 1, under: 0 });
  // quartz tip
  const q = smooth([T(len / 2 + w * 0.1, -w * 0.3), T(len / 2 + w * 0.9, -w * 0.15), T(len / 2 + w * 1.1, w * 0.1), T(len / 2 + w * 0.15, w * 0.3)], true, 1);
  p.fill(q, C.mist, { w: 4, p: 1, passes: 1 });
  p.outline(q, { w: 1.8, p: 0.85 });
  p.outline(outline, { w: 2.2, p: 0.9 });
  const groups = [11, 13, 17, 19];
  const total = groups.reduce((a, b) => a + b, 0) + groups.length * 2;
  let k = 0;
  const startU = -len * 0.42;
  const step = (len * 0.82) / total;
  for (const g of groups) {
    for (let i = 0; i < g; i++) {
      const u = startU + (k + i) * step;
      const l = w * (0.35 + ((i * 7) % 5) * 0.03);
      p.pen([T(u, -w * 0.38), T(u + step * 0.15, -w * 0.38 + l)], { ink: 'sepia', w: 1.7, p: 0.9, dots: false, wobble: 0 });
    }
    const mid = startU + (k + g / 2) * step;
    p.text(String(g), ...T(mid, -w * 1.25), { size: w * 0.9, ink: 'blue', rot });
    k += g + 2;
  }
}

/** A hand stencil: ochre blown around a hand held to the wall, or a hand pressed in paint. */
function hand(p: Painter, x: number, y: number, s: number, rot: number, color: string, blown: boolean): void {
  const c = Math.cos(rot);
  const sn = Math.sin(rot);
  const T = (u: number, v: number): Pt => [x + u * c - v * sn, y + u * sn + v * c];
  const parts: Pt[][] = [ellipse(...T(0, 0), s * 0.34, s * 0.4, 18, rot)];
  // fingers: base offset along the palm top, angle, length
  const fingers: Array<[number, number, number]> = [
    [-0.36, -1.05, 0.42],
    [-0.2, -0.22, 0.62],
    [-0.04, -0.05, 0.7],
    [0.12, 0.1, 0.64],
    [0.27, 0.3, 0.5],
  ];
  for (const [u, a, l] of fingers) {
    const bx = u * s;
    const by = u < -0.3 ? -0.05 * s : -0.3 * s;
    const ex = bx + Math.sin(a) * l * s;
    const ey = by - Math.cos(a) * l * s;
    parts.push(thicken([T(bx, by), T((bx + ex) / 2, (by + ey) / 2), T(ex, ey)], [s * 0.13, s * 0.12, s * 0.09]));
  }
  if (blown) {
    const R = rng('spray', x, y);
    for (let i = 0; i < 140; i++) {
      const a = R() * Math.PI * 2;
      const d = s * (0.45 + Math.pow(R(), 1.6) * 0.8);
      p.spot(...T(Math.cos(a) * d * 0.85, -s * 0.28 + Math.sin(a) * d * 1.1), 2.5 + R() * 3.5, color, 0.75);
    }
    for (const sh of parts) p.fill(sh, C.umber, { w: 4, p: 1, passes: 1 });
  } else {
    for (const sh of parts) p.fill(sh, color, { w: 4, p: 0.9, passes: 1 });
  }
}

/** Sandstone: warm bands, strata, a shaded flank and cracks, all inside `shape`. */
function rockFace(p: Painter, shape: Pt[], R: () => number, top: number, bottom: number, x0: number, x1: number): void {
  p.bands(shape, [{ t: 0, color: C.sand }, { t: 0.35, color: C.ochre }, { t: 0.7, color: C.clay }, { t: 1, color: C.umber }], { axis: 90, w: 16, angle: 4, p: 1 });
  p.clip(shape, () => {
    const cols = [C.wheat, C.umber, C.clay, C.rust, C.sand];
    for (let y = top; y < bottom; y += 16 + R() * 22) {
      const pts: Pt[] = [];
      for (let x = x0 - 20; x <= x1 + 20; x += 60) pts.push([x, y + Math.sin(x * 0.01 + y) * 8 + (R() - 0.5) * 6]);
      p.wax(spline(pts, 4), cols[Math.floor(R() * cols.length)], { w: 5 + R() * 9, p: 0.35 + R() * 0.4, hand: 0.5 });
    }
    // the flank away from the evening light
    for (let k = 0; k < 4; k++) {
      const e = 0.2 + k * 0.07;
      p.glaze([[x1 - (x1 - x0) * e, top], [x1 + 40, top], [x1 + 40, bottom], [x1 - (x1 - x0) * (e + 0.1), bottom]], C.plum, 0.08);
    }
    for (let i = 0; i < 12; i++) {
      const x = x0 + R() * (x1 - x0);
      const y = top + R() * (bottom - top);
      p.pen(spline([[x, y], [x + (R() - 0.5) * 30, y + 30 + R() * 30], [x + (R() - 0.5) * 40, y + 70 + R() * 50]], 4), { ink: 'sepia', w: 1.8, p: 0.7, dots: false });
    }
  });
}

function draw(p: Painter): void {
  const R = rng(ID);

  // ---------------------------------------------------------------- sky
  p.layer('sky', { rho: 0.55 });
  sky(p, [
    { t: 0, color: C.night },
    { t: 0.16, color: C.indigo },
    { t: 0.3, color: C.dusk },
    { t: 0.42, color: C.lilac },
    { t: 0.5, color: C.rose },
    { t: 0.56, color: C.peach },
    { t: 0.62, color: C.butter },
  ], 140);
  stars(p, { x0: -820, y0: -820, x1: 820, y1: -420 }, 80, 'ishango-stars');
  // a lunar month on the bone, perhaps: the moon is up
  p.light(-500, -330, 220, C.butter, 0.22);
  disc(p, -500, -330, 62, C.ivory, C.butter, { craters: true });
  p.layer('clouds', { rho: 0.6, anim: { pivot: [0, 0], move: [36, 0, 40, 0] } });
  streak(p, -300, -250, 280, { color: C.peach, under: C.rose, n: 4, h: 8 });
  streak(p, 470, -360, 240, { color: C.blush, under: C.lilac, n: 4, h: 8 });
  streak(p, 560, -120, 170, { color: C.butter, under: C.peach, n: 3, h: 7 });
  streak(p, -620, -90, 190, { color: C.butter, under: C.peach, n: 3, h: 7 });
  p.layer('birds', { rho: 0.65, anim: { pivot: [480, -250], move: [60, 14, 22, 0.2] } });
  birds(p, 480, -250, 6, 170);

  // the Virunga volcanoes far away, one smoking
  p.layer('far', { rho: 0.78 });
  const volc: Pt[] = [[-820, 40], [-700, -40], [-600, -140], [-550, -140], [-440, -30], [-260, 20], [200, 25], [360, -60], [500, -180], [550, -184], [660, -70], [820, 0]];
  land(p, spline(volc, 6), [{ t: 0, color: C.lilac }, { t: 0.5, color: C.dusk }], { bottom: 120, w: 16, angle: 30, p: 0.85, ink: 'light' });
  land(p, ridge(R, -820, 820, 30, 110, 8), [{ t: 0, color: C.dusk }, { t: 1, color: C.indigo }], { bottom: 120, w: 14, angle: 20, p: 0.8, ink: 'light' });
  for (let i = 0; i < 14; i++) {
    const x = -760 + i * 115 + R() * 40;
    tree(p, x, 60 + R() * 8, 55 + R() * 40, { kind: 'acacia', colors: [C.pine, C.forest], trunk: C.cocoa, seed: `far${i}` });
  }
  p.layer('smoke', { rho: 0.78, anim: { pivot: [525, -200], move: [14, -8, 9, 0] } });
  for (let i = 0; i < 6; i++) p.spot(525 + i * 14 + R() * 10, -205 - i * 34, 20 + i * 9, C.stone, 0.55);

  // ---------------------------------------------------------------- lake
  p.layer('lake', { rho: 0.9 });
  water(p, rect(-820, 55, 1640, 260), [
    { t: 0, color: C.peach },
    { t: 0.25, color: C.rose },
    { t: 0.5, color: C.lilac },
    { t: 0.8, color: C.dusk },
    { t: 1, color: C.indigo },
  ], { region: { x0: -780, x1: 780, y0: 70, y1: 300 }, ripples: 50, glints: C.blush, seed: 'lake' });
  glitter(p, -500, 62, 290, 100, [C.ivory, C.butter, C.butter, C.peach]);
  p.layer('hippos', { rho: 0.9, anim: { pivot: [-520, 190], move: [6, 5, 7, 0.4] } });
  hippo(p, -600, 170, 90, 1);
  hippo(p, -470, 210, 70, -1);
  p.layer('canoe', { rho: 0.92, anim: { pivot: [610, 160], move: [28, 3, 16, 0.3], rot: [0.025, 4.5, 0] } });
  canoe(p, 610, 160, 100);

  // ---------------------------------------------------------------- shore and the rock shelter
  p.layer('main');
  const shore = spline([[-820, 300], [-500, 285], [-200, 300], [100, 292], [400, 300], [820, 285]], 6);
  land(p, shore, [{ t: 0, color: C.ochre }, { t: 0.3, color: C.clay }, { t: 0.6, color: C.olive }, { t: 1, color: C.moss }], { w: 22, angle: 8, p: 0.95 });
  const hill = smooth(
    [
      [-440, 340],
      [-420, 220],
      [-360, 120],
      [-350, 10],
      [-300, -120],
      [-250, -170],
      [-220, -290],
      [-120, -350],
      [-40, -360],
      [20, -400],
      [140, -405],
      [230, -350],
      [300, -330],
      [360, -210],
      [400, -120],
      [420, 10],
      [470, 120],
      [500, 230],
      [540, 340],
    ],
    false,
    1
  );
  const rock = [...hill, [540, 360] as Pt, [-440, 360] as Pt];
  // a body of colour under the strata, so the sky never shows through the stone
  p.glaze(rock, shade(C.clay, 0.08), 1);
  rockFace(p, rock, R, -410, 360, -440, 540);
  // boulders at the foot
  for (const [bx, by, br] of [[-400, 330, 70], [-300, 345, 50], [470, 330, 80], [380, 350, 46]] as const) {
    p.glaze(ellipse(bx + br * 0.08, by + br * 0.12, br * 1.06, br * 0.22, 18), C.cocoa, 0.22);
    const b = blob(bx, by - br * 0.4, br, br * 0.62, R, 0.1, 22);
    p.fill(b, C.clay, { w: 8, p: 1, angle: 30 });
    p.clip(b, () => {
      p.fill(blob(bx - br * 0.2, by - br * 0.6, br * 0.55, br * 0.3, R, 0.1, 16), C.sand, { w: 6, p: 0.9, passes: 1 });
      p.glaze(ellipse(bx + br * 0.24, by - br * 0.1, br * 0.6, br * 0.36, 16), C.umber, 0.26);
    });
    p.outline(b, { ink: 'sepia', w: 2, p: 0.8 });
  }
  p.pen(hill, { ink: 'sepia', w: 2.6, p: 0.85, dots: false });
  p.with({ wind: 0.5 }, () => {
    grassTufts(p, { x0: -230, x1: 300, y0: -400, y1: -330 }, 26, [C.moss, C.olive, C.grass], 'hilltop', 26);
  });
  tree(p, 210, -360, 120, { kind: 'acacia', colors: [C.olive, C.moss], trunk: C.cocoa, seed: 'hilltree' });
  pebbles(p, { x0: -800, x1: 800, y0: 310, y1: 420 }, 40, [C.sand, C.stone, C.clay], 'ishango-peb');
  hut(p, -690, 330, 120);
  hut(p, -540, 305, 76);
  // drying rack with fish
  for (const x of [610, 760]) p.wax([[x, 420], [x - 10, 250]], C.bark, { w: 9, p: 1 });
  p.wax([[590, 265], [780, 255]], C.bark, { w: 8, p: 1 });
  p.layer('fishrack', { anim: { pivot: [685, 260], rot: [0.03, 3.4, 0.1] } });
  for (let i = 0; i < 5; i++) {
    const fx = 620 + i * 30;
    const fish = ellipse(fx, 295, 10, 30, 14);
    p.fill(fish, C.slate, { w: 4, p: 1, passes: 1 });
    p.outline(fish, { w: 1.6, p: 0.8 });
  }

  // ---------------------------------------------------------------- the way in
  p.portal();

  // the shelter wall: ochre hands and tallies, rubbed out as we come in
  p.layer('veil', { veil: true });
  p.bands(offset(MOUTH, 10), [{ t: 0, color: C.bark }, { t: 0.4, color: C.umber }, { t: 1, color: C.cocoa }], { axis: 90, w: 16, angle: 35, p: 1, cross: true });
  hand(p, P.x - 70, P.y - 40, 72, -0.3, C.rust, true);
  hand(p, P.x + 10, P.y - 115, 50, 0.15, C.terracotta, false);
  hand(p, P.x + 95, P.y + 10, 64, 0.35, C.ochre, true);
  hand(p, P.x - 120, P.y + 70, 44, -0.15, C.rust, false);
  hand(p, P.x + 160, P.y - 60, 40, 0.5, C.ivory, false);
  // tallies in groups: 11 and 13, then 17 and 19, in ochre
  ([[11, 13], [17, 19]] as const).forEach((row, ri) => {
    let k = 0;
    const y = P.y + 92 + ri * 40;
    const w = (row[0] + row[1] + 4) * 7;
    for (const g of row) {
      for (let i = 0; i < g; i++) {
        const x = P.x - w / 2 + k * 7;
        p.wax([[x, y], [x + 1.5, y + 28]], C.ochre, { w: 3.2, p: 0.95, hand: 0.2 });
        k += 1;
      }
      k += 4;
    }
  });
  // a few dots and a ladder sign, as on many painted walls
  for (let i = 0; i < 7; i++) p.spot(P.x + 150 - i * 4, P.y - 110 + i * 22, 7, C.ochre, 0.85);
  for (let i = 0; i < 5; i++) p.wax([[P.x - 175, P.y - 70 + i * 22], [P.x - 140, P.y - 74 + i * 22]], C.terracotta, { w: 5, p: 0.9, hand: 0.3 });
  p.wax([[P.x - 178, P.y - 80], [P.x - 176, P.y + 24]], C.terracotta, { w: 5, p: 0.9, hand: 0.3 });
  p.wax([[P.x - 140, P.y - 84], [P.x - 138, P.y + 20]], C.terracotta, { w: 5, p: 0.9, hand: 0.3 });

  // the lip of the shelter, with vines hanging over whatever lies inside
  p.layer('rim');
  const lip = offset(MOUTH, 6);
  p.wax([...lip, lip[0]], C.bark, { w: 22, p: 0.95, hand: 0.5 });
  // the inner shadow, then broken stone along the lip
  p.wax([...offset(MOUTH, -4), offset(MOUTH, -4)[0]], C.cocoa, { w: 14, p: 0.7, hand: 0.6 });
  const outer = offset(MOUTH, 24);
  for (let i = 0; i < MOUTH.length; i += 5 + Math.floor(R() * 4)) {
    const [x, y] = outer[i];
    const r = 18 + R() * 18;
    const n = 5 + Math.floor(R() * 2);
    const a0 = R() * Math.PI;
    const stone: Pt[] = Array.from({ length: n }, (_, j) => {
      const a = a0 + (j / n) * Math.PI * 2;
      const rr = r * (0.75 + R() * 0.35);
      return [x + Math.cos(a) * rr * 1.3, y + Math.sin(a) * rr * 0.8] as Pt;
    });
    p.fill(stone, R() < 0.5 ? C.clay : C.ochre, { w: 6, p: 1, passes: 1, angle: 40 });
    const lit = stone.filter(([, sy]) => sy < y).sort((u, v) => u[0] - v[0]);
    if (lit.length > 1) p.wax(lit, C.wheat, { w: 4, p: 0.8, hand: 0.3 });
    p.outline(stone, { ink: 'sepia', w: 1.6, p: 0.7 });
  }
  p.pen([...MOUTH, MOUTH[0]], { ink: 'sepia', w: 2.6, p: 0.9, dots: false });
  p.with({ wind: 0.85 }, () => {
    for (let i = 0; i < 9; i++) {
      const t = i / 8;
      const x = P.x - 190 + t * 380 + (R() - 0.5) * 30;
      // top lip of the mouth at this x
      let top = -1e9;
      for (let j = 0; j < MOUTH.length; j++) {
        const [mx, my] = MOUTH[j];
        if (my < P.y && Math.abs(mx - x) < 8 && (top === -1e9 || my > top)) top = my;
      }
      if (top === -1e9) continue;
      const len = 30 + R() * 50 * Math.sin(t * Math.PI);
      const vine = spline([[x, top - 8], [x + (R() - 0.5) * 16, top + len * 0.5], [x + (R() - 0.5) * 24, top + len]], 6);
      p.wax(vine, C.moss, { w: 3.2, p: 0.95, hand: 0.3 });
      for (let j = 1; j < vine.length; j += 3) {
        const [vx, vy] = vine[j];
        p.fill(ellipse(vx + (j % 2 ? 7 : -7), vy, 7, 4, 8, j % 2 ? 0.5 : -0.5), j % 3 ? C.leaf : C.grass, { w: 3, p: 1, passes: 1 });
      }
    }
  });

  // ---------------------------------------------------------------- people by the fire
  p.layer('near', { rho: 1.2 });
  p.glaze(ellipse(-292, 412, 128, 30, 20), C.cocoa, 0.24);
  const seat = blob(-300, 380, 120, 50, R, 0.08);
  p.fill(seat, C.stone, { w: 8, p: 1 });
  p.clip(seat, () => {
    p.glaze(ellipse(-320, 356, 86, 22, 16), C.ivory, 0.25);
    p.glaze(ellipse(-275, 405, 95, 24, 16), C.umber, 0.24);
  });
  p.outline(seat, { w: 2, p: 0.8 });
  p.glaze(ellipse(-295, 418, 92, 16, 18), C.cocoa, 0.22);
  p.layer('carver', {
    rho: 1.2,
    sprite: {
      src: '/assets/sprites/ishango_carver_10.jpg',
      cols: 5,
      rows: 2,
      anchor: [-295, 422],
      height: 315,
      frames: [
        { index: 1, dur: 0.62 },
        { index: 2, dur: 0.56 },
        { index: 3, dur: 0.64 },
        { index: 4, dur: 0.78 },
        { index: 5, dur: 0.66 },
        { index: 6, dur: 0.58 },
        { index: 7, dur: 0.7 },
        { index: 8, dur: 0.62 },
        { index: 9, dur: 0.54 },
      ],
      pokeFrame: { index: 4 },
    },
    anim: { pivot: [-295, 422], rot: [0.008, 4.6, 0.2], group: 'carver' },
  });
  p.hot('carver', rect(-420, 95, 250, 340));
  p.layer('near');
  p.glaze(ellipse(60, 478, 66, 12, 18), C.cocoa, 0.22);
  p.glaze(ellipse(60, 476, 42, 7, 16), C.umber, 0.18);
  p.layer('child', {
    rho: 1.2,
    sprite: {
      src: '/assets/sprites/ishango_child_10.jpg',
      cols: 5,
      rows: 2,
      anchor: [60, 480],
      height: 305,
      frames: [
        { index: 0, flipX: true, dur: 0.64 },
        { index: 1, flipX: true, dur: 0.68 },
        { index: 3, dur: 0.62 },
        { index: 4, dur: 0.6 },
        { index: 5, flipX: true, dur: 0.66 },
        { index: 7, dur: 0.64 },
        { index: 8, dur: 0.6 },
        { index: 9, flipX: true, dur: 0.58 },
      ],
      pokeFrame: { index: 1, flipX: true },
    },
    anim: { pivot: [60, 480], rot: [0.011, 3.8, 0.3], group: 'child' },
  });
  p.hot('child', rect(-45, 170, 210, 320));
  p.layer('near');
  p.glaze(ellipse(430, 490, 90, 15, 20), C.cocoa, 0.22);
  p.glaze(ellipse(430, 488, 56, 9, 16), C.umber, 0.18);
  // Extension of the pole behind the fisherman's shoulder holding the dangling catch
  p.wax([[515, 166], [655, 154]], C.bark, { w: 6, p: 1 });
  p.layer('fisher', {
    rho: 1.2,
    sprite: {
      src: '/assets/sprites/ishango_fisher_10.jpg',
      cols: 5,
      rows: 2,
      anchor: [430, 492],
      height: 440,
      frames: [
        { index: 0, flipX: true, dur: 0.64 },
        { index: 1, flipX: true, dur: 0.68 },
        { index: 2, flipX: true, dur: 0.62 },
        { index: 3, flipX: true, dur: 0.7 },
        { index: 4, flipX: true, dur: 0.6 },
        { index: 5, flipX: true, dur: 0.66 },
        { index: 6, flipX: true, dur: 0.62 },
        { index: 7, flipX: true, dur: 0.68 },
        { index: 8, flipX: true, dur: 0.6 },
        { index: 9, flipX: true, dur: 0.58 },
      ],
      pokeFrame: { index: 0, flipX: true },
    },
    anim: { pivot: [430, 492], rot: [0.008, 4.9, 0.25], group: 'fisher' },
  });
  p.hot('fisher', rect(305, 45, 250, 455));
  p.layer('catch', { rho: 1.2, anim: { pivot: [600, 160], rot: [0.08, 2.6, 0] } });
  for (let i = 0; i < 4; i++) {
    const fx = 560 + i * 26;
    const fish = ellipse(fx, 214 - i * 2, 11, 34, 12);
    p.pen([[fx, 162 - i * 2], [fx, 182 - i * 2]], { ink: 'sepia', w: 1.6, p: 0.8, dots: false });
    p.fill(fish, i % 2 ? C.cerulean : C.slate, { w: 4, p: 1, passes: 1 });
    p.outline(fish, { w: 1.5, p: 0.8 });
  }
  p.layer('fire', { rho: 1.2 });
  p.glow(1);
  fire(p, 230, 450, 54);
  p.glow(0);
  steam(p, 'fire-smoke', 230, 392, 240, { rho: 1.2, color: C.ash });
  p.layer('sparks', { rho: 1.22, anim: { pivot: [230, 300], move: [10, -26, 3.2, 0] } });
  p.glow(1);
  for (let i = 0; i < 9; i++) p.spot(230 + (R() - 0.5) * 90, 280 - R() * 160, 3 + R() * 2, i % 2 ? C.marigold : C.lemon);
  p.glow(0);

  // ---------------------------------------------------------------- foreground, seen on tall screens
  fireflies(p, 'fireflies', { x0: -780, x1: -330, y0: 260, y1: 520 }, 9, { rho: 1.15 });
  fireflies(p, 'fireflies-r', { x0: 380, x1: 780, y0: 300, y1: 540 }, 7, { rho: 1.15, groups: 2 });
  p.layer('fore', { rho: 1.45 });
  grassTufts(p, { x0: -820, x1: 820, y0: 520, y1: 820 }, 120, [C.moss, C.olive, C.grass, C.leaf], 'ishango-grass', 30);
  flowers(p, { x0: -820, x1: 820, y0: 540, y1: 820 }, 40, [C.butter, C.coral, C.ivory], 'ishango-fl');
  // an antelope hide with a second notched bone
  p.glaze(ellipse(-4, 694, 366, 94, 24), C.cocoa, 0.22);
  const hide = blob(-10, 680, 360, 92, rng('hide'), 0.1);
  p.fill(hide, C.sand, { w: 14, p: 1, angle: 10, cross: true });
  for (let i = 0; i < 12; i++) p.spot(-280 + R() * 540, 640 + R() * 90, 10 + R() * 12, C.clay, 0.8);
  p.outline(hide, { ink: 'sepia', w: 2.2, p: 0.8 });
  ishangoBone(p, 0, 680, 500, -0.04);
  reeds(p, -700, 840, 520, 14, { papyrus: true, seed: 'fg1' });
  reeds(p, 720, 840, 480, 14, { papyrus: true, seed: 'fg2' });
  void thicken;
  void circle;

  // ---------------------------------------------------------------- a fish eagle close by
  // It draws itself in as the camera starts to move, glides toward us and is passed
  // on the upper left well before the camera reaches the shelter.
  p.layer('eagle', { rho: 1.45, enter: [0.02, 0.16], anim: { pivot: [-360, -250], move: [26, -12, 7, 0], rot: [0.05, 7, 0.3] } });
  fishEagle(p, -360, -250, 120);

  // the snail and the five notches that turn up in every drawing
  snail(p, 200, 300, 15, { f: -1 });
  tally(p, 230, 90, 26, { ink: 'dark' });
}

export const ishango: SceneDef = {
  id: ID,
  hole: MOUTH,
  draw,
  // a toned sheet for the dusk, the light low from the west, a rose air over the lake
  paper: '#ecd8b2',
  atmos: { haze: '#e9c0a6', light: [-0.85, -0.45], grade: { tint: '#c47c62', amount: 0.1, sat: 0.84 } },
};
