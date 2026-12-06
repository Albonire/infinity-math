import { Pt, blob, circle, ellipse, rect, spline } from '../engine/geom';
import { C, shade } from '../engine/palette';
import { Painter } from '../engine/painter';
import { TAU, rng } from '../engine/rng';
import { bricks } from '../kit/build';
import { birds, cloud, grassTufts, land, palm, pebbles, reeds, sky, water } from '../kit/nature';
import { person } from '../kit/people';
import { clayTablet, ybc7289 } from '../kit/props';
import { SceneDef, portalOf, portalShape } from './types';

const ID = 'babilonia';

function ziggurat(p: Painter, x: number, y: number, w: number, h: number): void {
  const tiers = 4;
  for (let i = 0; i < tiers; i++) {
    const tw = w * (1 - i * 0.22);
    const th = h / tiers;
    const ty = y - i * th;
    const block: Pt[] = [[x - tw / 2, ty], [x - tw / 2 + th * 0.25, ty - th], [x + tw / 2 - th * 0.25, ty - th], [x + tw / 2, ty]];
    p.fill(block, shade(C.sand, -0.05 * i), { w: 10, angle: 80, p: 0.95 });
    p.fill([[x + tw * 0.15, ty], [x + tw * 0.15, ty - th], block[2], block[3]], shade(C.clay, 0.1), { w: 8, p: 0.6, passes: 1, under: 0.3 });
    p.outline(block, { w: 1.8, p: 0.7, ink: 'light' });
    for (let k = 1; k < 4; k++) p.pen([[block[0][0] + 6, ty - (th * k) / 4], [block[3][0] - 6, ty - (th * k) / 4]], { ink: 'sepia', w: 1.2, p: 0.35, dots: false });
  }
  // the long stair
  const st: Pt[] = [[x - w * 0.06, y], [x - w * 0.03, y - h * 0.8], [x + w * 0.03, y - h * 0.8], [x + w * 0.06, y]];
  p.fill(st, C.clay, { w: 6, angle: 0, p: 1, passes: 1 });
  for (let k = 0; k < 14; k++) p.pen([[x - w * 0.055 + k * 0.002 * w, y - (k * h * 0.8) / 14], [x + w * 0.055 - k * 0.002 * w, y - (k * h * 0.8) / 14]], { ink: 'sepia', w: 1.2, p: 0.5, dots: false });
  const shrine = rect(x - w * 0.08, y - h - h * 0.18, w * 0.16, h * 0.18);
  p.fill(shrine, C.lapis, { w: 6, p: 1, passes: 1 });
  p.outline(shrine, { w: 1.8, p: 0.8 });
}

function reedBoat(p: Painter, x: number, y: number, s: number): void {
  const hull = spline([[x - s, y - s * 0.3], [x - s * 0.6, y], [x + s * 0.6, y], [x + s, y - s * 0.3]], 6);
  const shape = hull.concat([[x + s * 0.6, y - s * 0.12], [x - s * 0.6, y - s * 0.12]]);
  person(p, { x: x + s * 0.1, y: y - s * 0.08, h: s * 0.95, facing: -1, skin: C.skin3, outfit: 'tunic', color: C.ivory, hair: 'short', hairColor: C.cocoa, beard: 'full', hands: { l: [x - s * 0.25, y - s * 0.6], r: [x - s * 0.05, y - s * 0.75] }, seed: 'boat' });
  p.pen([[x - s * 0.1, y - s * 1.0], [x - s * 0.55, y + s * 0.3]], { ink: 'sepia', w: 3, p: 0.9 });
  p.fill(shape, C.wheat, { w: 6, p: 1, angle: 5 });
  for (let i = 0; i < 6; i++) p.pen([[x - s * 0.8 + i * s * 0.32, y - s * 0.22], [x - s * 0.75 + i * s * 0.32, y - s * 0.02]], { ink: 'sepia', w: 1.5, p: 0.6, dots: false });
  p.outline(shape, { w: 2, p: 0.85 });
}

