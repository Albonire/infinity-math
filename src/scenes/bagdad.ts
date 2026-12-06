import { Pt, circle, ellipse, rect, smooth, spline } from '../engine/geom';
import { C, shade } from '../engine/palette';
import { Painter } from '../engine/painter';
import { TAU, rng } from '../engine/rng';
import { archShape, lantern, rug, shelf, stool, table } from '../kit/build';
import { disc, stars, water } from '../kit/nature';
import { person } from '../kit/people';
import { astrolabe, balance, book } from '../kit/props';
import { motes } from '../kit/life';
import { SceneDef, portalOf } from './types';
import { offset } from './shapes';

const ID = 'bagdad';
const P = portalOf(ID);
const FLOOR = 150;
const ARCH_W = 340;

/** The great horseshoe arch: its circle is centred on the portal. */
const ARCH: Pt[] = archShape(P.x, FLOOR, ARCH_W, FLOOR - P.y + ARCH_W / 2, 'horseshoe');
const SIDE: Array<{ x: number; shape: Pt[] }> = [-560, 560].map((x) => ({ x, shape: archShape(x, FLOOR, 250, 470, 'horseshoe') }));

function tiles(p: Painter, shape: Pt[], a: string, b: string, step = 60): void {
  p.fill(shape, a, { w: 14, p: 1, angle: 10 });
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
    for (let y = y0; y < y1 + step; y += step) {
      for (let x = x0; x < x1 + step; x += step) {
        const star: Pt[] = [];
        for (let k = 0; k < 16; k++) {
          const ang = (k / 16) * TAU;
          const rr = k % 2 === 0 ? step * 0.42 : step * 0.24;
          star.push([x + Math.cos(ang) * rr, y + Math.sin(ang) * rr]);
        }
        p.fill(star, b, { w: 4, p: 1, passes: 1, under: 0.8 });
        p.outline(star, { w: 1.2, p: 0.55 });
      }
    }
  });
}

function nightView(p: Painter): void {
  p.bands(rect(-820, -620, 1640, 700), [{ t: 0, color: C.midnight }, { t: 0.6, color: C.night }, { t: 1, color: C.indigo }], { w: 18, angle: 5, axis: 90 });
  stars(p, { x0: -820, y0: -620, x1: 820, y1: -200 }, 60, 'bag-stars');
  disc(p, 440, -400, 50, C.butter, C.wheat, { craters: true });
  water(p, rect(-820, -120, 1640, 290), [{ t: 0, color: C.indigo }, { t: 1, color: C.night }], { region: { x0: -800, x1: 800, y0: -110, y1: 60 }, ripples: 30, glints: C.butter, seed: 'tigris' });
  // city on the far bank: domes and a minaret
  for (let i = 0; i < 10; i++) {
    const x = -760 + i * 170;
    p.fill(rect(x, -200, 110, 80), C.dusk, { w: 8, p: 0.9, passes: 1 });
    p.fill(ellipse(x + 55, -200, 40, 34, 20).filter(([, y]) => y <= -200), C.dusk, { w: 6, p: 0.9, passes: 1 });
    p.dot(x + 30, -165, 5, C.butter);
  }
  p.fill(rect(120, -360, 34, 240), C.dusk, { w: 6, p: 0.9, passes: 1 });
}

/** A turned-wood lattice: beads on a grid with crossed spindles. */
function mashrabiya(p: Painter, shape: Pt[], R: () => number): void {
  p.bands(offset(shape, 8), [{ t: 0, color: C.night }, { t: 1, color: C.midnight }], { axis: 90, w: 14, angle: 20, p: 1 });
  p.clip(offset(shape, 8), () => {
    const step = 30;
    for (let y = P.y - 300; y < FLOOR + 20; y += step) {
      p.wax([[P.x - 220, y], [P.x + 220, y]], C.umber, { w: 6, p: 1, hand: 0.2 });
    }
    for (let x = P.x - 210; x < P.x + 220; x += step) {
      p.wax([[x, P.y - 300], [x, FLOOR + 20]], C.umber, { w: 6, p: 1, hand: 0.2 });
    }
    for (let y = P.y - 300; y < FLOOR + 20; y += step) {
      for (let x = P.x - 210; x < P.x + 220; x += step) {
        p.fill(ellipse(x, y, 8, 8, 10), R() < 0.5 ? C.bark : C.umber, { w: 3, p: 1, passes: 1 });
        p.spot(x - 2, y - 2, 2.5, C.ochre, 0.8);
      }
    }
    // an eight-pointed star in the middle of the screen
    const star: Pt[] = [];
    for (let k = 0; k < 16; k++) {
      const a = (k / 16) * TAU;
      const rr = k % 2 === 0 ? 90 : 62;
      star.push([P.x + Math.cos(a) * rr, P.y + Math.sin(a) * rr]);
    }
    p.fill(star, C.umber, { w: 6, p: 1, passes: 1 });
    p.fill(circle(P.x, P.y, 44, 24), C.lapis, { w: 5, p: 1, passes: 1 });
    p.outline(star, { ink: C.marigold, w: 2.4, p: 0.9 });
  });
}

