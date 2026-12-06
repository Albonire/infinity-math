import { Pt, blob, circle, ellipse, rect, smooth, spline, thicken } from '../engine/geom';
import { C } from '../engine/palette';
import { Painter } from '../engine/painter';
import { rng } from '../engine/rng';
import { birds, flowers, grassTufts, land, pebbles, reeds, ridge, sky, stars, streak, tree, water, glitter } from '../kit/nature';
import { person } from '../kit/people';
import { SceneDef, portalOf, portalShape } from './types';

const ID = 'ishango';

function hut(p: Painter, x: number, y: number, s: number): void {
  const dome = smooth(
    [
      [x - s, y],
      [x - s * 0.95, y - s * 0.5],
      [x - s * 0.5, y - s * 0.92],
      [x, y - s * 1.02],
      [x + s * 0.5, y - s * 0.92],
      [x + s * 0.95, y - s * 0.5],
      [x + s, y],
    ],
    true,
    2
  );
  p.fill(dome, C.wheat, { w: 9, angle: 80, p: 1, cross: true });
  const R = rng('hut', x);
  for (let i = 0; i < 26; i++) {
    const a = Math.PI + (i / 25) * Math.PI;
    p.pen(
      [
        [x + Math.cos(a) * s * 0.2, y - s * 0.95 - Math.sin(a) * -s * 0.02],
        [x + Math.cos(a) * s * (0.92 + R() * 0.08), y + Math.sin(a) * s * 0.95 * (0.9 + R() * 0.1) + s * 0.02],
      ],
      { ink: 'sepia', w: 1.6, p: 0.55, dots: false }
    );
  }
  const door = smooth([[x - s * 0.22, y], [x - s * 0.2, y - s * 0.42], [x + s * 0.2, y - s * 0.42], [x + s * 0.22, y]], false, 2);
  p.fill(door.concat([[x + s * 0.22, y], [x - s * 0.22, y]]), C.cocoa, { w: 6, p: 1 });
  p.outline(dome, { w: 2.2, p: 0.8 });
}

function hippo(p: Painter, x: number, y: number, s: number, f = 1): void {
  const head = blob(x, y, s * 0.55, s * 0.26, rng('hippo', x), 0.05, 24);
  p.fill(head, C.slate, { w: 6, p: 1 });
  p.fill(ellipse(x + f * s * 0.38, y + s * 0.02, s * 0.22, s * 0.16, 16), C.blush, { w: 4, p: 0.8, passes: 1 });
  for (const k of [-1, 1]) {
    p.fill(ellipse(x - f * s * 0.2 + k * s * 0.12, y - s * 0.28, s * 0.07, s * 0.08, 10), C.slate, { w: 3, p: 1, passes: 1 });
  }
  p.outline(head, { w: 2, p: 0.8 });
  p.dot(x + f * s * 0.05, y - s * 0.1, 2.2, 'dark');
  p.pen([[x - s * 0.6, y + s * 0.18], [x + s * 0.6, y + s * 0.2]], { ink: 'light', w: 2, p: 0.7, dots: false });
}

function canoe(p: Painter, x: number, y: number, s: number): void {
  const hull = smooth(
    [
      [x - s, y - s * 0.12],
      [x - s * 0.7, y + s * 0.1],
      [x + s * 0.7, y + s * 0.1],
      [x + s, y - s * 0.12],
      [x + s * 0.6, y - s * 0.02],
      [x - s * 0.6, y - s * 0.02],
    ],
    true,
    2
  );
  person(p, { x: x - s * 0.35, y: y + s * 0.02, h: s * 0.75, facing: 1, skin: C.skin4, outfit: 'wrap', color: C.ochre, hair: 'crop', hairColor: C.cocoa, hands: { l: [x - s * 0.1, y - s * 0.35], r: [x + s * 0.05, y - s * 0.4] }, seed: 'c1' });
  p.pen([[x - s * 0.1, y - s * 0.6], [x + s * 0.35, y + s * 0.35]], { ink: 'sepia', w: 3, p: 0.9 });
  person(p, { x: x + s * 0.45, y: y + s * 0.02, h: s * 0.7, facing: -1, skin: C.skin5, outfit: 'wrap', color: C.terracotta, hair: 'short', hairColor: C.cocoa, hands: { l: [x + s * 0.2, y - s * 0.2], r: [x + s * 0.65, y - s * 0.32] }, seed: 'c2' });
  p.fill(hull, C.umber, { w: 6, p: 1, angle: 5 });
  p.outline(hull, { w: 2, p: 0.85 });
}

