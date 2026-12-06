import { Pt, arc, circle, ellipse, rect, spline } from '../engine/geom';
import { C, shade } from '../engine/palette';
import { Painter } from '../engine/painter';
import { TAU, rng } from '../engine/rng';
import { house } from '../kit/build';
import { birds, cloud, sky, tree, water } from '../kit/nature';
import { person } from '../kit/people';
import { SceneDef, portalOf, portalShape } from './types';

const ID = 'euler';

function bridge(p: Painter, a: Pt, b: Pt, w: number): void {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const len = Math.hypot(dx, dy);
  const nx = (-dy / len) * w;
  const ny = (dx / len) * w;
  const deck: Pt[] = [[a[0] + nx, a[1] + ny], [b[0] + nx, b[1] + ny], [b[0] - nx, b[1] - ny], [a[0] - nx, a[1] - ny]];
  p.fill(deck, C.stone, { w: 6, p: 1, passes: 1 });
  p.pen([deck[0], deck[1]], { w: 1.8, p: 0.8, dots: false });
  p.pen([deck[3], deck[2]], { w: 1.8, p: 0.8, dots: false });
  // arches under the deck
  const n = Math.max(2, Math.round(len / 50));
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n;
    const cx = a[0] + dx * t - nx;
    const cy = a[1] + dy * t - ny;
    p.pen(arc(cx, cy + 10, (len / n) * 0.35, 10, Math.PI, TAU, 8), { ink: 'dark', w: 1.4, p: 0.6, dots: false });
  }
  // walkers
  const R = rng('walk', a[0], b[0]);
  for (let i = 0; i < 3; i++) {
    const t = 0.2 + R() * 0.6;
    const x = a[0] + dx * t;
    const y = a[1] + dy * t - 4;
    p.spot(x, y - 14, 5, C.skin1);
    p.wax([[x, y - 8], [x, y + 6]], R.pick([C.red, C.cobalt, C.forest, C.plum]), { w: 7, p: 1, hand: 0 });
  }
}

