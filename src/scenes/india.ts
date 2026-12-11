import { Pt, blob, circle, ellipse, rect, smooth, spline } from '../engine/geom';
import { C, shade } from '../engine/palette';
import { Painter } from '../engine/painter';
import { TAU, lerp, rng } from '../engine/rng';
import { bricks, floor } from '../kit/build';
import { birds, cloud, flowers, sky, tree } from '../kit/nature';
import { person } from '../kit/people';
import { butterfly } from '../kit/life';
import { SceneDef, portalOf } from './types';
import { offset } from './shapes';
import { snail, tally } from '../kit/motif';

const ID = 'india';
const P = portalOf(ID);
const DOOR = { x0: P.x - 174, x1: P.x + 174, y0: P.y - 166, y1: 120 };

/** The doorway of the shrine. */
const DOORWAY: Pt[] = [[DOOR.x0, DOOR.y1], [DOOR.x0, DOOR.y0], [DOOR.x1, DOOR.y0], [DOOR.x1, DOOR.y1]];

function peacock(p: Painter, x: number, y: number, s: number): void {
  const R = rng('peacock', x);
  const base: Pt = [x - s * 0.12, y - s * 0.42];
  // the raised train: a green ground, then feather after feather, each with its eye
  const n = 23;
  const fan: Pt[] = [base];
  for (let i = 0; i <= 24; i++) {
    const a = Math.PI + 0.18 + (i / 24) * (Math.PI - 0.36);
    fan.push([base[0] + Math.cos(a) * s * 1.25, base[1] + Math.sin(a) * s * 1.12]);
  }
  p.fill(smooth(fan, true, 2), C.forest, { w: 6, p: 1, angle: 70 });
  for (const ring of [1.0, 0.72]) {
    for (let i = 0; i < n; i++) {
      const a = Math.PI + 0.22 + ((i + (ring < 1 ? 0.5 : 0)) / (n - 1)) * (Math.PI - 0.44);
      const tip: Pt = [base[0] + Math.cos(a) * s * 1.15 * ring, base[1] + Math.sin(a) * s * 1.04 * ring];
      p.pen([base, tip], { ink: C.olive, w: 1, p: 0.6, dots: false });
      const vane = smooth([[lerp(base[0], tip[0], 0.55), lerp(base[1], tip[1], 0.55)], [tip[0] + Math.cos(a + 1.5) * s * 0.06, tip[1] + Math.sin(a + 1.5) * s * 0.06], [tip[0] + Math.cos(a) * s * 0.07, tip[1] + Math.sin(a) * s * 0.07], [tip[0] + Math.cos(a - 1.5) * s * 0.06, tip[1] + Math.sin(a - 1.5) * s * 0.06]], true, 2);
      p.fill(vane, i % 2 ? C.teal : C.leaf, { w: 2, p: 0.9, passes: 1 });
      // the eye: bronze ring, green, then a dark blue heart
      p.spot(tip[0], tip[1], s * 0.065, C.ochre, 1);
      p.spot(tip[0], tip[1], s * 0.048, C.grass, 1);
      p.spot(tip[0] - Math.cos(a) * s * 0.01, tip[1] - Math.sin(a) * s * 0.01, s * 0.03, C.lapis, 1);
      void R;
    }
  }
  // chestnut wing feathers peeking out at the side, barred in dark brown
  const wing = smooth([[x - s * 0.22, y - s * 0.5], [x - s * 0.36, y - s * 0.32], [x - s * 0.3, y - s * 0.14], [x - s * 0.12, y - s * 0.22]], true, 2);
  p.fill(wing, C.rust, { w: 3, p: 1, passes: 1 });
  for (let k = 0; k < 3; k++) p.pen([[x - s * (0.32 - k * 0.04), y - s * (0.36 - k * 0.07)], [x - s * (0.18 - k * 0.02), y - s * (0.42 - k * 0.07)]], { ink: C.cocoa, w: 1.2, p: 0.8, dots: false });
  p.outline(wing, { w: 1.3, p: 0.75 });
  // one shape for the body and the long curved neck
  const body = smooth(
    [
      [x - s * 0.22, y - s * 0.16],
      [x - s * 0.18, y - s * 0.5],
      [x - s * 0.02, y - s * 0.72],
      [x + s * 0.02, y - s * 0.95],
      [x + s * 0.12, y - s * 1.05],
      [x + s * 0.2, y - s * 0.98],
      [x + s * 0.12, y - s * 0.78],
      [x + s * 0.18, y - s * 0.52],
      [x + s * 0.14, y - s * 0.22],
      [x - s * 0.02, y - s * 0.08],
    ],
    true,
    2
  );
  p.fill(body, C.cobalt, { w: 4, p: 1, angle: 80 });
  p.clip(body, () => {
    p.fill(ellipse(x + s * 0.1, y - s * 0.7, s * 0.08, s * 0.3, 14), C.cerulean, { w: 3, p: 0.6, passes: 1 });
    p.fill(ellipse(x - s * 0.06, y - s * 0.22, s * 0.2, s * 0.14, 14), C.teal, { w: 3, p: 0.5, passes: 1 });
  });
  p.outline(body, { w: 1.6, p: 0.8 });
  // the face: white stripes round the eye, a pale beak, a fanned crest
  p.wax([[x + s * 0.09, y - s * 0.99], [x + s * 0.18, y - s * 0.98]], C.ivory, { w: s * 0.025, p: 1, hand: 0 });
  p.dot(x + s * 0.14, y - s * 0.985, Math.max(1.4, s * 0.018), 'dark');
  p.fill([[x + s * 0.19, y - s * 1.0], [x + s * 0.28, y - s * 0.97], [x + s * 0.19, y - s * 0.95]], C.sand, { w: 2, p: 1, passes: 1 });
  for (let k = 0; k < 5; k++) {
    const tip: Pt = [x + s * (0.04 + k * 0.035), y - s * (1.2 - Math.abs(k - 2) * 0.02)];
    p.pen([[x + s * 0.12, y - s * 1.04], tip], { ink: C.night, w: 1, p: 0.8, dots: false, wobble: 0 });
    p.spot(tip[0], tip[1], s * 0.018, C.cobalt, 1);
  }
  for (const k of [-1, 1]) {
    p.pen([[x + k * s * 0.05, y - s * 0.12], [x + k * s * 0.06, y]], { ink: 'sepia', w: 1.8, p: 0.8, dots: false, wobble: 0 });
    p.pen([[x + k * s * 0.06 - s * 0.04, y], [x + k * s * 0.06 + s * 0.05, y]], { ink: 'sepia', w: 1.4, p: 0.8, dots: false, wobble: 0 });
  }
}