function fire(p: Painter, x: number, y: number, s: number): void {
  p.light(x, y - s * 0.6, s * 4.5, C.marigold, 0.38);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI;
    const l = s * 0.9;
    p.wax([[x - Math.cos(a) * l, y + s * 0.15 - Math.sin(a) * s * 0.1], [x + Math.cos(a) * l * 0.4, y - s * 0.1]], C.bark, { w: s * 0.18, p: 1, hand: 0.2 });
  }
  const R = rng('fire', x);
  const flame = (sc: number, color: string) => {
    const pts: Pt[] = [
      [x - s * 0.6 * sc, y],
      [x - s * 0.5 * sc, y - s * 0.6 * sc],
      [x - s * 0.2 * sc, y - s * 1.2 * sc],
      [x + (R() - 0.5) * s * 0.2, y - s * 1.75 * sc],
      [x + s * 0.25 * sc, y - s * 1.05 * sc],
      [x + s * 0.55 * sc, y - s * 0.5 * sc],
      [x + s * 0.6 * sc, y],
    ];
    const sh = smooth(pts, true, 2);
    p.fill(sh, color, { w: 6, p: 1, angle: 80, under: 0.9 });
    return sh;
  };
  const outer = flame(1, C.tangerine);
  flame(0.7, C.marigold);
  flame(0.4, C.lemon);
  p.outline(outer, { ink: 'red', w: 2, p: 0.7 });
  for (let i = 0; i < 7; i++) p.spot(x + (R() - 0.5) * s * 1.5, y - s * (1.8 + R() * 1.3), 3, C.marigold);
}

/** The Ishango bone with notch groups 11, 13, 17, 19 along one side and a quartz tip. */
function ishangoBone(p: Painter, x: number, y: number, len: number, rot: number): void {
  const c = Math.cos(rot);
  const s = Math.sin(rot);
  const T = (u: number, v: number): Pt => [x + u * c - v * s, y + u * s + v * c];
  const w = len * 0.1;
  const outline = smooth(
    [T(-len / 2, -w * 0.6), T(-len * 0.3, -w * 0.45), T(len * 0.3, -w * 0.4), T(len / 2, -w * 0.55), T(len / 2 + w * 0.2, 0), T(len / 2, w * 0.55), T(len * 0.3, w * 0.4), T(-len * 0.3, w * 0.45), T(-len / 2, w * 0.6), T(-len / 2 - w * 0.25, 0)],
    true,
    2
  );
  p.fill(outline, C.cream, { w: 6, p: 1, angle: (rot * 180) / Math.PI });
  p.fill(outline.map(([a, b]) => [a, b + w * 0.12] as Pt), C.sand, { w: 5, p: 0.6, passes: 1, under: 0 });
  // quartz tip
  const q = smooth([T(len / 2 + w * 0.1, -w * 0.3), T(len / 2 + w * 0.9, -w * 0.15), T(len / 2 + w * 1.1, w * 0.1), T(len / 2 + w * 0.15, w * 0.3)], true, 1);
  p.fill(q, C.mist, { w: 4, p: 1, passes: 1 });
  p.outline(q, { w: 1.8, p: 0.85 });
  p.outline(outline, { w: 2.2, p: 0.9 });
  const groups = [11, 13, 17, 19];
  const total = groups.reduce((a, b) => a + b, 0) + groups.length * 2;
  let k = 0;
  const startU = -len * 0.42;
  const step = (len * 0.82) / total;
  for (const g of groups) {
    for (let i = 0; i < g; i++) {
      const u = startU + (k + i) * step;
      const l = w * (0.35 + ((i * 7) % 5) * 0.03);
      p.pen([T(u, -w * 0.38), T(u + step * 0.15, -w * 0.38 + l)], { ink: 'sepia', w: 1.7, p: 0.9, dots: false, wobble: 0 });
    }
    const mid = startU + (k + g / 2) * step;
    p.text(String(g), ...T(mid, -w * 1.25), { size: w * 0.9, ink: 'blue', rot });
    k += g + 2;
  }
}