function draw(p: Painter): void {
  const P = portalOf(ID);
  const R = rng(ID);

  sky(p, [
    { t: 0, color: C.dusk },
    { t: 0.25, color: C.lilac },
    { t: 0.42, color: C.rose },
    { t: 0.55, color: C.peach },
    { t: 0.65, color: C.butter },
  ], -100);
  cloud(p, -460, -560, 300, 80, { under: C.rose, body: C.blush });
  cloud(p, 560, -620, 240, 60, { under: C.lilac, body: C.peach });
  birds(p, -250, -360, 6, 220);

  // north bank (Altstadt): gabled Hanseatic houses
  const north = rect(-820, -150, 1640, 100);
  p.fill(north, C.olive, { w: 14, p: 1 });
  for (let i = 0; i < 12; i++) {
    const x = -760 + i * 135;
    if (Math.abs(x - P.x) < 120) continue;
    house(p, x, -60, 120, 150 + R() * 60, { wall: R.pick([C.peach, C.cream, C.blush, C.butter]), roof: C.brick, roofKind: 'step', windows: 2, floors: 3, glow: true, seed: `n${i}` });
  }

  // the cathedral on the Kneiphof, with its clock tower
  const towerBody = rect(P.x - 80, P.y - 120, 160, 520);
  p.fill(towerBody, C.brick, { w: 10, angle: 88, p: 1 });
  p.clip(towerBody, () => {
    for (let y = P.y - 120; y < 400; y += 22) p.pen([[P.x - 80, y], [P.x + 80, y]], { ink: 'sepia', w: 1.1, p: 0.35, dots: false });
  });
  p.outline(towerBody, { w: 2, p: 0.8 });
  const spire: Pt[] = [[P.x - 90, P.y - 120], [P.x, P.y - 300 - 120], [P.x + 90, P.y - 120]];
  p.fill(spire, C.teal, { w: 8, angle: 70, p: 1 });
  p.outline(spire, { w: 2, p: 0.8 });
  p.wax([[P.x, P.y - 420], [P.x, P.y - 470]], C.gold, { w: 5, p: 1, hand: 0 });
  const nave: Pt[] = [[P.x - 360, 80], [P.x - 360, -90], [P.x - 80, -140], [P.x - 80, 80]];
  p.fill(nave, C.brick, { w: 10, p: 1 });
  p.fill([[P.x - 370, -90], [P.x - 220, -200], [P.x - 80, -140]], C.teal, { w: 8, p: 1, passes: 1 });
  for (let i = 0; i < 4; i++) {
    const wx = P.x - 320 + i * 60;
    const win: Pt[] = [[wx, 30], [wx, -50], [wx + 15, -70], [wx + 30, -50], [wx + 30, 30]];
    p.fill(win, C.butter, { w: 4, p: 1, passes: 1 });
    p.outline(win, { w: 1.4, p: 0.7 });
  }
  p.outline(nave, { w: 2, p: 0.8 });

  // the Pregel: two arms around the island, joining toward the east
  const river = rect(-820, -50, 1640, 330);
  water(p, river, [{ t: 0, color: C.peach }, { t: 0.4, color: C.lilac }, { t: 1, color: C.dusk }], { region: { x0: -800, x1: 800, y0: -40, y1: 270 }, ripples: 40, glints: C.butter, seed: 'pregel' });
  // Kneiphof island and the eastern Lomse
  const kneiphof = spline([[-300, 60], [-150, 20], [120, 25], [300, 50], [320, 120], [120, 160], [-200, 150], [-320, 110], [-300, 60]], 6);
  p.fill(kneiphof, C.moss, { w: 12, p: 1 });
  p.outline(kneiphof, { w: 2, p: 0.8 });
  for (let i = 0; i < 5; i++) tree(p, -240 + i * 110, 140, 70, { kind: 'round', colors: [C.leaf, C.moss], seed: `k${i}` });
  const lomse = spline([[520, 40], [640, 30], [820, 40], [820, 170], [640, 180], [520, 150], [500, 90]], 6);
  p.fill(lomse, C.grass, { w: 12, p: 1 });
  p.outline(lomse, { w: 2, p: 0.8 });
  // south bank
  const south = spline([[-820, 260], [-300, 250], [300, 262], [820, 250]], 6);
  p.fill([...south, [820, 820], [-820, 820]], C.olive, { w: 16, p: 1 });

  // the seven bridges
  bridge(p, [-250, -45], [-200, 40], 12);
  bridge(p, [40, -45], [60, 30], 12);
  bridge(p, [-250, 255], [-200, 145], 12);
  bridge(p, [100, 260], [80, 155], 12);
  bridge(p, [300, 90], [510, 95], 12);
  bridge(p, [620, -45], [640, 35], 12);
  bridge(p, [620, 255], [640, 175], 12);

  // balcony in front: Euler's letter and a quill
  const rail = rect(-820, 300, 1640, 30);
  p.fill(rail, C.umber, { w: 8, p: 1, passes: 1 });
  for (let x = -800; x < 820; x += 60) p.wax([[x, 330], [x, 420]], C.umber, { w: 12, p: 1, hand: 0 });
  p.outline(rail, { w: 2, p: 0.8 });
  const desk = rect(-820, 420, 1640, 400);
  p.fill(desk, C.cocoa, { w: 18, p: 1, angle: 4 });
  const letter: Pt[] = [[-520, 370], [-140, 350], [-120, 560], [-500, 580]];
  p.fill(letter, C.ivory, { w: 8, p: 1, angle: -4 });
  p.outline(letter, { ink: 'sepia', w: 1.8, p: 0.8 });
  p.text('Solutio problematis ad', -330, 395, { size: 24, ink: 'sepia', rot: -0.05 });
  p.text('geometriam situs pertinentis', -330, 425, { size: 24, ink: 'sepia', rot: -0.05 });
  // the graph: four land masses, seven bridges
  const A: Pt = [-330, 470];
  const N: Pt = [-420, 470 - 40];
  const S: Pt = [-410, 540];
  const E: Pt = [-210, 490];
  const pts: Pt[] = [A, N, S, E];
  const edges: Array<[Pt, Pt, number]> = [
    [A, N, 12],
    [A, N, -12],
    [A, S, 12],
    [A, S, -12],
    [A, E, 0],
    [N, E, 10],
    [S, E, -10],
  ];
  for (const [u, v, bend] of edges) {
    const mx = (u[0] + v[0]) / 2 + bend;
    const my = (u[1] + v[1]) / 2 - bend * 0.5;
    p.pen(spline([u, [mx, my], v], 8), { ink: 'sepia', w: 2, p: 0.9, dots: false });
  }
  for (const q of pts) p.dot(q[0], q[1], 7, 'red');
  p.text('5 · 3 · 3 · 3', -260, 560, { size: 22, ink: 'red' });
  p.wax([[-60, 380], [80, 260]], C.ivory, { w: 8, p: 1, hand: 0 });
  const inkpot = ellipse(-40, 420, 34, 16, 16);
  p.fill(inkpot, C.indigo, { w: 4, p: 1, passes: 1 });
  p.outline(inkpot, { w: 1.6, p: 0.8 });

  // townsfolk on the balcony arguing about the walk
  person(p, { x: 260, y: 470, h: 430, facing: -1, skin: C.skin1, outfit: 'coat', color: C.red, second: C.cream, hair: 'wig', hairColor: C.ivory, hat: 'none', hands: { l: [170, 260], r: [320, 300] }, seed: 'citizen1' });
  person(p, { x: 520, y: 470, h: 400, facing: -1, skin: C.skin2, outfit: 'dress', color: C.teal, trim: C.ivory, hair: 'bun', hairColor: C.umber, hands: { l: [420, 230], r: [560, 300] }, seed: 'citizen2' });
  person(p, { x: 700, y: 480, h: 290, child: true, facing: -1, skin: C.skin1, outfit: 'coat', color: C.marigold, second: C.ivory, hair: 'short', hairColor: C.ochre, mouth: 'open', hands: { l: [620, 200], r: [720, 330] }, seed: 'citizen3' });

  // portal: the clock face of the cathedral tower
  p.hole(portalShape(ID));
  const ring = circle(P.x, P.y, P.r + 22, 64);
  p.fill([...ring, ring[0], ...circle(P.x, P.y, P.r, 64).reverse(), circle(P.x, P.y, P.r, 64)[63]], C.gold, { w: 8, p: 1 });
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU - Math.PI / 2;
    p.pen([[P.x + Math.cos(a) * (P.r + 4), P.y + Math.sin(a) * (P.r + 4)], [P.x + Math.cos(a) * (P.r + 18), P.y + Math.sin(a) * (P.r + 18)]], { ink: 'dark', w: 3, p: 0.9, dots: false, wobble: 0 });
  }
  p.outline(ring, { w: 2.6, p: 0.9 });
  p.outline(circle(P.x, P.y, P.r, 64), { w: 2.4, p: 0.9 });
  void shade;
}

export const euler: SceneDef = { id: ID, draw };
