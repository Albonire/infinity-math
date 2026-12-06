import { Pt, circle, ellipse, rect, spline } from '../engine/geom';
import { C, shade } from '../engine/palette';
import { Painter } from '../engine/painter';
import { lerp, rng } from '../engine/rng';
import { birds, glitter, grassTufts, land, palm, reeds, sky, streak, water } from '../kit/nature';
import { person, wader } from '../kit/people';
import { scroll, ship } from '../kit/props';
import { SceneDef, portalOf, portalShape } from './types';

const ID = 'egipto';

function pyramid(p: Painter, x: number, y: number, w: number, h: number): void {
  const left: Pt[] = [[x - w / 2, y], [x, y - h], [x + w * 0.12, y]];
  const right: Pt[] = [[x + w * 0.12, y], [x, y - h], [x + w / 2, y]];
  p.fill(left, C.butter, { w: 10, angle: 60, p: 0.95 });
  p.fill(right, C.ochre, { w: 10, angle: -60, p: 0.95 });
  for (let i = 1; i < 8; i++) {
    const t = i / 8;
    p.pen([[lerp(x - w / 2, x, t), lerp(y, y - h, t)], [lerp(x + w * 0.12, x, t), lerp(y, y - h, t)]], { ink: 'sepia', w: 1.1, p: 0.35, dots: false });
  }
  p.outline([[x - w / 2, y], [x, y - h], [x + w / 2, y]], { ink: 'light', w: 1.8, p: 0.7 });
}

function shaduf(p: Painter, x: number, y: number, s: number): void {
  p.wax([[x, y], [x, y - s]], C.bark, { w: 10, p: 1 });
  p.wax([[x - s * 0.7, y - s * 1.25], [x + s * 0.5, y - s * 0.8]], C.bark, { w: 7, p: 1 });
  p.spot(x + s * 0.5, y - s * 0.78, 18, C.stone);
  p.pen([[x - s * 0.7, y - s * 1.25], [x - s * 0.7, y - s * 0.5]], { ink: 'sepia', w: 2, p: 0.8, dots: false });
  const bucket = ellipse(x - s * 0.7, y - s * 0.45, 14, 12, 12);
  p.fill(bucket, C.terracotta, { w: 4, p: 1, passes: 1 });
  p.outline(bucket, { w: 1.6, p: 0.8 });
}

