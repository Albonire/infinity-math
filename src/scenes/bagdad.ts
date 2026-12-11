import { Pt, arc, circle, ellipse, rect, smooth, spline } from '../engine/geom';
import { C, shade } from '../engine/palette';
import { Painter } from '../engine/painter';
import { TAU, rng } from '../engine/rng';
import { archShape, bricks, lantern, rug, shelf, stool, table } from '../kit/build';
import { disc, stars, water } from '../kit/nature';
import { person } from '../kit/people';
import { astrolabe, balance, book } from '../kit/props';
import { motes } from '../kit/life';
import { SceneDef, portalOf } from './types';
import { offset } from './shapes';
import { snail, tally } from '../kit/motif';

const ID = 'bagdad';
const P = portalOf(ID);
const FLOOR = 150;
const ARCH_W = 340;

/**
 * The great pointed arch, springing level with the portal. Abbasid Baghdad built in
 * fired brick dressed with carved stucco; striped horseshoe arches belong to Córdoba.
 */
const ARCH: Pt[] = archShape(P.x, FLOOR, ARCH_W, FLOOR - P.y + ARCH_W / 2, 'pointed');
const SIDE: Array<{ x: number; shape: Pt[] }> = [-560, 560].map((x) => ({ x, shape: archShape(x, FLOOR, 250, 470, 'pointed') }));