function diya(p: Painter, x: number, y: number, s: number, halo = true): void {
  if (halo) p.with({ glow: 0.6 }, () => p.light(x, y - s, s * 5, C.marigold, 0.35));
  const bowl = smooth([[x - s, y - s * 0.3], [x - s * 0.6, y], [x + s * 0.6, y], [x + s, y - s * 0.3]], false, 2);
  p.fill(bowl.concat([[x, y - s * 0.4]]), C.terracotta, { w: 4, p: 1, passes: 1 });
  p.outline(bowl.concat([[x, y - s * 0.4]]), { w: 1.6, p: 0.8 });
  const flame = smooth([[x, y - s * 1.6], [x + s * 0.25, y - s * 0.8], [x, y - s * 0.45], [x - s * 0.25, y - s * 0.8]], true, 2);
  p.with({ glow: 1 }, () => p.fill(flame, C.marigold, { w: 3, p: 1, passes: 1 }));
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

/** A garland of marigolds hanging in a curve from a to b. */
function garland(p: Painter, a: Pt, b: Pt, sag: number): void {
  const n = 18;
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const x = a[0] + (b[0] - a[0]) * t;
    const y = a[1] + (b[1] - a[1]) * t + Math.sin(t * Math.PI) * sag;
    p.spot(x, y, 9, i % 3 ? C.marigold : C.saffron);
    p.spot(x - 2, y - 2, 3, C.lemon);
  }
}