/** Alternating red and white voussoirs around an arch (ablaq). */
function voussoirs(p: Painter, shape: Pt[], width: number): void {
  // the curved part only, pushed out radially from its centre, so the jambs never spike
  const arcPts = shape.slice(2, -2);
  const [a, b, c] = [arcPts[0], arcPts[Math.floor(arcPts.length / 2)], arcPts[arcPts.length - 1]];
  const d = 2 * (a[0] * (b[1] - c[1]) + b[0] * (c[1] - a[1]) + c[0] * (a[1] - b[1]));
  const sq = (q: Pt) => q[0] * q[0] + q[1] * q[1];
  const cx = (sq(a) * (b[1] - c[1]) + sq(b) * (c[1] - a[1]) + sq(c) * (a[1] - b[1])) / d;
  const cy = (sq(a) * (c[0] - b[0]) + sq(b) * (a[0] - c[0]) + sq(c) * (b[0] - a[0])) / d;
  const out = arcPts.map(([x, y]) => {
    const r = Math.hypot(x - cx, y - cy);
    return [cx + ((x - cx) * (r + width)) / r, cy + ((y - cy) * (r + width)) / r] as Pt;
  });
  for (let i = 0; i < arcPts.length - 1; i++) {
    const quad: Pt[] = [arcPts[i], arcPts[i + 1], out[i + 1], out[i]];
    p.fill(quad, i % 2 ? C.terracotta : C.ivory, { w: 5, p: 1, passes: 1, angle: 60 });
  }
  // the springers: a plain block where the arc meets each jamb
  for (const k of [0, arcPts.length - 1]) p.pen([arcPts[k], out[k]], { ink: 'sepia', w: 2, p: 0.85, dots: false });
  p.pen(out, { ink: 'sepia', w: 2, p: 0.85, dots: false });
  p.pen(shape, { ink: 'sepia', w: 2, p: 0.85, dots: false });
}

