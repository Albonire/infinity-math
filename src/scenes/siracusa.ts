import { Pt, ellipse, rect, smooth, spline } from '../engine/geom';
import { C, shade } from '../engine/palette';
import { Painter } from '../engine/painter';
import { TAU, rng } from '../engine/rng';
import { birds, cloud, grassTufts, pebbles, sky, tree, water } from '../kit/nature';
import { column, groundShadow } from '../kit/build';
import { ship } from '../kit/props';
import { snail, tally } from '../kit/motif';
import { SceneDef, portalOf } from './types';
import { offset } from './shapes';

const ID = 'siracusa';
const P = portalOf(ID);

/** The circle scratched in the sand, seen a little from above: the way through. */
const RX = 196;
const RY = 156;
const CIRCLE: Pt[] = ellipse(P.x, P.y, RX, RY, 72);

/** A regular polygon of n sides on the ground: inside the circle (r = 1) or about it. */
function polygon(n: number, r: number, turn = 0): Pt[] {
  return Array.from({ length: n }, (_, i) => {
    const a = turn + (i / n) * TAU - Math.PI / 2;
    return [P.x + Math.cos(a) * RX * r, P.y + Math.sin(a) * RY * r] as Pt;
  });
}

/** The temple of Athena on Ortygia: a Doric front on its steps, far off across the harbour. */
function temple(p: Painter, x: number, y: number, w: number): void {
  const h = w * 0.42;
  const steps = rect(x - w / 2 - 8, y - 10, w + 16, 10);
  p.fill(steps, C.cream, { w: 4, p: 1, passes: 1 });
  const n = 6;
  for (let i = 0; i < n; i++) {
    const cx = x - w / 2 + 6 + (i * (w - 12)) / (n - 1);
    const shaft = rect(cx - w * 0.032, y - 10 - h * 0.78, w * 0.064, h * 0.78);
    p.fill(shaft, C.ivory, { w: 3, p: 1, passes: 1, angle: 88 });
    p.glaze(rect(cx + w * 0.006, y - 10 - h * 0.78, w * 0.026, h * 0.78), C.indigo, 0.18);
  }
  const entab = rect(x - w / 2 - 4, y - 10 - h * 0.92, w + 8, h * 0.14);
  p.fill(entab, C.cream, { w: 3, p: 1, passes: 1 });
  for (let k = 0; k < 10; k++) p.pen([[x - w / 2 + k * (w / 10) + 4, y - 10 - h * 0.86], [x - w / 2 + k * (w / 10) + 4, y - 10 - h * 0.8]], { ink: 'sepia', w: 1, p: 0.6, dots: false, wobble: 0 });
  const ped: Pt[] = [[x - w / 2 - 8, y - 10 - h * 0.92], [x, y - 10 - h * 1.18], [x + w / 2 + 8, y - 10 - h * 0.92]];
  p.fill(ped, C.ivory, { w: 3, p: 1, passes: 1 });
  p.outline(ped, { ink: 'sepia', w: 1.3, p: 0.75 });
  p.outline(entab, { ink: 'sepia', w: 1.2, p: 0.7 });
}

/**
 * The screw that lifts water: a wooden drum wound inside with a helix, banded with
 * iron, lying on a slope from the canal up to a trough. Returns the top end.
 */
