import { Pt, blob, circle, ellipse, rect, spline } from '../engine/geom';
import { C, shade } from '../engine/palette';
import { Painter } from '../engine/painter';
import { rng } from '../engine/rng';
import { bricks } from '../kit/build';
import { birds, cloud, grassTufts, land, palm, pebbles, reeds, sky, water } from '../kit/nature';
import { person } from '../kit/people';
import { clayTablet, ybc7289 } from '../kit/props';
import { butterfly } from '../kit/life';
import { SceneDef, portalOf } from './types';
import { offset, roundRect } from './shapes';
import { snail, tally } from '../kit/motif';

const ID = 'babilonia';
const P = portalOf(ID);

/** The teacher's big tablet, standing on an easel. */
const TABLET: Pt[] = roundRect(P.x, P.y, 392, 356, 46);

function ziggurat(p: Painter, x: number, y: number, w: number, h: number): void {
  const tiers = 4;
  for (let i = 0; i < tiers; i++) {
    const tw = w * (1 - i * 0.22);
    const th = h / tiers;
    const ty = y - i * th;
    const block: Pt[] = [[x - tw / 2, ty], [x - tw / 2 + th * 0.25, ty - th], [x + tw / 2 - th * 0.25, ty - th], [x + tw / 2, ty]];
    p.fill(block, shade(C.sand, -0.05 * i), { w: 10, angle: 80, p: 0.95 });
    p.fill([[x + tw * 0.15, ty], [x + tw * 0.15, ty - th], block[2], block[3]], shade(C.clay, 0.1), { w: 8, p: 0.6, passes: 1, under: 0.3 });
    p.outline(block, { w: 1.8, p: 0.7, ink: 'light' });
    for (let k = 1; k < 4; k++) p.pen([[block[0][0] + 6, ty - (th * k) / 4], [block[3][0] - 6, ty - (th * k) / 4]], { ink: 'sepia', w: 1.2, p: 0.35, dots: false });
  }
  // the long stair
  const st: Pt[] = [[x - w * 0.06, y], [x - w * 0.03, y - h * 0.8], [x + w * 0.03, y - h * 0.8], [x + w * 0.06, y]];
  p.fill(st, C.clay, { w: 6, angle: 0, p: 1, passes: 1 });
  for (let k = 0; k < 14; k++) p.pen([[x - w * 0.055 + k * 0.002 * w, y - (k * h * 0.8) / 14], [x + w * 0.055 - k * 0.002 * w, y - (k * h * 0.8) / 14]], { ink: 'sepia', w: 1.2, p: 0.5, dots: false });
  const shrine = rect(x - w * 0.08, y - h - h * 0.18, w * 0.16, h * 0.18);
  p.fill(shrine, C.lapis, { w: 6, p: 1, passes: 1 });
  p.outline(shrine, { w: 1.8, p: 0.8 });
}

function reedBoat(p: Painter, x: number, y: number, s: number): void {
  const hull = spline([[x - s, y - s * 0.3], [x - s * 0.6, y], [x + s * 0.6, y], [x + s, y - s * 0.3]], 6);
  const shape = hull.concat([[x + s * 0.6, y - s * 0.12], [x - s * 0.6, y - s * 0.12]]);
  person(p, { x: x + s * 0.1, y: y - s * 0.08, h: s * 0.95, facing: -1, skin: C.skin3, outfit: 'tunic', color: C.ivory, hair: 'short', hairColor: C.cocoa, beard: 'full', hands: { l: [x - s * 0.25, y - s * 0.6], r: [x - s * 0.05, y - s * 0.75] }, seed: 'boat' });
  p.pen([[x - s * 0.1, y - s * 1.0], [x - s * 0.55, y + s * 0.3]], { ink: 'sepia', w: 3, p: 0.9 });
  p.fill(shape, C.wheat, { w: 6, p: 1, angle: 5 });
  for (let i = 0; i < 6; i++) p.pen([[x - s * 0.8 + i * s * 0.32, y - s * 0.22], [x - s * 0.75 + i * s * 0.32, y - s * 0.02]], { ink: 'sepia', w: 1.5, p: 0.6, dots: false });
  p.outline(shape, { w: 2, p: 0.85 });
}

