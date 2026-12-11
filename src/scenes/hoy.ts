import { Pt, blob, circle, ellipse, rect, spline } from '../engine/geom';
import { C, shade } from '../engine/palette';
import { Painter } from '../engine/painter';
import { TAU, rng } from '../engine/rng';
import { groundShadow, mug, stool, table } from '../kit/build';
import { cloud, sky, stars } from '../kit/nature';
import { cat } from '../kit/people';
import { blackboard, fairyLights, laptop, potPlant } from '../kit/props';
import { fireflies, steam } from '../kit/life';
import { SceneDef, clearRadius, portalOf } from './types';
import { offset } from './shapes';
import { snail, tally } from '../kit/motif';

const ID = 'hoy';
const P = portalOf(ID);
const MOON_R = Math.ceil(clearRadius(P.k)) + 12;
/** The full moon. Behind it, the journey starts over at Ishango. */
const MOON: Pt[] = circle(P.x, P.y, MOON_R, 96);
const ROOF = 160;

function skyline(p: Painter, base: number): void {
  const R = rng('skyline');
  let x = -840;
  while (x < 840) {
    const w = 60 + R() * 110;
    const h = 120 + R() * 300;
    const b = rect(x, base - h, w, h + 200);
    p.fill(b, R.pick([C.indigo, C.night, C.dusk, C.plum]), { w: 10, angle: 88, p: 0.95, passes: 1 });
    for (let wy = base - h + 18; wy < base; wy += 26) {
      for (let wx = x + 10; wx < x + w - 14; wx += 22) {
        if (R() < 0.42) p.glaze(rect(wx, wy, 11, 13), R() < 0.7 ? C.butter : C.aqua, 0.9);
      }
    }
    p.outline(b, { ink: 'light', w: 1.4, p: 0.6 });
    // what stands on the roofs: water tanks on legs, a setback, the boxes of the machines
    const roll = R();
    if (roll < 0.3 && w > 70) {
      const tx = x + 14 + R() * (w - 50);
      for (const lx of [tx + 4, tx + 26]) p.pen([[lx, base - h], [lx, base - h - 18]], { ink: C.night, w: 2.4, p: 1, dots: false, wobble: 0 });
      const tank: Pt[] = [[tx, base - h - 18], [tx + 30, base - h - 18], [tx + 30, base - h - 50], [tx + 15, base - h - 62], [tx, base - h - 50]];
      p.fill(tank, C.dusk, { w: 3, p: 1, passes: 1 });
      p.outline(tank, { ink: 'light', w: 1.2, p: 0.6 });
    } else if (roll < 0.55 && w > 90) {
      const sb = rect(x + w * 0.25, base - h - 50, w * 0.5, 52);
      p.fill(sb, shade(C.indigo, -0.1), { w: 4, p: 0.95, passes: 1 });
      for (let wx = x + w * 0.25 + 8; wx < x + w * 0.75 - 10; wx += 20) if (R() < 0.5) p.glaze(rect(wx, base - h - 38, 10, 12), C.butter, 0.85);
      p.outline(sb, { ink: 'light', w: 1.2, p: 0.6 });
    } else if (roll < 0.8) {
      for (let k = 0; k < 2; k++) {
        const bx = rect(x + 10 + k * (w * 0.45), base - h - 14, 24, 14);
        p.fill(bx, C.dusk, { w: 3, p: 1, passes: 1 });
        p.outline(bx, { ink: 'light', w: 1, p: 0.5 });
      }
    }
    if (R() < 0.2) {
      p.wax([[x + w / 2, base - h], [x + w / 2, base - h - 60]], C.slate, { w: 4, p: 1, hand: 0 });
      p.with({ glow: 1 }, () => p.spot(x + w / 2, base - h - 62, 5, C.red));
    }
    x += w + 6;
  }
}

