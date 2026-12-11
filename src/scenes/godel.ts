import { Pt, arc, circle, ellipse, rect, smooth, spline } from '../engine/geom';
import { C, mix, shade } from '../engine/palette';
import { Painter } from '../engine/painter';
import { TAU, rng } from '../engine/rng';
import { groundShadow } from '../kit/build';
import { person } from '../kit/people';
import { steam } from '../kit/life';
import { snail, tally } from '../kit/motif';
import { SceneDef, portalOf } from './types';
import { offset } from './shapes';

const ID = 'godel';
const P = portalOf(ID);

/** The coffee in the cup, seen from above: the way through. */
const CR = 166;
const HOLE: Pt[] = circle(P.x, P.y, CR, 80);

/** A bentwood chair seen from the front, at (x, y) on the floor. */
function thonet(p: Painter, x: number, y: number, s: number): void {
  const wood = C.cocoa;
  const o = { w: s * 0.06, p: 1, hand: 0.1 };
  p.wax([[x - s * 0.3, y], [x - s * 0.34, y - s * 0.9]], wood, o);
  p.wax([[x + s * 0.3, y], [x + s * 0.34, y - s * 0.9]], wood, o);
  p.wax(arc(x, y - s * 0.95, s * 0.34, s * 0.42, Math.PI, Math.PI * 2, 16), wood, o);
  p.wax(ellipse(x, y - s * 0.95, s * 0.2, s * 0.24, 16), wood, { ...o, w: s * 0.04 });
  p.fill(ellipse(x, y - s * 0.48, s * 0.4, s * 0.1, 18), shade(wood, 0.15), { w: 3, p: 1, passes: 1 });
  p.wax(ellipse(x, y - s * 0.2, s * 0.32, s * 0.06, 18), wood, { ...o, w: s * 0.03 });
}

/** A small marble table of the café with a newspaper reader, far off. */
function reader(p: Painter, x: number, y: number, h: number, f: 1 | -1, seed: string, coat: string): void {
  person(p, {
    x,
    y,
    h,
    pose: 'sit',
    seat: y - h * 0.22,
    facing: f,
    skin: C.skin1,
    outfit: 'suit',
    color: coat,
    trim: C.ivory,
    hair: 'short',
    hairColor: R2(seed) < 0.5 ? C.ash : C.cocoa,
    hands: { l: [x + f * h * 0.24, y - h * 0.55], r: [x + f * h * 0.3, y - h * 0.48] },
    still: true,
    seed,
  });
  // the newspaper held open in front of the face
  const nx = x + f * h * 0.3;
  const ny = y - h * 0.66;
  const paper: Pt[] = [[nx - h * 0.18, ny - h * 0.2], [nx + h * 0.18, ny - h * 0.22], [nx + h * 0.2, ny + h * 0.16], [nx - h * 0.16, ny + h * 0.18]];
  p.fill(paper, C.ivory, { w: 3, p: 1, passes: 1 });
  for (let k = 0; k < 5; k++) p.pen([[nx - h * 0.12, ny - h * 0.12 + k * h * 0.06], [nx + h * 0.12, ny - h * 0.13 + k * h * 0.06]], { ink: C.ash, w: 1, p: 0.6, dots: false });
  p.outline(paper, { w: 1.2, p: 0.8 });
}

function R2(seed: string): number {
  return rng('reader', seed)();
}