function draw(p: Painter): void {
  const P = portalOf(ID);
  const R = rng(ID);

  sky(p, [
    { t: 0, color: C.cerulean },
    { t: 0.3, color: C.sky },
    { t: 0.5, color: C.mist },
    { t: 0.62, color: C.butter },
    { t: 0.7, color: C.peach },
  ], 140);
  p.rings(-560, -560, [
    { r: 60, color: C.butter },
    { r: 90, color: C.butter },
    { r: 160, color: C.butter },
    { r: 240, color: C.lemon },
    { r: 300, color: C.mist },
  ], { w: 18, p: 0.85, len: 100 });
  p.fill(circle(-560, -560, 60, 40), C.lemon, { w: 10, p: 1 });
  p.outline(circle(-560, -560, 60, 40), { ink: 'red', w: 2, p: 0.5 });
  cloud(p, 380, -520, 280, 80, { under: C.peach });
  cloud(p, -120, -620, 220, 60, { under: C.blush });
  cloud(p, 640, -330, 180, 50, { under: C.peach });
  birds(p, -260, -420, 6, 200);

  // the Euphrates and the far bank
  const farBank = spline([[-820, 40], [-400, 30], [0, 45], [400, 28], [820, 40]], 6);
  land(p, farBank, [{ t: 0, color: C.olive }, { t: 1, color: C.moss }], { bottom: 130, w: 14, p: 0.85, ink: 'light' });
  ziggurat(p, -470, 40, 440, 300);
  for (let i = 0; i < 9; i++) palm(p, -780 + i * 70 + R() * 30, 60 + R() * 10, 90 + R() * 50, (R() - 0.5) * 0.3, `fp${i}`);
  for (let i = 0; i < 6; i++) palm(p, 380 + i * 80 + R() * 20, 55 + R() * 10, 100 + R() * 40, (R() - 0.5) * 0.3, `fq${i}`);
  water(p, rect(-820, 100, 1640, 70), [{ t: 0, color: C.aqua }, { t: 1, color: C.teal }], { region: { x0: -800, x1: 800, y0: 105, y1: 165 }, ripples: 26, seed: 'euphrates' });
  reedBoat(p, 560, 150, 110);

  // courtyard of the tablet house: mud-brick walls with a gate
  const wallL: Pt[] = [[-820, 160], [-820, -40], [-560, -40], [-560, 160]];
  const wallR: Pt[] = [[560, 160], [560, -40], [820, -40], [820, 160]];
  bricks(p, wallL, C.sand, { bw: 54, bh: 24, tint: [C.clay, C.wheat], seed: 'wl' });
  bricks(p, wallR, C.sand, { bw: 54, bh: 24, tint: [C.clay, C.wheat], seed: 'wr' });
  for (const wall of [wallL, wallR]) {
    p.outline(wall, { w: 2, p: 0.8 });
    const x0 = Math.min(...wall.map((q) => q[0]));
    for (let k = 0; k < 6; k++) {
      const cren = rect(x0 + 10 + k * 46, -64, 28, 26);
      p.fill(cren, C.sand, { w: 5, p: 1, passes: 1 });
      p.outline(cren, { w: 1.6, p: 0.7 });
    }
  }
  // glazed lion frieze on the left wall
  for (let k = 0; k < 3; k++) {
    const fx = -790 + k * 80;
    p.fill(rect(fx, 40, 70, 40), C.lapis, { w: 6, p: 1, passes: 1 });
    p.fill(ellipse(fx + 35, 60, 24, 12, 16), C.marigold, { w: 4, p: 1, passes: 1 });
  }

  // courtyard floor
  const court = spline([[-820, 160], [-300, 168], [300, 162], [820, 160]], 6);
  land(p, court, [{ t: 0, color: C.wheat }, { t: 0.5, color: C.sand }, { t: 1, color: C.clay }], { w: 22, angle: 6, p: 0.95, len: 180 });
  pebbles(p, { x0: -800, x1: 800, y0: 200, y1: 760 }, 50, [C.clay, C.ochre, C.stone], 'bab-peb');

  // tablets drying on a reed mat
  const mat: Pt[] = [[-800, 470], [-430, 462], [-400, 600], [-820, 610]];
  p.fill(mat, C.wheat, { w: 10, angle: 0, p: 1 });
  p.hatch(mat, { angle: 90, gap: 9, ink: 'sepia', p: 0.4 });
  p.outline(mat, { w: 2, p: 0.8 });
  for (let i = 0; i < 6; i++) clayTablet(p, -740 + (i % 3) * 120 + R() * 14, 500 + Math.floor(i / 3) * 60, 80, 46, (R() - 0.5) * 0.2);

  // water jar
  const jar = spline([[560, 470], [530, 390], [550, 330], [620, 320], [650, 350], [660, 410], [630, 470]], 5);
  p.fill(jar, C.terracotta, { w: 8, p: 1, angle: 70 });
  p.outline(jar, { w: 2, p: 0.85 });
  p.pen([[550, 370], [650, 370]], { ink: 'sepia', w: 2, p: 0.6, dots: false });

  // the teaching tablet on its stand: the way through
  for (const s of [-1, 1]) p.wax([[P.x + s * 70, P.y + P.r], [P.x + s * 150, 360]], C.bark, { w: 13, p: 1 });
  p.wax([[P.x, P.y + P.r], [P.x + 10, 340]], C.bark, { w: 13, p: 1 });

  // teacher
  person(p, {
    x: -340,
    y: 450,
    h: 450,
    facing: 1,
    skin: C.skin3,
    outfit: 'robe',
    color: C.ivory,
    trim: C.lapis,
    belt: C.red,
    hair: 'long',
    hairColor: C.cocoa,
    beard: 'full',
    hat: 'band',
    hatColor: C.lapis,
    hands: { l: [-450, 240], r: [-150, 30] },
    seed: 'teacher',
  });
  p.wax([[-150, 30], [-110, -20]], C.wheat, { w: 7, p: 1, hand: 0 });
  clayTablet(p, -460, 230, 80, 108, 0.1, C.sand);

  // apprentice with a small round tablet (YBC 7289)
  const bench = rect(320, 340, 190, 34);
  p.fill(bench, C.umber, { w: 6, p: 1, passes: 1 });
  p.outline(bench, { w: 1.8, p: 0.8 });
  person(p, {
    x: 400,
    y: 460,
    h: 400,
    pose: 'sit',
    seat: 340,
    facing: -1,
    skin: C.skin2,
    outfit: 'robe',
    color: C.coral,
    trim: C.marigold,
    hair: 'braid',
    hairColor: C.cocoa,
    hands: { l: [250, 250], r: [330, 265] },
    seed: 'girl',
  });
  ybc7289(p, 275, 250, 85);

  // boy shaping a new tablet
  person(p, {
    x: 120,
    y: 470,
    h: 290,
    child: true,
    pose: 'sit',
    seat: 420,
    facing: 1,
    skin: C.skin3,
    outfit: 'tunic',
    color: C.olive,
    hair: 'crop',
    hairColor: C.cocoa,
    hands: { l: [190, 380], r: [240, 385] },
    seed: 'boy',
  });
  clayTablet(p, 225, 400, 90, 50, 0.05, C.clay);
  const lump = blob(305, 450, 40, 22, R, 0.15);
  p.fill(lump, C.clay, { w: 5, p: 1 });
  p.outline(lump, { w: 1.6, p: 0.7, ink: 'sepia' });

  grassTufts(p, { x0: -800, x1: 800, y0: 600, y1: 820 }, 40, [C.olive, C.moss], 'bab-grass', 24);
  reeds(p, 770, 820, 420, 12, { seed: 'bab-fg' });
  palm(p, 690, 470, 620, -0.12, 'bigpalm');

  // portal: the face of the big round tablet
  p.hole(portalShape(ID));
  const rim = circle(P.x, P.y, P.r + 30, 64);
  const ring: Pt[] = [...rim, rim[0], ...circle(P.x, P.y, P.r, 64).reverse(), circle(P.x, P.y, P.r, 64)[63]];
  p.fill(ring, C.sand, { w: 10, p: 1, angle: 30 });
  p.fill(circle(P.x + 14, P.y + 14, P.r + 26, 64).concat(circle(P.x, P.y, P.r + 4, 64).reverse()), C.clay, { w: 8, p: 0.5, passes: 1, under: 0 });
  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * TAU;
    const rr = P.r + 15;
    p.glaze(
      [
        [P.x + Math.cos(a) * (rr - 6), P.y + Math.sin(a) * (rr - 6)],
        [P.x + Math.cos(a + 0.04) * (rr + 6), P.y + Math.sin(a + 0.04) * (rr + 6)],
        [P.x + Math.cos(a - 0.04) * (rr + 6), P.y + Math.sin(a - 0.04) * (rr + 6)],
      ],
      C.cocoa,
      0.6
    );
  }
  p.outline(rim, { ink: 'sepia', w: 2.6, p: 0.9 });
  p.outline(circle(P.x, P.y, P.r, 64), { ink: 'sepia', w: 2.2, p: 0.9 });
  p.text('√2 ≈ 1;24,51,10', 275, 135, { size: 30, ink: 'blue', rot: -0.05 });
  p.text('base 60', -460, 150, { size: 30, ink: 'blue', rot: -0.08 });
}

export const babilonia: SceneDef = { id: ID, draw };