/** One cuneiform wedge: a triangular head with a short tail. */
function wedge(p: Painter, x: number, y: number, s: number, rot: number): void {
  const c = Math.cos(rot);
  const sn = Math.sin(rot);
  const T = (u: number, v: number): Pt => [x + u * c - v * sn, y + u * sn + v * c];
  p.glaze([T(-s * 0.5, -s * 0.4), T(s * 0.2, 0), T(-s * 0.5, s * 0.4)], C.cocoa, 0.75);
  p.pen([T(-s * 0.2, 0), T(s * 1.1, 0)], { ink: 'sepia', w: Math.max(1.4, s * 0.16), p: 0.85, dots: false, wobble: 0 });
}

/** How wide sexagesimal() writes n at size s. */
function sexWidth(n: number, s: number): number {
  return Math.floor(n / 10) * s * 0.75 + Math.min(n % 10, 5) * s * 0.5 + s * 0.6;
}

/**
 * A palm frond reaching in from above with a hanging bunch of dates. (x, y) is
 * where it comes in, (tx, ty) its tip.
 */
function frond(p: Painter, x: number, y: number, tx: number, ty: number, seed: string): void {
  const R = rng('frond', seed);
  const mx = (x + tx) / 2 + (ty - y) * 0.18;
  const my = (y + ty) / 2 - (tx - x) * 0.12;
  const rib = spline([[x, y], [mx, my], [tx, ty]], 14);
  const L = Math.hypot(tx - x, ty - y);
  p.with({ wind: 0.6 }, () => {
    // leaflets in pairs along the rib, longest in the middle, drooping under their weight
    for (let i = 2; i < rib.length - 1; i += 2) {
      const [ax, ay] = rib[i];
      const [bx, by] = rib[i + 1];
      const d = Math.hypot(bx - ax, by - ay) || 1;
      const ux = (bx - ax) / d;
      const uy = (by - ay) / d;
      const t = i / rib.length;
      const len = L * (0.1 + 0.2 * Math.sin(Math.PI * Math.min(1, t * 1.1)));
      for (const k of [-1, 1]) {
        const nx = -uy * k;
        const ny = ux * k;
        const ex = ax + (nx * 0.75 + ux * 0.6) * len;
        const ey = ay + (ny * 0.75 + uy * 0.6) * len + len * 0.25;
        const leaf = spline([[ax, ay], [ax + (ex - ax) * 0.5 + nx * 4, ay + (ey - ay) * 0.45], [ex, ey]], 4);
        p.wax(leaf, R() < 0.3 ? C.olive : R() < 0.6 ? C.grass : C.moss, { w: 5 + R() * 2.5, p: 0.95, hand: 0.4 });
      }
    }
    p.wax(rib, shade(C.olive, -0.15), { w: 7, p: 1, hand: 0.2 });
  });
  // the bunch of dates on its stalk, from the first third of the frond
  const [sx, sy] = rib[Math.floor(rib.length * 0.3)];
  const stalk = spline([[sx, sy], [sx - 10, sy + 60], [sx - 4, sy + 120]], 5);
  p.wax(stalk, C.ochre, { w: 6, p: 1, hand: 0.2 });
  for (let i = 0; i < 46; i++) {
    const a = R() * Math.PI * 2;
    const r = Math.sqrt(R());
    const dx = sx - 4 + Math.cos(a) * r * 34;
    const dy = sy + 150 + Math.sin(a) * r * 44 - (1 - r) * 8;
    p.spot(dx, dy, 6 + R() * 2.5, R() < 0.5 ? C.tangerine : R() < 0.7 ? C.rust : C.marigold);
  }
}

