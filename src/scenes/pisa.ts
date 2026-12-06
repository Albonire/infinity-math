import { Pt, circle, ellipse, rect, spline } from '../engine/geom';
import { C, shade } from '../engine/palette';
import { Painter } from '../engine/painter';
import { rng } from '../engine/rng';
import { archShape, house, table } from '../kit/build';
import { birds, cloud, grassTufts, sky, streak, water } from '../kit/nature';
import { person, rabbit, cat } from '../kit/people';
import { barrelEnd, scroll, ship } from '../kit/props';
import { SceneDef, portalOf, portalShape } from './types';

const ID = 'pisa';

/** Romanesque arcaded storey, as on the cathedral and the tower of Pisa. */
function arcade(p: Painter, x0: number, x1: number, y: number, h: number, n: number): void {
  const w = (x1 - x0) / n;
  for (let i = 0; i < n; i++) {
    const cx = x0 + w * (i + 0.5);
    const a = archShape(cx, y, w * 0.62, h * 0.85, 'round');
    p.fill(a, C.stone, { w: 4, p: 0.9, passes: 1 });
    p.outline(a, { ink: 'light', w: 1.4, p: 0.7 });
    p.wax([[cx - w / 2, y], [cx - w / 2, y - h]], C.ivory, { w: 5, p: 1, hand: 0 });
  }
}

function tower(p: Painter, x: number, y: number, w: number, storeyH: number, storeys: number): void {
  const h = storeyH * storeys;
  const body = rect(x - w / 2, y - h, w, h);
  p.fill(body, C.ivory, { w: 10, angle: 88, p: 1 });
  p.fill(rect(x + w * 0.15, y - h, w * 0.35, h), C.cream, { w: 8, angle: 88, p: 0.8, passes: 1 });
  for (let s = 0; s < storeys; s++) {
    const sy = y - s * storeyH;
    arcade(p, x - w / 2, x + w / 2, sy - 6, storeyH * 0.85, s === 0 ? 4 : 6);
    p.wax([[x - w / 2 - 6, sy - storeyH], [x + w / 2 + 6, sy - storeyH]], C.cream, { w: 10, p: 1, hand: 0 });
  }
  p.outline(body, { w: 2, p: 0.8 });
  // unfinished top: scaffolding, a crane and a ladder
  for (let i = 0; i < 4; i++) p.wax([[x - w / 2 + i * (w / 3), y - h], [x - w / 2 + i * (w / 3), y - h - storeyH * 0.8]], C.bark, { w: 5, p: 1 });
  p.wax([[x - w / 2, y - h - storeyH * 0.4], [x + w / 2, y - h - storeyH * 0.4]], C.bark, { w: 4, p: 1 });
  p.wax([[x - w / 2, y - h - storeyH * 0.8], [x + w / 2, y - h - storeyH * 0.8]], C.bark, { w: 4, p: 1 });
  p.wax([[x + w / 2, y - h - storeyH * 0.8], [x + w * 1.1, y - h - storeyH * 1.2]], C.bark, { w: 5, p: 1 });
  p.pen([[x + w * 1.1, y - h - storeyH * 1.2], [x + w * 1.1, y - h - storeyH * 0.4]], { ink: 'sepia', w: 1.5, p: 0.8, dots: false });
}

function cathedral(p: Painter, x: number, y: number, w: number, h: number): void {
  const facade: Pt[] = [[x - w / 2, y], [x - w / 2, y - h * 0.6], [x - w * 0.22, y - h * 0.75], [x - w * 0.22, y - h], [x + w * 0.22, y - h], [x + w * 0.22, y - h * 0.75], [x + w / 2, y - h * 0.6], [x + w / 2, y]];
  p.fill(facade, C.ivory, { w: 10, angle: 85, p: 1 });
  for (let k = 0; k < 4; k++) arcade(p, x - w * 0.2, x + w * 0.2, y - h * 0.6 - k * h * 0.1, h * 0.09, 7);
  arcade(p, x - w / 2 + 10, x + w / 2 - 10, y - 4, h * 0.45, 7);
  for (let k = 0; k < 6; k++) p.pen([[x - w / 2, y - h * 0.08 * k], [x + w / 2, y - h * 0.08 * k]], { ink: 'light', w: 1.2, p: 0.3, dots: false });
  p.outline(facade, { w: 2, p: 0.8 });
}