function telescope(p: Painter, x: number, y: number, aim: Pt): Pt {
  const top = y - 320;
  p.glaze(ellipse(x, y + 4, 96, 16, 20), C.indigo, 0.22);
  for (const dx of [-80, 0, 80]) p.wax([[x, top + 10], [x + dx, y]], C.charcoal, { w: 8, p: 1, hand: 0 });
  const dx = aim[0] - x;
  const dy = aim[1] - top;
  const len = Math.hypot(dx, dy);
  const ux = dx / len;
  const uy = dy / len;
  const back: Pt = [x - ux * 60, top - uy * 60];
  const front: Pt = [x + ux * 170, top + uy * 170];
  p.wax([back, front], C.ivory, { w: 40, p: 1, hand: 0 });
  p.wax([[front[0] - ux * 10, front[1] - uy * 10], [front[0] + ux * 20, front[1] + uy * 20]], C.cerulean, { w: 50, p: 1, hand: 0 });
  p.pen([back, front], { w: 1.4, p: 0.5, dots: false });
  p.wax([[back[0] + ux * 30, back[1] + uy * 30], [back[0] + ux * 30 - uy * 26, back[1] + uy * 30 + ux * 26]], C.charcoal, { w: 12, p: 1, hand: 0 });
  return back;
}

