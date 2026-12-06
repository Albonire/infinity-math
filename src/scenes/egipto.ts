import { Pt, circle, ellipse, rect, smooth, spline, thicken } from '../engine/geom';
import { C, shade } from '../engine/palette';
import { Painter } from '../engine/painter';
import { lerp, rng } from '../engine/rng';
import { birds, glitter, grassTufts, land, palm, reeds, sky, streak, water } from '../kit/nature';
import { cat, person, wader } from '../kit/people';
import { scroll, ship } from '../kit/props';
import { butterfly, motes } from '../kit/life';
import { SceneDef, portalOf } from './types';
import { offset } from './shapes';
import { snail, tally } from '../kit/motif';

const ID = 'egipto';
const P = portalOf(ID);
const DOOR = { x0: P.x - 176, x1: P.x + 176, y0: P.y - 178, y1: 330 };

/** The doorway between the two towers of the temple gate. */
const DOORWAY: Pt[] = [[DOOR.x0, DOOR.y1], [DOOR.x0, DOOR.y0], [DOOR.x1, DOOR.y0], [DOOR.x1, DOOR.y1]];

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

/** A shaduf: the post stays, the beam with its bucket and stone rocks (layer `beam`). */
function shaduf(p: Painter, x: number, y: number, s: number): void {
  p.wax([[x, y], [x, y - s]], C.bark, { w: 10, p: 1 });
  const back = p.layerName;
  p.layer('beam', { rho: p.layerRho, anim: { pivot: [x, y - s], rot: [0.14, 5.5, 0] } });
  p.wax([[x - s * 0.7, y - s * 1.25], [x + s * 0.5, y - s * 0.8]], C.bark, { w: 7, p: 1 });
  p.spot(x + s * 0.5, y - s * 0.78, 18, C.stone);
  p.pen([[x - s * 0.7, y - s * 1.25], [x - s * 0.7, y - s * 0.5]], { ink: 'sepia', w: 2, p: 0.8, dots: false });
  const bucket = ellipse(x - s * 0.7, y - s * 0.45, 14, 12, 12);
  p.fill(bucket, C.terracotta, { w: 4, p: 1, passes: 1 });
  p.outline(bucket, { w: 1.6, p: 0.8 });
  p.layer(back);
}

/** Hieroglyphic numerals, carved: strokes (1), hobbles (10), coils (100), lotuses (1000). */
function numeral(p: Painter, x: number, y: number, n: number, s: number): number {
  const ink = { ink: 'sepia', w: Math.max(1.6, s * 0.12), p: 0.85, dots: false } as const;
  const groups = [Math.floor(n / 1000) % 10, Math.floor(n / 100) % 10, Math.floor(n / 10) % 10, n % 10];
  let cx = x;
  groups.forEach((g, kind) => {
    for (let i = 0; i < g; i++) {
      const col = i % 4;
      const row = Math.floor(i / 4);
      const gx = cx + col * s * 0.55;
      const gy = y + row * s * 1.1;
      if (kind === 0) {
        p.pen([[gx, gy + s], [gx, gy + s * 0.25]], ink);
        p.pen(spline([[gx, gy + s * 0.25], [gx - s * 0.2, gy], [gx, gy - s * 0.15], [gx + s * 0.2, gy]], 4).concat([[gx, gy + s * 0.25]]), ink);
      } else if (kind === 1) {
        p.pen(spline([[gx, gy + s * 0.5], [gx + s * 0.22, gy + s * 0.25], [gx, gy], [gx - s * 0.2, gy + s * 0.3], [gx + s * 0.05, gy + s * 0.6], [gx + s * 0.25, gy + s]], 4), ink);
      } else if (kind === 2) {
        p.pen(spline([[gx - s * 0.2, gy + s], [gx - s * 0.2, gy + s * 0.2], [gx, gy], [gx + s * 0.2, gy + s * 0.2], [gx + s * 0.2, gy + s]], 4), ink);
      } else {
        p.pen([[gx, gy], [gx, gy + s]], ink);
      }
    }
    if (g) cx += Math.min(g, 4) * s * 0.55 + s * 0.3;
  });
  return cx - x;
}