/** A kolam: dots on a grid, and one line looping round them. */
function kolam(p: Painter, x: number, y: number, s: number): void {
  const n = 5;
  const g = s / (n - 1);
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) p.spot(x - s / 2 + i * g, y - s / 4 + j * g * 0.5, 6, C.white);
  for (let k = 1; k < n; k++) {
    const r = (k * g) / 2;
    p.pen(ellipse(x, y, r, r * 0.5, 36, 0), { ink: C.white, w: 4, p: 0.95, dots: false, closed: true });
  }
  const petals = 8;
  for (let i = 0; i < petals; i++) {
    const a = (i / petals) * TAU;
    p.pen(ellipse(x + Math.cos(a) * s * 0.45, y + Math.sin(a) * s * 0.22, g * 0.5, g * 0.25, 16, a), { ink: C.marigold, w: 4, p: 0.9, dots: false, closed: true });
  }
}

function draw(p: Painter): void {
  const R = rng(ID);

  // ---------------------------------------------------------------- sky
  p.layer('sky', { rho: 0.55 });
  sky(p, [
    { t: 0, color: C.sky },
    { t: 0.4, color: C.mist },
    { t: 0.55, color: C.butter },
    { t: 0.65, color: C.peach },
  ], 140);
  p.layer('clouds', { rho: 0.6, anim: { pivot: [0, -600], move: [40, 0, 48, 0.3] } });
  cloud(p, -460, -620, 280, 70, { under: C.peach });
  cloud(p, 560, -660, 220, 60, { under: C.blush });
  cloud(p, 640, -380, 160, 46, { under: C.peach });
  p.layer('birds', { rho: 0.65, anim: { pivot: [480, -480], move: [70, 20, 21, 0.1] } });
  birds(p, 480, -480, 6, 220);

  // ---------------------------------------------------------------- far shrines
  p.layer('far', { rho: 0.8 });
  for (let i = 0; i < 9; i++) tree(p, -780 + i * 200 + R() * 60, 30, 120 + R() * 60, { kind: R() < 0.5 ? 'oak' : 'cypress', colors: [C.pine, C.forest], trunk: C.cocoa, seed: `ft${i}` });
  for (const [fx, fy, fs] of [[620, 20, 0.8], [-680, 25, 0.6]] as const) {
    const sh: Pt[] = smooth([[fx - 100 * fs, fy], [fx - 90 * fs, fy - 180 * fs], [fx - 50 * fs, fy - 280 * fs], [fx, fy - 310 * fs], [fx + 50 * fs, fy - 280 * fs], [fx + 90 * fs, fy - 180 * fs], [fx + 100 * fs, fy]], false, 2);
    p.fill(sh, C.coral, { w: 10, angle: 80, p: 0.9, under: 0.8 });
    for (let i = 1; i < 8; i++) p.pen([[fx - (95 - i * 6) * fs, fy - i * 36 * fs], [fx + (95 - i * 6) * fs, fy - i * 36 * fs]], { ink: 'sepia', w: 1.4, p: 0.45, dots: false });
    p.outline(sh, { ink: 'light', w: 1.8, p: 0.7 });
    p.spot(fx, fy - 322 * fs, 10, C.marigold);
  }
  const outer = rect(-820, 20, 1640, 100);
  bricks(p, outer, C.clay, { bw: 70, bh: 30, tint: [C.terracotta, C.coral], seed: 'outer' });
  p.outline(outer, { ink: 'light', w: 1.8, p: 0.7 });

  // ---------------------------------------------------------------- the courtyard and the shrine
  p.layer('main');
  floor(p, 110, 820, C.sand, { kind: 'tiles', second: C.clay, vx: 0 });
  // the shrine: a tower over a sandstone front
  // a rekha shikhara: convex sides drawing in towards a ribbed amalaka and a finial
  const T0 = -440;
  const T1 = -770;
  const hw = (t: number) => 196 * (1 - 0.6 * Math.pow(t, 1.5));
  const side: Pt[] = [];
  for (let i = 0; i <= 12; i++) {
    const t = i / 12;
    side.push([hw(t), lerp(T0, T1, t)]);
  }
  const tower: Pt[] = [...side.map(([x, y]) => [-x, y] as Pt), ...[...side].reverse()];
  p.fill(tower, C.terracotta, { w: 12, angle: 80, p: 0.95 });
  p.clip(tower, () => {
    // the sunlit and shaded halves, so the tower reads as round
    p.fill([[0, T0], [0, T1 - 20], [-260, T1 - 20], [-260, T0]], shade(C.terracotta, -0.12), { w: 8, p: 0.6, passes: 1, angle: 85 });
    // stacked storeys (bhumi), each with a little rounded cornice
    for (let i = 1; i < 10; i++) {
      const t = i / 10;
      const y = lerp(T0, T1, t);
      const half = hw(t);
      p.pen([[-half, y], [half, y]], { ink: 'sepia', w: 1.6, p: 0.55, dots: false });
      if (i % 3 === 0) for (const sx of [-1, 1]) p.spot(sx * half * 0.55, y + 8, 7, C.marigold, 0.9);
    }
    // the central projecting band and its ribs
    for (const k of [-0.62, -0.25, 0.25, 0.62]) p.pen(side.map(([x, y]) => [x * k, y] as Pt), { ink: 'sepia', w: 1.6, p: 0.5, dots: false });
  });
  p.outline(tower, { ink: 'sepia', w: 2, p: 0.8 });
  const amalaka = ellipse(0, T1 - 12, 92, 22, 28);
  p.fill(amalaka, C.terracotta, { w: 5, p: 1, passes: 1 });
  for (let k = -4; k <= 4; k++) p.pen([[k * 18, T1 - 32], [k * 20, T1 + 8]], { ink: 'sepia', w: 1.4, p: 0.6, dots: false });
  p.outline(amalaka, { ink: 'sepia', w: 1.8, p: 0.8 });
  const kalasha = smooth([[-16, T1 - 32], [-22, T1 - 44], [0, T1 - 58], [22, T1 - 44], [16, T1 - 32]], true, 2);
  p.fill(kalasha, C.marigold, { w: 3, p: 1, passes: 1 });
  p.outline(kalasha, { ink: 'sepia', w: 1.4, p: 0.8 });
  const front: Pt[] = rect(-420, -420, 840, 540);
  bricks(p, front, C.terracotta, { bw: 96, bh: 46, tint: [C.brick, C.clay, C.coral], seed: 'india-wall' });
  p.outline(front, { w: 2, p: 0.8 });
  const cornice = rect(-450, -450, 900, 46);
  p.fill(cornice, C.brick, { w: 8, p: 1, passes: 1 });
  for (let i = 0; i < 16; i++) p.spot(-424 + i * 56, -427, 11, C.marigold);
  p.outline(cornice, { w: 2, p: 0.8 });
  // a horseshoe window motif (gavaksha) over the door
  const gav = smooth([[-70, DOOR.y0 - 30], [-80, DOOR.y0 - 120], [-40, DOOR.y0 - 170], [40, DOOR.y0 - 170], [80, DOOR.y0 - 120], [70, DOOR.y0 - 30]], false, 2);
  p.fill([...gav, [70, DOOR.y0 - 20] as Pt, [-70, DOOR.y0 - 20] as Pt], C.brick, { w: 6, p: 1, passes: 1 });
  p.outline(gav, { ink: 'sepia', w: 2, p: 0.8 });
  p.fill(circle(0, DOOR.y0 - 90, 26, 20), C.sand, { w: 4, p: 1, passes: 1 });
  // jali windows either side
  for (const jx of [-370, 250]) {
    const jali = rect(jx, -330, 120, 200);
    p.fill(jali, C.sand, { w: 6, p: 1 });
    p.clip(jali, () => {
      for (let gx = 0; gx < 4; gx++) for (let gy = 0; gy < 6; gy++) p.outline(circle(jx + 15 + gx * 32, -315 + gy * 34, 12, 12), { ink: 'sepia', w: 2, p: 0.7 });
    });
    p.outline(jali, { w: 2, p: 0.85 });
  }
  // the plinth and steps
  for (let k = 0; k < 3; k++) {
    const st = rect(-260 - k * 30, 120 + k * 22, 520 + k * 60, 22);
    p.fill(st, k % 2 ? C.stone : C.ash, { w: 6, p: 1, passes: 1, angle: 2 });
    p.outline(st, { w: 1.6, p: 0.7 });
  }
  p.layer('banyan', { rho: 0.97 });
  p.with({ wind: 0.35 }, () => banyan(p, -660, 140, 760));
  p.layer('main');

  // ---------------------------------------------------------------- the way in: the sanctum
  p.portal();
  p.layer('veil', { veil: true });
  p.bands(offset(DOORWAY, 8), [{ t: 0, color: C.night }, { t: 0.6, color: C.plum }, { t: 1, color: C.cocoa }], { axis: 90, w: 14, angle: 30, p: 1, cross: true });
  // a ring of lamps: śūnya, the empty circle
  p.with({ glow: 0.5 }, () => {
    p.light(P.x, P.y + 10, 220, C.marigold, 0.2);
    p.wax(ellipse(P.x, P.y + 10, 112, 136, 64).concat([[P.x + 112, P.y + 10]]), C.saffron, { w: 18, p: 0.55, hand: 0.4 });
  });
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * TAU;
    diya(p, P.x + Math.cos(a) * 112, P.y + 22 + Math.sin(a) * 136, 17, i % 3 === 0);
  }

  // the carved frame, with garlands that sway across the door
  p.layer('rim');
  for (const sx of [-1, 1]) {
    const x = sx < 0 ? DOOR.x0 : DOOR.x1;
    for (let band = 0; band < 3; band++) {
      const bx = x + sx * (6 + band * 16);
      p.wax([[bx, DOOR.y1], [bx, DOOR.y0 - 10 - band * 16]], [C.sand, C.clay, C.wheat][band], { w: 15, p: 1, hand: 0.2 });
      for (let y = DOOR.y0 + 10; y < DOOR.y1; y += 34) p.dot(bx, y + band * 11, 3, 'sepia', 0.7);
    }
    // a river goddess at the foot of each jamb, as on early shrine doors
    p.fill(ellipse(x + sx * 24, DOOR.y1 - 50, 18, 40, 14), C.ochre, { w: 4, p: 1, passes: 1 });
    p.fill(circle(x + sx * 24, DOOR.y1 - 100, 12, 12), C.ochre, { w: 3, p: 1, passes: 1 });
  }
  for (let band = 0; band < 3; band++) {
    const y = DOOR.y0 - 6 - band * 16;
    p.wax([[DOOR.x0 - 6 - band * 16, y], [DOOR.x1 + 6 + band * 16, y]], [C.sand, C.clay, C.wheat][band], { w: 15, p: 1, hand: 0.2 });
  }
  p.pen([...DOORWAY, DOORWAY[0]], { ink: 'sepia', w: 2.4, p: 0.85, dots: false });
  p.with({ wind: 0.8 }, () => {
    garland(p, [DOOR.x0 + 6, DOOR.y0 + 4], [P.x, DOOR.y0 + 4], 30);
    garland(p, [P.x, DOOR.y0 + 4], [DOOR.x1 - 6, DOOR.y0 + 4], 30);
    for (const gx of [DOOR.x0 + 8, P.x, DOOR.x1 - 8]) for (let k = 0; k < 4; k++) p.spot(gx, DOOR.y0 + 12 + k * 15, 8, k % 2 ? C.marigold : C.vermilion);
  });

  // ---------------------------------------------------------------- Brahmagupta and his students
  p.layer('near', { rho: 1.2 });
  const board = rect(-250, 270, 340, 160);
  const boardFrame = rect(-265, 255, 370, 190);
  p.fill(boardFrame, C.umber, { w: 6, p: 1, passes: 1 });
  p.fill(board, C.wheat, { w: 10, p: 0.9, angle: 20, cross: true });
  p.text('a + 0 = a', -80, 300, { size: 32, ink: 'sepia' });
  p.text('a − 0 = a', -80, 340, { size: 32, ink: 'sepia' });
  p.text('a · 0 = 0', -80, 380, { size: 32, ink: 'sepia' });
  p.text('0 ÷ 0 = 0 ?', -80, 420, { size: 30, ink: 'red' });
  p.outline(boardFrame, { w: 2, p: 0.85 });
  const rug: Pt[] = [[-470, 430], [-230, 425], [-210, 505], [-500, 510]];
  p.fill(rug, C.vermilion, { w: 8, p: 1 });
  p.outline(rug, { w: 2, p: 0.8 });
  p.glaze(ellipse(-375, 492, 110, 20, 22), C.cocoa, 0.22);
  p.layer('brahmagupta', {
    rho: 1.2,
    sprite: {
      src: '/assets/sprites/india_brahmagupta_10.jpg',
      cols: 5,
      rows: 2,
      anchor: [-375, 495],
      height: 335,
      frames: [
        { index: 0, dur: 0.6 },
        { index: 1, dur: 0.68 },
        { index: 2, dur: 0.72 },
        { index: 3, dur: 0.82 },
        { index: 4, dur: 0.64 },
        { index: 5, dur: 0.6 },
        { index: 7, dur: 0.62 },
        { index: 8, dur: 0.68 },
        { index: 9, dur: 0.6 },
      ],
      pokeFrame: { index: 3 },
    },
    anim: { pivot: [-375, 495], rot: [0.008, 4.7, 0.2], group: 'brahmagupta' },
  });
  p.hot('brahmagupta', rect(-510, 150, 275, 355));
  p.layer('near');
  // student with a palm-leaf manuscript: debts and fortunes
  person(p, {
    x: 370,
    y: 500,
    h: 400,
    facing: -1,
    skin: C.skin3,
    outfit: 'dress',
    color: C.teal,
    trim: C.marigold,
    hair: 'braid',
    hairColor: C.charcoal,
    necklace: C.marigold,
    hands: { l: [220, 270], r: [320, 265] },
    seed: 'student',
  });
  const leaf: Pt[] = [[160, 255], [350, 245], [355, 275], [162, 288]];
  p.fill(leaf, C.wheat, { w: 5, p: 1, passes: 1 });
  p.outline(leaf, { ink: 'sepia', w: 1.6, p: 0.8 });
  p.text('−3 + 5 = 2', 256, 266, { size: 24, ink: 'sepia', rot: -0.04 });
  person(p, {
    x: 600,
    y: 510,
    h: 300,
    child: true,
    facing: -1,
    skin: C.skin4,
    outfit: 'tunic',
    color: C.lime,
    hair: 'short',
    hairColor: C.charcoal,
    mouth: 'open',
    hands: { l: [520, 300], r: [630, 360] },
    arm: { layer: 'kid-arm', rot: [0.15, 1, 0.2] },
    seed: 'kid',
  });
  p.layer('peacock', { rho: 1.2, anim: { pivot: [-640, 420], rot: [0.03, 3.6, 0] } });
  peacock(p, -660, 430, 170);

  // ---------------------------------------------------------------- foreground
  butterfly(p, 'butterfly', 520, 230, 22, { rho: 1.3, color: C.tangerine, range: [140, 90] });
  butterfly(p, 'butterfly2', -470, 120, 17, { rho: 1.25, color: C.rose, spot: C.violet, range: [110, 70] });
  p.layer('fore', { rho: 1.45 });
  p.fill(ellipse(0, 670, 230, 110, 40), C.terracotta, { w: 12, p: 0.95, angle: 10 });
  kolam(p, 0, 670, 300);
  for (let i = 0; i < 6; i++) diya(p, -640 + i * 256, 600 + (i % 2) * 30, 32);
  flowers(p, { x0: -820, x1: 820, y0: 720, y1: 820 }, 40, [C.marigold, C.saffron, C.coral], 'marigolds');
  void shade;
  void blob;
  void spline;
  void R;

  // the snail and the five notches that turn up in every drawing
  snail(p, 130, 165, 15, { f: 1 });
  tally(p, 330, 60, 24, { ink: 'dark' });
}

export const india: SceneDef = {
  id: ID,
  hole: DOORWAY,
  draw,
  paper: '#f4e4c4',
  atmos: { haze: '#ebdcb8', light: [-0.65, -0.76], grade: { tint: '#d6974c', amount: 0.07, sat: 0.9 } },
};
