import { Pt, arc, circle, ellipse, rect } from '../engine/geom';
import { C, shade } from '../engine/palette';
import { Painter } from '../engine/painter';
import { rng } from '../engine/rng';
import { floor, house, opening } from '../kit/build';
import { cloud, sky, tree } from '../kit/nature';
import { person } from '../kit/people';
import { blackboard, book, globeStand } from '../kit/props';
import { SceneDef, portalOf, portalShape } from './types';

const ID = 'noether';

function gottingen(p: Painter): void {
  sky(p, [{ t: 0, color: C.sky }, { t: 0.6, color: C.mist }, { t: 1, color: C.butter }], 200);
  cloud(p, 520, -380, 200, 60, { under: C.blush });
  // St. Johannis with its two towers
  for (const x of [400, 520]) {
    const t = rect(x - 40, -300, 80, 420);
    p.fill(t, C.stone, { w: 8, angle: 88, p: 1 });
    p.outline(t, { w: 1.8, p: 0.8 });
    const roof: Pt[] = [[x - 46, -300], [x, -430], [x + 46, -300]];
    p.fill(roof, C.teal, { w: 6, p: 1, passes: 1 });
    p.outline(roof, { w: 1.8, p: 0.8 });
  }
  for (let i = 0; i < 5; i++) house(p, 250 + i * 120, 130, 110, 140, { wall: [C.cream, C.peach, C.butter][i % 3], roof: C.brick, windows: 2, floors: 2, timber: true, seed: `g${i}` });
  tree(p, 300, 150, 200, { kind: 'round', colors: [C.leaf, C.grass], seed: 'gt' });
}

function draw(p: Painter): void {
  const P = portalOf(ID);
  const R = rng(ID);

  const wall = rect(-820, -820, 1640, 1000);
  p.fill(wall, C.cream, { w: 22, angle: 80, p: 0.95, len: 260 });
  const dado = rect(-820, 60, 1640, 120);
  p.fill(dado, C.forest, { w: 12, angle: 88, p: 1 });
  p.outline(dado, { w: 2, p: 0.8 });
  floor(p, 180, 820, C.ochre, { kind: 'planks', vx: 0 });

  // tall window over the town
  opening(p, 590, 20, 340, 560, { kind: 'round', frame: C.ivory, frameW: 22, panes: true, sill: true, view: () => gottingen(p) });

  // the great blackboard
  blackboard(
    p,
    -20,
    -350,
    880,
    320,
    ['simetría  ⟷  conservación', 'tiempo  →  energía', 'traslación  →  momento', 'rotación  →  momento angular', 'dQ / dt = 0'],
    { size: 40 }
  );
  const ledge = rect(-480, -180, 920, 16);
  p.fill(ledge, C.umber, { w: 4, p: 1, passes: 1 });
  for (let i = 0; i < 4; i++) p.wax([[-400 + i * 40, -186], [-380 + i * 40, -186]], C.ivory, { w: 6, p: 1, hand: 0 });

  // the globe: rotation symmetry
  globeStand(p, P.x, P.y, P.r);

  // lectern and papers
  const lectern: Pt[] = [[-60, 470], [-30, 200], [130, 200], [160, 470]];
  p.fill(lectern, C.umber, { w: 10, angle: 88, p: 1 });
  p.outline(lectern, { w: 2, p: 0.8 });
  book(p, 50, 170, 200, 90, { cover: C.brick, left: ['Invariante', 'Variations-'], right: ['probleme', '1918'], size: 20 });

  // Emmy Noether
  person(p, {
    x: 0,
    y: 470,
    h: 440,
    facing: -1,
    skin: C.skin1,
    outfit: 'dress',
    color: C.indigo,
    trim: C.ivory,
    hair: 'bun',
    hairColor: C.umber,
    glasses: true,
    mouth: 'open',
    hands: { l: [P.x + P.r + 10, P.y - 20], r: [70, 180] },
    seed: 'noether',
  });

  // students listening, seen from behind on benches
  const bench = rect(-820, 400, 1640, 40);
  const students: Array<[number, string, string, string]> = [
    [-620, C.charcoal, C.umber, 'short'],
    [-430, C.forest, C.cocoa, 'short'],
    [270, C.brick, C.ochre, 'bob'],
    [450, C.slate, C.charcoal, 'short'],
    [640, C.plum, C.umber, 'bun'],
  ];
  for (const [x, coat, hair, style] of students) {
    person(p, {
      x,
      y: 560,
      h: 380,
      pose: 'sit',
      seat: 450,
      facing: x < 0 ? 1 : -1,
      skin: C.skin1,
      outfit: 'suit',
      color: coat,
      second: shade(coat, -0.2),
      trim: C.ivory,
      hair: style as 'short',
      hairColor: hair,
      hands: { l: [x - 40, 380], r: [x + 40, 385] },
      seed: `stud${x}`,
    });
  }
  p.fill(bench, C.cocoa, { w: 8, p: 1, passes: 1 });
  p.outline(bench, { w: 2, p: 0.8 });
  void R;
  void ellipse;

  // portal: the globe itself
  p.hole(portalShape(ID));
  p.outline(circle(P.x, P.y, P.r, 64), { w: 2.8, p: 0.9 });
  p.pen(arc(P.x, P.y, P.r * 1.12, P.r * 1.12, Math.PI * 0.75, Math.PI * 1.45, 24), { ink: C.bronze, w: 4, p: 0.9, dots: false });
}

export const noether: SceneDef = { id: ID, draw };