/** One tower of the gate: battered sides, a cornice, carved courses, a flagpole. */
function tower(p: Painter, xi: number, xo: number, top: number, base: number, R: () => number): void {
  const sgn = Math.sign(xo - xi);
  const shape: Pt[] = [[xi, base], [xi, top], [xo - sgn * 34, top], [xo, base]];
  p.bands(shape, [{ t: 0, color: C.wheat }, { t: 0.5, color: C.sand }, { t: 1, color: C.ochre }], { axis: 90, w: 16, angle: 75, p: 1 });
  p.clip(shape, () => {
    for (let y = top + 40; y < base; y += 32) p.pen([[Math.min(xi, xo) - 10, y], [Math.max(xi, xo) + 10, y + (R() - 0.5) * 3]], { ink: 'sepia', w: 1.2, p: 0.3, dots: false });
    if (sgn > 0) p.glaze([[xo - 60, top], [xo + 10, top], [xo + 10, base], [xo - 40, base]], C.clay, 0.3);
  });
  // cornice
  const corn: Pt[] = [[xi, top], [xi, top - 26], [xo - sgn * 22, top - 34], [xo - sgn * 34, top]];
  p.fill(corn, C.ochre, { w: 6, p: 1, passes: 1, angle: 0 });
  for (let i = 0; i < 10; i++) {
    const t = (i + 0.5) / 10;
    const x = xi + (xo - sgn * 30 - xi) * t;
    p.pen([[x, top - 4], [x, top - 26]], { ink: C.lapis, w: 3, p: 0.6, dots: false, wobble: 0 });
  }
  p.outline(corn, { ink: 'sepia', w: 1.8, p: 0.8 });
  p.outline(shape, { ink: 'sepia', w: 2, p: 0.8 });
  // flagpole with a long pennant
  const fx = xi + (xo - xi) * 0.55;
  p.wax([[fx, base], [fx, top - 160]], C.bark, { w: 8, p: 1 });
  p.with({ wind: 1 }, () => {
    // a single long cloth streamer, tapering to a forked tail
    const pen = spline([[fx, top - 150], [fx + sgn * 60, top - 138], [fx + sgn * 120, top - 156], [fx + sgn * 190, top - 134]], 6);
    const widths = pen.map((_, i) => lerp(20, 6, i / (pen.length - 1)));
    const cloth = thicken(pen, widths);
    p.fill(cloth, sgn > 0 ? C.red : C.teal, { w: 5, p: 1, angle: 0 });
    p.outline(cloth, { w: 1.4, p: 0.75 });
  });
}

/**
 * A goose in flight, seen from the side: neck stretched forward, wings up in the
 * stroke, black-tipped. (x, y) is its body, s its length, f which way it flies.
 */
function goose(p: Painter, x: number, y: number, s: number, f: number, up: number): void {
  const X = (u: number) => x + f * u * s;
  const Y = (v: number) => y + v * s;
  const ink = { ink: 'sepia' as const, w: 1.6, p: 0.85 };
  // a wing raised in the stroke: broad at the shoulder, swept back to a black tip
  const wing = (ox: number, k: number): { all: Pt[]; tip: Pt[]; cov: Pt[] } => {
    const W = (u: number, v: number): Pt => [X(ox + u * k), Y(v * up * k)];
    return {
      all: smooth([W(0.1, -0.04), W(0.06, -0.34), W(-0.12, -0.6), W(-0.44, -0.74), W(-0.32, -0.5), W(-0.24, -0.26), W(-0.2, -0.04)], true, 2),
      tip: smooth([W(-0.12, -0.6), W(-0.44, -0.74), W(-0.32, -0.5), W(-0.16, -0.48)], true, 1),
      cov: smooth([W(0.08, -0.06), W(0.05, -0.28), W(-0.12, -0.3), W(-0.18, -0.06)], true, 1),
    };
  };
  const far = wing(0.06, 0.8);
  // a body of colour first, so nothing behind shows through the bird
  p.glaze(far.all, shade(C.sand, -0.18), 0.92);
  p.fill(far.all, shade(C.sand, -0.18), { w: 4, p: 1, passes: 1, angle: 70 });
  p.fill(far.tip, shade(C.charcoal, 0.1), { w: 3, p: 1, passes: 1 });
  const body = smooth([[X(-0.42), Y(0.02)], [X(-0.2), Y(-0.1)], [X(0.2), Y(-0.09)], [X(0.32), Y(0.02)], [X(0.12), Y(0.12)], [X(-0.3), Y(0.1)]], true, 2);
  p.glaze(body, C.sand, 0.92);
  p.fill(body, C.sand, { w: 5, p: 1, angle: 10 });
  p.fill(smooth([[X(-0.42), Y(0.02)], [X(-0.3), Y(0.1)], [X(0.05), Y(0.12)], [X(-0.1), Y(0.04)]], true, 1), C.ivory, { w: 3, p: 1, passes: 1 });
  const neck = thicken(spline([[X(0.26), Y(-0.02)], [X(0.42), Y(-0.08)], [X(0.56), Y(-0.1)]], 4), [s * 0.07, s * 0.05, s * 0.045]);
  p.glaze(neck, shade(C.sand, -0.08), 0.92);
  p.fill(neck, shade(C.sand, -0.08), { w: 3, p: 1, passes: 1 });
  const head = ellipse(X(0.6), Y(-0.11), s * 0.06, s * 0.045, 14);
  p.fill(head, C.sand, { w: 3, p: 1, passes: 1 });
  // the dark patch round the eye of an Egyptian goose
  p.spot(X(0.6), Y(-0.11), s * 0.025, C.rust, 0.9);
  p.fill([[X(0.65), Y(-0.13)], [X(0.74), Y(-0.1)], [X(0.65), Y(-0.08)]], C.coral, { w: 2, p: 1, passes: 1 });
  const near = wing(0, 1);
  p.glaze(near.all, shade(C.sand, -0.04), 0.92);
  p.fill(near.all, shade(C.sand, -0.04), { w: 4, p: 1, passes: 1, angle: 80 });
  p.fill(near.tip, C.charcoal, { w: 3, p: 1, passes: 1 });
  p.fill(near.cov, C.ivory, { w: 3, p: 0.9, passes: 1 });
  p.outline(far.all, ink);
  p.outline(body, ink);
  p.outline(neck, { ...ink, w: 1.4 });
  p.outline(head, { ...ink, w: 1.3 });
  p.outline(near.all, ink);
}