function draw(p: Painter): void {
  const P = portalOf(ID);
  const R = rng(ID);

  sky(p, [
    { t: 0, color: C.cerulean },
    { t: 0.4, color: C.sky },
    { t: 0.6, color: C.mist },
    { t: 0.72, color: C.butter },
  ], -60);
  cloud(p, 120, -560, 300, 80, { under: C.blush });
  cloud(p, 560, -470, 220, 60, { under: C.peach });
  streak(p, -380, -640, 280, { color: C.ivory, under: C.mist, n: 4 });
  birds(p, 380, -330, 6, 200);

  // cathedral and the half-built tower
  cathedral(p, -330, -60, 520, 420);
  tower(p, 120, -60, 150, 105, 3);
  // town houses with terracotta roofs
  for (let i = 0; i < 5; i++) house(p, 330 + i * 110, -50 + (i % 2) * 6, 100, 120 + R() * 50, { wall: R.pick([C.peach, C.sand, C.cream]), roof: C.terracotta, windows: 2, floors: 2, seed: `h${i}` });
  house(p, -720, -40, 160, 160, { wall: C.wheat, roof: C.terracotta, windows: 2, floors: 2, door: true });

  // the Arno harbour
  water(p, rect(-820, -40, 1640, 150), [{ t: 0, color: C.aqua }, { t: 1, color: C.teal }], { region: { x0: -800, x1: 800, y0: -30, y1: 100 }, ripples: 30, seed: 'arno' });
  ship(p, 420, 70, 180, { lateen: true, sail: C.ivory, hull: C.umber, f: -1, sails: 2 });
  ship(p, -560, 60, 120, { lateen: true, sail: C.cream, hull: C.bark, f: 1 });

  // quay and market square
  const quay = rect(-820, 100, 1640, 720);
  p.bands(quay, [{ t: 0, color: C.stone }, { t: 0.2, color: C.sand }, { t: 1, color: C.clay }], { w: 20, angle: 4, len: 150, p: 0.95 });
  p.clip(quay, () => {
    for (let y = 120; y < 820; y += 40) p.pen([[-820, y], [820, y + 4]], { ink: 'sepia', w: 1.2, p: 0.3, dots: false });
  });
  p.wax([[-820, 102], [820, 102]], C.ivory, { w: 10, p: 1, hand: 0 });

  // the rabbit pen: 1, 1, 2, 3, 5, 8...
  const pen: Pt[] = [[-800, 330], [-470, 330], [-450, 470], [-820, 470]];
  p.fill(pen, C.grass, { w: 12, p: 1, angle: 10 });
  grassTufts(p, { x0: -800, x1: -460, y0: 340, y1: 460 }, 30, [C.leaf, C.moss], 'pen-grass', 18);
  const rx = [-760, -700, -620, -560, -510, -730, -650, -580];
  for (let i = 0; i < rx.length; i++) rabbit(p, rx[i], 380 + (i % 3) * 30, 52 - (i % 2) * 14, i % 3 === 0 ? C.stone : i % 3 === 1 ? C.ivory : C.clay, i % 2 ? 1 : -1);
  for (let i = 0; i < 8; i++) p.wax([[-800 + i * 50, 330], [-795 + i * 50, 470]], C.bark, { w: 6, p: 1, hand: 0.3 });
  p.wax([[-820, 350], [-450, 350]], C.bark, { w: 5, p: 1 });
  p.wax([[-820, 430], [-450, 430]], C.bark, { w: 5, p: 1 });
  p.text('1, 1, 2, 3, 5, 8...', -630, 300, { size: 30, ink: 'blue' });

  // stack of barrels; one end is the way through
  const bx = [-420, -520, -330];
  for (let i = 0; i < bx.length; i++) {
    const e = barrelEnd(p, bx[i], 240 - (i === 1 ? 0 : 20), 60, 50);
    p.fill(e, C.wheat, { w: 6, p: 1 });
    p.outline(e, { w: 2, p: 0.8 });
  }
  const sacks: Pt[][] = [ellipse(-360, 440, 60, 40, 20), ellipse(-280, 450, 50, 34, 20)];
  for (const s of sacks) {
    p.fill(s, C.wheat, { w: 6, p: 1 });
    p.outline(s, { w: 1.8, p: 0.8 });
  }

  // Fibonacci at the counting table
  table(p, 300, 470, 380, 180, C.umber, C.red);
  const board = rect(160, 262, 220, 40);
  p.fill(board, C.wheat, { w: 5, p: 1, passes: 1 });
  for (let i = 0; i < 7; i++) p.spot(180 + i * 30, 282, 9, i % 2 ? C.marigold : C.ivory);
  p.outline(board, { w: 1.6, p: 0.8 });
  for (let i = 0; i < 6; i++) {
    const coin = ellipse(410 + (i % 3) * 26, 280 - Math.floor(i / 3) * 10, 12, 6, 12);
    p.fill(coin, C.gold, { w: 3, p: 1, passes: 1 });
    p.outline(coin, { w: 1.2, p: 0.8 });
  }
  scroll(p, 300, 170, 330, 110, { color: C.cream, lines: ['Liber Abaci', '1 1 2 3 5 8 13 21'], ink: 'sepia', rot: -0.03 });
  person(p, {
    x: 80,
    y: 470,
    h: 450,
    facing: 1,
    skin: C.skin1,
    outfit: 'robe',
    color: C.cobalt,
    trim: C.marigold,
    belt: C.marigold,
    hat: 'cap',
    hatColor: C.red,
    hair: 'short',
    hairColor: C.umber,
    hands: { l: [140, 260], r: [220, 175] },
    seed: 'fibonacci',
  });
  person(p, {
    x: 600,
    y: 470,
    h: 430,
    facing: -1,
    skin: C.skin2,
    outfit: 'robe',
    color: C.olive,
    trim: C.ochre,
    belt: C.umber,
    hat: 'hood',
    hatColor: C.brick,
    beard: 'short',
    beardColor: C.cocoa,
    hands: { l: [470, 250], r: [650, 280] },
    seed: 'merchant',
  });
  person(p, {
    x: 750,
    y: 480,
    h: 300,
    child: true,
    facing: -1,
    skin: C.skin1,
    outfit: 'tunic',
    color: C.marigold,
    hair: 'curly',
    hairColor: C.ochre,
    mouth: 'open',
    hands: { l: [680, 330], r: [780, 360] },
    seed: 'kid',
  });
  cat(p, -120, 480, 70, C.tangerine, -1);

  // portal: the end of the big barrel
  const big = barrelEnd(p, P.x, P.y, P.r * 1.08, 110);
  void big;
  p.hole(portalShape(ID));
  const rim = circle(P.x, P.y, P.r, 64);
  const ringOuter = ellipse(P.x, P.y, P.r * 1.12, P.r * 1.12, 64);
  p.fill([...ringOuter, ringOuter[0], ...rim.slice().reverse(), rim[63]], C.umber, { w: 8, p: 1 });
  p.wax(circle(P.x, P.y, P.r + 8, 64).concat([[P.x + P.r + 8, P.y]]), C.slate, { w: 10, p: 1, hand: 0 });
  p.outline(rim, { w: 2.4, p: 0.9 });
  p.outline(ringOuter, { w: 2.2, p: 0.85 });
  void shade;
  void spline;
}

export const pisa: SceneDef = { id: ID, draw };