function screw(p: Painter, a: Pt, b: Pt, r: number): void {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const L = Math.hypot(dx, dy);
  const ux = dx / L;
  const uy = dy / L;
  const nx = -uy;
  const ny = ux;
  const at = (t: number, v: number): Pt => [a[0] + dx * t + nx * v * r, a[1] + dy * t + ny * v * r];
  const body: Pt[] = [at(0, -1), at(1, -1), at(1, 1), at(0, 1)];
  p.fill(body, C.umber, { w: 8, p: 1, angle: (Math.atan2(dy, dx) * 180) / Math.PI });
  p.clip(body, () => {
    // the staves, the light along the top, and the helix showing through the gaps
    for (const v of [-0.6, -0.2, 0.2, 0.6]) p.pen([at(0, v), at(1, v)], { ink: shade(C.umber, -0.4), w: 1.2, p: 0.5, dots: false });
    p.fill([at(0, -1), at(1, -1), at(1, -0.55), at(0, -0.55)], shade(C.umber, 0.3), { w: 5, p: 0.6, passes: 1, under: 0.2 });
    p.fill([at(0, 0.55), at(1, 0.55), at(1, 1), at(0, 1)], shade(C.umber, -0.3), { w: 5, p: 0.6, passes: 1, under: 0.2 });
    const turns = 9;
    for (let k = 0; k < turns; k++) {
      const t0 = k / turns;
      const t1 = (k + 0.5) / turns;
      p.pen([at(t0, -1), at(t1, 1)], { ink: C.cocoa, w: 2.4, p: 0.8, dots: false });
    }
  });
  for (const t of [0.08, 0.36, 0.64, 0.92]) p.wax([at(t, -1.06), at(t, 1.06)], C.slate, { w: r * 0.16, p: 1, hand: 0 });
  p.outline(body, { w: 2, p: 0.85 });
  // the end caps
  for (const [t, c] of [[0, C.cocoa], [1, shade(C.umber, -0.1)]] as Array<[number, string]>) {
    const e = ellipse(...at(t, 0), r * 0.36, r, 20, Math.atan2(dy, dx));
    p.fill(e, c, { w: 3, p: 1, passes: 1 });
    p.outline(e, { w: 1.6, p: 0.8 });
  }
}