function draw(p: Painter): void {
  const R = rng(ID);

  // ---------------------------------------------------------------- the night sky and the city
  p.layer('sky', { rho: 0.55 });
  sky(p, [
    { t: 0, color: C.midnight },
    { t: 0.3, color: C.night },
    { t: 0.55, color: C.indigo },
    { t: 0.75, color: C.dusk },
    { t: 0.85, color: C.lilac },
  ], 300);
  stars(p, { x0: -820, y0: -820, x1: 820, y1: -150 }, 110, 'hoy-stars');
  p.layer('clouds', { rho: 0.6, anim: { pivot: [0, -420], move: [120, 0, 46, 0] } });
  cloud(p, -540, -360, 240, 50, { under: C.dusk, body: C.lilac, seed: 'hoy-c1' });
  cloud(p, 560, -600, 200, 40, { under: C.dusk, body: C.lilac, seed: 'hoy-c2' });
  p.layer('plane', { rho: 0.62, anim: { pivot: [0, -660], move: [700, 0, 60, 0] } });
  p.wax([[-30, -660], [30, -664]], C.ash, { w: 6, p: 1, hand: 0 });
  p.with({ glow: 1 }, () => {
    p.spot(-34, -660, 4, C.red);
    p.spot(34, -664, 4, C.lime);
  });
  p.layer('city', { rho: 0.78 });
  skyline(p, ROOF);

  // the moon's glow over everything: silky multi-layer atmospheric moonbeams
  p.layer('halo');
  p.light(P.x, P.y, MOON_R * 3.1, C.lilac, 0.2);
  p.light(P.x, P.y, MOON_R * 2.1, C.mist, 0.26);
  p.light(P.x, P.y, MOON_R * 1.4, C.ivory, 0.34);

  // ---------------------------------------------------------------- the roof terrace
  p.layer('main');
  const roof = rect(-840, ROOF, 1680, 820 - ROOF);
  p.fill(roof, C.terracotta, { w: 20, angle: 4, p: 0.95, len: 160 });
  p.clip(roof, () => {
    for (let y = ROOF + 20; y < 820; y += 48) p.pen([[-840, y], [840, y]], { ink: 'sepia', w: 1.3, p: 0.35, dots: false });
    for (let x = -800; x < 840; x += 96) p.pen([[x, ROOF], [x * 1.6, 820]], { ink: 'sepia', w: 1.1, p: 0.25, dots: false });
  });
  const parapet = rect(-840, ROOF - 50, 1680, 54);
  p.fill(parapet, C.stone, { w: 10, p: 1, passes: 1 });
  p.outline(parapet, { w: 2, p: 0.8 });
  // posts for the lights
  for (const x of [-780, 780]) {
    p.wax([[x, ROOF - 40], [x, -560]], C.charcoal, { w: 10, p: 1, hand: 0 });
    p.spot(x, -560, 8, C.charcoal);
  }
  // the whiteboard: the story comes back to Ishango and Euclid
  p.glaze(ellipse(-560, 332, 200, 16, 20), C.indigo, 0.2);
  for (const dx of [-140, 140]) p.wax([[-560 + dx, 85], [-560 + dx * 1.2, 330]], C.slate, { w: 8, p: 1, hand: 0 });
  p.wax([[-715, 250], [-405, 250]], shade(C.slate, -0.15), { w: 6, p: 0.9, hand: 0.1 });
  blackboard(p, -560, -40, 380, 250, [], { color: C.ivory, frame: C.slate });
  // Marker tray with blue and red markers
  const tray = rect(-700, 92, 280, 12);
  p.fill(tray, C.ash, { w: 4, p: 1, passes: 1 });
  p.outline(tray, { w: 1.4, p: 0.75 });
  p.wax([[-660, 88], [-610, 88]], C.cobalt, { w: 7, p: 1, hand: 0.1 });
  p.wax([[-590, 88], [-545, 88]], C.red, { w: 7, p: 1, hand: 0.1 });
  p.text('11  13  17  19 ...', -560, -120, { size: 40, ink: 'blue' });
  p.text('¿infinitos?', -560, -60, { size: 40, ink: 'red' });
  p.text('Euclides: sí', -560, 0, { size: 40, ink: 'blue' });
  p.pen(ellipse(-560, -60, 110, 30, 30), { ink: 'red', w: 2, p: 0.7, dots: false, closed: true });

  // string lights, swaying
  p.layer('lights', { anim: { pivot: [0, -560], rot: [0.012, 4, 0] } });
  p.with({ glow: 1 }, () => {
    fairyLights(p, spline([[-780, -560], [-400, -450], [0, -520], [400, -440], [780, -560]], 9), [C.butter, C.coral, C.aqua, C.lime]);
  });

  // ---------------------------------------------------------------- the way in: the moon
  p.portal();
  p.layer('veil', { veil: true });
  const face = offset(MOON, 8);
  p.fill(face, '#f3ecd6', { w: 14, angle: 30, p: 0.96, under: 0.78 });
  p.clip(face, () => {
    // Organic hand-scumbled crayon lunar maria (never geometric ovals)
    const maria: Array<[number, number, number, number]> = [[-0.35, -0.28, 0.34, 0.24], [0.12, -0.34, 0.28, 0.2], [0.24, 0.06, 0.32, 0.25], [-0.22, 0.26, 0.26, 0.16], [0.44, 0.42, 0.16, 0.13]];
    for (const [u, v, a, b] of maria) {
      const sea = blob(P.x + u * MOON_R, P.y + v * MOON_R, a * MOON_R, b * MOON_R, R, 0.24, 22);
      p.fill(sea, C.ash, { w: 9, p: 0.52, passes: 1, under: 0.22, angle: 25 + R() * 40 });
    }
    for (let i = 0; i < 9; i++) {
      const a = R() * TAU;
      const d = R() * MOON_R * 0.72;
      const r = MOON_R * (0.04 + R() * 0.055);
      p.pen(blob(P.x + Math.cos(a) * d, P.y + Math.sin(a) * d, r, r * 0.88, R, 0.14, 14), { ink: 'sepia', w: 1.3, p: 0.38, dots: false, closed: true });
    }
    p.glaze(ellipse(P.x + MOON_R * 0.36, P.y + MOON_R * 0.26, MOON_R * 0.92, MOON_R * 0.92, 40), C.lilac, 0.22);
    p.glaze(ellipse(P.x - MOON_R * 0.3, P.y - MOON_R * 0.28, MOON_R * 0.56, MOON_R * 0.48, 32), C.white, 0.2);
  });

  p.layer('rim');
  p.wax([...offset(MOON, 4), offset(MOON, 4)[0]], C.ivory, { w: 12, p: 1, hand: 0.3 });
  p.pen([...offset(MOON, 9), offset(MOON, 9)[0]], { ink: 'dark', w: 2.4, p: 0.8, dots: false });

  // ---------------------------------------------------------------- the maths club
  p.layer('near', { rho: 1.2 });
  telescope(p, -170, 470, [P.x, P.y]);
  p.glaze(ellipse(-275, 518, 72, 13, 20), C.indigo, 0.22);
  p.glaze(ellipse(-275, 516, 46, 8, 16), C.umber, 0.16);
  p.layer('astro', {
    rho: 1.2,
    sprite: {
      src: '/assets/sprites/hoy_astro_10.jpg',
      cols: 5,
      rows: 2,
      anchor: [-275, 520],
      height: 365,
      frames: [
        { index: 0, dur: 0.62 },
        { index: 1, dur: 0.56 },
        { index: 2, dur: 0.68 },
        { index: 3, dur: 0.72 },
        { index: 4, dur: 0.6 },
        { index: 6, dur: 0.64 },
        { index: 7, dur: 0.58 },
        { index: 8, dur: 0.66 },
        { index: 9, dur: 0.54 },
      ],
      pokeFrame: { index: 3 },
    },
    anim: { pivot: [-275, 520], rot: [0.009, 4.4, 0.4], group: 'astro' },
  });
  p.hot('astro', rect(-380, 150, 210, 380));
  p.layer('near');
  table(p, 360, 520, 460, 180, C.ivory);
  laptop(p, 388, 350, 300, ['theorem infinitos_primos (n : ℕ) :', '    ∃ p, n ≤ p ∧ p.Prime :=', '  Nat.exists_infinite_primes n', '-- sin errores']);
  // a steaming red mug on the left of the desk, clear of the coder's arm
  mug(p, 178, 340, 40, 38, C.red, C.cocoa);
  steam(p, 'coffee', 178, 296, 54, { rho: 1.2 });
  stool(p, 640, 530, 88, 128, C.charcoal);
  p.glaze(ellipse(630, 532, 82, 14, 20), C.indigo, 0.18);
  p.layer('coder', {
    rho: 1.2,
    sprite: {
      src: '/assets/sprites/hoy_coder_10.jpg',
      cols: 5,
      rows: 2,
      anchor: [646, 534],
      height: 368,
      frames: [
        { index: 2, flipX: true, dur: 0.68 },
        { index: 3, flipX: true, dur: 0.72 },
        { index: 5, flipX: true, dur: 0.64 },
        { index: 6, flipX: true, dur: 0.62 },
        { index: 8, flipX: true, dur: 0.7 },
        { index: 9, flipX: true, dur: 0.62 },
      ],
      pokeFrame: { index: 5, flipX: true },
    },
    anim: { pivot: [630, 534], rot: [0.008, 4.8, 0.2], group: 'coder' },
  });
  p.hot('coder', rect(500, 120, 260, 420));
  p.layer('near');
  p.glaze(ellipse(60, 528, 84, 15, 22), C.indigo, 0.22);
  p.glaze(ellipse(60, 526, 54, 9, 18), C.umber, 0.16);
  p.layer('friend', {
    rho: 1.2,
    sprite: {
      src: '/assets/sprites/hoy_friend_10.jpg',
      cols: 5,
      rows: 2,
      anchor: [60, 530],
      height: 445,
      frames: [
        { index: 0, dur: 0.64 },
        { index: 1, dur: 0.72 },
        { index: 2, dur: 0.6 },
        { index: 3, dur: 0.74 },
        { index: 4, dur: 0.62 },
        { index: 5, dur: 0.66 },
        { index: 6, dur: 0.58 },
        { index: 7, dur: 0.68 },
        { index: 8, dur: 0.6 },
        { index: 9, dur: 0.54 },
      ],
      pokeFrame: { index: 1 },
    },
    anim: { pivot: [60, 530], rot: [0.008, 4.6, 0.5], group: 'friend' },
  });
  p.hot('friend', rect(-65, 80, 250, 455));
  p.layer('cat', { rho: 1.2, anim: { pivot: [-40, 600], rot: [0.03, 3.4, 0] } });
  cat(p, -40, 600, 70, C.charcoal, 1);

  // ---------------------------------------------------------------- foreground: plants, a blanket, a notebook of tallies
  fireflies(p, 'fireflies', { x0: -780, x1: -470, y0: 260, y1: 560 }, 7, { rho: 1.3, groups: 2 });
  fireflies(p, 'fireflies-r', { x0: 480, x1: 780, y0: 240, y1: 540 }, 7, { rho: 1.3, groups: 2 });
  p.layer('fore', { rho: 1.4 });
  const blanket: Pt[] = [[-420, 650], [300, 630], [380, 830], [-500, 830]];
  p.fill(blanket, C.rose, { w: 12, p: 1, angle: 10 });
  p.clip(blanket, () => {
    for (let x = -500; x < 400; x += 60) p.wax([[x, 620], [x + 40, 840]], C.coral, { w: 14, p: 0.6, hand: 0 });
  });
  p.outline(blanket, { w: 1.8, p: 0.8 });
  const nb: Pt[] = [[-260, 680], [-20, 666], [-6, 780], [-250, 794]];
  p.fill(nb, C.ivory, { w: 5, p: 1, passes: 1 });
  p.outline(nb, { ink: 'sepia', w: 1.6, p: 0.8 });
  const groups = [11, 13, 17, 19];
  groups.forEach((n, g) => {
    for (let i = 0; i < n; i++) p.pen([[-240 + i * 5.4, 694 + g * 24], [-238 + i * 5.4, 710 + g * 24]], { ink: 'blue', w: 1.6, p: 0.8, dots: false });
    p.text(String(n), -40, 702 + g * 24, { size: 18, ink: 'blue' });
  });
  // the pizza box: corrugated card, the lid stamped with π, one slice left out on a napkin
  const lid: Pt[] = [[96, 664], [276, 656], [300, 700], [74, 710]];
  const front: Pt[] = [[74, 710], [300, 700], [300, 726], [74, 738]];
  groundShadow(p, 190, 738, 130, 10);
  p.fill(front, shade(C.wheat, -0.12), { w: 5, p: 1, passes: 1, angle: 0 });
  p.clip(front, () => {
    for (let x = 78; x < 300; x += 6) p.pen([[x, 704], [x, 740]], { ink: shade(C.wheat, -0.35), w: 1, p: 0.5, dots: false, wobble: 0 });
  });
  p.outline(front, { w: 1.5, p: 0.8 });
  p.fill(lid, C.wheat, { w: 6, p: 1, passes: 1, angle: 0 });
  p.glaze(ellipse(130, 690, 18, 8, 12), C.ochre, 0.35);
  p.outline(lid, { w: 1.6, p: 0.8 });
  p.pen(ellipse(187, 682, 34, 16, 24), { ink: 'red', w: 2, p: 0.85, dots: false, closed: true });
  p.text('π', 187, 684, { size: 30, ink: 'red' });
  const napkin: Pt[] = [[150, 750], [262, 742], [272, 798], [144, 806]];
  p.fill(napkin, C.white, { w: 4, p: 1, passes: 1 });
  p.outline(napkin, { w: 1.2, p: 0.6 });
  const slice: Pt[] = [[170, 760], [250, 754], [214, 796]];
  p.fill(slice, C.marigold, { w: 4, p: 1, passes: 1 });
  p.wax([[168, 758], [252, 752]], C.ochre, { w: 9, p: 1, hand: 0.3 });
  for (const [sx, sy] of [[200, 770], [224, 768], [214, 784]]) p.spot(sx, sy, 5, C.vermilion);
  p.outline(slice, { w: 1.3, p: 0.8 });
  p.layer('plants', { rho: 1.45 });
  p.with({ wind: 0.4 }, () => {
    potPlant(p, -700, 800, 200, C.leaf);
    potPlant(p, 720, 790, 180, C.moss);
  });
  void shade;

  // the snail and the five notches that turn up in every drawing
  snail(p, 230, 140, 15, { f: -1 });
  tally(p, -300, 140, 22, { ink: 'dark' });
}

export const hoy: SceneDef = {
  id: ID,
  hole: MOON,
  draw,
  paper: '#e4e2e8',
  atmos: { haze: '#4b537a', light: [0.48, -0.88], grade: { tint: '#7078a8', amount: 0.09, sat: 0.88 } },
};