function nightView(p: Painter): void {
  p.bands(rect(-820, -620, 1640, 700), [{ t: 0, color: C.midnight }, { t: 0.6, color: C.night }, { t: 1, color: C.indigo }], { w: 18, angle: 5, axis: 90 });
  stars(p, { x0: -820, y0: -620, x1: 820, y1: -200 }, 60, 'bag-stars');
  disc(p, 440, -400, 50, C.butter, C.wheat, { craters: true });
  water(p, rect(-820, -120, 1640, 290), [{ t: 0, color: C.indigo }, { t: 1, color: C.night }], { region: { x0: -800, x1: 800, y0: -110, y1: 60 }, ripples: 30, glints: C.butter, seed: 'tigris' });
  // the Round City on the far bank: its wall and towers, and the green dome of the palace
  const wallTop = -170;
  p.fill(rect(-820, wallTop, 1640, 50), C.dusk, { w: 8, p: 0.9, passes: 1 });
  for (let x = -800; x < 820; x += 22) p.fill(rect(x, wallTop - 10, 12, 12), C.dusk, { w: 4, p: 0.9, passes: 1 });
  for (let x = -760; x < 820; x += 190) {
    p.fill(rect(x - 22, wallTop - 34, 44, 84), shade(C.dusk, -0.08), { w: 6, p: 0.9, passes: 1 });
    p.fill(ellipse(x, wallTop - 34, 22, 10, 14).filter(([, y]) => y <= wallTop - 34), shade(C.dusk, -0.08), { w: 4, p: 0.9, passes: 1 });
  }
  for (let i = 0; i < 7; i++) p.dot(-700 + i * 230 + (i % 2) * 40, wallTop + 18, 4, C.butter);
  const drum = rect(-640, -250, 160, 80);
  p.fill(drum, C.dusk, { w: 8, p: 0.9, passes: 1 });
  const dome = ellipse(-560, -250, 92, 84, 28).filter(([, y]) => y <= -250);
  p.fill(dome, C.teal, { w: 8, p: 0.9, passes: 1, angle: 70 });
  p.glaze(ellipse(-590, -290, 30, 40, 16), C.mint, 0.25);
  p.wax([[-560, -334], [-560, -370]], C.dusk, { w: 5, p: 1 });
  for (let k = 0; k < 4; k++) p.dot(-620 + k * 40, -212, 4, C.butter);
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

/**
 * A ring of radial bricks around a pointed arch, framed by a band of carved stucco:
 * bevelled vine scrolls of the kind found at Samarra.
 */
function brickArch(p: Painter, shape: Pt[], width: number, seed: string): void {
  const R = rng('brick-arch', seed);
  const arcPts = shape.slice(1, -1);
  const n = arcPts.length;
  const xs = arcPts.map((q) => q[0]);
  const cx = (Math.min(...xs) + Math.max(...xs)) / 2;
  const cy = arcPts[0][1];
  // outward normals from the tangent, turned away from the opening
  const normal = (i: number): Pt => {
    const a = arcPts[Math.max(0, i - 1)];
    const b = arcPts[Math.min(n - 1, i + 1)];
    let nx = b[1] - a[1];
    let ny = -(b[0] - a[0]);
    const l = Math.hypot(nx, ny) || 1;
    nx /= l;
    ny /= l;
    const q = arcPts[i];
    if (nx * (q[0] - cx) + ny * (q[1] - cy + 1) < 0) {
      nx = -nx;
      ny = -ny;
    }
    return [nx, ny];
  };
  const ring = (d: number): Pt[] => arcPts.map((q, i) => {
    const [nx, ny] = normal(i);
    return [q[0] + nx * d, q[1] + ny * d] as Pt;
  });
  const mid = ring(width * 0.62);
  const out = ring(width);
  // the bricks: one per segment, each a little different in its firing
  for (let i = 0; i < n - 1; i++) {
    const quad: Pt[] = [arcPts[i], arcPts[i + 1], mid[i + 1], mid[i]];
    const c = shade(i % 3 === 0 ? C.sand : C.wheat, (R() - 0.5) * 0.16);
    p.fill(quad, c, { w: 5, p: 1, passes: 1, angle: 60, edge: 0 });
    p.pen([arcPts[i], mid[i]], { ink: 'sepia', w: 1.3, p: 0.6, dots: false });
  }
  // the stucco band, with a running scroll and drilled dots
  for (let i = 0; i < n - 1; i++) {
    const quad: Pt[] = [mid[i], mid[i + 1], out[i + 1], out[i]];
    p.fill(quad, C.cream, { w: 5, p: 1, passes: 1, angle: -30, edge: 0 });
  }
  const scroll: Pt[] = [];
  for (let i = 0; i < n; i++) {
    const [nx, ny] = normal(i);
    const t = width * (0.81 + 0.12 * Math.sin(i * 1.7));
    scroll.push([arcPts[i][0] + nx * t, arcPts[i][1] + ny * t]);
  }
  p.pen(scroll, { ink: 'sepia', w: 1.4, p: 0.55, dots: false });
  for (let i = 1; i < n - 1; i += 2) {
    const [nx, ny] = normal(i);
    p.dot(arcPts[i][0] + nx * width * 0.81, arcPts[i][1] + ny * width * 0.81, 2.2, 'sepia', 0.6);
  }
  p.pen(mid, { ink: 'sepia', w: 1.6, p: 0.75, dots: false });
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
  bricks(p, wall, C.wheat, { bw: 56, bh: 22, tint: [C.sand, C.ochre, C.cream], p: 0.4, seed: 'bag-wall' });
  // a dado of carved stucco panels along the floor, between the arches
  for (const [x0, x1] of [[-820, -700], [-420, 420], [700, 820]]) {
    const dado = rect(x0, FLOOR - 120, x1 - x0, 120);
    p.fill(dado, C.cream, { w: 10, p: 1, passes: 1, angle: 6 });
    p.clip(dado, () => {
      for (let x = x0 + 40; x < x1; x += 80) {
        p.pen(arc(x, FLOOR - 60, 32, 40, 0, TAU, 18), { ink: 'sepia', w: 1.3, p: 0.5, dots: false });
        p.pen([[x - 26, FLOOR - 60], [x, FLOOR - 98], [x + 26, FLOOR - 60], [x, FLOOR - 22], [x - 26, FLOOR - 60]], { ink: 'sepia', w: 1.1, p: 0.45, dots: false });
        p.glaze(ellipse(x + 8, FLOOR - 52, 18, 24, 12), C.umber, 0.12);
      }
    });
    p.outline(dado, { ink: 'sepia', w: 1.6, p: 0.7 });
  }
  for (const s0 of SIDE) brickArch(p, s0.shape, 30, `side${s0.x}`);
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
  shelf(p, -380, FLOOR, 170, 330, 4, 'stacks', 'bag-shelf');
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

  // the great arch: radial brick and a band of carved stucco
  p.layer('rim');
  brickArch(p, ARCH, 44, 'great');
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
  stool(p, 595, 500, 120, 150, C.umber);
  p.glaze(ellipse(590, 502, 82, 14, 20), C.indigo, 0.18);
  p.layer('khwarizmi', {
    rho: 1.2,
    sprite: {
      src: '/assets/sprites/bagdad_khwarizmi_10.jpg',
      cols: 5,
      rows: 2,
      anchor: [590, 504],
      height: 410,
      frames: [
        { index: 0, dur: 0.62 },
        { index: 2, dur: 0.66 },
        { index: 3, dur: 0.8 },
        { index: 4, dur: 0.66 },
        { index: 6, dur: 0.62 },
        { index: 7, dur: 0.68 },
        { index: 8, dur: 0.7 },
      ],
      pokeFrame: { index: 3 },
    },
    anim: { pivot: [590, 504], rot: [0.008, 4.9, 0.3], group: 'khwarizmi' },
  });
  p.hot('khwarizmi', rect(460, 85, 260, 425));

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

  // the snail and the five notches that turn up in every drawing
  snail(p, 215, 128, 14, { f: 1 });
  tally(p, 300, -40, 24, { ink: 'dark' });
}

export const bagdad: SceneDef = {
  id: ID,
  hole: ARCH,
  draw,
  paper: '#e8d8ba',
  atmos: { haze: '#3b4166', light: [0.15, -0.95], grade: { tint: '#c88446', amount: 0.11, sat: 0.88 } },
};
