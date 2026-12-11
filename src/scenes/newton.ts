import { Pt, circle, ellipse, rect, smooth, thicken } from '../engine/geom';
import { C, shade } from '../engine/palette';
import { Painter } from '../engine/painter';
import { lerp, rng } from '../engine/rng';
import { archShape, curtain, floor, shelf, table } from '../kit/build';
import { cloud, grassTufts, land, sky, tree } from '../kit/nature';
import { cat } from '../kit/people';
import { book, candle, candleHalo, prism } from '../kit/props';
import { motes } from '../kit/life';
import { SceneDef, portalOf } from './types';
import { offset } from './shapes';
import { snail, tally } from '../kit/motif';

const ID = 'newton';
const P = portalOf(ID);
const WIN = { x0: P.x - 172, x1: P.x + 172, y0: P.y - 176, y1: P.y + 176 };

/** The darkened window, its shutters closed but for one small round hole. */
const WINDOW: Pt[] = [[WIN.x0, WIN.y1], [WIN.x0, WIN.y0], [WIN.x1, WIN.y0], [WIN.x1, WIN.y1]];
const SIDE = { x0: 420, x1: 740, y0: -400, y1: -80 };
const PIN: Pt = [P.x + 40, P.y - 20];

function orchard(p: Painter, R: () => number): void {
  sky(p, [{ t: 0, color: C.sky }, { t: 0.5, color: C.mist }, { t: 0.7, color: C.butter }], -150);
  cloud(p, 640, -360, 200, 60, { under: C.blush });
  land(p, [[300, -170], [600, -190], [820, -160]], [{ t: 0, color: C.grass }, { t: 1, color: C.leaf }], { w: 16, bottom: 0 });
  p.with({ wind: 0.4 }, () => {
    tree(p, 600, -40, 360, { kind: 'apple', colors: [C.leaf, C.moss, C.grass], seed: 'woolsthorpe' });
    grassTufts(p, { x0: 380, x1: 800, y0: -120, y1: -60 }, 20, [C.moss, C.leaf], 'orch-grass', 20);
  });
  void R;
}