/** A number in base 60 written as wedges: tens as corner wedges, units as upright ones. */
function sexagesimal(p: Painter, x: number, y: number, n: number, s: number): number {
  const tens = Math.floor(n / 10);
  const units = n % 10;
  let cx = x;
  for (let i = 0; i < tens; i++) {
    wedge(p, cx + s * 0.4, y, s, Math.PI * 0.75);
    cx += s * 0.75;
  }
  for (let i = 0; i < units; i++) {
    const row = i < 5 ? 0 : 1;
    const col = i < 5 ? i : i - 5;
    wedge(p, cx + col * s * 0.5, y - s * 0.45 + row * s * 0.9, s * 0.8, Math.PI / 2);
  }
  return cx + Math.min(units, 5) * s * 0.5 + s * 0.6 - x;
}

function draw(p: Painter): void {
  const R = rng(ID);

  // ---------------------------------------------------------------- sky
  p.layer('sky', { rho: 0.55 });
  sky(p, [
    { t: 0, color: C.cerulean },
    { t: 0.3, color: C.sky },
    { t: 0.5, color: C.mist },
    { t: 0.6, color: C.butter },
    { t: 0.68, color: C.peach },
  ], 140);
  p.rings(-560, -520, [
    { r: 60, color: C.butter },
    { r: 90, color: C.butter },
    { r: 160, color: C.butter },
    { r: 240, color: C.lemon },
    { r: 300, color: C.mist },
  ], { w: 18, p: 0.85, len: 100 });
  p.glow(0.4);
  p.fill(circle(-560, -520, 74, 40), C.lemon, { w: 10, p: 1 });
  // rays drawn the way a child draws them, each one a little crooked
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2 + (R() - 0.5) * 0.08;
    const r0 = 96 + R() * 8;
    const r1 = r0 + (i % 2 ? 40 : 62) + R() * 10;
    const mid = (r0 + r1) / 2;
    const bend = (R() - 0.5) * 0.06;
    p.wax(
      [
        [-560 + Math.cos(a) * r0, -520 + Math.sin(a) * r0],
        [-560 + Math.cos(a + bend) * mid, -520 + Math.sin(a + bend) * mid],
        [-560 + Math.cos(a) * r1, -520 + Math.sin(a) * r1],
      ],
      i % 2 ? C.marigold : C.tangerine,
      { w: 9, p: 1, hand: 0.5 }
    );
  }
  p.glow(0);
  p.outline(circle(-560, -520, 74, 40), { ink: C.tangerine, w: 2, p: 0.6 });
  p.layer('clouds', { rho: 0.6, anim: { pivot: [0, -500], move: [40, 0, 46, 0.2] } });
  cloud(p, 380, -500, 280, 80, { under: C.peach });
  cloud(p, -150, -620, 220, 60, { under: C.blush });
  cloud(p, 660, -300, 180, 50, { under: C.peach });
  cloud(p, -700, -280, 160, 44, { under: C.peach });
  p.layer('birds', { rho: 0.65, anim: { pivot: [-260, -400], move: [70, 16, 20, 0] } });
  birds(p, -260, -400, 6, 200);

  // ---------------------------------------------------------------- the Euphrates and the far bank
  p.layer('far', { rho: 0.8 });
  const farBank = spline([[-820, 40], [-400, 30], [0, 45], [400, 28], [820, 40]], 6);
  land(p, farBank, [{ t: 0, color: C.olive }, { t: 1, color: C.moss }], { bottom: 130, w: 14, p: 0.85, ink: 'light' });
  ziggurat(p, -470, 40, 440, 300);
  p.with({ wind: 0.3 }, () => {
    for (let i = 0; i < 9; i++) palm(p, -780 + i * 70 + R() * 30, 60 + R() * 10, 90 + R() * 50, (R() - 0.5) * 0.3, `fp${i}`);
    for (let i = 0; i < 6; i++) palm(p, 380 + i * 80 + R() * 20, 55 + R() * 10, 100 + R() * 40, (R() - 0.5) * 0.3, `fq${i}`);
  });
  // the river runs on under the courtyard, so the near ground never pulls away from it
  water(p, rect(-820, 100, 1640, 260), [{ t: 0, color: C.aqua }, { t: 0.3, color: C.teal }, { t: 1, color: C.teal }], { region: { x0: -800, x1: 800, y0: 105, y1: 165 }, ripples: 26, seed: 'euphrates' });
  p.layer('boat', { rho: 0.82, anim: { pivot: [560, 150], move: [40, 3, 18, 0.1], rot: [0.03, 4, 0] } });
  reedBoat(p, 560, 150, 110);

  // ---------------------------------------------------------------- the courtyard of the tablet house
  p.layer('main');
  const wallL: Pt[] = [[-820, 170], [-820, -40], [-540, -40], [-540, 170]];
  const wallR: Pt[] = [[540, 170], [540, -40], [820, -40], [820, 170]];
  bricks(p, wallL, C.sand, { bw: 54, bh: 24, tint: [C.clay, C.wheat], seed: 'wl' });
  bricks(p, wallR, C.sand, { bw: 54, bh: 24, tint: [C.clay, C.wheat], seed: 'wr' });
  for (const wall of [wallL, wallR]) {
    p.outline(wall, { w: 2, p: 0.8 });
    const x0 = Math.min(...wall.map((q) => q[0]));
    for (let k = 0; k < 6; k++) {
      const cren = rect(x0 + 10 + k * 46, -64, 28, 26);
      p.fill(cren, C.sand, { w: 5, p: 1, passes: 1 });
      p.outline(cren, { w: 1.6, p: 0.7 });
    }
  }
  // glazed lions on the walls
  for (const fx0 of [-800, 560]) {
    for (let k = 0; k < 3; k++) {
      const fx = fx0 + k * 82;
      p.fill(rect(fx, 40, 72, 42), C.lapis, { w: 6, p: 1, passes: 1 });
      p.fill(ellipse(fx + 36, 62, 24, 12, 16), C.marigold, { w: 4, p: 1, passes: 1 });
      p.fill(circle(fx + 18, 54, 9, 10), C.marigold, { w: 3, p: 1, passes: 1 });
    }
  }
  const court = spline([[-820, 168], [-300, 172], [300, 166], [820, 168]], 6);
  land(p, court, [{ t: 0, color: C.wheat }, { t: 0.5, color: C.sand }, { t: 1, color: C.clay }], { w: 22, angle: 6, p: 0.95, len: 180 });
  pebbles(p, { x0: -800, x1: 800, y0: 200, y1: 760 }, 50, [C.clay, C.ochre, C.stone], 'bab-peb');
  // the easel
  for (const sx of [-1, 1]) p.wax([[P.x + sx * 110, P.y + 150], [P.x + sx * 190, 370]], C.bark, { w: 15, p: 1 });
  p.wax([[P.x, P.y + 160], [P.x + 8, 350]], C.bark, { w: 13, p: 1 });
  p.wax([[P.x - 170, 250], [P.x + 170, 250]], C.bark, { w: 10, p: 1 });
  // water jar and a basket of clay
  const jar = spline([[560, 470], [530, 390], [550, 330], [620, 320], [650, 350], [660, 410], [630, 470]], 5);
  p.fill(jar, C.terracotta, { w: 8, p: 1, angle: 70 });
  p.outline(jar, { w: 2, p: 0.85 });
  p.pen([[550, 370], [650, 370]], { ink: 'sepia', w: 2, p: 0.6, dots: false });

  // ---------------------------------------------------------------- the way in: the teaching tablet
  p.portal();
  p.layer('veil', { veil: true });
  const face = offset(TABLET, 8);
  p.bands(face, [{ t: 0, color: C.wheat }, { t: 0.6, color: C.sand }, { t: 1, color: C.clay }], { axis: 100, w: 14, angle: 25, p: 1 });
  // ruled columns and rows from Plimpton 322, as written on the tablet (row 2 keeps
  // the scribe's slip, 3,12,1 for 1,20,25): short side, diagonal, row number
  const x0 = P.x - 170;
  const x1 = P.x + 170;
  const y0 = P.y - 150;
  for (const cx of [P.x - 14, P.x + 118]) p.pen([[cx, y0 + 6], [cx, P.y + 160]], { ink: 'sepia', w: 2, p: 0.7, dots: false });
  const rows: number[][][] = [
    [[1, 59], [2, 49], [1]],
    [[56, 7], [3, 12, 1], [2]],
    [[1, 16, 41], [1, 50, 49], [3]],
    [[3, 31, 49], [5, 9, 1], [4]],
    [[1, 5], [1, 37], [5]],
    [[5, 19], [8, 1], [6]],
  ];
  // each cell keeps clear of the rulings: a long number is written smaller to fit
  const cols: Array<[number, number]> = [
    [x0 + 6, P.x - 22],
    [P.x - 6, P.x + 110],
    [P.x + 126, x1 - 6],
  ];
  rows.forEach((r, i) => {
    const y = y0 + 34 + i * 50;
    p.pen([[x0, y + 22], [x1, y + 22]], { ink: 'sepia', w: 1.4, p: 0.45, dots: false });
    r.forEach((digits, c) => {
      const [c0, c1] = cols[c];
      const want = digits.reduce((w, d) => w + sexWidth(d, 11) + 5, -5);
      const k = Math.min(1, (c1 - c0) / want);
      let x = c0;
      for (const d of digits) x += sexagesimal(p, x, y, d, 11 * k) + 5 * k;
    });
  });

  // the tablet's thick edge and the clay worn round its corners
  p.layer('rim');
  const edge = offset(TABLET, 16);
  p.wax([...edge, edge[0]], C.clay, { w: 26, p: 1, hand: 0.4 });
  // shadow along the right and bottom edges (outline order: right-bottom, bottom-left, top-left, top-right)
  const sh = offset(TABLET, 22);
  const q = Math.floor((sh.length * 3) / 4);
  p.wax([...sh.slice(q), ...sh.slice(0, q)].filter(([x, y]) => y > P.y + 60 || x > P.x + 150), C.umber, { w: 12, p: 0.8, hand: 0.4 });
  p.wax([...offset(TABLET, 2), offset(TABLET, 2)[0]], C.wheat, { w: 6, p: 0.8, hand: 0.4 });
  p.pen([...TABLET, TABLET[0]], { ink: 'sepia', w: 2.2, p: 0.85, dots: false });
  p.pen([...offset(TABLET, 29), offset(TABLET, 29)[0]], { ink: 'sepia', w: 2.4, p: 0.85, dots: false });
  // pegs holding it on the easel
  for (const sx of [-1, 1]) {
    const peg = rect(P.x + sx * 120 - 12, P.y + 180, 24, 26);
    p.fill(peg, C.bark, { w: 5, p: 1, passes: 1 });
    p.outline(peg, { w: 1.6, p: 0.8 });
  }

  // ---------------------------------------------------------------- teacher and apprentices
  p.layer('near', { rho: 1.2 });
  p.glaze(ellipse(-340, 456, 90, 16, 20), C.indigo, 0.16);
  p.glaze(ellipse(-340, 454, 60, 10, 18), C.umber, 0.18);
  p.layer('teacher', {
    rho: 1.2,
    sprite: {
      src: '/assets/sprites/babilonia_scribe_10.jpg',
      cols: 5,
      rows: 2,
      anchor: [-340, 458],
      height: 460,
      frames: [
        { index: 1, dur: 0.72 },
        { index: 2, dur: 0.66 },
        { index: 5, dur: 0.64 },
        { index: 6, dur: 0.68 },
        { index: 7, dur: 0.74 },
        { index: 8, dur: 0.62 },
      ],
      pokeFrame: { index: 1 },
    },
    anim: { pivot: [-340, 458], rot: [0.008, 4.9, 0.1], group: 'teacher' },
  });
  p.hot('teacher', rect(-475, -15, 270, 480));
  p.layer('near');

  const bench = rect(270, 350, 200, 34);
  p.fill(bench, C.umber, { w: 6, p: 1, passes: 1 });
  p.outline(bench, { w: 1.8, p: 0.8 });
  person(p, {
    x: 360,
    y: 470,
    h: 400,
    pose: 'sit',
    seat: 350,
    facing: -1,
    skin: C.skin2,
    outfit: 'robe',
    color: C.coral,
    trim: C.marigold,
    hair: 'braid',
    hairColor: C.cocoa,
    hands: { l: [220, 260], r: [290, 275] },
    seed: 'girl',
  });
  ybc7289(p, 240, 258, 85);

  person(p, {
    x: 40,
    y: 480,
    h: 290,
    child: true,
    pose: 'sit',
    seat: 430,
    facing: 1,
    skin: C.skin3,
    outfit: 'tunic',
    color: C.olive,
    hair: 'crop',
    hairColor: C.cocoa,
    hands: { l: [105, 390], r: [150, 395] },
    arm: { layer: 'boy-arm', rot: [0.1, 0.8, 0.2] },
    seed: 'boy',
  });
  clayTablet(p, 140, 410, 90, 50, 0.05, C.clay);
  const lump = blob(215, 460, 40, 22, R, 0.15);
  p.fill(lump, C.clay, { w: 5, p: 1 });
  p.outline(lump, { w: 1.6, p: 0.7, ink: 'sepia' });

  // ---------------------------------------------------------------- foreground
  butterfly(p, 'butterfly', -600, 330, 22, { rho: 1.3, color: C.marigold, range: [150, 70] });
  butterfly(p, 'butterfly2', 640, 250, 18, { rho: 1.25, color: C.cerulean, spot: C.night, range: [120, 80] });
  p.layer('fore', { rho: 1.45 });
  grassTufts(p, { x0: -820, x1: 820, y0: 560, y1: 820 }, 50, [C.olive, C.moss], 'bab-grass', 26);
  // tablets drying on a reed mat
  const mat: Pt[] = [[-300, 600], [260, 590], [300, 760], [-340, 770]];
  p.fill(mat, C.wheat, { w: 10, angle: 0, p: 1 });
  p.hatch(mat, { angle: 90, gap: 9, ink: 'sepia', p: 0.4 });
  p.outline(mat, { w: 2, p: 0.8 });
  for (let i = 0; i < 8; i++) clayTablet(p, -230 + (i % 4) * 140 + R() * 14, 640 + Math.floor(i / 4) * 72, 96, 54, (R() - 0.5) * 0.2);
  reeds(p, -760, 840, 460, 12, { seed: 'bab-fg' });
  p.layer('palm', { rho: 1.5, anim: { pivot: [770, 820], rot: [0.012, 5, 0] } });
  palm(p, 770, 820, 940, -0.08, 'bigpalm');

  // ---------------------------------------------------------------- a frond close by
  // It draws itself in as the camera starts to move and is passed on the upper right.
  p.layer('frond', { rho: 1.55, enter: [0.02, 0.18], anim: { pivot: [640, -620], rot: [0.03, 5.5, 0.2], bend: 420 } });
  frond(p, 640, -620, 270, -330, 'bab');

  // the snail and the five notches that turn up in every drawing
  snail(p, 300, 150, 15, { f: 1 });
  tally(p, -600, 40, 24, { ink: 'dark' });
}

export const babilonia: SceneDef = {
  id: ID,
  hole: TABLET,
  draw,
  // a sand-toned sheet, the midday sun high on the left, a pale hot air
  paper: '#f1dfb9',
  atmos: { haze: '#f2e4c6', light: [-0.55, -0.85], grade: { tint: '#d9a35c', amount: 0.07, sat: 0.88 } },
};