function draw(p: Painter): void {
  const R = rng(ID);

  // ---------------------------------------------------------------- sky
  p.layer('sky', { rho: 0.55 });
  sky(p, [
    { t: 0, color: C.cerulean },
    { t: 0.25, color: C.sky },
    { t: 0.4, color: C.peach },
    { t: 0.55, color: C.marigold },
    { t: 0.68, color: C.tangerine },
  ], 120);
  const sun: Pt = [-560, -260];
  p.rings(sun[0], sun[1], [
    { r: 70, color: C.lemon },
    { r: 120, color: C.butter },
    { r: 190, color: C.marigold },
    { r: 270, color: C.tangerine },
    { r: 360, color: C.coral },
  ], { w: 20, p: 0.9, len: 150 });
  p.glow(0.5);
  p.fill(circle(sun[0], sun[1], 66, 40), C.lemon, { w: 10, p: 1 });
  p.glow(0);
  p.layer('clouds', { rho: 0.6, anim: { pivot: [0, -400], move: [38, 0, 44, 0.5] } });
  streak(p, -260, -440, 260, { color: C.ivory, under: C.peach, n: 4 });
  streak(p, 480, -420, 240, { color: C.ivory, under: C.peach, n: 4 });
  streak(p, 560, -170, 180, { color: C.butter, under: C.coral, n: 3, h: 7 });
  p.layer('birds', { rho: 0.65, anim: { pivot: [-300, -120], move: [80, 18, 24, 0.3] } });
  birds(p, -320, -120, 5, 150);

  // ---------------------------------------------------------------- desert, Giza already a thousand years old
  p.layer('far', { rho: 0.75 });
  const desert = spline([[-820, 20], [-500, -5], [-100, 15], [300, 5], [820, 20]], 6);
  land(p, desert, [{ t: 0, color: C.butter }, { t: 1, color: C.sand }], { bottom: 110, w: 14, p: 0.9, ink: 'light' });
  pyramid(p, -600, 25, 300, 200);
  pyramid(p, -390, 22, 220, 150);
  pyramid(p, 560, 22, 160, 100);
  for (let i = 0; i < 8; i++) palm(p, 300 + i * 70 + R() * 20, 60 + R() * 10, 100 + R() * 50, (R() - 0.5) * 0.3, `ep${i}`);

  // ---------------------------------------------------------------- the Nile
  p.layer('nile', { rho: 0.85 });
  // the river runs on under the fields, so they never pull away from it as we come in
  const nile = rect(-820, 70, 1640, 320);
  water(p, nile, [{ t: 0, color: C.peach }, { t: 0.3, color: C.aqua }, { t: 1, color: C.teal }], { region: { x0: -800, x1: 800, y0: 80, y1: 210 }, ripples: 40, glints: C.butter, seed: 'nile' });
  glitter(p, sun[0] * 0.9, 80, 200, 90, [C.lemon, C.butter, C.ivory]);
  p.layer('ship', { rho: 0.85, anim: { pivot: [560, 165], move: [46, 2, 26, 0], rot: [0.03, 5, 0.2] } });
  ship(p, 560, 165, 150, { sail: C.ivory, hull: C.umber, f: -1 });
  p.layer('skiff', { rho: 0.85, anim: { pivot: [-560, 130], move: [-30, 2, 20, 0.5] } });
  ship(p, -560, 130, 80, { sail: C.cream, hull: C.bark, f: 1 });

  // ---------------------------------------------------------------- fields after the flood
  p.layer('fields', { rho: 0.93 });
  const bank = spline([[-820, 220], [-300, 210], [300, 225], [820, 212]], 6);
  land(p, bank, [{ t: 0, color: C.leaf }, { t: 0.3, color: C.grass }, { t: 0.6, color: C.olive }, { t: 1, color: C.umber }], { w: 22, angle: 4, p: 0.95, len: 200 });
  for (const pl of [[[-800, 250], [-420, 240], [-400, 300], [-820, 312]], [[400, 240], [800, 235], [820, 296], [420, 300]]] as Pt[][]) {
    p.fill(pl, C.lime, { w: 12, angle: 4, p: 0.95, len: 120 });
    p.outline(pl, { ink: 'sepia', w: 1.8, p: 0.6 });
  }
  water(p, [[-720, 262], [-520, 256], [-500, 292], [-740, 300]], [{ t: 0, color: C.sky }, { t: 1, color: C.aqua }]);
  reeds(p, -780, 230, 200, 18, { papyrus: true, seed: 'n1' });
  reeds(p, 780, 230, 180, 16, { papyrus: true, seed: 'n2' });
  wader(p, -540, 330, 130, C.ivory, C.charcoal, 1, true);
  shaduf(p, -640, 260, 110);
  // surveyors stretching a knotted rope over a field
  const ropeA: Pt = [520, 300];
  const ropeB: Pt = [730, 292];
  person(p, { x: 480, y: 400, h: 250, facing: 1, skin: C.skin3, outfit: 'skirt', color: C.ivory, belt: C.red, hair: 'bob', hairColor: C.charcoal, sleeves: 'none', hands: { l: [460, 290], r: ropeA }, seed: 's1' });
  person(p, { x: 770, y: 396, h: 245, facing: -1, skin: C.skin4, outfit: 'skirt', color: C.ivory, belt: C.cobalt, hair: 'crop', hairColor: C.charcoal, sleeves: 'none', hands: { l: ropeB, r: [800, 260] }, seed: 's2' });
  const rope = spline([ropeA, [625, 306], ropeB], 10);
  p.wax(rope, C.wheat, { w: 6, p: 1, hand: 0 });
  for (let i = 1; i < 12; i++) {
    const q = rope[Math.round((i / 12) * (rope.length - 1))];
    p.spot(q[0], q[1], 6, C.ochre);
  }

  // ---------------------------------------------------------------- the temple gate
  p.layer('main');
  const fore = spline([[-820, 330], [-300, 318], [300, 326], [820, 322]], 6);
  land(p, fore, [{ t: 0, color: C.sand }, { t: 0.4, color: C.wheat }, { t: 1, color: C.ochre }], { w: 22, angle: 4, p: 0.95, len: 200 });
  tower(p, DOOR.x0 - 6, DOOR.x0 - 210, -420, 340, R);
  tower(p, DOOR.x1 + 6, DOOR.x1 + 210, -420, 340, R);
  // Rhind problem 79, carved: 7 houses, 49 cats, 343 mice, 2401 spelt
  ([[7, -330], [49, -250], [343, -170], [2401, -90]] as const).forEach(([n, y], i) => {
    const side = i % 2 ? 1 : -1;
    const x = side < 0 ? DOOR.x0 - 170 : DOOR.x1 + 30;
    numeral(p, x, y, n, 26);
  });
  // a lintel stone over the doorway
  const lintel: Pt[] = [[DOOR.x0 - 30, DOOR.y0 - 6], [DOOR.x0 - 30, DOOR.y0 - 110], [DOOR.x1 + 30, DOOR.y0 - 110], [DOOR.x1 + 30, DOOR.y0 - 6]];
  p.fill(lintel, C.sand, { w: 10, p: 1, angle: 80 });
  p.outline(lintel, { ink: 'sepia', w: 2, p: 0.8 });
  // the winged sun on the lintel
  const wy = DOOR.y0 - 58;
  p.glow(0.3);
  p.fill(circle(P.x, wy, 26, 24), C.red, { w: 5, p: 1, passes: 1 });
  p.glow(0);
  for (const sx of [-1, 1]) {
    for (let k = 0; k < 4; k++) {
      const wing: Pt[] = [[P.x + sx * 30, wy - 12 + k * 7], [P.x + sx * (150 - k * 18), wy - 26 + k * 12], [P.x + sx * (160 - k * 20), wy - 10 + k * 12], [P.x + sx * 30, wy + 2 + k * 6]];
      p.fill(wing, [C.lapis, C.teal, C.marigold, C.lapis][k], { w: 4, p: 1, passes: 1, angle: 0 });
    }
  }
  for (const sx of [-1, 1]) p.fill(ellipse(P.x + sx * 34, wy + 6, 8, 18, 10), C.marigold, { w: 3, p: 1, passes: 1 });

  // ---------------------------------------------------------------- the way in: cedar doors
  p.portal();
  p.layer('veil', { veil: true });
  const d = offset(DOORWAY, 8);
  p.bands(d, [{ t: 0, color: C.umber }, { t: 1, color: C.bark }], { axis: 90, w: 12, angle: 88, p: 1 });
  p.pen([[P.x, DOOR.y0 - 4], [P.x, DOOR.y1 + 4]], { ink: 'dark', w: 3, p: 0.9, dots: false });
  for (const sx of [-1, 1]) {
    for (const yy of [DOOR.y0 + 50, P.y + 40, P.y + 230, DOOR.y1 - 50]) {
      p.wax([[P.x + sx * 6, yy], [P.x + sx * 170, yy]], C.bronze, { w: 14, p: 1, hand: 0.2 });
      for (let k = 0; k < 6; k++) p.spot(P.x + sx * (24 + k * 28), yy, 5, C.gold);
    }
    p.fill(circle(P.x + sx * 26, P.y + 130, 12, 16), C.gold, { w: 4, p: 1, passes: 1 });
    p.pen(circle(P.x + sx * 26, P.y + 156, 20, 20).slice(5, 16), { ink: 'dark', w: 2.4, p: 0.8, dots: false });
  }

  // the jambs, painted with lotus and papyrus
  p.layer('rim');
  for (const sx of [-1, 1]) {
    const x = sx < 0 ? DOOR.x0 : DOOR.x1;
    const jamb: Pt[] = [[x - sx * 4, DOOR.y1 + 10], [x - sx * 4, DOOR.y0 - 8], [x + sx * 38, DOOR.y0 - 8], [x + sx * 38, DOOR.y1 + 10]];
    p.fill(jamb, C.sand, { w: 8, p: 1, angle: 88 });
    for (let y = DOOR.y0 + 30; y < DOOR.y1; y += 56) {
      p.wax([[x + sx * 17, y], [x + sx * 17, y + 30]], C.leaf, { w: 4, p: 0.9, hand: 0 });
      p.fill(ellipse(x + sx * 17, y - 4, 11, 9, 10), y % 112 < 56 ? C.cobalt : C.coral, { w: 3, p: 1, passes: 1 });
    }
    p.outline(jamb, { ink: 'sepia', w: 2, p: 0.8 });
  }
  const sill: Pt[] = [[DOOR.x0 - 40, DOOR.y1 - 4], [DOOR.x1 + 40, DOOR.y1 - 4], [DOOR.x1 + 52, DOOR.y1 + 24], [DOOR.x0 - 52, DOOR.y1 + 24]];
  p.fill(sill, C.wheat, { w: 8, p: 1, angle: 4 });
  p.outline(sill, { ink: 'sepia', w: 2, p: 0.8 });
  p.pen([[DOOR.x0 - 4, DOOR.y0 - 8], [DOOR.x1 + 4, DOOR.y0 - 8]], { ink: 'sepia', w: 2.4, p: 0.85, dots: false });

  // ---------------------------------------------------------------- Ahmes and the bread
  p.layer('near', { rho: 1.2 });
  const seatShape = rect(-480, 380, 220, 44);
  p.fill(seatShape, C.ochre, { w: 6, p: 1, passes: 1 });
  p.outline(seatShape, { w: 1.8, p: 0.8 });
  person(p, {
    x: -360,
    y: 510,
    h: 440,
    pose: 'sit',
    seat: 380,
    facing: 1,
    skin: C.skin3,
    outfit: 'skirt',
    color: C.ivory,
    belt: C.lapis,
    hair: 'bob',
    hairColor: C.charcoal,
    sleeves: 'none',
    necklace: C.lapis,
    hands: { l: [-220, 375], r: [-150, 340] },
    arm: { layer: 'ahmes-arm', rot: [0.05, 1.7, 0] },
    seed: 'ahmes',
  });
  scroll(p, -120, 380, 300, 110, { color: C.cream, lines: ['1/2 + 1/4', '(8/9 · d)²', 'π ≈ 3,16'], ink: 'sepia', rot: 0.05 });
  // the reed brush held like a pen, its tip on the papyrus, a bead of ink at the tip
  p.layer('ahmes-arm');
  p.wax([[-170, 300], [-150, 340], [-137, 368]], C.wheat, { w: 5, p: 1, hand: 0 });
  p.spot(-136, 370, 3.2, C.charcoal);
  p.layer('near');
  const pal = rect(-610, 450, 110, 34);
  p.fill(pal, C.ivory, { w: 5, p: 1, passes: 1 });
  p.spot(-580, 467, 10, C.charcoal);
  p.spot(-545, 467, 10, C.red);
  p.outline(pal, { w: 1.6, p: 0.8 });
  // nine loaves to share among ten people: problem 6 of the papyrus
  for (let i = 0; i < 9; i++) {
    const loaf = ellipse(170 + (i % 3) * 56, 430 + Math.floor(i / 3) * 34, 28, 16, 16);
    p.fill(loaf, C.ochre, { w: 4, p: 1, passes: 1 });
    p.outline(loaf, { ink: 'sepia', w: 1.5, p: 0.7 });
  }
  const basket = ellipse(225, 530, 130, 40, 30);
  p.fill(basket, C.wheat, { w: 8, p: 1 });
  p.hatch(basket, { angle: 70, gap: 8, ink: 'sepia', p: 0.4 });
  p.outline(basket, { w: 2, p: 0.8 });
  p.layer('cat', { rho: 1.2, anim: { pivot: [400, 520], rot: [0.03, 3, 0] } });
  cat(p, 420, 540, 90, C.sand, -1);

  // ---------------------------------------------------------------- foreground
  butterfly(p, 'butterfly', -470, 130, 20, { rho: 1.3, color: C.cerulean, spot: C.night, range: [140, 80] });
  motes(p, 'midges', { x0: 420, x1: 700, y0: 280, y1: 460 }, 18, { rho: 1.2, color: C.charcoal, size: 1.6 });
  p.layer('fore', { rho: 1.45 });
  grassTufts(p, { x0: -820, x1: 820, y0: 560, y1: 820 }, 70, [C.leaf, C.moss, C.grass], 'eg-grass', 28);
  reeds(p, 720, 840, 560, 16, { papyrus: true, seed: 'fg' });
  reeds(p, -260, 840, 300, 10, { papyrus: true, seed: 'fg3' });
  p.layer('palm', { rho: 1.5, anim: { pivot: [-780, 820], rot: [0.012, 6, 0.4] } });
  palm(p, -780, 820, 900, 0.1, 'eg-big');
  void shade;
  void lerp;

  // ---------------------------------------------------------------- geese close by
  // A pair flies in over the left tower as the camera starts to move, and is passed above it.
  p.layer('geese', { rho: 1.5, enter: [0.02, 0.16], anim: { pivot: [-200, -190], move: [-34, -10, 8, 0], rot: [0.03, 1.1, 0.4] } });
  goose(p, -250, -200, 170, -1, 1);
  goose(p, -110, -150, 140, -1, 0.7);

  // the snail and the five notches that turn up in every drawing
  snail(p, 300, 330, 15, { f: -1 });
  tally(p, 320, 100, 24, { ink: 'dark' });
}

export const egipto: SceneDef = {
  id: ID,
  hole: DOORWAY,
  draw,
  // a warm ochre sheet, the afternoon sun low on the left, a dusty golden air
  paper: '#efd9ae',
  atmos: { haze: '#f1d4a6', light: [-0.8, -0.5], grade: { tint: '#de9752', amount: 0.08, sat: 0.86 } },
};
