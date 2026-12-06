import { Pt, circle, ellipse, rect, spline } from '../engine/geom';
import { C } from '../engine/palette';
import { Painter } from '../engine/painter';
import { rng } from '../engine/rng';
import { birds, cloud, sky, water } from '../kit/nature';
import { column, floor, shelf } from '../kit/build';
import { person } from '../kit/people';
import { compass, scroll, ship } from '../kit/props';
import { SceneDef, portalOf, portalShape } from './types';

const ID = 'alejandria';

function pharos(p: Painter, x: number, y: number, h: number): void {
  const tiers: Array<[number, number, string]> = [
    [h * 0.32, h * 0.5, C.ivory],
    [h * 0.22, h * 0.3, C.cream],
    [h * 0.14, h * 0.15, C.ivory],
  ];
  let yy = y;
  for (const [w, th, c] of tiers) {
    const block: Pt[] = [[x - w / 2, yy], [x - w * 0.45, yy - th], [x + w * 0.45, yy - th], [x + w / 2, yy]];
    p.fill(block, c, { w: 8, angle: 85, p: 1 });
    p.outline(block, { w: 1.8, p: 0.8, ink: 'light' });
    for (let k = 1; k < 4; k++) p.dot(x, yy - (th * k) / 4, 3, 'light');
    yy -= th;
  }
  p.light(x, yy - 20, 90, C.marigold, 0.5);
  p.spot(x, yy - 14, 16, C.marigold);
  p.spot(x, yy - 14, 8, C.lemon);
}