function draw(p: Painter): void {
  const P = portalOf(ID);
  const R = rng(ID);

  sky(p, [
    { t: 0, color: C.cerulean },
    { t: 0.25, color: C.sky },
    { t: 0.4, color: C.peach },
    { t: 0.55, color: C.marigold },
    { t: 0.68, color: C.tangerine },
  ], 120);
  p.rings(P.x, P.y, [
    { r: P.r + 4, color: C.lemon },
    { r: P.r + 60, color: C.butter },
    { r: P.r + 140, color: C.marigold },
    { r: P.r + 230, color: C.tangerine },
    { r: P.r + 330, color: C.coral },
    { r: P.r + 420, color: C.peach },
  ], { w: 22, p: 0.95, a0: Math.PI * 0.9, a1: Math.PI * 2.1, len: 160 });
  // sun rays
  for (let i = 0; i < 18; i++) {
    const a = Math.PI + (i / 17) * Math.PI;
    p.wax([[P.x + Math.cos(a) * (P.r + 30), P.y + Math.sin(a) * (P.r + 30)], [P.x + Math.cos(a) * (P.r + 70), P.y + Math.sin(a) * (P.r + 70)]], C.lemon, { w: 9, p: 1, hand: 0 });
  }
  streak(p, -470, -360, 260, { color: C.ivory, under: C.peach, n: 4 });
  streak(p, 480, -420, 240, { color: C.ivory, under: C.peach, n: 4 });
  streak(p, 420, -150, 180, { color: C.butter, under: C.coral, n: 3, h: 7 });
  birds(p, -320, -220, 5, 150);

  // desert, pyramids of Giza far away (already a thousand years old)
  const desert = spline([[-820, 20], [-500, -5], [-100, 15], [300, 5], [820, 20]], 6);
  land(p, desert, [{ t: 0, color: C.butter }, { t: 1, color: C.sand }], { bottom: 110, w: 14, p: 0.9, ink: 'light' });
  pyramid(p, -560, 25, 300, 200);
  pyramid(p, -330, 22, 220, 150);
  pyramid(p, -190, 22, 110, 70);
  for (let i = 0; i < 8; i++) palm(p, 220 + i * 75 + R() * 20, 60 + R() * 10, 100 + R() * 50, (R() - 0.5) * 0.3, `ep${i}`);

  // the Nile
  const nile = rect(-820, 70, 1640, 150);
  water(p, nile, [{ t: 0, color: C.peach }, { t: 0.3, color: C.aqua }, { t: 1, color: C.teal }], { region: { x0: -800, x1: 800, y0: 80, y1: 210 }, ripples: 40, glints: C.butter, seed: 'nile' });
  glitter(p, P.x, 80, 200, 90, [C.lemon, C.butter, C.ivory]);
  ship(p, 470, 165, 150, { sail: C.ivory, hull: C.umber, f: -1 });
  ship(p, -260, 130, 80, { sail: C.cream, hull: C.bark, f: 1 });
  reeds(p, -760, 230, 200, 20, { papyrus: true, seed: 'n1' });
  reeds(p, 760, 230, 180, 16, { papyrus: true, seed: 'n2' });

  // fertile black land after the flood: fields, channels and a shaduf
  const bank = spline([[-820, 220], [-300, 210], [300, 225], [820, 212]], 6);
  land(p, bank, [{ t: 0, color: C.leaf }, { t: 0.3, color: C.grass }, { t: 0.6, color: C.olive }, { t: 1, color: C.umber }], { w: 22, angle: 4, p: 0.95, len: 200 });
  // field plots with standing water
  const plots: Pt[][] = [
    [[-60, 250], [300, 240], [330, 300], [-80, 312]],
    [[330, 240], [760, 235], [800, 296], [360, 300]],
  ];
  for (const pl of plots) {
    p.fill(pl, C.lime, { w: 12, angle: 4, p: 0.95, len: 120 });
    p.outline(pl, { ink: 'sepia', w: 1.8, p: 0.6 });
  }
  const pool: Pt[] = [[20, 260], [230, 254], [250, 292], [0, 300]];
  water(p, pool, [{ t: 0, color: C.sky }, { t: 1, color: C.aqua }]);
  shaduf(p, -120, 250, 110);
  wader(p, 470, 290, 120, C.ivory, C.charcoal, -1, true);
  wader(p, -700, 300, 100, C.ivory, C.charcoal, 1, true);

  // surveyors stretching a knotted rope
  const ropeA: Pt = [190, 300];
  const ropeB: Pt = [620, 290];
  person(p, { x: 140, y: 430, h: 330, facing: 1, skin: C.skin3, outfit: 'skirt', color: C.ivory, belt: C.red, hair: 'bob', hairColor: C.charcoal, sleeves: 'none', hands: { l: [110, 270], r: ropeA }, seed: 's1' });
  person(p, { x: 680, y: 420, h: 320, facing: -1, skin: C.skin4, outfit: 'skirt', color: C.ivory, belt: C.cobalt, hair: 'crop', hairColor: C.charcoal, sleeves: 'none', hands: { l: ropeB, r: [710, 250] }, seed: 's2' });
  const rope = spline([ropeA, [405, 310], ropeB], 10);
  p.wax(rope, C.wheat, { w: 7, p: 1, hand: 0 });
  p.pen(rope, { ink: 'sepia', w: 1.4, p: 0.8, dots: false });
  for (let i = 1; i < 12; i++) {
    const q = rope[Math.round((i / 12) * (rope.length - 1))];
    p.spot(q[0], q[1], 8, C.ochre);
    p.dot(q[0], q[1], 2, 'sepia');
  }
  p.wax([[405, 310], [405, 440]], C.bark, { w: 7, p: 1 });

  // Ahmes the scribe, seated, writing the papyrus
  const seatShape = rect(-560, 340, 220, 44);
  p.fill(seatShape, C.ochre, { w: 6, p: 1, passes: 1 });
  p.outline(seatShape, { w: 1.8, p: 0.8 });
  person(p, {
    x: -440,
    y: 470,
    h: 440,
    pose: 'sit',
    seat: 340,
    facing: 1,
    skin: C.skin3,
    outfit: 'skirt',
    color: C.ivory,
    belt: C.lapis,
    hair: 'bob',
    hairColor: C.charcoal,
    sleeves: 'none',
    necklace: C.lapis,
    hands: { l: [-300, 335], r: [-230, 300] },
    seed: 'ahmes',
  });
  scroll(p, -200, 340, 300, 110, { color: C.cream, lines: ['1/2 + 1/4', '(8/9 · d)²', 'π ≈ 3,16'], ink: 'sepia', rot: 0.05 });
  p.wax([[-230, 300], [-190, 230]], C.wheat, { w: 5, p: 1, hand: 0 });
  const pal = rect(-690, 410, 110, 34);
  p.fill(pal, C.ivory, { w: 5, p: 1, passes: 1 });
  p.spot(-660, 427, 10, C.charcoal);
  p.spot(-625, 427, 10, C.red);
  p.outline(pal, { w: 1.6, p: 0.8 });

  // loaves to share among ten people: problem 6 of the papyrus
  for (let i = 0; i < 9; i++) {
    const loaf = ellipse(-60 + (i % 3) * 56, 420 + Math.floor(i / 3) * 34, 28, 16, 16);
    p.fill(loaf, C.ochre, { w: 4, p: 1, passes: 1 });
    p.outline(loaf, { ink: 'sepia', w: 1.5, p: 0.7 });
  }
  const basket = ellipse(0, 520, 130, 40, 30);
  p.fill(basket, C.wheat, { w: 8, p: 1 });
  p.hatch(basket, { angle: 70, gap: 8, ink: 'sepia', p: 0.4 });
  p.outline(basket, { w: 2, p: 0.8 });
  grassTufts(p, { x0: -800, x1: 800, y0: 330, y1: 820 }, 80, [C.leaf, C.moss, C.grass], 'eg-grass', 26);
  reeds(p, 760, 600, 460, 14, { papyrus: true, seed: 'fg' });
  palm(p, -760, 560, 640, 0.14, 'eg-big');

  // portal: the sun
  p.hole(portalShape(ID));
  p.wax(circle(P.x, P.y, P.r + 8, 64).concat([[P.x + P.r + 8, P.y]]), C.marigold, { w: 16, p: 1, hand: 0.2 });
  p.outline(circle(P.x, P.y, P.r + 1, 64), { w: 2.6, p: 0.85 });
  p.outline(circle(P.x, P.y, P.r + 16, 64), { ink: 'red', w: 1.8, p: 0.55 });
  void shade;
}

export const egipto: SceneDef = { id: ID, draw };
