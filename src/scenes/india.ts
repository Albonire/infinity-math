import { Pt, blob, circle, ellipse, rect, smooth, spline } from '../engine/geom';
import { C, shade } from '../engine/palette';
import { Painter } from '../engine/painter';
import { TAU, rng } from '../engine/rng';
import { bricks, floor } from '../kit/build';
import { birds, cloud, flowers, sky, tree } from '../kit/nature';
import { person } from '../kit/people';
import { SceneDef, portalOf, portalShape } from './types';

const ID = 'india';

function peacock(p: Painter, x: number, y: number, s: number): void {
  const R = rng('peacock', x);
  for (let i = 0; i < 15; i++) {
    const a = Math.PI + 0.25 + (i / 14) * (Math.PI - 0.5);
    const tip: Pt = [x - s * 0.1 + Math.cos(a) * s * 1.2, y - s * 0.4 + Math.sin(a) * s * 1.1];
    p.wax([[x - s * 0.1, y - s * 0.4], tip], C.teal, { w: s * 0.16, p: 1, hand: 0.2 });
    p.spot(tip[0], tip[1], s * 0.09, C.lapis);
    p.spot(tip[0], tip[1], s * 0.045, C.lime);
    void R;
  }
  const body = ellipse(x, y - s * 0.35, s * 0.25, s * 0.3, 18);
  p.fill(body, C.cobalt, { w: 4, p: 1, passes: 1 });
  p.wax([[x + s * 0.05, y - s * 0.55], [x + s * 0.12, y - s * 0.9]], C.cobalt, { w: s * 0.1, p: 1, hand: 0 });
  const head = ellipse(x + s * 0.14, y - s * 0.95, s * 0.07, s * 0.06, 10);
  p.fill(head, C.cobalt, { w: 3, p: 1, passes: 1 });
  for (let k = 0; k < 3; k++) p.pen([[x + s * 0.13, y - s * 1.0], [x + s * (0.08 + k * 0.05), y - s * 1.12]], { w: 1.2, p: 0.8, dots: true, wobble: 0 });
  p.pen([[x + s * 0.2, y - s * 0.95], [x + s * 0.28, y - s * 0.93]], { ink: 'sepia', w: 2, p: 0.9, dots: false, wobble: 0 });
  p.outline(body, { w: 1.6, p: 0.8 });
  for (const k of [-1, 1]) p.pen([[x + k * s * 0.07, y - s * 0.1], [x + k * s * 0.08, y]], { ink: 'sepia', w: 1.8, p: 0.8, dots: false, wobble: 0 });
}

function diya(p: Painter, x: number, y: number, s: number): void {
  p.light(x, y - s, s * 5, C.marigold, 0.35);
  const bowl = smooth([[x - s, y - s * 0.3], [x - s * 0.6, y], [x + s * 0.6, y], [x + s, y - s * 0.3]], false, 2);
  p.fill(bowl.concat([[x, y - s * 0.4]]), C.terracotta, { w: 4, p: 1, passes: 1 });
  p.outline(bowl.concat([[x, y - s * 0.4]]), { w: 1.6, p: 0.8 });
  const flame = smooth([[x, y - s * 1.6], [x + s * 0.25, y - s * 0.8], [x, y - s * 0.45], [x - s * 0.25, y - s * 0.8]], true, 2);
  p.fill(flame, C.marigold, { w: 3, p: 1, passes: 1 });
}

function banyan(p: Painter, x: number, y: number, h: number): void {
  const R = rng('banyan');
  // aerial roots
  for (let i = 0; i < 16; i++) {
    const rx = x - h * 0.55 + R() * h * 1.1;
    p.wax([[rx, y - h * 0.62], [rx + (R() - 0.5) * 20, y - h * 0.3], [rx + (R() - 0.5) * 30, y]], C.umber, { w: 5 + R() * 6, p: 0.95, hand: 0.4 });
  }
  const trunk: Pt[] = [[x - h * 0.14, y], [x - h * 0.08, y - h * 0.6], [x + h * 0.1, y - h * 0.6], [x + h * 0.18, y]];
  p.fill(trunk, C.bark, { w: 10, angle: 88, p: 1 });
  p.outline(trunk, { w: 2, p: 0.8 });
  tree(p, x, y - h * 0.02, h, { kind: 'oak', colors: [C.forest, C.leaf, C.moss, C.pine], trunk: C.bark, seed: 'banyan' });
}

