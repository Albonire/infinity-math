import { Pt, circle, ellipse, rect } from '../engine/geom';
import { C, shade } from '../engine/palette';
import { Painter } from '../engine/painter';
import { lerp, rng } from '../engine/rng';
import { floor, opening, shelf, table } from '../kit/build';
import { cloud, grassTufts, land, sky, tree } from '../kit/nature';
import { cat, person } from '../kit/people';
import { book, candle, prism } from '../kit/props';
import { SceneDef, portalOf, portalShape } from './types';

const ID = 'newton';

function orchard(p: Painter): void {
  sky(p, [{ t: 0, color: C.sky }, { t: 0.5, color: C.mist }, { t: 0.7, color: C.butter }], -40);
  cloud(p, 560, -420, 200, 60, { under: C.blush });
  land(p, [[-820, -60], [0, -80], [820, -50]], [{ t: 0, color: C.grass }, { t: 1, color: C.leaf }], { w: 16 });
  tree(p, 560, 80, 380, { kind: 'apple', colors: [C.leaf, C.moss, C.grass], seed: 'woolsthorpe' });
  grassTufts(p, { x0: 380, x1: 800, y0: 0, y1: 120 }, 30, [C.moss, C.leaf], 'orch-grass', 20);
  // the apple, falling
  p.spot(470, 30, 12, C.red);
  p.pen([[470, -20], [470, 10]], { ink: 'light', w: 1.4, p: 0.6, dots: false });
}