function draw(p: Painter): void {
  const R = rng(ID);

  // ---------------------------------------------------------------- sky, harbour, Ortygia
  p.layer('sky', { rho: 0.55 });
  sky(p, [
    { t: 0, color: C.cerulean },
    { t: 0.4, color: C.sky },
    { t: 0.66, color: C.butter },
    { t: 0.8, color: C.peach },
  ], 60);
  p.layer('clouds', { rho: 0.6, anim: { pivot: [0, -520], move: [40, 0, 56, 0.3] } });
  cloud(p, -470, -360, 260, 70, { under: C.peach });
  cloud(p, 330, -400, 220, 60, { under: C.blush });
  p.layer('birds', { rho: 0.62, anim: { pivot: [-300, -330], wander: [90, 26, 20, 0.2] } });
  birds(p, -300, -330, 6, 200, 'sira-birds');

  p.layer('harbour', { rho: 0.8 });
  water(p, rect(-820, -140, 1640, 200), [{ t: 0, color: C.cerulean }, { t: 0.5, color: C.aqua }, { t: 1, color: C.teal }], { region: { x0: -800, x1: 800, y0: -130, y1: 40 }, ripples: 40, glints: C.ivory, seed: 'sira-sea' });
  // Ortygia, the island of the old town, its wall and the temple of Athena above it
  const isl: Pt[] = spline([[280, -120], [360, -168], [560, -176], [760, -150], [830, -120]], 6);
  p.fill([...isl, [830, -110], [280, -110]], C.sand, { w: 10, p: 1 });
  p.fill(rect(300, -150, 520, 34), C.wheat, { w: 6, p: 1, passes: 1 });
  for (let x = 304; x < 820; x += 18) p.fill(rect(x, -158, 10, 9), C.wheat, { w: 3, p: 1, passes: 1 });
  p.pen([[300, -150], [820, -150]], { ink: 'sepia', w: 1.2, p: 0.6, dots: false });
  for (let k = 0; k < 7; k++) {
    const hx = 330 + k * 66 + R() * 20;
    if (hx > 480 && hx < 650) continue;
    const hh = rect(hx, -190 - R() * 20, 44, 44);
    p.fill(hh, R.pick([C.cream, C.peach, C.ivory]), { w: 4, p: 1, passes: 1 });
    p.outline(hh, { ink: 'sepia', w: 1.1, p: 0.6 });
  }
  temple(p, 566, -176, 150);
  p.layer('ship1', { rho: 0.8, anim: { pivot: [-480, 0], move: [36, 2, 24, 0.1], rot: [0.03, 4.2, 0] } });
  ship(p, -480, 0, 120, { sail: C.ivory, hull: C.umber, f: 1 });
  p.layer('ship2', { rho: 0.8, anim: { pivot: [120, -50], move: [-30, 2, 28, 0.5], rot: [0.03, 4.6, 0.4] } });
  ship(p, 120, -50, 70, { sail: C.peach, hull: C.bark, f: -1 });

  // ---------------------------------------------------------------- the courtyard by the water
  p.layer('main');
  const ground: Pt[] = [[-820, 40], [820, 40], [820, 820], [-820, 820]];
  p.bands(ground, [{ t: 0, color: C.wheat }, { t: 0.4, color: C.sand }, { t: 1, color: C.ochre }], { axis: 90, w: 20, angle: 4, len: 160, p: 0.95 });
  pebbles(p, { x0: -800, x1: 800, y0: 120, y1: 800 }, 50, [C.stone, C.clay, C.wheat], 'sira-peb');
  // a low wall along the quay, a column of an old portico at the end of it
  const wall = rect(-820, 4, 1640, 40);
  p.fill(wall, C.cream, { w: 8, p: 1, angle: 2 });
  for (let x = -800; x < 820; x += 70) p.pen([[x, 6], [x, 42]], { ink: 'sepia', w: 1.1, p: 0.4, dots: false });
  p.pen([[-820, 24], [820, 24]], { ink: 'sepia', w: 1.1, p: 0.4, dots: false });
  p.outline(wall, { ink: 'sepia', w: 1.6, p: 0.7 });
  column(p, 690, 46, 380, 64, C.ivory, 'doric');
  tally(p, 615, 30, 24, { ink: 'dark' });
  // an olive tree, old and twisted
  p.with({ wind: 0.35 }, () => tree(p, 470, 60, 300, { kind: 'round', colors: [C.olive, C.moss, shade(C.olive, 0.2)], trunk: C.bark, seed: 'olive' }));
  // the canal and the trough the screw fills
  const canal: Pt[] = [[-820, 366], [-660, 356], [-640, 420], [-820, 436]];
  water(p, canal, [{ t: 0, color: C.aqua }, { t: 1, color: C.teal }], { region: { x0: -800, x1: -670, y0: 370, y1: 420 }, ripples: 6, seed: 'canal' });
  p.wax([[-820, 362], [-658, 352]], C.stone, { w: 10, p: 1, hand: 0.2 });
  p.wax([[-820, 440], [-638, 424]], C.stone, { w: 10, p: 1, hand: 0.2 });
  // the trough the screw fills, and the runnel that takes the water on to the garden
  const trough = rect(-510, 128, 160, 42);
  groundShadow(p, -430, 172, 90, 8);
  p.fill(trough, C.stone, { w: 5, p: 1, passes: 1 });
  p.fill(rect(-502, 134, 144, 14), C.aqua, { w: 3, p: 1, passes: 1 });
  p.wax([[-350, 150], [-200, 168], [-120, 200]], C.aqua, { w: 9, p: 0.8, hand: 0.3 });
  p.outline(trough, { w: 1.6, p: 0.8 });
  // a boy behind the screw, at its crank
  p.glaze(ellipse(-610, 195, 58, 10, 18), C.indigo, 0.14);
  p.glaze(ellipse(-610, 194, 38, 6, 16), C.umber, 0.16);
  p.layer('sira-boy', {
    sprite: {
      src: '/assets/sprites/siracusa_boy_10.jpg',
      cols: 5,
      rows: 2,
      anchor: [-610, 196],
      height: 265,
      frames: [
        { index: 2, dur: 0.56 },
        { index: 4, dur: 0.62 },
        { index: 5, dur: 0.58 },
        { index: 6, dur: 0.64 },
        { index: 7, dur: 0.6 },
      ],
      pokeFrame: { index: 4 },
    },
    anim: { pivot: [-610, 196], rot: [0.012, 4.1, 0.4], group: 'sira-boy' },
  });
  p.hot('sira-boy', rect(-705, -75, 190, 275));
  p.layer('screw');
  // the screw itself, on two trestles
  for (const [tx, ty] of [[-708, 332], [-600, 215]] as const) {
    p.wax([[tx - 30, ty + 80], [tx, ty], [tx + 30, ty + 80]], C.bark, { w: 7, p: 1, hand: 0.2 });
  }
  screw(p, [-780, 380], [-540, 120], 40);

  // the circumscribed hexagon, scratched round the outside of the circle
  const outer = polygon(6, 1 / Math.cos(Math.PI / 6));
  p.pen([...outer, outer[0]], { ink: 'sepia', w: 2.4, p: 0.8, dots: false });
  // the bounds, written in the sand below
  p.text('3 + 10/71  <  π  <  3 + 1/7', P.x, P.y + RY + 70, { size: 34, ink: 'sepia', align: 'center' });
  p.text('96', P.x + RX + 76, P.y - 70, { size: 30, ink: 'sepia', align: 'center' });
  p.pen([[P.x + RX + 56, P.y - 60], [P.x + RX + 8, P.y - 30]], { ink: 'sepia', w: 1.6, p: 0.7, dots: false });

  // ---------------------------------------------------------------- the way in: the circle
  p.portal();
  p.layer('veil', { veil: true });
  const disc = offset(CIRCLE, 8);
  p.fill(disc, C.sand, { w: 12, p: 1, angle: -10, cross: true });
  p.clip(disc, () => {
    for (let i = 0; i < 40; i++) p.spot(P.x + (R() - 0.5) * RX * 2, P.y + (R() - 0.5) * RY * 2, 3, R() < 0.5 ? C.wheat : C.ochre);
    // inside: the hexagon, and the twelve sides it doubles to
    const hex = polygon(6, 1);
    p.pen([...hex, hex[0]], { ink: 'sepia', w: 2.4, p: 0.8, dots: false });
    const dodeca = polygon(12, 1, Math.PI / 12);
    p.pen([...dodeca, dodeca[0]], { ink: 'sepia', w: 1.6, p: 0.6, dots: false });
    for (const q of hex) p.pen([[P.x, P.y], q], { ink: 'sepia', w: 1.2, p: 0.45, dots: false });
    p.dot(P.x, P.y, 5, 'sepia');
  });
  p.layer('rim');
  p.wax([...CIRCLE, CIRCLE[0]], C.umber, { w: 12, p: 0.75, hand: 0.3 });
  p.pen([...offset(CIRCLE, 6), offset(CIRCLE, 6)[0]], { ink: 'sepia', w: 2, p: 0.8, dots: false });

  // ---------------------------------------------------------------- Archimedes, and a boy at the screw's crank
  p.layer('near', { rho: 1.2 });
  // the crank wheel at the top of the screw, turning
  p.layer('crank', { anim: { pivot: [-540, 120], spin: 0.9 } });
  const wheel = ellipse(-540, 120, 44, 44, 24);
  p.pen([...wheel, wheel[0]], { ink: C.bark, w: 6, p: 1, dots: false });
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * TAU;
    p.pen([[-540, 120], [-540 + Math.cos(a) * 44, 120 + Math.sin(a) * 44]], { ink: C.bark, w: 4, p: 1, dots: false, wobble: 0 });
  }
  p.wax([[-540 + 44, 120], [-540 + 44, 96]], C.umber, { w: 8, p: 1, hand: 0 });
  // water spilling into the trough
  p.layer('spill', { anim: { pivot: [-500, 130], move: [0, 5, 0.45, 0] } });
  for (let k = 0; k < 4; k++) p.wax([[-512 + k * 6, 112], [-506 + k * 7, 138 + k * 2]], C.aqua, { w: 4, p: 0.8, hand: 0.4 });
  p.layer('near');
  // amphorae waiting to be filled
  for (const [ax, s, ay] of [[-300, 1, 260], [-246, 0.85, 272]] as const) {
    groundShadow(p, ax, ay + 2, 34 * s, 8);
    const amph = spline([[ax - 16 * s, ay], [ax - 34 * s, ay - 50 * s], [ax - 26 * s, ay - 96 * s], [ax - 10 * s, ay - 112 * s], [ax + 10 * s, ay - 112 * s], [ax + 26 * s, ay - 96 * s], [ax + 34 * s, ay - 50 * s], [ax + 16 * s, ay]], 5);
    p.fill(amph, C.terracotta, { w: 5, p: 1, angle: 80 });
    p.clip(amph, () => {
      p.glaze(rect(ax + 4 * s, ay - 120 * s, 40 * s, 130 * s), C.night, 0.18);
      p.wax([[ax - 40 * s, ay - 70 * s], [ax + 40 * s, ay - 70 * s]], C.charcoal, { w: 5 * s, p: 0.8, hand: 0.2 });
    });
    p.outline(amph, { w: 1.7, p: 0.8 });
  }
  snail(p, -330, 4, 16, { f: 1 });
  p.glaze(ellipse(420, 413, 94, 16, 22), C.indigo, 0.16);
  p.glaze(ellipse(420, 411, 62, 10, 18), C.umber, 0.18);
  p.layer('archimedes', {
    rho: 1.2,
    sprite: {
      src: '/assets/sprites/siracusa_archimedes_10.jpg',
      cols: 5,
      rows: 2,
      anchor: [420, 415],
      height: 455,
      frames: [
        { index: 0, flipX: true, dur: 0.64 },
        { index: 1, flipX: true, dur: 0.72 },
        { index: 2, flipX: true, dur: 0.78 },
        { index: 3, flipX: true, dur: 0.68 },
        { index: 4, flipX: true, dur: 0.66 },
        { index: 5, flipX: true, dur: 0.64 },
        { index: 6, flipX: true, dur: 0.62 },
        { index: 7, flipX: true, dur: 0.72 },
        { index: 8, flipX: true, dur: 0.64 },
        { index: 9, flipX: true, dur: 0.56 },
      ],
      pokeFrame: { index: 2, flipX: true },
    },
    anim: { pivot: [420, 415], rot: [0.009, 4.7, 0.15], group: 'archimedes' },
  });
  p.hot('archimedes', rect(285, -60, 270, 480));

  // ---------------------------------------------------------------- foreground
  p.layer('fore', { rho: 1.42 });
  grassTufts(p, { x0: -800, x1: 800, y0: 600, y1: 800 }, 40, [C.olive, C.moss, C.wheat], 'sira-grass');
  // a basket of figs
  const basket = smooth([[-520, 700], [-560, 620], [-360, 620], [-400, 700]], true, 1);
  groundShadow(p, -460, 704, 100, 12);
  p.fill(basket, C.wheat, { w: 5, p: 1, angle: 30, cross: true });
  for (let k = 0; k < 7; k++) p.spot(-520 + k * 22, 616 - (k % 2) * 10, 16, k % 3 ? C.plum : C.violet);
  p.outline(basket, { w: 1.8, p: 0.8 });
  p.layer('plants', { rho: 1.5 });
  p.with({ wind: 0.5 }, () => {
    for (let k = 0; k < 5; k++) {
      const x = 560 + k * 46;
      p.wax(spline([[x, 820], [x - 20 + k * 8, 640], [x - 50 + k * 18, 520]], 6), shade(C.leaf, k % 2 ? -0.1 : 0.1), { w: 22, p: 1, hand: 0.4 });
    }
  });
}

export const siracusa: SceneDef = {
  id: ID,
  hole: CIRCLE,
  draw,
  paper: '#f3e6cc',
  atmos: { haze: '#e4e8e2', light: [-0.62, -0.78], grade: { tint: '#d99e60', amount: 0.07, sat: 0.9 } },
};