function draw(p: Painter): void {
  const R = rng(ID);

  // ---------------------------------------------------------------- the café behind
  p.layer('cafe', { rho: 0.72 });
  p.fill(rect(-820, -820, 1640, 520), mix(C.cream, C.peach, 0.25), { w: 14, p: 1, angle: 80 });
  p.fill(rect(-820, -420, 1640, 420), C.umber, { w: 12, p: 1, angle: 2 });
  for (let x = -800; x < 820; x += 160) p.outline(rect(x + 12, -400, 136, 120), { ink: shade(C.umber, -0.45), w: 1.4, p: 0.7 });
  p.wax([[-820, -420], [820, -420]], C.cocoa, { w: 8, p: 1, hand: 0 });
  // tall windows full of afternoon light
  for (const wx of [-560, 0, 560]) {
    const win = [...arc(wx, -700, 110, 80, Math.PI, Math.PI * 2, 16), [wx + 110, -430], [wx - 110, -430]] as Pt[];
    p.fill(win, mix(C.ivory, C.sky, 0.25), { w: 6, p: 1, passes: 1 });
    p.light(wx, -580, 220, C.ivory, 0.35);
    p.pen([[wx, -780], [wx, -430]], { ink: C.cocoa, w: 3, p: 0.9, dots: false, wobble: 0 });
    p.pen([[wx - 110, -600], [wx + 110, -600]], { ink: C.cocoa, w: 3, p: 0.9, dots: false, wobble: 0 });
    p.outline(win, { w: 2, p: 0.85 });
  }
  // the chandelier
  p.pen([[0, -820], [0, -760]], { ink: 'dark', w: 2, p: 0.9, dots: false, wobble: 0 });
  p.with({ glow: 1 }, () => {
    for (let k = -2; k <= 2; k++) {
      p.fill(ellipse(k * 40, -740 + Math.abs(k) * 6, 10, 14, 10), C.butter, { w: 2, p: 1, passes: 1 });
      p.light(k * 40, -740, 60, C.marigold, 0.25);
    }
  });
  p.wax(arc(0, -760, 90, 24, 0, Math.PI, 14), C.brass, { w: 4, p: 1, hand: 0 });
  // chairs, and readers by the windows behind their newspapers
  for (const cx of [-320, 300, 720]) thonet(p, cx, -300, 150);
  reader(p, -560, -300, 280, 1, 'reader-a', C.charcoal);
  reader(p, 560, -300, 270, -1, 'reader-b', C.slate);
  for (const tx of [-420, 420]) {
    p.fill(ellipse(tx, -370, 60, 16, 18), C.ivory, { w: 3, p: 1, passes: 1 });
    p.wax([[tx, -360], [tx, -300]], C.charcoal, { w: 5, p: 1, hand: 0 });
  }
  // a coat stand with hats
  p.wax([[-160, -300], [-160, -620]], C.cocoa, { w: 8, p: 1, hand: 0 });
  for (const [hx, hy, c] of [[-190, -610, C.charcoal], [-130, -590, C.umber]] as const) p.fill(ellipse(hx, hy, 30, 14, 14), c, { w: 3, p: 1, passes: 1 });

  // the waiter, gliding between the tables with his tray held high
  p.layer('waiter', { rho: 0.72, anim: { pivot: [160, -300], move: [170, 0, 26, 0.2] } });
  person(p, {
    x: 160,
    y: -280,
    h: 320,
    facing: -1,
    pose: 'walk',
    skin: C.skin1,
    outfit: 'suit',
    color: C.charcoal,
    trim: C.ivory,
    hair: 'short',
    hairColor: C.charcoal,
    beard: 'moustache',
    beardColor: C.charcoal,
    hands: { l: [110, -540], r: [200, -420] },
    still: true,
    seed: 'waiter',
  });
  p.fill(ellipse(110, -548, 60, 10, 16), C.ash, { w: 3, p: 1, passes: 1 });
  p.fill(rect(90, -580, 18, 30), C.ivory, { w: 2, p: 1, passes: 1 });
  p.fill(rect(120, -574, 14, 24), mix(C.sky, C.ivory, 0.5), { w: 2, p: 1, passes: 1 });
  p.wax([[150, -480], [150, -370]], C.ivory, { w: 26, p: 1, hand: 0 });

  // ---------------------------------------------------------------- the marble table, from above
  p.layer('main');
  const top = ellipse(0, 300, 900, 700, 90);
  p.fill(top, C.ivory, { w: 16, p: 1, angle: 20, cross: true });
  p.clip(top, () => {
    p.glaze(ellipse(-200, 100, 600, 400, 40), C.white, 0.25);
    // grey veins wandering across the stone
    for (let k = 0; k < 9; k++) {
      const x0 = -800 + R() * 1600;
      const y0 = -300 + R() * 800;
      const pts: Pt[] = [[x0, y0]];
      for (let j = 0; j < 5; j++) pts.push([pts[j][0] + 80 + R() * 80, pts[j][1] + (R() - 0.5) * 120]);
      p.pen(spline(pts, 5), { ink: mix(C.ash, C.ivory, 0.3), w: 1.4 + R() * 1.6, p: 0.5, dots: false });
    }
  });
  p.wax([...top.slice(20, 71)], C.brass, { w: 12, p: 1, hand: 0 });
  p.pen(top.slice(20, 71), { w: 1.8, p: 0.8, dots: false });

  // the sugar bowl, its lid and knob
  const sx = -440;
  const sy = -110;
  groundShadow(p, sx + 16, sy + 16, 80, 70);
  const bowl = circle(sx, sy, 76, 32);
  p.fill(bowl, C.ivory, { w: 4, p: 1, passes: 1 });
  p.pen([...circle(sx, sy, 60, 28), circle(sx, sy, 60, 28)[0]], { ink: C.gold, w: 2, p: 0.8, dots: false });
  p.fill(circle(sx - 6, sy - 6, 16, 12), shade(C.ivory, -0.06), { w: 2, p: 1, passes: 1 });
  p.light(sx - 24, sy - 24, 40, C.white, 0.5);
  p.outline(bowl, { w: 1.6, p: 0.85 });

  // the newspaper on its wooden holder
  const nx = 470;
  const ny = -40;
  const rot = 0.32;
  const at = (u: number, v: number): Pt => [nx + u * Math.cos(rot) - v * Math.sin(rot), ny + u * Math.sin(rot) + v * Math.cos(rot)];
  const sheet: Pt[] = [at(-150, -200), at(150, -200), at(150, 200), at(-150, 200)];
  groundShadow(p, nx + 14, ny + 18, 170, 200);
  p.fill(sheet, mix(C.ivory, C.cream, 0.5), { w: 6, p: 1, angle: 20 });
  p.text('Neue Freie Presse', ...at(0, -150), { size: 26, ink: 'dark', rot, font: 'gentium' });
  p.pen([at(-130, -128), at(130, -128)], { ink: 'dark', w: 1.6, p: 0.85, dots: false });
  for (let c = 0; c < 3; c++) {
    for (let k = 0; k < 14; k++) {
      const u0 = -130 + c * 90;
      const v = -108 + k * 20;
      p.pen([at(u0, v), at(u0 + 76 - (k % 4 === 3 ? 30 : 0), v)], { ink: C.ash, w: 1.2, p: 0.6, dots: false });
    }
  }
  p.outline(sheet, { w: 1.4, p: 0.8 });
  const holder: Pt[] = [at(-170, -214), at(170, -214), at(170, -196), at(-170, -196)];
  p.fill(holder, C.umber, { w: 4, p: 1, passes: 1 });
  p.fill([at(170, -216), at(250, -216), at(256, -194), at(170, -194)], C.umber, { w: 4, p: 1, passes: 1 });
  p.outline(holder, { w: 1.4, p: 0.85 });
  tally(p, ...at(210, -205), 12, { rot: rot + Math.PI / 2, ink: C.cream });

  // the glass of water on its little silver tray
  const gx = 360;
  const gy = 330;
  const tray = ellipse(gx, gy, 130, 96, 30);
  groundShadow(p, gx + 10, gy + 12, 130, 96);
  p.fill(tray, C.ash, { w: 5, p: 1, angle: 30 });
  p.pen([...ellipse(gx, gy, 116, 84, 30), ellipse(gx, gy, 116, 84, 30)[0]], { ink: shade(C.ash, 0.35), w: 2, p: 0.8, dots: false });
  p.outline(tray, { w: 1.6, p: 0.85 });
  const glass = circle(gx + 30, gy - 10, 50, 28);
  p.fill(glass, mix(C.mist, C.ivory, 0.4), { w: 3, p: 0.9, passes: 1 });
  p.pen([...circle(gx + 30, gy - 10, 42, 24), circle(gx + 30, gy - 10, 42, 24)[0]], { ink: mix(C.sky, C.ivory, 0.2), w: 2, p: 0.8, dots: false });
  p.light(gx + 14, gy - 26, 26, C.white, 0.6);
  p.outline(glass, { ink: C.slate, w: 1.4, p: 0.8 });

  // the saucer, the spoon on it, and the cup's handle
  groundShadow(p, P.x + 24, P.y + 30, 290, 270);
  const saucer = circle(P.x, P.y, 280, 60);
  p.fill(saucer, C.ivory, { w: 8, p: 1, angle: 30 });
  p.pen([...circle(P.x, P.y, 262, 56), circle(P.x, P.y, 262, 56)[0]], { ink: C.gold, w: 2.4, p: 0.85, dots: false });
  p.glaze(ellipse(P.x + 40, P.y + 40, 230, 230, 40), C.indigo, 0.06);
  p.outline(saucer, { w: 1.8, p: 0.85 });
  const spoon = smooth([[P.x - 240, P.y + 120], [P.x - 200, P.y + 104], [P.x - 120, P.y + 150], [P.x - 200, P.y + 116]], true, 1);
  p.fill(spoon, C.ash, { w: 3, p: 1, passes: 1 });
  p.fill(ellipse(P.x - 236, P.y + 118, 22, 14, 14, -0.4), C.ash, { w: 3, p: 1, passes: 1 });
  p.outline(spoon, { w: 1.2, p: 0.8 });
  const handle = smooth([[P.x + 180, P.y - 30], [P.x + 250, P.y - 34], [P.x + 262, P.y], [P.x + 250, P.y + 34], [P.x + 180, P.y + 30]], false, 2);
  p.wax(handle, C.ivory, { w: 22, p: 1, hand: 0.1 });
  p.pen(handle, { w: 1.6, p: 0.85, dots: false });
  // the cup's outer wall, seen from above as a ring
  const wall = circle(P.x, P.y, CR + 26, 64);
  p.fill(wall, C.ivory, { w: 6, p: 1, passes: 1 });
  p.light(P.x - 80, P.y - 100, 120, C.white, 0.5);
  p.outline(wall, { w: 1.8, p: 0.85 });
  snail(p, -150, 380, 15, { f: 1 });

  // ---------------------------------------------------------------- the way in
  p.portal();
  p.layer('veil', { veil: true });
  const foam = offset(HOLE, 8);
  p.fill(foam, mix(C.sand, C.ivory, 0.45), { w: 10, p: 1, angle: 0, cross: true });
  p.clip(foam, () => {
    p.fill(ellipse(P.x + 30, P.y + 30, CR * 0.9, CR * 0.9, 40), mix(C.clay, C.sand, 0.5), { w: 8, p: 0.6, passes: 1 });
    // the milk poured in a swirl through the coffee
    const sw: Pt[] = [];
    for (let i = 0; i <= 60; i++) {
      const t = i / 60;
      const a = t * TAU * 2.2;
      const r = CR * 0.85 * (1 - t);
      sw.push([P.x + Math.cos(a) * r, P.y + Math.sin(a) * r]);
    }
    p.wax(sw, mix(C.ivory, C.sand, 0.2), { w: 18, p: 0.9, hand: 0.2 });
    for (let k = 0; k < 40; k++) p.spot(P.x + (R() - 0.5) * CR * 1.6, P.y + (R() - 0.5) * CR * 1.6, 1.6 + R() * 2, C.cocoa, 0.5);
    p.light(P.x - 50, P.y - 60, CR * 0.7, C.white, 0.3);
  });
  p.layer('rim');
  p.wax([...HOLE, HOLE[0]], C.ivory, { w: 16, p: 1, hand: 0 });
  p.pen([...circle(P.x, P.y, CR + 8, 64), circle(P.x, P.y, CR + 8, 64)[0]], { ink: C.gold, w: 2.4, p: 0.85, dots: false });
  p.pen([...offset(HOLE, -2), offset(HOLE, -2)[0]], { w: 1.4, p: 0.7, dots: false });
  steam(p, 'melange', P.x - 20, P.y - 40, 220, { color: C.ivory, rho: 1.1 });

  // ---------------------------------------------------------------- Gödel's notebook and his hand
  p.layer('near', { rho: 1.2 });
  const bx = -380;
  const by = 330;
  const br = -0.12;
  const bt = (u: number, v: number): Pt => [bx + u * Math.cos(br) - v * Math.sin(br), by + u * Math.sin(br) + v * Math.cos(br)];
  groundShadow(p, bx + 14, by + 16, 220, 150);
  const book: Pt[] = [bt(-210, -140), bt(210, -140), bt(210, 140), bt(-210, 140)];
  p.fill(book, C.ivory, { w: 5, p: 1, angle: 4 });
  for (let k = 0; k < 11; k++) p.pen([bt(-196, -80 + k * 20), bt(196, -80 + k * 20)], { ink: mix(C.sky, C.ivory, 0.3), w: 1, p: 0.6, dots: false });
  p.pen([bt(0, -140), bt(0, 140)], { ink: C.ash, w: 1.6, p: 0.7, dots: false });
  p.outline(book, { w: 1.6, p: 0.85 });
  p.text('Über formal', ...bt(105, -104), { size: 21, ink: 'dark', rot: br });
  p.text('unentscheidbare', ...bt(105, -80), { size: 21, ink: 'dark', rot: br });
  p.text('Sätze', ...bt(105, -56), { size: 21, ink: 'dark', rot: br });
  p.text('17 Gen r', ...bt(105, -14), { size: 26, ink: C.red, rot: br });
  for (let k = 0; k < 6; k++) p.pen([bt(-180, -84 + k * 22), bt(-30 - (k % 3) * 24, -86 + k * 22)], { ink: 'dark', w: 1.2, p: 0.6, dots: false, wobble: 0.3 });
  // his round glasses, folded on the page edge
  for (const dx of [-14, 14]) p.pen([...circle(...bt(-110 + dx * 1.6, 96), 18, 16), circle(...bt(-110 + dx * 1.6, 96), 18, 16)[0]], { ink: 'dark', w: 2, p: 0.9, dots: false });
  // the sleeve and hand coming in from below, a pencil in it
  p.layer('hand', { rho: 1.3, anim: { pivot: [-560, 820], rot: [0.02, 3.2, 0], move: [10, 6, 2.4, 0] } });
  const sleeve: Pt[] = [[-720, 860], [-560, 860], [-300, 460], [-380, 420]];
  p.fill(sleeve, C.charcoal, { w: 8, p: 1, angle: 60 });
  p.fill([[-310, 470], [-386, 426], [-372, 404], [-300, 446]], C.ivory, { w: 3, p: 1, passes: 1 });
  p.outline(sleeve, { w: 1.8, p: 0.85 });
  const hand = smooth([[-372, 410], [-330, 380], [-286, 380], [-268, 404], [-296, 440], [-340, 446]], true, 2);
  p.fill(hand, C.skin1, { w: 4, p: 1, passes: 1 });
  p.outline(hand, { w: 1.6, p: 0.85 });
  p.wax([[-300, 400], [-238, 330]], C.marigold, { w: 8, p: 1, hand: 0 });
  p.wax([[-240, 332], [-230, 320]], C.charcoal, { w: 6, p: 1, hand: 0 });
}

export const godel: SceneDef = {
  id: ID,
  hole: HOLE,
  draw,
  paper: '#f0e4cc',
  atmos: { haze: '#e6dac2', light: [-0.75, -0.66], grade: { tint: '#c49664', amount: 0.09, sat: 0.86 } },
};