function draw(p: Painter): void {
  const P = portalOf(ID);
  const R = rng(ID);

  // panelled room
  const wall = rect(-820, -820, 1640, 1000);
  p.fill(wall, C.wheat, { w: 22, angle: 80, p: 0.95, len: 260 });
  p.clip(wall, () => {
    for (let x = -820; x < 820; x += 160) p.pen([[x, -820], [x, 180]], { ink: 'sepia', w: 1.6, p: 0.35, dots: false });
  });
  const beam = rect(-820, -700, 1640, 60);
  p.fill(beam, C.umber, { w: 10, p: 1, passes: 1 });
  p.outline(beam, { w: 2, p: 0.8 });
  const wainscot = rect(-820, 60, 1640, 120);
  p.fill(wainscot, C.ochre, { w: 12, p: 1, angle: 88 });
  p.clip(wainscot, () => {
    for (let x = -820; x < 820; x += 80) p.outline(rect(x + 8, 72, 64, 96), { ink: 'sepia', w: 1.4, p: 0.5 });
  });
  floor(p, 180, 820, C.umber, { kind: 'planks', vx: 100 });

  // the open window with the orchard and the apple tree
  opening(p, 470, -230, 330, 360, { kind: 'flat', frame: C.umber, frameW: 26, panes: true, sill: true, view: () => orchard(p) });

  // the darkened window: shutter with a round hole letting in the sunbeam
  const shutter = rect(P.x - 230, P.y - 230, 460, 460);
  p.fill(shutter, C.bark, { w: 12, angle: 88, p: 1 });
  p.clip(shutter, () => {
    for (let x = shutter[0][0]; x < shutter[1][0]; x += 46) p.pen([[x, shutter[0][1]], [x, shutter[2][1]]], { ink: 'dark', w: 1.6, p: 0.5, dots: false });
  });
  p.outline(shutter, { w: 2.2, p: 0.85 });
  for (const yy of [P.y - 170, P.y + 170]) p.wax([[P.x - 230, yy], [P.x + 230, yy]], C.cocoa, { w: 18, p: 1, hand: 0 });

  // the beam crossing the room, the prism and the spectrum on the wall
  const prismAt: Pt = [140, 150];
  // the beam leaves the whole width of the hole: its back edge is a diameter, hidden by the hole
  const bd = Math.hypot(prismAt[0] - P.x, prismAt[1] - P.y);
  const nx = -(prismAt[1] - P.y) / bd;
  const ny = (prismAt[0] - P.x) / bd;
  const beamShape: Pt[] = [[P.x + nx * P.r * 0.85, P.y + ny * P.r * 0.85], [prismAt[0] + nx * 14, prismAt[1] - 10 + ny * 14], [prismAt[0] - nx * 14, prismAt[1] - 10 - ny * 14], [P.x - nx * P.r * 0.85, P.y - ny * P.r * 0.85]];
  p.glaze(beamShape, C.lemon, 0.35);
  p.glaze(beamShape.map(([a, b], i) => (i === 0 || i === 3 ? [lerp(a, P.x, 0.5), lerp(b, P.y, 0.5)] : [a, b]) as Pt), C.ivory, 0.35);
  const spectrum = [C.red, C.tangerine, C.lemon, C.grass, C.cerulean, C.indigo, C.violet];
  const target: Pt = [820, -20];
  spectrum.forEach((c, i) => {
    const y0 = prismAt[1] - 6 + i * 2;
    const y1 = target[1] - 110 + i * 40;
    p.glaze([[prismAt[0] + 20, y0], [target[0], y1], [target[0], y1 + 40], [prismAt[0] + 20, y0 + 2]], c, 0.5);
  });
  p.light(prismAt[0], prismAt[1], 110, C.ivory, 0.45);
  // the spectrum painted on the far wall
  spectrum.forEach((c, i) => p.fill(rect(700, target[1] - 110 + i * 40 + 6, 120, 30), c, { w: 8, p: 0.8, passes: 1 }));

  // shelf, fireplace, cat
  shelf(p, -600, 40, 260, 380, 4, 'books', 'nshelf');
  const fire = rect(-800, 230, 230, 200);
  p.fill(fire, C.brick, { w: 10, p: 1 });
  const hearth = rect(-760, 280, 150, 150);
  p.fill(hearth, C.cocoa, { w: 8, p: 1 });
  p.light(-685, 400, 160, C.tangerine, 0.4);
  p.spot(-700, 410, 30, C.tangerine);
  p.spot(-670, 400, 22, C.marigold);
  p.outline(fire, { w: 2, p: 0.8 });
  cat(p, -500, 470, 90, C.charcoal, 1);

  // Newton at his desk with the prism
  table(p, 120, 450, 520, 230, C.umber);
  prism(p, prismAt[0], prismAt[1], 90);
  book(p, -40, 210, 240, 120, { cover: C.forest, left: ['fluxiones', 'ẋ , ẏ'], right: ['y = x²', 'ẏ = 2x ẋ'], size: 26 });
  candle(p, 330, 220, 60);
  person(p, {
    x: 420,
    y: 470,
    h: 450,
    pose: 'sit',
    seat: 330,
    facing: -1,
    skin: C.skin1,
    outfit: 'coat',
    color: C.indigo,
    second: C.ivory,
    hair: 'long',
    hairColor: C.umber,
    shoes: C.cocoa,
    hands: { l: [180, 200], r: [260, 230] },
    seed: 'newton',
  });
  p.wax([[180, 200], [140, 150]], C.ivory, { w: 4, p: 1, hand: 0 });
  // stool
  p.wax([[470, 330], [480, 470]], C.bark, { w: 10, p: 1 });
  void prismAt;
  void R;
  void ellipse;

  // portal: the round hole in the shutter, full of sunlight
  p.light(P.x, P.y, P.r * 2.2, C.lemon, 0.5);
  p.hole(portalShape(ID));
  p.wax(circle(P.x, P.y, P.r + 6, 64).concat([[P.x + P.r + 6, P.y]]), C.lemon, { w: 12, p: 1, hand: 0.2 });
  p.outline(circle(P.x, P.y, P.r + 1, 64), { w: 2.6, p: 0.9 });
  void shade;
}

export const newton: SceneDef = { id: ID, draw };