function draw(p: Painter): void {
  const R = rng(ID);

  // ---------------------------------------------------------------- the Tigris at night, through the side arches
  p.layer('night', { rho: 0.7 });
  nightView(p);

  // ---------------------------------------------------------------- the hall
  p.layer('main');
  // the wall, notched by the side arches along the floor line
  const wall: Pt[] = [[-820, FLOOR]];
  for (const s0 of SIDE) wall.push(...s0.shape);
  wall.push([820, FLOOR], [820, -820], [-820, -820]);
  tiles(p, wall, C.cobalt, C.teal, 80);
  for (const s0 of SIDE) voussoirs(p, s0.shape, 30);
  // calligraphic band
  const band = rect(-820, -560, 1640, 60);
  p.fill(band, C.ivory, { w: 8, p: 1, passes: 1 });
  p.text('Casa de la Sabiduría', 0, -530, { size: 34, ink: 'blue' });
  p.text('al-jabr wa-l-muqābala', -540, -530, { size: 30, ink: 'blue' });
  p.text('al-jabr wa-l-muqābala', 540, -530, { size: 30, ink: 'blue' });
  p.outline(band, { w: 2, p: 0.8 });
  // floor and rug
  const fl = rect(-820, FLOOR, 1640, 820 - FLOOR);
  p.fill(fl, C.sand, { w: 18, angle: 4, p: 1 });
  p.clip(fl, () => {
    for (let i = -12; i <= 12; i++) p.pen([[i * 70, FLOOR], [i * 160, 820]], { ink: 'sepia', w: 1.2, p: 0.3, dots: false });
  });
  rug(p, 0, 330, 1000, 200, [C.vermilion, C.lapis, C.marigold]);
  shelf(p, -380, FLOOR, 170, 330, 4, 'books', 'bag-shelf');
  // lanterns on chains, swaying
  for (const [x, ph] of [[-300, 0], [300, 0.4], [-700, 0.2], [700, 0.7]] as const) {
    p.layer(`lantern${x}`, { anim: { pivot: [x, -500], rot: [0.06, 3.2 + ph, ph] } });
    p.pen([[x, -500], [x, -380]], { ink: 'dark', w: 2, p: 0.8, dots: false, wobble: 0 });
    lantern(p, x, -310, 28, C.brass);
  }

  // ---------------------------------------------------------------- the way in: the lattice screen
  p.portal();
  p.layer('veil', { veil: true });
  mashrabiya(p, ARCH, R);

  // the great arch, striped red and white
  p.layer('rim');
  voussoirs(p, ARCH, 40);
  for (const sx of [-1, 1]) {
    const imp = rect(P.x + sx * (ARCH_W / 2 + 20) - 34, P.y + 40, 68, 30);
    p.fill(imp, C.ivory, { w: 5, p: 1, passes: 1 });
    p.outline(imp, { w: 1.8, p: 0.8 });
  }

  // ---------------------------------------------------------------- the astronomer and Al-Khwarizmi
  p.layer('near', { rho: 1.2 });
  person(p, {
    x: -480,
    y: 480,
    h: 440,
    facing: 1,
    skin: C.skin3,
    outfit: 'robe',
    color: C.plum,
    trim: C.marigold,
    belt: C.marigold,
    hat: 'turban',
    hatColor: C.ivory,
    beard: 'full',
    beardColor: C.cocoa,
    hands: { l: [-380, 240], r: [-320, 140] },
    seed: 'astronomer',
  });
  // a young student on a cushion, copying from a book
  const cushion = ellipse(-110, 420, 90, 26, 24);
  p.fill(cushion, C.marigold, { w: 6, p: 1, passes: 1 });
  p.outline(cushion, { w: 1.8, p: 0.8 });
  person(p, {
    x: -100,
    y: 470,
    h: 300,
    child: true,
    pose: 'sit',
    seat: 410,
    facing: 1,
    skin: C.skin3,
    outfit: 'tunic',
    color: C.teal,
    hat: 'kufi',
    hatColor: C.ivory,
    hands: { l: [-30, 380], r: [10, 370] },
    seed: 'pupil',
  });
  book(p, -10, 380, 110, 60, { cover: C.teal, left: ['1 2 3'], right: ['4 5 6'], size: 16 });
  p.layer('astrolabe', { rho: 1.2, anim: { pivot: [-330, 110], rot: [0.05, 4, 0] } });
  p.pen([[-330, 110], [-330, 140]], { ink: 'dark', w: 2, p: 0.9, dots: false, wobble: 0 });
  astrolabe(p, -330, 230, 90);
  p.layer('near');
  table(p, 330, 490, 420, 190, C.umber, C.lapis);
  book(p, 250, 270, 220, 120, { cover: C.brick, left: ['x² + 10x', '= 39'], right: ['x = 3'], size: 28 });
  p.layer('balance', { rho: 1.2, anim: { pivot: [470, 230], rot: [0.04, 3.5, 0] } });
  balance(p, 470, 300, 160, 0.0, 'x² + 10x', '39');
  p.layer('near');
  stool(p, 620, 500, 120, 150, C.umber);
  person(p, {
    x: 640,
    y: 500,
    h: 430,
    pose: 'sit',
    seat: 350,
    facing: -1,
    skin: C.skin3,
    outfit: 'robe',
    color: C.ivory,
    trim: C.teal,
    hat: 'turban',
    hatColor: C.teal,
    beard: 'full',
    beardColor: C.charcoal,
    hands: { l: [300, 255], r: [420, 290] },
    arm: { layer: 'khwarizmi-arm', rot: [0.04, 2.1, 0.3] },
    seed: 'khwarizmi',
  });
  p.layer('khwarizmi-arm');
  p.wax([[300, 255], [262, 210]], C.bark, { w: 5, p: 1, hand: 0 });

  // ---------------------------------------------------------------- foreground: the fountain
  // dust turning in the lamplight under the hanging lanterns
  motes(p, 'lamp-dust', { x0: -720, x1: 720, y0: -420, y1: -160 }, 34, { rho: 1.15, color: '#ffe9a8', size: 2.2 });
  p.layer('fore', { rho: 1.45 });
  const basin = ellipse(0, 650, 280, 80, 40);
  p.fill(basin, C.ivory, { w: 10, p: 1 });
  p.with({ wind: 0.35 }, () => {
    p.fill(ellipse(0, 640, 236, 56, 40), C.aqua, { w: 8, p: 1 });
    for (let i = 0; i < 10; i++) p.wax([[-160 + R() * 300, 630 + R() * 30], [-120 + R() * 300, 632 + R() * 30]], C.white, { w: 4, p: 0.8, hand: 0.3 });
  });
  for (let k = 0; k < 14; k++) {
    const a = (k / 14) * TAU;
    p.spot(Math.cos(a) * 258, 650 + Math.sin(a) * 70, 9, k % 2 ? C.lapis : C.teal);
  }
  p.outline(basin, { w: 2, p: 0.8 });
  p.layer('jet', { rho: 1.45, anim: { pivot: [0, 520], move: [0, -6, 0.9, 0] } });
  p.wax(spline([[0, 640], [-6, 560], [0, 520]], 4), C.mist, { w: 10, p: 0.9 });
  p.wax(spline([[0, 520], [-50, 540], [-90, 620]], 4), C.mist, { w: 6, p: 0.8 });
  p.wax(spline([[0, 520], [50, 540], [90, 620]], 4), C.mist, { w: 6, p: 0.8 });
  void shade;
  void smooth;
  void disc;
}

export const bagdad: SceneDef = { id: ID, hole: ARCH, draw };