function draw(p: Painter): void {
  const P = portalOf(ID);
  const R = rng(ID);

  // sky
  sky(p, [
    { t: 0, color: C.night },
    { t: 0.18, color: C.indigo },
    { t: 0.34, color: C.dusk },
    { t: 0.46, color: C.lilac },
    { t: 0.55, color: C.rose },
    { t: 0.62, color: C.peach },
    { t: 0.7, color: C.butter },
  ], 140);
  p.rings(P.x, P.y, [
    { r: P.r + 4, color: C.ivory },
    { r: P.r + 40, color: C.butter },
    { r: P.r + 110, color: C.butter },
    { r: P.r + 180, color: C.peach },
    { r: P.r + 270, color: C.rose },
    { r: P.r + 360, color: C.lilac },
    { r: P.r + 440, color: C.dusk },
  ], { w: 24, p: 0.9, a0: Math.PI * 0.94, a1: Math.PI * 2.06, len: 150 });
  stars(p, { x0: -800, y0: -800, x1: 800, y1: -420 }, 70, 'ishango-stars');
  streak(p, -480, -330, 260, { color: C.peach, under: C.rose, n: 4, h: 8 });
  streak(p, 470, -380, 220, { color: C.blush, under: C.lilac, n: 4, h: 8 });
  streak(p, 380, -140, 160, { color: C.butter, under: C.peach, n: 3, h: 7 });
  streak(p, -380, -120, 180, { color: C.butter, under: C.peach, n: 3, h: 7 });
  birds(p, 330, -260, 5, 160);

  // volcanoes of the Virunga far away, one smoking
  const far = ridge(R, -820, 820, 30, 120, 8);
  const volc: Pt[] = [[-820, 40], [-640, -60], [-520, -150], [-470, -150], [-360, -40], [-200, 20], [200, 25], [330, -70], [450, -190], [500, -195], [610, -80], [820, 0]];
  land(p, spline(volc, 6), [{ t: 0, color: C.lilac }, { t: 0.5, color: C.dusk }], { bottom: 120, w: 16, angle: 30, p: 0.85, ink: 'light' });
  land(p, far, [{ t: 0, color: C.dusk }, { t: 1, color: C.indigo }], { bottom: 120, w: 14, angle: 20, p: 0.8, ink: 'light' });
  for (let i = 0; i < 5; i++) {
    p.spot(475 + i * 12 + R() * 10, -215 - i * 32, 22 + i * 8, C.stone, 0.6);
  }
  for (let i = 0; i < 14; i++) {
    const x = -760 + i * 115 + R() * 40;
    tree(p, x, 60 + R() * 8, 60 + R() * 40, { kind: 'acacia', colors: [C.pine, C.forest], trunk: C.cocoa, seed: `far${i}` });
  }

  // lake
  const lake: Pt[] = rect(-820, 55, 1640, 260);
  water(p, lake, [
    { t: 0, color: C.peach },
    { t: 0.25, color: C.rose },
    { t: 0.5, color: C.lilac },
    { t: 0.8, color: C.dusk },
    { t: 1, color: C.indigo },
  ], { region: { x0: -780, x1: 780, y0: 70, y1: 300 }, ripples: 50, glints: C.blush, seed: 'lake' });
  glitter(p, P.x, 62, 290, 110, [C.ivory, C.butter, C.butter, C.peach]);
  hippo(p, -470, 170, 90, 1);
  hippo(p, -360, 205, 70, -1);
  canoe(p, 250, 150, 110);
  birds(p, -150, 100, 3, 80, 'heron-birds');

  // near shore
  const shore = spline([[-820, 300], [-500, 285], [-200, 300], [100, 292], [400, 300], [820, 285]], 6);
  land(p, shore, [{ t: 0, color: C.ochre }, { t: 0.3, color: C.clay }, { t: 0.6, color: C.olive }, { t: 1, color: C.moss }], { w: 22, angle: 8, p: 0.95 });
  pebbles(p, { x0: -800, x1: 800, y0: 310, y1: 420 }, 40, [C.sand, C.stone, C.clay], 'ishango-peb');
  reeds(p, -740, 330, 260, 18, { papyrus: true, seed: 'l' });
  reeds(p, 720, 330, 240, 16, { papyrus: true, seed: 'r' });
  hut(p, -640, 330, 130);
  hut(p, -470, 300, 80);

  // drying rack with fish
  for (const x of [650, 790]) p.wax([[x, 420], [x - 10, 250]], C.bark, { w: 9, p: 1 });
  p.wax([[630, 265], [810, 255]], C.bark, { w: 8, p: 1 });
  for (let i = 0; i < 5; i++) {
    const fx = 655 + i * 28;
    const fish = ellipse(fx, 295, 10, 30, 14);
    p.fill(fish, C.slate, { w: 4, p: 1, passes: 1 });
    p.outline(fish, { w: 1.6, p: 0.8 });
  }

  grassTufts(p, { x0: -800, x1: 800, y0: 430, y1: 800 }, 120, [C.moss, C.olive, C.grass, C.leaf], 'ishango-grass', 30);
  flowers(p, { x0: -800, x1: 800, y0: 450, y1: 800 }, 40, [C.butter, C.coral, C.ivory], 'ishango-fl');
  // foreground: an antelope hide with a second notched bone (seen on tall screens)
  const hide = blob(-20, 640, 380, 95, rng('hide'), 0.1);
  p.fill(hide, C.sand, { w: 14, p: 1, angle: 10, cross: true });
  for (let i = 0; i < 12; i++) p.spot(-300 + R() * 560, 600 + R() * 90, 10 + R() * 12, C.clay, 0.8);
  p.outline(hide, { ink: 'sepia', w: 2.2, p: 0.8 });
  ishangoBone(p, -10, 640, 520, -0.04);

  // fire and people
  fire(p, 140, 420, 58);
  const rock = blob(-380, 360, 120, 50, R, 0.08);
  p.fill(rock, C.stone, { w: 8, p: 1 });
  p.outline(rock, { w: 2, p: 0.8 });
  person(p, {
    x: -360,
    y: 450,
    h: 430,
    pose: 'sit',
    seat: 330,
    facing: 1,
    skin: C.skin4,
    outfit: 'wrap',
    color: C.terracotta,
    trim: C.marigold,
    hair: 'curly',
    hairColor: C.cocoa,
    necklace: C.ivory,
    hands: { l: [-200, 245], r: [-140, 225] },
    seed: 'carver',
  });
  // the bone she is carving
  ishangoBone(p, -150, 232, 190, -0.3);

  person(p, {
    x: -10,
    y: 460,
    h: 300,
    child: true,
    facing: -1,
    skin: C.skin4,
    outfit: 'wrap',
    color: C.marigold,
    hair: 'crop',
    hairColor: C.cocoa,
    mouth: 'open',
    hands: { l: [-95, 250], r: [35, 215] },
    seed: 'child',
  });
  // counting fingers
  for (let i = 0; i < 3; i++) p.pen([[35 + (i - 1) * 8, 208], [35 + (i - 1) * 10, 182]], { ink: 'sepia', w: 3, p: 0.9, dots: false, wobble: 0 });

  person(p, {
    x: 430,
    y: 470,
    h: 440,
    pose: 'walk',
    facing: -1,
    skin: C.skin5,
    outfit: 'wrap',
    color: C.olive,
    trim: C.ochre,
    hair: 'short',
    hairColor: C.cocoa,
    beard: 'short',
    hands: { l: [330, 150], r: [520, 175] },
    seed: 'fisher',
  });
  p.wax([[260, 130], [640, 190]], C.bark, { w: 9, p: 1 });
  for (let i = 0; i < 4; i++) {
    const fx = 560 + i * 26;
    const fish = ellipse(fx, 225 + i * 5, 11, 34, 12);
    p.pen([[fx, 180 + i * 4], [fx, 192 + i * 5]], { ink: 'sepia', w: 1.6, p: 0.8, dots: false });
    p.fill(fish, i % 2 ? C.cerulean : C.slate, { w: 4, p: 1, passes: 1 });
    p.outline(fish, { w: 1.5, p: 0.8 });
  }

  reeds(p, -700, 820, 360, 10, { seed: 'fg1' });
  reeds(p, 740, 820, 320, 10, { seed: 'fg2' });

  // the moon is the way through
  const moon = portalShape(ID);
  p.hole(moon);
  p.wax(circle(P.x, P.y, P.r + 6, 64).concat([[P.x + P.r + 6, P.y]]), C.butter, { w: 12, p: 1, hand: 0.3 });
  p.outline(circle(P.x, P.y, P.r + 1, 64), { w: 2.6, p: 0.85 });
  p.outline(circle(P.x, P.y, P.r + 12, 64), { ink: 'light', w: 1.8, p: 0.55 });
  void thicken;
}

export const ishango: SceneDef = { id: ID, draw };
