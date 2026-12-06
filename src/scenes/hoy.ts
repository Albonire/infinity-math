import { Pt, circle, rect, spline } from '../engine/geom';
import { C, shade } from '../engine/palette';
import { Painter } from '../engine/painter';
import { lerp, rng } from '../engine/rng';
import { table } from '../kit/build';
import { birds, cloud, sky, stars } from '../kit/nature';
import { cat, person } from '../kit/people';
import { blackboard, fairyLights, laptop, potPlant } from '../kit/props';
import { SceneDef, portalOf, portalShape } from './types';

const ID = 'hoy';

function skyline(p: Painter, y: number): void {
  const R = rng('skyline');
  let x = -820;
  while (x < 820) {
    const w = 60 + R() * 110;
    const h = 120 + R() * 320;
    const b = rect(x, y - h, w, h + 200);
    p.fill(b, R.pick([C.indigo, C.night, C.dusk, C.plum]), { w: 10, angle: 88, p: 0.95, passes: 1 });
    for (let wy = y - h + 18; wy < y; wy += 26) {
      for (let wx = x + 10; wx < x + w - 14; wx += 22) {
        if (R() < 0.42) p.glaze(rect(wx, wy, 11, 13), R() < 0.7 ? C.butter : C.aqua, 0.9);
      }
    }
    p.outline(b, { ink: 'light', w: 1.4, p: 0.6 });
    if (R() < 0.2) {
      p.wax([[x + w / 2, y - h], [x + w / 2, y - h - 60]], C.slate, { w: 4, p: 1, hand: 0 });
      p.spot(x + w / 2, y - h - 62, 5, C.red);
    }
    x += w + 6;
  }
}

function telescope(p: Painter, x: number, y: number, aim: Pt): void {
  for (const dx of [-70, 0, 70]) p.wax([[x, y - 160], [x + dx, y]], C.charcoal, { w: 8, p: 1, hand: 0 });
  const dx = aim[0] - x;
  const dy = aim[1] - (y - 170);
  const len = Math.hypot(dx, dy);
  const ux = dx / len;
  const uy = dy / len;
  const back: Pt = [x - ux * 90, y - 170 - uy * 90];
  const front: Pt = [x + ux * 170, y - 170 + uy * 170];
  p.wax([back, front], C.ivory, { w: 40, p: 1, hand: 0 });
  p.wax([[front[0] - ux * 10, front[1] - uy * 10], [front[0] + ux * 20, front[1] + uy * 20]], C.cerulean, { w: 50, p: 1, hand: 0 });
  p.pen([back, front], { w: 1.4, p: 0.5, dots: false });
}

function draw(p: Painter): void {
  const P = portalOf(ID);
  const R = rng(ID);

  sky(p, [
    { t: 0, color: C.midnight },
    { t: 0.3, color: C.night },
    { t: 0.55, color: C.indigo },
    { t: 0.75, color: C.dusk },
    { t: 0.85, color: C.lilac },
  ], 100);
  p.rings(P.x, P.y, [
    { r: P.r + 4, color: C.ivory },
    { r: P.r + 50, color: C.mist },
    { r: P.r + 130, color: C.lilac },
    { r: P.r + 230, color: C.dusk },
    { r: P.r + 320, color: C.indigo },
  ], { w: 22, p: 0.85, len: 150 });
  stars(p, { x0: -800, y0: -800, x1: 800, y1: -200 }, 80, 'hoy-stars');
  cloud(p, -540, -330, 240, 50, { under: C.dusk, body: C.lilac });
  birds(p, 420, -440, 3, 120);

  skyline(p, 80);

  // rooftop terrace
  const roof = rect(-820, 130, 1640, 690);
  p.fill(roof, C.terracotta, { w: 20, angle: 4, p: 0.95, len: 160 });
  p.clip(roof, () => {
    for (let y = 150; y < 820; y += 48) p.pen([[-820, y], [820, y]], { ink: 'sepia', w: 1.3, p: 0.35, dots: false });
  });
  const parapet = rect(-820, 90, 1640, 50);
  p.fill(parapet, C.stone, { w: 10, p: 1, passes: 1 });
  p.outline(parapet, { w: 2, p: 0.8 });

  // string lights
  const line1 = spline([[-820, -520], [-400, -430], [0, -500], [400, -420], [820, -520]], 8);
  fairyLights(p, line1, [C.butter, C.coral, C.aqua, C.lime]);

  // the whiteboard: the story comes back to Ishango
  blackboard(p, -560, -60, 380, 250, [], { color: C.ivory, frame: C.slate });
  // whiteboard text should be ink, not chalk: redraw over it
  p.text('11  13  17  19 ...', -560, -140, { size: 40, ink: 'blue' });
  p.text('¿infinitos?', -560, -80, { size: 40, ink: 'red' });
  p.text('Euclides: sí', -560, -20, { size: 40, ink: 'blue' });
  for (const dx of [-140, 140]) p.wax([[-560 + dx, 75], [-560 + dx * 1.2, 300]], C.slate, { w: 8, p: 1, hand: 0 });

  // telescope pointing at the moon, and the young astronomer
  telescope(p, -170, 420, [P.x, P.y]);
  person(p, {
    x: -300,
    y: 470,
    h: 360,
    child: true,
    facing: 1,
    skin: C.skin3,
    outfit: 'shirt',
    color: C.marigold,
    second: C.indigo,
    hat: 'headscarf',
    hatColor: C.teal,
    hands: { l: [-230, 260], r: [-200, 240] },
    seed: 'astro',
  });

  // laptop with a Lean proof
  table(p, 330, 470, 460, 180, C.ivory);
  laptop(p, 320, 290, 380, ['theorem infinitos_primos (n : ℕ) :', '    ∃ p, n ≤ p ∧ p.Prime :=', '  Nat.exists_infinite_primes n', '-- ✓ sin errores']);
  const mug = rect(520, 250, 40, 40);
  p.fill(mug, C.red, { w: 4, p: 1, passes: 1 });
  p.outline(mug, { w: 1.6, p: 0.8 });
  person(p, {
    x: 610,
    y: 480,
    h: 440,
    pose: 'sit',
    seat: 350,
    facing: -1,
    skin: C.skin2,
    outfit: 'shirt',
    color: C.cerulean,
    second: C.charcoal,
    hair: 'long',
    hairColor: C.cocoa,
    glasses: true,
    hands: { l: [400, 300], r: [470, 305] },
    seed: 'coder',
  });
  person(p, {
    x: 40,
    y: 480,
    h: 450,
    facing: 1,
    skin: C.skin5,
    outfit: 'shirt',
    color: C.forest,
    second: C.indigo,
    hair: 'curly',
    hairColor: C.charcoal,
    mouth: 'open',
    hands: { l: [-10, 300], r: [200, 220] },
    seed: 'friend',
  });
  potPlant(p, -740, 470, 120, C.leaf);
  potPlant(p, 760, 470, 110, C.moss);
  cat(p, -60, 560, 70, C.charcoal, 1);
  void lerp;
  void shade;
  void R;

  // portal: the full moon. The journey starts over at Ishango.
  p.hole(portalShape(ID));
  p.wax(circle(P.x, P.y, P.r + 6, 64).concat([[P.x + P.r + 6, P.y]]), C.ivory, { w: 12, p: 1, hand: 0.3 });
  p.outline(circle(P.x, P.y, P.r + 1, 64), { w: 2.6, p: 0.85 });
}

export const hoy: SceneDef = { id: ID, draw };