function draw(p: Painter): void {
  const P = portalOf(ID);
  const R = rng(ID);

  sky(p, [
    { t: 0, color: C.sky },
    { t: 0.4, color: C.mist },
    { t: 0.55, color: C.butter },
    { t: 0.65, color: C.peach },
  ], 0);
  cloud(p, -160, -600, 280, 70, { under: C.peach });
  cloud(p, 520, -640, 220, 60, { under: C.blush });
  birds(p, -60, -470, 6, 220);

  // far temple shikhara
  const sh: Pt[] = smooth([[-120, -40], [-110, -220], [-60, -330], [-20, -360], [20, -330], [70, -220], [80, -40]], false, 2);
  p.fill(sh, C.terracotta, { w: 10, angle: 80, p: 0.95, under: 0.8 });
  for (let i = 1; i < 9; i++) p.pen([[-110 + i * 2, -40 - i * 36], [70 - i * 2, -40 - i * 36]], { ink: 'sepia', w: 1.4, p: 0.5, dots: false });
  p.outline(sh, { w: 1.8, p: 0.8 });
  p.spot(-20, -375, 12, C.marigold);

  // red sandstone wall with the great painted zero
  const wall: Pt[] = rect(60, -560, 760, 640);
  bricks(p, wall, C.terracotta, { bw: 90, bh: 46, tint: [C.brick, C.clay, C.coral], seed: 'india-wall' });
  p.outline(wall, { w: 2, p: 0.8 });
  const cornice = rect(40, -600, 800, 50);
  p.fill(cornice, C.brick, { w: 8, p: 1, passes: 1 });
  for (let i = 0; i < 14; i++) p.spot(70 + i * 56, -575, 12, C.marigold);
  p.outline(cornice, { w: 2, p: 0.8 });
  // jali screen window
  const jali = rect(560, -480, 200, 260);
  p.fill(jali, C.sand, { w: 6, p: 1 });
  p.clip(jali, () => {
    for (let gx = 0; gx < 6; gx++) for (let gy = 0; gy < 8; gy++) p.outline(circle(575 + gx * 36, -465 + gy * 34, 13, 12), { ink: 'sepia', w: 2, p: 0.7 });
  });
  p.outline(jali, { w: 2, p: 0.85 });

  // paving
  floor(p, 80, 820, C.sand, { kind: 'tiles', second: C.clay, vx: -100 });
  // steps and platform under the banyan
  const plat: Pt[] = [[-820, 90], [-120, 90], [-80, 160], [-820, 160]];
  p.fill(plat, C.stone, { w: 10, p: 1 });
  p.outline(plat, { w: 2, p: 0.8 });
  banyan(p, -470, 100, 720);
  peacock(p, -700, 300, 170);
  for (let i = 0; i < 5; i++) diya(p, -760 + i * 140, 470 + (i % 2) * 20, 18);
  flowers(p, { x0: -800, x1: 800, y0: 500, y1: 800 }, 40, [C.marigold, C.saffron, C.coral], 'marigolds');

  // Brahmagupta at his dust board
  const board = rect(-210, 220, 360, 170);
  const boardFrame = rect(-225, 205, 390, 200);
  p.fill(boardFrame, C.umber, { w: 6, p: 1, passes: 1 });
  p.fill(board, C.wheat, { w: 10, p: 0.9, angle: 20, cross: true });
  p.text('a + 0 = a', -30, 250, { size: 32, ink: 'sepia' });
  p.text('a − 0 = a', -30, 290, { size: 32, ink: 'sepia' });
  p.text('a · 0 = 0', -30, 330, { size: 32, ink: 'sepia' });
  p.text('0 ÷ 0 = 0 ?', -30, 370, { size: 30, ink: 'red' });
  p.outline(boardFrame, { w: 2, p: 0.85 });
  const rug: Pt[] = [[-420, 380], [-180, 375], [-160, 455], [-450, 460]];
  p.fill(rug, C.vermilion, { w: 8, p: 1 });
  p.outline(rug, { w: 2, p: 0.8 });
  person(p, {
    x: -320,
    y: 460,
    h: 440,
    pose: 'sit',
    seat: 390,
    facing: 1,
    skin: C.skin3,
    outfit: 'wrap',
    color: C.saffron,
    trim: C.vermilion,
    hair: 'bun',
    hairColor: C.charcoal,
    beard: 'full',
    beardColor: C.charcoal,
    necklace: C.marigold,
    hands: { l: [-230, 300], r: [-190, 260] },
    seed: 'brahmagupta',
  });
  p.wax([[-190, 260], [-160, 220]], C.bark, { w: 5, p: 1, hand: 0 });

  // student with palm-leaf manuscript: debts and fortunes
  person(p, {
    x: 380,
    y: 460,
    h: 400,
    facing: -1,
    skin: C.skin3,
    outfit: 'dress',
    color: C.teal,
    trim: C.marigold,
    hair: 'braid',
    hairColor: C.charcoal,
    necklace: C.marigold,
    hands: { l: [230, 230], r: [330, 225] },
    seed: 'student',
  });
  const leaf: Pt[] = [[170, 215], [360, 205], [365, 235], [172, 248]];
  p.fill(leaf, C.wheat, { w: 5, p: 1, passes: 1 });
  p.outline(leaf, { ink: 'sepia', w: 1.6, p: 0.8 });
  p.text('−3 + 5 = 2', 266, 226, { size: 24, ink: 'sepia', rot: -0.04 });
  person(p, {
    x: 620,
    y: 470,
    h: 300,
    child: true,
    facing: -1,
    skin: C.skin4,
    outfit: 'tunic',
    color: C.lime,
    hair: 'short',
    hairColor: C.charcoal,
    mouth: 'open',
    hands: { l: [540, 260], r: [650, 320] },
    seed: 'kid',
  });

  // portal: the great zero painted on the wall
  p.hole(portalShape(ID));
  const ring = (rr: number) => circle(P.x, P.y, rr, 64);
  p.fill([...ring(P.r + 42), ring(P.r + 42)[0], ...ring(P.r).reverse(), ring(P.r)[63]], C.saffron, { w: 12, p: 1, angle: 40 });
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * TAU;
    p.spot(P.x + Math.cos(a) * (P.r + 21), P.y + Math.sin(a) * (P.r + 21), 6, C.vermilion);
  }
  p.outline(ring(P.r + 42), { w: 2.6, p: 0.85 });
  p.outline(ring(P.r), { w: 2.6, p: 0.85 });
  p.text('śūnya · 0', P.x, P.y + P.r + 80, { size: 40, ink: 'dark' });
  void shade;
  void blob;
  void spline;
  void R;
}

export const india: SceneDef = { id: ID, draw };