function draw(p: Painter): void {
  const P = portalOf(ID);
  const R = rng(ID);

  sky(p, [
    { t: 0, color: C.cerulean },
    { t: 0.35, color: C.sky },
    { t: 0.6, color: C.mist },
    { t: 0.7, color: C.butter },
  ], 60);
  cloud(p, -420, -560, 300, 80, { under: C.blush });
  cloud(p, 360, -620, 260, 70, { under: C.peach });
  cloud(p, 660, -420, 180, 50, { under: C.peach });
  birds(p, 200, -420, 7, 260);

  // the sea, the harbour and the lighthouse on Pharos island
  water(p, rect(-820, -60, 1640, 130), [{ t: 0, color: C.aqua }, { t: 0.5, color: C.teal }, { t: 1, color: C.cobalt }], { region: { x0: -800, x1: 800, y0: -50, y1: 60 }, ripples: 40, seed: 'aegean' });
  const island: Pt[] = spline([[380, -40], [470, -70], [640, -72], [760, -40]], 6);
  p.fill([...island, [760, -30], [380, -30]], C.sand, { w: 10, p: 1 });
  pharos(p, 560, -66, 360);
  ship(p, 160, 20, 120, { sail: C.ivory, hull: C.umber, f: 1 });
  ship(p, -300, 0, 90, { sail: C.peach, hull: C.bark, f: -1 });
  ship(p, -620, 30, 70, { sail: C.ivory, hull: C.umber, f: 1 });

  // portico of the Mouseion
  const roof: Pt[] = rect(-820, -520, 1640, 90);
  p.fill(roof, C.ivory, { w: 14, angle: 2, p: 1 });
  const frieze = rect(-820, -460, 1640, 40);
  p.fill(frieze, C.cerulean, { w: 8, p: 1, passes: 1 });
  for (let i = 0; i < 26; i++) {
    const fx = -810 + i * 64;
    p.fill(rect(fx, -452, 24, 26), C.ivory, { w: 4, p: 1, passes: 1 });
    p.pen([[fx + 4, -452], [fx + 4, -426]], { w: 1.2, p: 0.6, dots: false, wobble: 0 });
    p.pen([[fx + 12, -452], [fx + 12, -426]], { w: 1.2, p: 0.6, dots: false, wobble: 0 });
    p.pen([[fx + 20, -452], [fx + 20, -426]], { w: 1.2, p: 0.6, dots: false, wobble: 0 });
  }
  p.outline(roof, { w: 2, p: 0.8 });
  p.outline(frieze, { w: 2, p: 0.8 });
  const pedimentTop = rect(-820, -560, 1640, 40);
  p.fill(pedimentTop, C.cream, { w: 10, p: 1, passes: 1 });
  p.outline(pedimentTop, { w: 2, p: 0.8 });
  for (const x of [-700, -380, 380, 700]) column(p, x, 110, 540, 70, C.ivory, 'ionic');

  // marble floor
  floor(p, 110, 820, C.cream, { kind: 'tiles', second: C.sand, vx: 0 });
  p.glaze(rect(-820, 110, 1640, 30), C.stone, 0.25);

  // shelves of scrolls in the library behind the students
  shelf(p, -560, 100, 210, 300, 3, 'scrolls', 'alex-shelf');
  const amph = spline([[-760, 110], [-790, 60], [-780, 0], [-740, -20], [-700, 0], [-690, 60], [-720, 110]], 5);
  p.fill(amph, C.terracotta, { w: 6, p: 1, angle: 80 });
  p.outline(amph, { w: 1.8, p: 0.8 });

  // students
  person(p, {
    x: -560,
    y: 440,
    h: 400,
    facing: 1,
    skin: C.skin2,
    outfit: 'toga',
    color: C.ivory,
    trim: C.cerulean,
    hair: 'curly',
    hairColor: C.cocoa,
    hands: { l: [-610, 300], r: [-420, 250] },
    seed: 'st1',
  });
  scroll(p, -440, 240, 140, 70, { lines: ['∞ primos'], ink: 'sepia', size: 26, rot: -0.1 });
  person(p, {
    x: -350,
    y: 470,
    h: 330,
    child: true,
    facing: 1,
    skin: C.skin3,
    outfit: 'tunic',
    color: C.coral,
    belt: C.ochre,
    hair: 'short',
    hairColor: C.cocoa,
    mouth: 'open',
    hands: { l: [-390, 290], r: [-260, 230] },
    seed: 'st2',
  });

  // the sand table
  const legs: Pt[][] = [rect(-300, 330, 30, 140), rect(300, 330, 30, 140)];
  for (const l of legs) {
    p.fill(l, C.umber, { w: 6, angle: 88, p: 1, passes: 1 });
    p.outline(l, { w: 1.8, p: 0.8 });
  }
  const frame = rect(-330, 70, 690, 280);
  p.fill(frame, C.umber, { w: 10, p: 1, angle: 0 });
  p.outline(frame, { w: 2.2, p: 0.85 });
  const sand = rect(-310, 88, 650, 244);
  p.fill(sand, C.sand, { w: 12, p: 0.9, angle: 15, cross: true });
  for (let i = 0; i < 30; i++) p.spot(-300 + R() * 630, 95 + R() * 230, 3, C.wheat);
  // Elements I.1: equilateral triangle on a segment, built with two circles
  const A: Pt = [-250, 290];
  const B: Pt = [-150, 290];
  const top: Pt = [-200, 290 - 86.6];
  p.pen(circle(A[0], A[1], 100, 48).filter(([, yy]) => yy < 330 && yy > 92), { ink: 'sepia', w: 1.8, p: 0.7, dots: false });
  p.pen(circle(B[0], B[1], 100, 48).filter(([, yy]) => yy < 330 && yy > 92), { ink: 'sepia', w: 1.8, p: 0.7, dots: false });
  p.pen([A, B, top, A], { ink: 'sepia', w: 2.4, p: 0.9, dots: false });
  for (const [q, l] of [[A, 'A'], [B, 'B'], [top, 'Γ']] as Array<[Pt, string]>) {
    p.dot(q[0], q[1], 4, 'sepia');
    p.text(l, q[0] + 14, q[1] - 12, { size: 24, ink: 'sepia' });
  }
  p.text('a² + b² = c²', 245, 110, { size: 30, ink: 'sepia' });

  // Euclid
  person(p, {
    x: 470,
    y: 450,
    h: 460,
    facing: -1,
    skin: C.skin2,
    outfit: 'toga',
    color: C.ivory,
    trim: C.terracotta,
    hair: 'bald',
    hairColor: C.ash,
    beard: 'full',
    beardColor: C.ash,
    hands: { l: [P.x + P.r + 40, P.y - 70], r: [560, 230] },
    seed: 'euclid',
  });
  compass(p, P.x + P.r + 20, P.y + 10, 110, 0.32, 0.25);
  scroll(p, 600, 210, 120, 60, { lines: ['Στοιχεῖα'], ink: 'sepia', size: 22, rot: 0.15 });

  // portal: the circle drawn in the sand
  p.hole(portalShape(ID));
  p.wax(circle(P.x, P.y, P.r + 6, 64).concat([[P.x + P.r + 6, P.y]]), C.wheat, { w: 12, p: 1, hand: 0.2 });
  p.outline(circle(P.x, P.y, P.r + 1, 64), { ink: 'sepia', w: 2.6, p: 0.9 });
  p.dot(P.x + P.r, P.y, 5, 'sepia');
  void ellipse;
}

export const alejandria: SceneDef = { id: ID, draw };