function draw(p: Painter): void {
  const R = rng(ID);

  // ---------------------------------------------------------------- the orchard, through the other window
  p.layer('orchard', { rho: 0.75 });
  orchard(p, R);
  p.layer('apple', { rho: 0.75, anim: { pivot: [520, -200], rot: [0.25, 2.2, 0] } });
  p.pen([[520, -200], [522, -168]], { ink: 'sepia', w: 1.6, p: 0.8, dots: false });
  p.spot(522, -156, 13, C.red);
  p.dot(518, -160, 3, 'white', 0.8);

  // ---------------------------------------------------------------- the room at Woolsthorpe
  p.layer('main');
  const wallColor = C.wheat;
  for (const piece of [rect(-820, -820, 1640, SIDE.y0 + 820), rect(-820, SIDE.y1, 1640, 180 - SIDE.y1), rect(-820, SIDE.y0, SIDE.x0 + 820, SIDE.y1 - SIDE.y0), rect(SIDE.x1, SIDE.y0, 820 - SIDE.x1, SIDE.y1 - SIDE.y0)]) {
    p.fill(piece, wallColor, { w: 22, angle: 80, p: 0.95, len: 260 });
  }
  for (let x = -820; x < 820; x += 160) {
    if (x > SIDE.x0 - 4 && x < SIDE.x1 + 4) continue;
    p.pen([[x, -820], [x, 180]], { ink: 'sepia', w: 1.6, p: 0.35, dots: false });
  }
  const beam = rect(-820, -700, 1640, 60);
  p.fill(beam, C.umber, { w: 10, p: 1, passes: 1 });
  p.outline(beam, { w: 2, p: 0.8 });
  const wainscot = rect(-820, 60, 1640, 120);
  p.fill(wainscot, C.ochre, { w: 12, p: 1, angle: 88 });
  p.clip(wainscot, () => {
    for (let x = -820; x < 820; x += 80) p.outline(rect(x + 8, 72, 64, 96), { ink: 'sepia', w: 1.4, p: 0.5 });
  });
  floor(p, 180, 820, C.umber, { kind: 'planks', vx: 100 });
  // the open side window
  const sideFrame = rect(SIDE.x0 - 24, SIDE.y0 - 24, SIDE.x1 - SIDE.x0 + 48, 24);
  for (const fr of [sideFrame, rect(SIDE.x0 - 24, SIDE.y0, 24, SIDE.y1 - SIDE.y0), rect(SIDE.x1, SIDE.y0, 24, SIDE.y1 - SIDE.y0), rect(SIDE.x0 - 40, SIDE.y1, SIDE.x1 - SIDE.x0 + 80, 28)]) {
    p.fill(fr, C.umber, { w: 6, p: 1, passes: 1 });
    p.outline(fr, { w: 1.8, p: 0.8 });
  }
  p.wax([[(SIDE.x0 + SIDE.x1) / 2, SIDE.y0], [(SIDE.x0 + SIDE.x1) / 2, SIDE.y1]], C.umber, { w: 10, p: 1, hand: 0 });
  p.wax([[SIDE.x0, (SIDE.y0 + SIDE.y1) / 2], [SIDE.x1, (SIDE.y0 + SIDE.y1) / 2]], C.umber, { w: 10, p: 1, hand: 0 });
  // the sunbeam crossing the room to the prism, and the spectrum on the far wall
  const prismAt: Pt = [200, 170];
  const dx = prismAt[0] - PIN[0];
  const dy = prismAt[1] - PIN[1];
  const l = Math.hypot(dx, dy);
  const nx = -dy / l;
  const ny = dx / l;
  const beamShape: Pt[] = [[PIN[0] + nx * 20, PIN[1] + ny * 20], [prismAt[0] + nx * 14, prismAt[1] - 10 + ny * 14], [prismAt[0] - nx * 14, prismAt[1] - 10 - ny * 14], [PIN[0] - nx * 20, PIN[1] - ny * 20]];
  p.glaze(beamShape, C.lemon, 0.4);
  motes(p, 'beam-dust', beamShape, 30, { color: '#fff7d6', size: 2.8 });
  p.glaze(beamShape.map(([a, b], i) => (i === 0 || i === 3 ? [lerp(a, PIN[0], 0.5), lerp(b, PIN[1], 0.5)] : [a, b]) as Pt), C.ivory, 0.35);
  const spectrum = [C.red, C.tangerine, C.lemon, C.grass, C.cerulean, C.indigo, C.violet];
  const target: Pt = [820, -20];
  spectrum.forEach((c, i) => {
    const y0 = prismAt[1] - 6 + i * 2;
    const y1 = target[1] - 30 + i * 26;
    p.glaze([[prismAt[0] + 20, y0], [target[0], y1], [target[0], y1 + 26], [prismAt[0] + 20, y0 + 2]], c, 0.45);
  });
  spectrum.forEach((c, i) => p.fill(rect(760, target[1] - 30 + i * 26 + 4, 60, 20), c, { w: 8, p: 0.8, passes: 1 }));
  // shelf, fireplace, a clock and a sketch of an orbit pinned to the wall
  shelf(p, -560, 60, 220, 380, 4, 'books', 'nshelf');
  const sketch = rect(-560, -520, 220, 160);
  p.fill(sketch, C.cream, { w: 6, p: 1, passes: 1 });
  p.pen(ellipse(-450, -440, 80, 46, 40), { ink: 'sepia', w: 2, p: 0.8, dots: false, closed: true });
  p.spot(-420, -440, 9, C.marigold);
  p.spot(-530, -440, 5, C.cerulean);
  p.outline(sketch, { ink: 'sepia', w: 1.8, p: 0.8 });
  const clock = circle(-760, -440, 50, 30);
  p.fill(clock, C.ivory, { w: 5, p: 1, passes: 1 });
  p.outline(clock, { ink: 'sepia', w: 2.4, p: 0.85 });
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const inner = i % 3 === 0 ? 37 : 41;
    p.pen([[-760 + Math.cos(a) * inner, -440 + Math.sin(a) * inner], [-760 + Math.cos(a) * 46, -440 + Math.sin(a) * 46]], { ink: 'sepia', w: i % 3 === 0 ? 2 : 1.3, p: 0.75, dots: false, wobble: 0 });
  }
  p.pen([[-760, -440], [-760, -474]], { ink: 'dark', w: 2.4, p: 0.9, dots: false, wobble: 0 });
  p.pen([[-760, -440], [-736, -432]], { ink: 'dark', w: 2.4, p: 0.9, dots: false, wobble: 0 });
  p.spot(-760, -440, 4, C.brass);
  // stone-framed arched hearth fireplace with wooden mantelpiece
  p.glaze(ellipse(-685, 438, 130, 22, 20), C.cocoa, 0.24);
  const fire = rect(-800, 226, 232, 204);
  p.fill(fire, C.brick, { w: 10, p: 1 });
  p.clip(fire, () => {
    for (let y = 248; y < 430; y += 26) {
      p.pen([[-800, y], [-568, y]], { ink: 'sepia', w: 1.3, p: 0.42, dots: false });
    }
  });
  p.outline(fire, { w: 2, p: 0.82 });
  const mantel = rect(-812, 206, 256, 24);
  p.fill(mantel, C.umber, { w: 7, p: 1, angle: 4 });
  p.glaze(rect(-810, 208, 252, 6), shade(C.umber, 0.2), 0.35);
  p.outline(mantel, { w: 2, p: 0.85 });
  const stoneTrim = archShape(-684, 430, 166, 152, 'round');
  p.fill(stoneTrim, C.stone, { w: 6, p: 1, passes: 1 });
  p.outline(stoneTrim, { ink: 'sepia', w: 1.8, p: 0.78 });
  const hearth = archShape(-684, 430, 138, 132, 'round');
  p.fill(hearth, C.cocoa, { w: 8, p: 1 });
  p.outline(hearth, { ink: 'dark', w: 1.8, p: 0.8 });
  // crossed firewood logs in the grate
  p.wax([[-738, 424], [-634, 404]], C.bark, { w: 14, p: 1, hand: 0.2 });
  p.wax([[-732, 404], [-638, 424]], shade(C.bark, -0.15), { w: 13, p: 1, hand: 0.2 });
  p.layer('fire', { rho: 1 });
  p.with({ glow: 1 }, () => {
    p.light(-684, 396, 210, C.tangerine, 0.34);
    p.light(-684, 432, 160, C.marigold, 0.24);
    const f1 = smooth([[-724, 418], [-718, 376], [-698, 344], [-684, 316], [-666, 352], [-648, 378], [-644, 418]], true, 2);
    const f2 = smooth([[-710, 418], [-702, 382], [-686, 342], [-668, 374], [-660, 418]], true, 2);
    const f3 = smooth([[-698, 416], [-692, 392], [-684, 368], [-674, 390], [-672, 416]], true, 2);
    p.fill(f1, C.tangerine, { w: 6, p: 1, angle: 84 });
    p.fill(f2, C.marigold, { w: 5, p: 1, angle: 84 });
    p.fill(f3, C.lemon, { w: 4, p: 1, passes: 1 });
    p.fill(ellipse(-684, 402, 12, 16, 12), C.ivory, { w: 3, p: 1, passes: 1 });
    for (const [sx, sy] of [[-700, 326], [-674, 310], [-660, 336]] as const) p.spot(sx, sy, 3.2, C.lemon);
  });

  // ---------------------------------------------------------------- the way in: the shutters
  p.portal();
  p.layer('veil', { veil: true });
  const sh = offset(WINDOW, 8);
  p.fill(sh, C.bark, { w: 12, angle: 88, p: 1 });
  p.clip(sh, () => {
    for (let x = WIN.x0; x < WIN.x1; x += 43) p.pen([[x, WIN.y0], [x, WIN.y1]], { ink: 'dark', w: 1.6, p: 0.5, dots: false });
  });
  p.wax([[P.x, WIN.y0], [P.x, WIN.y1]], C.cocoa, { w: 6, p: 1, hand: 0 });
  for (const yy of [WIN.y0 + 50, WIN.y1 - 50]) p.wax([[WIN.x0, yy], [WIN.x1, yy]], C.cocoa, { w: 18, p: 1, hand: 0 });
  for (const yy of [WIN.y0 + 50, WIN.y1 - 50]) for (const xx of [WIN.x0 + 20, WIN.x1 - 20]) p.spot(xx, yy, 7, C.slate);
  p.with({ glow: 0.6 }, () => {
    p.light(PIN[0], PIN[1], 70, C.lemon, 0.6);
    p.fill(circle(PIN[0], PIN[1], 12, 16), C.ivory, { w: 4, p: 1, passes: 1 });
  });

  // the window frame, and curtains pulled aside
  p.layer('rim');
  for (const fr of [rect(WIN.x0 - 30, WIN.y0 - 30, WIN.x1 - WIN.x0 + 60, 30), rect(WIN.x0 - 30, WIN.y0, 30, WIN.y1 - WIN.y0), rect(WIN.x1, WIN.y0, 30, WIN.y1 - WIN.y0), rect(WIN.x0 - 50, WIN.y1, WIN.x1 - WIN.x0 + 100, 32)]) {
    p.fill(fr, C.umber, { w: 6, p: 1, passes: 1, angle: 10 });
    p.outline(fr, { w: 1.8, p: 0.8 });
  }
  p.with({ wind: 0.5 }, () => {
    curtain(p, WIN.x0 - 110, WIN.x0 + 10, WIN.y0 - 40, WIN.y1 + 60, C.brick);
    curtain(p, WIN.x1 - 10, WIN.x1 + 110, WIN.y0 - 40, WIN.y1 + 60, C.brick);
  });
  p.wax([[WIN.x0 - 140, WIN.y0 - 44], [WIN.x1 + 140, WIN.y0 - 44]], C.bronze, { w: 8, p: 1, hand: 0 });

  // ---------------------------------------------------------------- Newton at his desk with the prism
  p.layer('candle-glow', { rho: 1.2 });
  candleHalo(p, 295, 240, 60);
  p.layer('near', { rho: 1.2 });
  table(p, 180, 470, 520, 230, C.umber);
  prism(p, prismAt[0], prismAt[1], 90);
  book(p, 0, 230, 240, 120, { cover: C.forest, left: ['fluxiones', '1666'], right: ['y = x²', 'pendiente: 2x'], size: 26 });
  p.layer('candle', { rho: 1.2 });
  candle(p, 295, 240, 60, { halo: false });
  p.layer('near');
  // Newton's high-back wooden study chair
  p.glaze(ellipse(508, 494, 72, 16, 18), C.indigo, 0.22);
  p.wax([[550, 178], [558, 490]], C.bark, { w: 11, p: 1, hand: 0.15 });
  p.wax([[462, 360], [454, 490]], shade(C.bark, -0.1), { w: 10, p: 1, hand: 0.15 });
  p.wax([[458, 434], [554, 434]], shade(C.bark, -0.15), { w: 7, p: 0.95, hand: 0.15 });
  for (const ry of [212, 258, 304]) {
    p.wax([[522, ry], [554, ry]], C.umber, { w: 9, p: 1, hand: 0.15 });
  }
  const chairSeat = rect(450, 344, 114, 18);
  p.fill(chairSeat, C.umber, { w: 6, p: 1, passes: 1 });
  p.outline(chairSeat, { w: 1.8, p: 0.82 });
  p.layer('newton', {
    rho: 1.2,
    sprite: {
      src: '/assets/sprites/newton_10.jpg',
      cols: 5,
      rows: 2,
      anchor: [478, 494],
      height: 425,
      frames: [
        { index: 1, dur: 0.68 },
        { index: 2, dur: 0.74 },
        { index: 6, dur: 0.66 },
        { index: 7, dur: 0.7 },
        { index: 9, dur: 0.64 },
      ],
      pokeFrame: { index: 2 },
    },
    anim: { pivot: [478, 494], rot: [0.008, 4.8, 0.15], group: 'newton' },
  });
  p.hot('newton', rect(348, 60, 260, 440));
  p.layer('near');
  p.layer('cat', { rho: 1.2, anim: { pivot: [-420, 500], rot: [0.03, 3.2, 0] } });
  cat(p, -420, 500, 90, C.charcoal, 1);

  // ---------------------------------------------------------------- foreground: a burning lens on its stand, a second prism, and a heap of books
  // (his reflecting telescope came later, in 1668, so the table holds the tools of 1666)
  p.layer('fore', { rho: 1.45 });
  p.glaze(ellipse(40, 816, 140, 18, 20), C.indigo, 0.2);
  // turned wooden stand: three splayed legs, a collar and an upright
  for (const leg of [[-40, 818], [40, 826], [126, 818]] as Pt[]) {
    p.wax([[40, 700], leg], C.bark, { w: 12, p: 1 });
    p.spot(leg[0], leg[1] - 2, 7, shade(C.bark, -0.2));
  }
  p.fill(ellipse(40, 700, 26, 10, 16), C.cocoa, { w: 5, p: 1, passes: 1 });
  p.wax([[40, 700], [40, 600]], C.bark, { w: 14, p: 1, hand: 0.2 });
  p.wax([[34, 696], [34, 606]], shade(C.bark, 0.25), { w: 4, p: 0.6, hand: 0.2 });
  // the brass ring with the lens, tilted towards the window
  const ring = ellipse(40, 520, 74, 84, 40, -0.16);
  const glass = ellipse(40, 520, 60, 70, 36, -0.16);
  p.fill(ring, C.brass, { w: 6, p: 1, angle: 30 });
  p.fill(glass, C.mist, { w: 6, p: 0.7, angle: -30, under: 0.5 });
  p.clip(glass, () => {
    p.glaze(ellipse(58, 548, 46, 50, 24), C.aqua, 0.22);
    p.wax([[10, 470], [-6, 520], [6, 566]], C.ivory, { w: 8, p: 0.7, hand: 0.3 });
    p.light(70, 500, 40, C.butter, 0.3);
  });
  p.outline(ring, { ink: 'sepia', w: 2, p: 0.85 });
  p.pen(ellipse(40, 520, 60, 70, 36, -0.16), { ink: 'sepia', w: 1.2, p: 0.5, dots: false });
  for (const [sx, sy] of [[-34, 520], [114, 520]] as Pt[]) p.spot(sx, sy, 6, shade(C.brass, -0.25));
  p.wax([[40, 604], [40, 590]], C.brass, { w: 10, p: 1, hand: 0 });
  // a second prism lying on its side, with a tiny spectrum on the cloth
  const pr: Pt[] = [[220, 790], [330, 790], [290, 744]];
  p.fill(pr, C.mist, { w: 5, p: 0.75, angle: 10, under: 0.45 });
  p.glaze([[290, 744], [330, 790], [306, 790]], C.aqua, 0.25);
  p.outline(pr, { ink: 'sepia', w: 1.6, p: 0.7 });
  const band = [C.red, C.tangerine, C.lemon, C.grass, C.cerulean, C.violet];
  band.forEach((c, i) => p.wax([[338, 784 - i * 3], [392, 770 - i * 7]], c, { w: 3, p: 0.8, hand: 0.1, alpha: 0.85 }));
  // Grounded heap of leather-bound books with cream page edges & gilt spine bands
  p.glaze(ellipse(-490, 780, 152, 18, 22), C.indigo, 0.24);
  for (let i = 0; i < 4; i++) {
    const bx = -620 + i * 8;
    const by = 740 - i * 36;
    const bw = 260 - i * 20;
    const b = rect(bx, by, bw, 36);
    p.fill(b, [C.brick, C.forest, C.lapis, C.ochre][i], { w: 6, p: 1, passes: 1, angle: 0 });
    // Cream page block on the right end + gilt spine stripes
    p.fill(rect(bx + bw - 26, by + 4, 22, 28), C.cream, { w: 4, p: 0.95, passes: 1 });
    for (const gx of [24, 54]) p.wax([[bx + gx, by + 3], [bx + gx, by + 33]], C.brass, { w: 3.5, p: 0.9, hand: 0.1 });
    p.outline(b, { w: 1.6, p: 0.8 });
  }
  // Red apple seated firmly ON the top ochre book (top surface y = 632)
  p.glaze(ellipse(-470, 634, 24, 6, 16), C.cocoa, 0.34);
  const apple = ellipse(-470, 613, 21, 20, 18);
  p.fill(apple, C.red, { w: 4, p: 1, passes: 1, angle: 30 });
  p.clip(apple, () => {
    p.glaze(ellipse(-462, 620, 16, 16, 14), shade(C.red, -0.26), 0.35);
    p.dot(-478, 606, 5, C.butter, 0.72);
  });
  p.outline(apple, { ink: shade(C.red, -0.48), w: 1.6, p: 0.8 });
  p.wax([[-470, 595], [-466, 580]], C.bark, { w: 3, p: 1, hand: 0.1 });
  const aLeaf = smooth([[-467, 586], [-456, 578], [-446, 584], [-456, 591]], true, 2);
  p.fill(aLeaf, C.leaf, { w: 3, p: 1, passes: 1 });
  p.outline(aLeaf, { ink: shade(C.leaf, -0.45), w: 1.2, p: 0.75 });
  void shade;
  void ellipse;

  // the snail and the five notches that turn up in every drawing
  snail(p, -200, 140, 15, { f: 1 });
  tally(p, 300, 80, 22, { ink: 'dark' });
}

export const newton: SceneDef = {
  id: ID,
  hole: WINDOW,
  draw,
  paper: '#eadec4',
  atmos: { haze: '#dcd3bc', light: [-0.84, -0.54], grade: { tint: '#b58d58', amount: 0.1, sat: 0.88 } },
};
