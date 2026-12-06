/**
 * Storybook people. A person is described by where their feet are, how tall they
 * are, what they wear and where their hands should go; arms are solved with
 * two-bone IK so scenes can place hands on tablets, compasses or keyboards.
 */
import { Pt, arc, ellipse, ik, smooth, thicken } from '../engine/geom';
import { C, shade } from '../engine/palette';
import { Painter } from '../engine/painter';
import { lerp, rng } from '../engine/rng';

export type Outfit = 'robe' | 'tunic' | 'dress' | 'coat' | 'suit' | 'wrap' | 'shirt' | 'toga' | 'skirt';
export type Hair = 'short' | 'long' | 'bun' | 'bald' | 'curly' | 'wig' | 'bob' | 'braid' | 'none' | 'crop';
export type Hat = 'turban' | 'cap' | 'headscarf' | 'tophat' | 'tricorne' | 'band' | 'hood' | 'beret' | 'kufi' | 'guan' | 'plume' | 'none';

export interface PersonOpts {
  x: number;
  y: number;
  h: number;
  facing?: 1 | -1;
  skin?: string;
  outfit?: Outfit;
  color?: string;
  second?: string;
  trim?: string;
  belt?: string;
  sleeves?: 'long' | 'short' | 'none';
  hair?: Hair;
  hairColor?: string;
  hat?: Hat;
  hatColor?: string;
  beard?: 'full' | 'short' | 'moustache' | 'none';
  beardColor?: string;
  glasses?: boolean;
  pose?: 'stand' | 'sit' | 'walk';
  /** y of the seat top when sitting */
  seat?: number;
  hands?: { l?: Pt; r?: Pt };
  child?: boolean;
  mouth?: 'smile' | 'open' | 'flat';
  shoes?: string;
  necklace?: string;
  seed?: string;
  /**
   * Draw the near arm in its own layer, rocking about the shoulder: amplitude
   * (radians), period (seconds), phase. Whatever the hand holds can be drawn into
   * the same layer afterwards.
   */
  arm?: { layer: string; rot: [number, number, number] };
  /** No nodding head and no blinking (for figures that are too small to notice). */
  still?: boolean;
}

export interface PersonInfo {
  head: Pt;
  headR: number;
  hands: { l: Pt; r: Pt };
  shoulders: { l: Pt; r: Pt };
  lap?: Pt;
}

export function person(p: Painter, o: PersonOpts): PersonInfo {
  const R = rng('person', o.x, o.y, o.seed ?? '');
  const f = o.facing ?? 1;
  const h = o.h;
  const u = h / 10;
  const skin = o.skin ?? C.skin2;
  const outfit = o.outfit ?? 'robe';
  const color = o.color ?? C.cerulean;
  const second = o.second ?? shade(color, -0.25);
  const pose = o.pose ?? 'stand';
  const child = !!o.child;
  const x = o.x;
  const y = o.y;
  const ink = { w: Math.max(1.5, u * 0.082), p: 0.82 };
  const skinInk = { ink: shade(skin, -0.52), w: Math.max(1.35, u * 0.072), p: 0.78 };
  const clothInk = { ink: shade(color, -0.52), w: ink.w * 0.92, p: 0.78 };

  // ---- skeleton
  let hipY: number;
  let hipX = x;
  if (pose === 'sit') {
    const seat = o.seat ?? y - 4.2 * u;
    hipY = seat - 0.35 * u;
    hipX = x - f * 0.6 * u;
  } else {
    hipY = y - 4.6 * u;
  }
  // Soft warm ground contact shadow anchors every person naturally to the floor/earth
  const shX = pose === 'sit' ? hipX + f * 1.1 * u : hipX;
  const shRx = pose === 'sit' ? 2.1 * u : pose === 'walk' ? 2.0 * u : 1.65 * u;
  p.glaze(ellipse(shX, y + 0.08 * u, shRx, 0.34 * u, 20), C.indigo, 0.16);
  p.glaze(ellipse(shX, y + 0.04 * u, shRx * 0.68, 0.2 * u, 16), C.cocoa, 0.14);
  const torsoLen = child ? 2.6 * u : 3.2 * u;
  const waistY = hipY - torsoLen * 0.32;
  const shoulderY = hipY - torsoLen;
  const headR = child ? 1.3 * u : 1.05 * u;
  const neckY = shoulderY - 0.35 * u;
  const headC: Pt = [hipX + f * 0.12 * u, neckY - headR * 0.92];
  const sw = (child ? 0.9 : 1.08) * u;
  const shoulders = { l: [hipX - sw * 0.92, shoulderY + 0.24 * u] as Pt, r: [hipX + sw * 0.92, shoulderY + 0.24 * u] as Pt };
  const l1 = (child ? 1.4 : 1.75) * u;
  const l2 = (child ? 1.3 : 1.65) * u;
  const defaultHand = (side: -1 | 1): Pt => [hipX + side * (sw + 0.35 * u), shoulderY + (l1 + l2) * 0.93];
  const handL = o.hands?.l ?? defaultHand(-1);
  const handR = o.hands?.r ?? defaultHand(1);

  const sleeveColor = o.sleeves === 'none' ? skin : color;
  const armInk = sleeveColor === skin ? skinInk : clothInk;
  const armShape = (side: -1 | 1, target: Pt) => {
    const root = side < 0 ? shoulders.l : shoulders.r;
    const d = Math.hypot(target[0] - root[0], target[1] - root[1]);
    const reach = Math.min(1, (l1 + l2) / Math.max(1, d));
    const hand: Pt = [root[0] + (target[0] - root[0]) * reach, root[1] + (target[1] - root[1]) * reach];
    // never lock the elbow straight: a near-full reach keeps a soft bend
    const k = Math.max(1, (d * reach) / (0.985 * (l1 + l2)));
    const a = ik(root, hand, l1 * k, l2 * k, 1);
    const b = ik(root, hand, l1 * k, l2 * k, -1);
    const score = (e: Pt) => e[1] + Math.abs(e[0] - hipX) * 0.8;
    const elbow = score(a) > score(b) ? a : b;
    return { root, elbow, hand };
  };
  const drawArm = (side: -1 | 1, target: Pt, isNear: boolean) => {
    const { root, elbow, hand } = armShape(side, target);
    const upper = smooth([root, elbow, hand], false, 2);
    const wTop = (child ? 0.68 : 0.66) * u;
    const wEnd = (child ? 0.4 : 0.35) * u;
    const widths = upper.map((_, i) => {
      const t = i / (upper.length - 1);
      // natural deltoid fullness, gentle taper past elbow to wrist
      return lerp(wTop, wEnd, Math.pow(t, 0.82)) * (1 + 0.1 * Math.sin(Math.PI * Math.min(1, t * 1.55)));
    });
    const shape = thicken(upper, widths);
    const nPts = upper.length;
    // Left and right rails of the thickened arm polygon so we can blend the shoulder seamlessly
    const railA = shape.slice(0, nPts);
    const railB = shape.slice(nPts);
    const skip = isNear && o.sleeves !== 'none' ? Math.min(2, Math.floor(nPts * 0.18)) : 0;

    if (o.sleeves === 'short') {
      const top = smooth([root, elbow], false, 1);
      const sleeve = thicken(top, top.map((_, i) => wTop * lerp(1.04, 0.94, i / Math.max(1, top.length - 1))));
      p.fill(shape, skin, { w: 5, p: 0.95, angle: 60 });
      p.clip(shape, () => p.fill(thicken(upper, widths.map((ww) => ww * 0.45)).map(([a, b]) => [a + side * 0.1 * u, b + 0.1 * u] as Pt), shade(skin, -0.14), { w: 4, p: 0.6, passes: 1, under: 0.15 }));
      p.outline(shape, skinInk);
      p.fill(sleeve, color, { w: 6, p: 0.95, angle: 50 });
      p.outline(sleeve, clothInk);
    } else {
      p.fill(shape, sleeveColor, { w: 6, p: 0.95, angle: 50, seed: side });
      p.clip(shape, () => {
        // underside shadow + subtle sunlit upper edge along the sleeve
        p.fill(thicken(upper, widths.map((ww) => ww * 0.46)).map(([a, b]) => [a - f * 0.08 * u, b + 0.13 * u] as Pt), shade(sleeveColor, -0.18), { w: 4, p: 0.68, passes: 1, under: 0.18 });
        p.fill(thicken(upper, widths.map((ww) => ww * 0.32)).map(([a, b]) => [a + f * 0.06 * u, b - 0.12 * u] as Pt), shade(sleeveColor, 0.13), { w: 4, p: 0.45, passes: 1, under: 0 });
      });
      if (skip > 0) {
        // Open sleeve contours blend smoothly into the shoulder instead of cutting across like a paper doll
        p.pen(railA.slice(skip), { ...armInk, dots: false });
        p.pen(railB.slice(0, railB.length - skip), { ...armInk, dots: false });
        // Soft curved shoulder-seam fold
        p.pen([railA[skip], [lerp(railA[skip][0], railB[railB.length - 1 - skip][0], 0.5) - side * 0.12 * u, lerp(railA[skip][1], railB[railB.length - 1 - skip][1], 0.5) + 0.08 * u]], { ...armInk, w: armInk.w * 0.55, p: 0.45, dots: false });
      } else {
        p.outline(shape, armInk);
      }
      // Two gentle elbow cloth creases
      p.pen([[elbow[0] - 0.16 * u, elbow[1] - 0.05 * u], [elbow[0] + 0.1 * u, elbow[1] + 0.12 * u]], { ...armInk, w: armInk.w * 0.55, p: 0.48, dots: false });
      p.pen([[elbow[0] - 0.08 * u, elbow[1] + 0.1 * u], [elbow[0] + 0.14 * u, elbow[1] + 0.2 * u]], { ...armInk, w: armInk.w * 0.45, p: 0.38, dots: false });
      if (o.trim && sleeveColor !== skin) {
        const [ex, ey] = upper[upper.length - 2];
        p.wax([[ex, ey], hand], o.trim, { w: wEnd * 0.48, p: 0.92, hand: 0.1 });
      }
    }
    // the cuff, then a mitten hand with a thumb, pointing on along the forearm
    const [ex, ey] = upper[upper.length - 2];
    const dir = Math.atan2(hand[1] - ey, hand[0] - ex);
    if (o.sleeves !== 'none' && o.sleeves !== 'short') {
      const cx = hand[0] - Math.cos(dir) * 0.18 * u;
      const cy = hand[1] - Math.sin(dir) * 0.18 * u;
      const cuffCol = outfit === 'coat' || outfit === 'suit' ? C.ivory : shade(o.trim ?? sleeveColor, -0.14);
      p.wax([[cx - Math.sin(dir) * wEnd * 0.58, cy + Math.cos(dir) * wEnd * 0.58], [cx + Math.sin(dir) * wEnd * 0.58, cy - Math.cos(dir) * wEnd * 0.58]], cuffCol, { w: 0.22 * u, p: 1, hand: 0.1 });
      p.pen([[cx - Math.sin(dir) * wEnd * 0.56, cy + Math.cos(dir) * wEnd * 0.56], [cx + Math.sin(dir) * wEnd * 0.56, cy - Math.cos(dir) * wEnd * 0.56]], { ...armInk, w: armInk.w * 0.55, p: 0.6, dots: false });
    }
    drawHand(p, hand, dir, (child ? 0.56 : 0.52) * u, skin, skinInk, f, side);
    return hand;
  };

  // far arm (on the side the person faces) sits behind the torso
  const farSide: -1 | 1 = f > 0 ? 1 : -1;
  const nearSide: -1 | 1 = (-farSide) as -1 | 1;
  const farTarget = farSide < 0 ? handL : handR;
  const nearTarget = nearSide < 0 ? handL : handR;
  const farHand = drawArm(farSide, farTarget, false);

  // back hair
  drawBackHair(p, o, headC, headR, shoulderY, u, f);

  // ---- legs
  const shoes = o.shoes ?? C.umber;
  const legC = outfit === 'coat' ? o.second ?? C.charcoal : outfit === 'suit' || outfit === 'shirt' ? second : skin;
  const legInk = legC === skin ? skinInk : { ink: shade(legC, -0.52), w: ink.w * 0.88, p: 0.78 };
  const sandal = outfit === 'toga' || outfit === 'wrap' || (outfit === 'tunic' && !o.shoes);
  let lap: Pt | undefined;
  const longHem = outfit === 'robe' || outfit === 'dress' || outfit === 'toga';
  if (pose === 'sit') {
    const knee: Pt = [hipX + f * 2.3 * u, hipY + 0.05 * u];
    const foot: Pt = [knee[0] + f * 0.15 * u, y - 0.25 * u];
    for (const off of [-0.25, 0.25]) {
      const k: Pt = [knee[0] + off * u * 0.6, knee[1]];
      const calf: Pt = [lerp(k[0], foot[0] + off * u * 0.7, 0.45) - f * 0.08 * u, lerp(k[1], foot[1], 0.45)];
      const ft: Pt = [foot[0] + off * u * 0.7, foot[1]];
      const legLine = smooth([[hipX, hipY], k, calf, ft], false, 1);
      const leg = thicken(legLine, legLine.map((_, i) => {
        const t = i / (legLine.length - 1);
        return lerp(0.88, 0.42, t) * u * (1 + 0.08 * Math.sin(t * Math.PI * 2));
      }));
      const lc = longHem ? color : legC;
      p.fill(leg, lc, { w: 6, p: 0.95, angle: 20 });
      p.clip(leg, () => p.fill(leg.map(([lx, ly]) => [lx - f * 0.14 * u, ly + 0.16 * u] as Pt), shade(lc, -0.18), { w: 4, p: 0.55, passes: 1, under: 0.15 }));
      p.outline(leg, longHem ? clothInk : legInk);
      p.pen([[k[0] - f * 0.18 * u, k[1] + 0.06 * u], [k[0] + f * 0.05 * u, k[1] + 0.18 * u]], { ...(longHem ? clothInk : legInk), w: ink.w * 0.5, p: 0.45, dots: false });
      drawShoe(p, ft[0], y, u, f, shoes, ink.w, sandal);
    }
    lap = [lerp(hipX, knee[0], 0.6), hipY - 0.4 * u];
  } else {
    const spread = pose === 'walk' ? 1.1 * u : 0.44 * u;
    const hemY = longHem ? y - 0.45 * u : outfit === 'tunic' || outfit === 'wrap' || outfit === 'skirt' ? y - 3.3 * u : y - 0.2 * u;
    for (const s of [-1, 1]) {
      const foot: Pt = [hipX + s * spread + (pose === 'walk' && s === f ? f * 0.3 * u : 0), y - 0.22 * u];
      if (!longHem) {
        const top: Pt = [hipX + s * 0.48 * u, hipY];
        const mid: Pt = [lerp(top[0], foot[0], 0.52) + f * 0.06 * u, lerp(top[1], foot[1], 0.52)];
        const calf: Pt = [lerp(top[0], foot[0], 0.72) - f * 0.05 * u, lerp(top[1], foot[1], 0.72)];
        const legLine = smooth([top, mid, calf, foot], false, 1);
        const leg = thicken(legLine, legLine.map((_, i) => {
          const t = i / (legLine.length - 1);
          return lerp(0.74, 0.38, t) * u * (1 + 0.09 * Math.sin(Math.PI * Math.max(0, (t - 0.35) * 1.6)));
        }));
        p.fill(leg, legC, { w: 5, p: 0.95, angle: 80 });
        p.clip(leg, () => {
          p.fill(leg.map(([lx, ly]) => [lx - f * 0.14 * u, ly] as Pt), shade(legC, -0.18), { w: 4, p: 0.58, passes: 1, under: 0.15 });
        });
        p.outline(leg, legInk);
        if (legC !== skin) {
          // Trouser cuff hem above the shoe
          p.pen([[foot[0] - 0.24 * u, foot[1] - 0.08 * u], [foot[0] + 0.24 * u, foot[1] - 0.08 * u]], { ...legInk, w: ink.w * 0.65, p: 0.65, dots: false });
        }
      }
      drawShoe(p, foot[0], y, u, f, shoes, ink.w, sandal);
    }
    void hemY;
  }

  // ---- torso garment
  const hemBottom =
    pose === 'sit'
      ? hipY + 0.5 * u
      : longHem
        ? y - 0.4 * u
        : outfit === 'coat'
          ? y - 3.1 * u
          : outfit === 'suit'
            ? hipY + 0.5 * u
            : outfit === 'shirt'
              ? hipY + 0.2 * u
              : y - 3.2 * u;
  const flare = longHem ? 1.5 * u : outfit === 'coat' ? 1.4 * u : outfit === 'skirt' || outfit === 'tunic' || outfit === 'wrap' ? 1.25 * u : 1.0 * u;
  const waistW = (child ? 0.78 : 0.86) * u;
  // weight on one leg: the hem swings a little toward where the person faces
  const sway = pose === 'stand' && longHem ? f * (0.1 + R() * 0.1) * u : 0;
  const body: Pt[] = smooth(
    [
      [hipX - sw * 0.95, shoulderY - 0.05 * u],
      [hipX - sw * 1.02, shoulderY + 0.5 * u],
      [hipX - waistW - sway * 0.4, waistY],
      [hipX - flare + sway, hemBottom + (pose === 'sit' ? 0 : 0.06 * u * f)],
      [hipX + flare + sway, hemBottom - (pose === 'sit' ? 0 : 0.06 * u * f)],
      [hipX + waistW - sway * 0.4, waistY],
      [hipX + sw * 1.02, shoulderY + 0.5 * u],
      [hipX + sw * 0.95, shoulderY - 0.05 * u],
      [hipX + 0.35 * u, shoulderY - 0.25 * u],
      [hipX - 0.35 * u, shoulderY - 0.25 * u],
    ],
    true,
    2
  );
  if (outfit === 'wrap' || outfit === 'toga') {
    // bare torso under a draped garment slung over one shoulder with layered himation folds
    p.fill(body, skin, { w: 6, p: 0.95, angle: 70 });
    const s0 = f > 0 ? -1 : 1;
    const drape: Pt[] = smooth(
      [
        [hipX + s0 * sw * 1.05, shoulderY - 0.08 * u],
        [hipX + s0 * sw * 0.24, shoulderY - 0.22 * u],
        [hipX - s0 * waistW * 1.05, waistY + 0.16 * u],
        [hipX - s0 * flare, hemBottom],
        [hipX + s0 * flare, hemBottom],
        [hipX + s0 * waistW * 1.05, waistY],
      ],
      true,
      2
    );
    p.fill(drape, color, { w: 6, p: 0.95, angle: 35, cross: true });
    // Sculpted diagonal cloth shading and sunlit rib inside the toga
    p.clip(drape, () => {
      const shadowFold = drape.map(([dx, dy]) => [lerp(dx, hipX - f * flare * 1.05, 0.42), dy + 0.12 * u] as Pt);
      p.fill(shadowFold, shade(color, -0.15), { w: 6, p: 0.65, passes: 1, under: 0.22 });
      const sashFold: Pt[] = smooth(
        [
          [hipX + s0 * sw * 0.85, shoulderY - 0.05 * u],
          [hipX + s0 * 0.1 * u, waistY - 0.1 * u],
          [hipX - s0 * waistW * 0.95, waistY + 0.6 * u],
          [hipX - s0 * flare * 0.85, waistY + 1.25 * u],
          [hipX + s0 * 0.25 * u, waistY + 0.55 * u],
          [hipX + s0 * sw * 0.95, shoulderY + 0.45 * u],
        ],
        true,
        2
      );
      p.fill(sashFold, shade(color, 0.08), { w: 5, p: 0.8, passes: 1, under: 0.35 });
      p.pen(sashFold.slice(0, 4), { ...clothInk, w: ink.w * 0.52, p: 0.45, dots: false });
    });
    if (o.trim) {
      const trimLine = smooth(
        [
          [hipX + s0 * sw * 0.72, shoulderY - 0.04 * u],
          [hipX + s0 * 0.05 * u, waistY + 0.06 * u],
          [hipX - s0 * waistW * 0.98, waistY + 0.42 * u],
        ],
        false,
        2
      );
      p.wax(trimLine, o.trim, { w: u * 0.24, p: 0.95, hand: 0.2 });
    }
    garmentDetail(p, { outfit, body: drape, hipX, waistY, waistW, shoulderY, hemBottom, flare, sway, u, f, color, trim: o.trim, ink: clothInk, longHem, sit: pose === 'sit', R });
    p.outline(body, skinInk);
    p.outline(drape, clothInk);
    // Graceful diagonal drapery pleats sweeping across the toga
    for (let i = 0; i < 4; i++) {
      const t = 0.2 + i * 0.18;
      const a0: Pt = [lerp(hipX + s0 * sw * 0.55, hipX - s0 * flare * 0.55, t), lerp(shoulderY + 0.2 * u, hemBottom - 0.6 * u, t)];
      const a2: Pt = [a0[0] + s0 * u * 0.85, a0[1] + u * 0.95];
      const a1: Pt = [lerp(a0[0], a2[0], 0.5) - s0 * 0.12 * u, lerp(a0[1], a2[1], 0.5) + 0.18 * u];
      p.pen(smooth([a0, a1, a2], false, 2), { ...clothInk, w: ink.w * 0.52, p: 0.42, dots: false });
    }
  } else {
    p.fill(body, color, { w: 7, p: 0.95, angle: 65, cross: true });
    // Rich storybook dual-tone drapery: cool shadow side + sunlit warm highlight rib
    p.clip(body, () => {
      const side = body.map(([bx, by]) => [lerp(bx, hipX - f * flare * 1.05, 0.44), by] as Pt);
      p.fill(side, shade(color, -0.18), { w: 6, p: 0.68, passes: 1, under: 0.25 });
      // a narrow sunlit rib on the lit side, kept small so the cloth keeps its own colour
      const lit = body.map(([bx, by]) => [lerp(bx, hipX + f * flare * 0.95, 0.72), lerp(by, shoulderY, 0.18)] as Pt);
      p.fill(lit, shade(color, 0.14), { w: 5, p: 0.45, passes: 1, under: 0 });
    });
    garmentDetail(p, { outfit, body, hipX, waistY, waistW, shoulderY, hemBottom, flare, sway, u, f, color, trim: o.trim, ink: clothInk, longHem, sit: pose === 'sit', R });
    if (outfit === 'coat' || outfit === 'suit') {
      const front: Pt[] = [
        [hipX - 0.38 * u, shoulderY - 0.2 * u],
        [hipX + 0.38 * u, shoulderY - 0.2 * u],
        [hipX + 0.46 * u, waistY + 0.62 * u],
        [hipX, waistY + 1.12 * u],
        [hipX - 0.46 * u, waistY + 0.62 * u],
      ];
      p.fill(front, outfit === 'coat' ? o.second ?? C.cream : C.ivory, { w: 4, p: 0.95, passes: 1 });
      p.outline(front, { ...clothInk, w: ink.w * 0.72 });
      // Tailored folded coat/suit lapels framing the waistcoat & cravat
      for (const sd of [-1, 1]) {
        const lapel: Pt[] = [
          [hipX + sd * 0.36 * u, shoulderY - 0.18 * u],
          [hipX + sd * 0.78 * u, shoulderY + 0.48 * u],
          [hipX + sd * 0.56 * u, shoulderY + 0.62 * u],
          [hipX + sd * 0.7 * u, shoulderY + 0.78 * u],
          [hipX + sd * 0.42 * u, waistY + 0.55 * u],
          [hipX + sd * 0.32 * u, shoulderY + 0.2 * u],
        ];
        p.fill(lapel, shade(color, 0.08), { w: 4, p: 0.92, passes: 1 });
        p.outline(lapel, { ...clothInk, w: ink.w * 0.62, p: 0.7 });
      }
      if (outfit === 'suit') {
        p.wax([[hipX, shoulderY], [hipX + f * 0.08 * u, waistY + 0.45 * u]], o.trim ?? C.red, { w: 0.3 * u, p: 1, hand: 0.1 });
      } else {
        // Soft folded cravat / ruffle at the collar of a historical coat
        const cravat = ellipse(hipX + f * 0.04 * u, shoulderY + 0.16 * u, 0.26 * u, 0.2 * u, 12);
        p.fill(cravat, C.ivory, { w: 3, p: 1, passes: 1 });
        p.outline(cravat, { ...clothInk, w: ink.w * 0.5, p: 0.6 });
      }
      for (let i = 0; i < 4; i++) p.dot(hipX + f * 0.58 * u, shoulderY + 0.95 * u + i * 0.78 * u, Math.max(1.4, u * 0.11), o.trim ? o.trim : C.brass);
    }
    if (outfit === 'shirt') {
      // Turned-down shirt collar with two crisp folded points
      for (const sd of [-1, 1]) {
        const col: Pt[] = [
          [hipX, shoulderY + 0.28 * u],
          [hipX + sd * 0.46 * u, shoulderY - 0.18 * u],
          [hipX + sd * 0.54 * u, shoulderY + 0.16 * u],
          [hipX + sd * 0.24 * u, shoulderY + 0.38 * u],
        ];
        p.fill(col, shade(color, 0.12), { w: 3, p: 0.95, passes: 1 });
        p.outline(col, { ...clothInk, w: ink.w * 0.6, p: 0.72 });
      }
    }
    if (o.trim && outfit !== 'coat' && outfit !== 'suit') {
      const hem = body.filter(([, by]) => by > hemBottom - 0.6 * u);
      if (hem.length > 2) p.wax(hem, o.trim, { w: 0.45 * u, p: 0.95, hand: 0.3 });
      p.wax(
        [
          [hipX - 0.42 * u, shoulderY - 0.14 * u],
          [hipX, shoulderY + 0.48 * u],
          [hipX + 0.42 * u, shoulderY - 0.14 * u],
        ],
        o.trim,
        { w: 0.3 * u, p: 0.95, hand: 0.1 }
      );
    }
    if (o.belt) {
      // Cast shadow right underneath the sash/belt
      p.wax([[hipX - waistW * 1.04, waistY + 0.16 * u], [hipX + waistW * 1.04, waistY + 0.16 * u]], shade(color, -0.32), { w: 0.2 * u, p: 0.45, hand: 0.15 });
      p.wax([[hipX - waistW * 1.05, waistY], [hipX + waistW * 1.05, waistY]], o.belt, { w: 0.42 * u, p: 1, hand: 0.2 });
      // the knot and its hanging ends
      const kx = hipX + f * 0.35 * u;
      p.spot(kx, waistY, 0.22 * u, shade(o.belt, -0.1), 1);
      for (const e of [-1, 1]) p.wax([[kx, waistY], [kx + e * 0.12 * u + f * 0.1 * u, waistY + 0.78 * u]], o.belt, { w: 0.16 * u, p: 1, hand: 0.4 });
    }
    p.outline(body, clothInk);
    // folds: a few long crayon creases that fan out toward the hem
    const nf = longHem ? 4 : 2;
    for (let i = 0; i < nf; i++) {
      const k = (i + 0.5) / nf - 0.5;
      const fx = hipX + k * flare * 1.3 + (R() - 0.5) * 0.15 * u;
      const top: Pt = [lerp(hipX, fx, 0.35), waistY + u * (0.5 + R() * 0.5)];
      const bot: Pt = [fx + k * 0.3 * u, hemBottom - u * (0.15 + R() * 0.2)];
      p.pen(smooth([top, [lerp(top[0], bot[0], 0.5) + k * 0.25 * u, lerp(top[1], bot[1], 0.5)], bot], false, 2), { ...clothInk, w: ink.w * 0.52, p: 0.42, dots: false });
    }
    if (longHem && pose !== 'sit') {
      // the hem ripples
      const wave: Pt[] = [];
      for (let i = 0; i <= 12; i++) {
        const t = i / 12;
        wave.push([lerp(hipX - flare, hipX + flare, t), hemBottom - 0.06 * u + Math.sin(t * Math.PI * 4 + R()) * 0.08 * u]);
      }
      p.pen(wave, { ...clothInk, w: ink.w * 0.48, p: 0.38, dots: false });
    }
  }
  if (o.necklace) {
    const nk = arc(hipX, shoulderY - 0.25 * u, 0.6 * u, 0.55 * u, 0.2, Math.PI - 0.2, 10);
    for (const q of nk) p.spot(q[0], q[1], u * 0.13, o.necklace);
  }

  // ---- neck & head
  const neck: Pt[] = [
    [hipX - 0.3 * u + f * 0.08 * u, shoulderY - 0.1 * u],
    [hipX - 0.28 * u + f * 0.1 * u, neckY - 0.35 * u],
    [hipX + 0.28 * u + f * 0.1 * u, neckY - 0.35 * u],
    [hipX + 0.3 * u + f * 0.08 * u, shoulderY - 0.1 * u],
  ];
  p.fill(neck, shade(skin, -0.09), { w: 4, p: 1, passes: 1, under: 0.9 });
  // Warm chin shadow falling onto the upper neck
  p.clip(neck, () => p.glaze(ellipse(hipX + f * 0.1 * u, neckY - 0.26 * u, 0.42 * u, 0.26 * u, 12), shade(skin, -0.36), 0.42));
  p.pen([neck[0], neck[1]], { ...skinInk, w: ink.w * 0.58, p: 0.58, dots: false });
  p.pen([neck[3], neck[2]], { ...skinInk, w: ink.w * 0.58, p: 0.58, dots: false });
  const [hx, hy] = headC;
  // the head lives in its own layer and nods a little about the neck, unless the
  // whole figure already moves (then it moves with it)
  const bodyLayer = p.layerName;
  const bodyAnim = p.layerAnim;
  const tag = `${bodyLayer}:${Math.round(hx)},${Math.round(hy)}`;
  const neckPt: Pt = [hipX + f * 0.08 * u, shoulderY - 0.15 * u];
  const nod = (0.025 + R() * 0.02) * (child ? 1.4 : 1);
  // a puppet: head, eyes, eyelids and arm are layers of one group, so a tap on the
  // figure sets them off together
  const puppet = o.still !== true && !bodyAnim;
  const headAnim = bodyAnim ?? { pivot: neckPt, rot: [nod, 4.2 + R() * 2.6, R()] as [number, number, number], group: tag };
  if (puppet) p.layer(`${tag}:head`, { rho: p.layerRho, anim: headAnim });
  const ear = ellipse(hx - f * headR * 0.82, hy + headR * 0.08, headR * 0.2, headR * 0.27, 12);
  const head = smooth(
    [
      [hx, hy - headR * 1.02],
      [hx + f * headR * 0.9, hy - headR * 0.55],
      [hx + f * headR * 1.0, hy + headR * 0.1],
      [hx + f * headR * 0.78, hy + headR * 0.72],
      [hx + f * headR * 0.2, hy + headR * 1.05],
      [hx - f * headR * 0.55, hy + headR * 0.85],
      [hx - f * headR * 0.98, hy + headR * 0.1],
      [hx - f * headR * 0.86, hy - headR * 0.6],
    ],
    true,
    2
  );
  p.fill(head, skin, { w: 5, p: 1, angle: 40, under: 0.88 });
  p.clip(head, () => {
    // Soft cheek/jaw shadow on the side away from light + warm forehead/cheekbone glow
    p.light(hx - f * headR * 0.92, hy + headR * 0.45, headR * 1.08, shade(skin, -0.38), 0.34);
    p.light(hx + f * headR * 0.28, hy - headR * 0.42, headR * 0.56, C.ivory, 0.22);
    // Layered warm crayon cheek blush (gentle rosy warmth on both cheeks)
    p.glaze(ellipse(hx + f * headR * 0.22, hy + headR * 0.34, headR * 0.27, headR * 0.16, 14), C.coral, 0.28);
    p.spot(hx + f * headR * 0.23, hy + headR * 0.34, headR * 0.13, C.rose, 0.52);
    p.glaze(ellipse(hx + f * headR * 0.74, hy + headR * 0.32, headR * 0.16, headR * 0.12, 12), C.coral, 0.2);
  });
  p.outline(head, { ...skinInk, w: ink.w * 0.86, p: 0.76 });
  const covered = o.hat === 'headscarf' || o.hat === 'hood';
  if (!covered) {
    p.fill(ear, shade(skin, -0.06), { w: 3, p: 1, passes: 1 });
    p.outline(ear, { ...skinInk, w: ink.w * 0.68, p: 0.72 });
  }
  if (!covered) p.pen([[hx - f * headR * 0.8, hy + headR * 0.02], [hx - f * headR * 0.84, hy + headR * 0.16]], { ...skinInk, w: Math.max(1.0, ink.w * 0.48), p: 0.58, dots: false, wobble: 0 });

  // Warm expressive storybook face (gentle almond eyes with iris warmth, lashes, soft nose, lively smile)
  const eyeY = hy - headR * 0.02;
  const e1: Pt = [hx + f * headR * 0.14, eyeY];
  const e2: Pt = [hx + f * headR * 0.58, eyeY - headR * 0.02];
  const er = Math.max(1.5, headR * 0.105);
  // Warm cream sclera, then the irises in their own layer so they can follow the pointer
  for (const e of [e1, e2]) p.glaze(ellipse(e[0], e[1], er * 1.32, er * 1.06, 12), '#fffaf0', 0.88);
  const faceLayer = p.layerName;
  if (puppet) p.layer(`${tag}:eyes`, { rho: p.layerRho, anim: { ...headAnim, look: { at: [(e1[0] + e2[0]) / 2, eyeY], r: er * 0.3 } } });
  for (const e of [e1, e2]) {
    // expressive dark iris + crisp primary & secondary catchlights
    p.dot(e[0] + f * er * 0.2, e[1] + er * 0.04, er * 0.96, C.cocoa, 0.96);
    p.dot(e[0] + f * er * 0.24, e[1] + er * 0.04, er * 0.56, 'dark', 0.95);
    p.dot(e[0] + f * er * 0.44, e[1] - er * 0.28, er * 0.34, 'white', 0.96);
    p.dot(e[0] - f * er * 0.12, e[1] + er * 0.26, er * 0.16, 'white', 0.65);
  }
  p.layer(faceLayer);
  for (const e of [e1, e2]) {
    // Expressive upper eyelid arc with subtle outer lash flick
    p.pen(
      [
        [e[0] - er * 1.38, e[1] - er * 0.18],
        [e[0], e[1] - er * 1.12],
        [e[0] + er * 1.42, e[1] - er * 0.32],
      ],
      { ink: 'dark', w: Math.max(1.25, headR * 0.054), p: 0.86, dots: false, wobble: 0, smooth: 1 }
    );
    // Whisper-soft lower lid shadow
    p.pen(
      [
        [e[0] - er * 0.85, e[1] + er * 0.88],
        [e[0] + er * 0.85, e[1] + er * 0.82],
      ],
      { ...skinInk, w: Math.max(0.8, headR * 0.028), p: 0.38, dots: false, wobble: 0 }
    );
  }
  const browC = o.hairColor && o.hair !== 'bald' ? o.hairColor : C.cocoa;
  // every face lifts or knits its brows a little differently
  const browTilt = (R() - 0.5) * 0.06;
  const browLift = o.mouth === 'open' ? 0.05 : (R() - 0.5) * 0.04;
  for (const e of [e1, e2]) {
    p.pen(
      [
        [e[0] - headR * 0.16, e[1] - headR * (0.24 + browTilt * (e === e1 ? 1 : -1) * f)],
        [e[0], e[1] - headR * (0.32 + browLift)],
        [e[0] + headR * 0.16, e[1] - headR * (0.25 - browTilt * (e === e1 ? 1 : -1) * f)],
      ],
      { ink: browC, w: Math.max(1.4, headR * 0.068), p: 0.8, dots: false, wobble: 0, smooth: 1 }
    );
  }
  // Gentle curved nose with subtle warm underside tint
  p.glaze(ellipse(hx + f * headR * 0.49, eyeY + headR * 0.31, headR * 0.1, headR * 0.065, 10), shade(skin, -0.22), 0.35);
  p.pen(
    [
      [hx + f * headR * 0.44, eyeY + headR * 0.14],
      [hx + f * headR * 0.56, eyeY + headR * 0.29],
      [hx + f * headR * 0.45, eyeY + headR * 0.34],
    ],
    { ink: shade(skin, -0.4), w: Math.max(1.2, ink.w * 0.66), p: 0.78, dots: false, wobble: 0, smooth: 1 }
  );
  p.dot(hx + f * headR * 0.42, eyeY + headR * 0.31, Math.max(0.8, headR * 0.03), shade(skin, -0.48), 0.7);
  const mouth = o.mouth ?? 'smile';
  const mx = hx + f * headR * 0.46;
  const my = hy + headR * 0.57;
  if (mouth === 'open') {
    // Charming D-shaped open storybook smile (curved upper arch, berry interior, tiny tooth glint)
    const openSmile = smooth(
      [
        [mx - headR * 0.2, my - headR * 0.05],
        [mx, my - headR * 0.01],
        [mx + headR * 0.19, my - headR * 0.06],
        [mx + headR * 0.14, my + headR * 0.14],
        [mx, my + headR * 0.18],
        [mx - headR * 0.14, my + headR * 0.12],
      ],
      true,
      2
    );
    p.fill(openSmile, shade(C.brick, -0.24), { w: 3, p: 1, passes: 1 });
    p.clip(openSmile, () => {
      // Soft tongue warmth at bottom + ivory upper tooth glint
      p.glaze(ellipse(mx, my + headR * 0.16, headR * 0.14, headR * 0.08, 10), C.coral, 0.75);
      p.glaze(ellipse(mx, my - headR * 0.03, headR * 0.14, headR * 0.05, 10), C.ivory, 0.82);
    });
    p.outline(openSmile, { ink: C.rust, w: Math.max(1.1, ink.w * 0.58), p: 0.78 });
  } else {
    p.pen(
      mouth === 'smile'
        ? [
            [mx - headR * 0.19, my - headR * 0.05],
            [mx, my + headR * 0.08],
            [mx + headR * 0.17, my - headR * 0.06],
          ]
        : [
            [mx - headR * 0.14, my],
            [mx + headR * 0.14, my],
          ],
      { ink: C.rust, w: Math.max(1.4, ink.w * 0.76), p: 0.85, dots: false, wobble: 0, smooth: 1 }
    );
    // soft lower lip highlight
    p.glaze(ellipse(mx, my + headR * (mouth === 'smile' ? 0.13 : 0.07), headR * 0.09, headR * 0.038, 10), C.rose, 0.48);
  }
  if (o.glasses) {
    for (const e of [e1, e2]) p.outline(ellipse(e[0], e[1], headR * 0.21, headR * 0.18, 14), { ink: 'dark', w: ink.w * 0.78, p: 0.9 });
    p.pen([[e1[0] + headR * 0.2, e1[1]], [e2[0] - headR * 0.2, e2[1]]], { ink: 'dark', w: ink.w * 0.7, dots: false, wobble: 0 });
  }

  drawBeard(p, o, headC, headR, f, ink.w);
  drawFrontHair(p, o, headC, headR, f, ink.w, R);
  drawHat(p, o, headC, headR, f, ink.w);

  // eyelids, shown only for the blink
  if (o.still !== true) {
    const headLayer = p.layerName;
    p.layer(`${tag}:blink`, { rho: p.layerRho, anim: { ...headAnim, blink: [3.2 + R() * 3.4, R()] } });
    for (const e of [e1, e2]) {
      const lid = ellipse(e[0], e[1] - er * 0.1, er * 1.55, er * 1.3, 12);
      p.fill(lid, shade(skin, -0.04), { w: 3, p: 1, passes: 1, under: 1 });
      p.pen([[e[0] - er * 1.4, e[1] + er * 0.15], [e[0], e[1] + er * 0.55], [e[0] + er * 1.4, e[1] + er * 0.1]], { ink: 'dark', w: Math.max(1.2, headR * 0.055), p: 0.85, dots: false, wobble: 0, smooth: 1 });
    }
    if (o.glasses) for (const e of [e1, e2]) p.outline(ellipse(e[0], e[1], headR * 0.21, headR * 0.18, 14), { ink: 'dark', w: ink.w * 0.78, p: 0.9 });
    p.layer(headLayer);
  }
  p.layer(bodyLayer);

  // near arm in front
  let nearHand: Pt;
  if (o.arm) {
    const back = p.layerName;
    const root = nearSide < 0 ? shoulders.l : shoulders.r;
    p.layer(o.arm.layer, { rho: p.layerRho, anim: { pivot: root, rot: o.arm.rot, group: puppet ? tag : undefined } });
    nearHand = drawArm(nearSide, nearTarget, true);
    p.layer(back);
  } else {
    nearHand = drawArm(nearSide, nearTarget, true);
  }
  const hands = nearSide < 0 ? { l: nearHand, r: farHand } : { l: farHand, r: nearHand };
  if (puppet) {
    const top = hy - headR * 1.2;
    const xs = [hipX - sw * 1.5, hipX + sw * 1.5, hands.l[0], hands.r[0], hx - headR, hx + headR];
    const x0 = Math.min(...xs);
    const x1 = Math.max(...xs);
    p.hot(tag, [[x0, top], [x1, top], [x1, y], [x0, y]]);
  }
  return { head: headC, headR, hands, shoulders, lap };
}

function drawBackHair(p: Painter, o: PersonOpts, c: Pt, r: number, shoulderY: number, u: number, f: number): void {
  const style = o.hair ?? 'short';
  if (o.hat === 'headscarf' || o.hat === 'hood') {
    const color = o.hatColor ?? C.rose;
    const drape: Pt[] = smooth(
      [
        [c[0] - r * 1.25, c[1] - r * 0.2],
        [c[0], c[1] - r * 1.35],
        [c[0] + r * 1.25, c[1] - r * 0.2],
        [c[0] + r * 1.5, shoulderY + u * 1.2],
        [c[0] - r * 1.5, shoulderY + u * 1.2],
      ],
      true,
      2
    );
    p.fill(drape, color, { w: 6, p: 0.95, angle: 70 });
    p.outline(drape, { w: Math.max(1.6, u * 0.16), p: 0.85 });
    return;
  }
  const color = o.hairColor ?? C.cocoa;
  if (style === 'long' || style === 'wig' || style === 'braid' || style === 'bob') {
    const len = style === 'bob' ? r * 1.0 : style === 'wig' ? r * 2.4 : r * 2.2;
    const back: Pt[] = smooth(
      [
        [c[0] - r * 1.1, c[1] - r * 0.3],
        [c[0], c[1] - r * 1.15],
        [c[0] + r * 1.1, c[1] - r * 0.3],
        [c[0] + r * (style === 'bob' ? 1.05 : 0.95) * (f > 0 ? 0.3 : 1), c[1] + len],
        [c[0] - r * (style === 'bob' ? 1.05 : 0.95) * (f < 0 ? 0.3 : 1), c[1] + len],
      ],
      true,
      2
    );
    p.fill(back, color, { w: 6, p: 1, angle: 80 });
    p.clip(back, () => {
      // combed strands, light and dark, falling from the crown
      const Rs = rng('strands', c[0], c[1]);
      for (let i = 0; i < 9; i++) {
        const t = (i + 0.5) / 9;
        const sx = c[0] + (t - 0.5) * r * 2.1;
        p.pen(smooth([[sx, c[1] - r * 0.9], [sx + (Rs() - 0.5) * r * 0.3, c[1] + len * 0.4], [sx + (t - 0.5) * r * 0.4, c[1] + len]], false, 2), { ink: shade(color, i % 2 ? 0.2 : -0.22), w: Math.max(1, u * 0.09), p: 0.55, dots: false });
      }
    });
    p.outline(back, { w: Math.max(1.6, u * 0.16), p: 0.8 });
    if (style === 'wig') {
      const R = rng('wig', c[0], c[1]);
      for (let i = 0; i < 14; i++) {
        const t = i / 13;
        const side = i % 2 === 0 ? -1 : 1;
        const q: Pt = [c[0] + side * r * (0.85 + R() * 0.25), c[1] + lerp(-0.2, 2.1, t) * r];
        p.spot(q[0], q[1], r * 0.28, shade(color, (R() - 0.5) * 0.2));
        p.outline(ellipse(q[0], q[1], r * 0.26, r * 0.24, 10), { w: 1.4, p: 0.5 });
      }
    }
  }
}

function drawFrontHair(p: Painter, o: PersonOpts, c: Pt, r: number, f: number, w: number, R: () => number): void {
  const style = o.hair ?? 'short';
  if (style === 'none' || o.hat === 'headscarf' || o.hat === 'hood' || o.hat === 'turban') return;
  const color = o.hairColor ?? C.cocoa;
  const ink = { w, p: 0.8 };
  const P = (a: number, k: number): Pt => {
    const ang = f > 0 ? a : Math.PI - a;
    return [c[0] + Math.cos(ang) * r * k, c[1] + Math.sin(ang) * r * k];
  };
  const deg = Math.PI / 180;
  if (style === 'bald') {
    // a horseshoe fringe hugging the back of the head, ragged at its edge
    const band: Pt[] = [];
    const n = 14;
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const a = lerp(128, 228, t) * deg;
      const swell = Math.sin(Math.PI * t);
      band.push(P(a, 0.98 + swell * 0.16 + (i % 2) * 0.05 * swell));
    }
    for (let i = n; i >= 0; i--) {
      const t = i / n;
      band.push(P(lerp(128, 228, t) * deg, 0.9 - Math.sin(Math.PI * t) * 0.1));
    }
    const fringe = smooth(band, true, 2);
    p.fill(fringe, color, { w: 4, p: 1, angle: 70 });
    p.clip(fringe, () => {
      for (let i = 0; i < 6; i++) {
        const a = lerp(135, 220, i / 5) * deg;
        p.wax([P(a, 0.86), P(a + 4 * deg, 1.16)], shade(color, i % 2 ? 0.16 : -0.14), { w: r * 0.07, p: 0.8, hand: 0.6 });
      }
    });
    p.pen(smooth(band.slice(0, n + 1), false, 2), { ...ink, w: w * 0.8, dots: false });
    p.glaze(ellipse(c[0] + f * r * 0.15, c[1] - r * 0.6, r * 0.35, r * 0.16, 12, -0.3 * f), C.ivory, 0.35);
    return;
  }
  if (style === 'curly' || style === 'wig') {
    // Rich sculpted curly crown: deep base shadow curls + varied mid curls + sunlit top curls + loose wisps
    for (let i = 0; i < 9; i++) {
      const a = lerp(146, 336, i / 8) * deg;
      const q = P(a, 0.98);
      p.spot(q[0], q[1], r * (0.32 + R() * 0.1), shade(color, -0.22));
    }
    for (let i = 0; i < 13; i++) {
      const a = lerp(148, 338, i / 12) * deg;
      const q = P(a, 0.9 + (i % 2) * 0.14);
      const rad = r * (0.28 + R() * 0.11);
      p.spot(q[0], q[1], rad, shade(color, (R() - 0.42) * 0.24));
      if (i % 2 === 0) {
        p.pen(arc(q[0], q[1], rad * 0.72, rad * 0.68, a - 1.1, a + 0.9, 8), { ink: shade(color, -0.34), w: w * 0.65, p: 0.6, dots: false });
      }
    }
    // Sunlit crown curl highlights
    for (let i = 0; i < 5; i++) {
      const a = lerp(210, 315, i / 4) * deg;
      const q = P(a, 1.02);
      p.spot(q[0], q[1], r * 0.18, shade(color, 0.22), 0.75);
    }
    // Loose wispy tendril by the temple
    p.pen(smooth([P(332 * deg, 0.88), P(348 * deg, 1.02), P(358 * deg, 0.92)], false, 2), { ink: shade(color, -0.25), w: w * 0.55, p: 0.65, dots: false });
    return;
  }
  const front = style === 'crop' ? 300 : 324;
  const outer: Pt[] = [];
  for (let a = 148; a <= front; a += 12) outer.push(P(a * deg, (style === 'crop' ? 1.05 : 1.13) + Math.sin(a * 0.12) * 0.03));
  const inner: Pt[] = [
    P(front * deg, 0.82),
    [c[0] + f * r * 0.42, c[1] - r * 0.56],
    [c[0] + f * r * 0.08, c[1] - r * 0.42],
    [c[0] - f * r * 0.34, c[1] - r * 0.38],
    [c[0] - f * r * 0.6, c[1] - r * 0.12],
    P(164 * deg, 0.9),
  ];
  const cap = smooth([...outer, ...inner], true, 2);
  p.fill(cap, color, { w: 5, p: 1, angle: 20 + f * 30 });
  // Combed strands + sunlit crown sheen + underside hairline shadow
  p.clip(cap, () => {
    p.glaze(ellipse(c[0] + f * r * 0.18, c[1] - r * 0.78, r * 0.62, r * 0.24, 14, -0.2 * f), shade(color, 0.26), 0.34);
    for (let i = 0; i < 11; i++) {
      const a = lerp(158, front - 8, i / 10) * deg;
      const tone = shade(color, i % 2 ? 0.24 : -0.22);
      p.wax([P(a - 6 * deg, 1.08), P(a + 8 * deg, 0.68)], tone, { w: Math.max(1.5, r * 0.085), p: 0.78, hand: 0.4 });
    }
  });
  p.outline(cap, { ink: shade(color, -0.4), w: w * 0.88, p: 0.78 });
  // Feathered fringe wisps & stray crown locks so hair feels alive, never a rigid helmet
  for (let i = 0; i < 4; i++) {
    const a = (195 + i * 32) * deg;
    p.pen(smooth([P(a, 1.06), P(a + 10 * deg, 0.92), P(a + 22 * deg, 0.78)], false, 2), { ink: shade(color, -0.3), w: w * 0.55, p: 0.58, dots: false });
  }
  p.pen(smooth([P(305 * deg, 0.82), P(322 * deg, 0.74), P(336 * deg, 0.84)], false, 2), { ink: shade(color, -0.22), w: w * 0.62, p: 0.65, dots: false });
  p.pen(smooth([P(230 * deg, 1.08), P(248 * deg, 1.2), P(264 * deg, 1.12)], false, 2), { ink: shade(color, -0.2), w: w * 0.52, p: 0.55, dots: false });
  if (style === 'bun') {
    const b = P(215 * deg, 1.18);
    const bun = ellipse(b[0], b[1], r * 0.44, r * 0.39, 16);
    p.fill(bun, color, { w: 4, p: 1, passes: 1 });
    p.clip(bun, () => {
      p.pen(arc(b[0], b[1], r * 0.26, r * 0.22, 0.3, Math.PI * 1.4, 10), { ink: shade(color, 0.24), w: w * 0.65, p: 0.65, dots: false });
    });
    p.outline(bun, { ink: shade(color, -0.4), w: w * 0.85, p: 0.78 });
  }
  if (style === 'braid') {
    const b0 = P(160 * deg, 1.0);
    for (let i = 0; i < 5; i++) {
      const q: Pt = [b0[0] - f * r * 0.1, b0[1] + r * (0.4 + i * 0.38)];
      const s = ellipse(q[0], q[1], r * 0.22, r * 0.24, 10);
      p.fill(s, color, { w: 3, p: 1, passes: 1 });
      p.outline(s, { ink: shade(color, -0.4), w: w * 0.68, p: 0.75 });
    }
  }
}

function drawBeard(p: Painter, o: PersonOpts, c: Pt, r: number, f: number, w: number): void {
  const b = o.beard ?? 'none';
  if (b === 'none') return;
  const color = o.beardColor ?? o.hairColor ?? C.cocoa;
  if (b === 'moustache') {
    const m: Pt = [c[0] + f * r * 0.55, c[1] + r * 0.5];
    p.wax([[m[0] - r * 0.28, m[1] + r * 0.06], [m[0], m[1] - r * 0.02], [m[0] + r * 0.28, m[1] + r * 0.06]], color, { w: r * 0.16, p: 1, hand: 0 });
    return;
  }
  const deep = b === 'full' ? 1.55 : 1.18;
  const shape: Pt[] = smooth(
    [
      [c[0] - f * r * 0.7, c[1] + r * 0.05],
      [c[0] - f * r * 0.55, c[1] + r * 0.75],
      [c[0] + f * r * 0.1, c[1] + r * deep],
      [c[0] + f * r * 0.75, c[1] + r * (deep - 0.35)],
      [c[0] + f * r * 0.92, c[1] + r * 0.42],
      [c[0] + f * r * 0.72, c[1] + r * 0.47],
      [c[0] + f * r * 0.3, c[1] + r * 0.5],
      [c[0] - f * r * 0.3, c[1] + r * 0.3],
    ],
    true,
    2
  );
  p.fill(shape, color, { w: 4, p: 1, angle: 80 });
  p.clip(shape, () => {
    // wavy strands, lighter and darker, combed down from the cheeks
    const Rb = rng('beard', c[0], c[1]);
    for (let i = 0; i < 10; i++) {
      const t = i / 9;
      const sx = c[0] + f * r * lerp(-0.6, 0.85, t);
      const top = c[1] + r * lerp(0.1, 0.45, Math.abs(t - 0.2));
      const pts: Pt[] = [];
      for (let k = 0; k <= 4; k++) pts.push([sx + Math.sin(k * 1.7 + i) * r * 0.05 + f * k * r * 0.02, top + (k / 4) * r * (deep - 0.2) * (1 - Math.abs(t - 0.45) * 0.5)]);
      p.pen(pts, { ink: shade(color, i % 2 ? 0.24 : -0.24), w: Math.max(0.9, w * 0.5), p: 0.55 + Rb() * 0.2, dots: false });
    }
  });
  p.outline(shape, { w, p: 0.75 });
  // the mouth shows through the beard as a small lip
  const lip = ellipse(c[0] + f * r * 0.5, c[1] + r * 0.66, r * 0.15, r * 0.06, 12);
  p.fill(lip, C.rose, { w: 2, p: 1, passes: 1 });
  p.pen([[c[0] + f * r * 0.36, c[1] + r * 0.64], [c[0] + f * r * 0.5, c[1] + r * 0.68], [c[0] + f * r * 0.64, c[1] + r * 0.63]], { ink: C.rust, w: w * 0.6, p: 0.8, dots: false, wobble: 0 });
}

function drawHat(p: Painter, o: PersonOpts, c: Pt, r: number, f: number, w: number): void {
  const hat = o.hat ?? 'none';
  if (hat === 'none') return;
  const color = o.hatColor ?? C.ivory;
  const ink = { w, p: 0.85 };
  if (hat === 'turban') {
    const t = ellipse(c[0] - f * r * 0.05, c[1] - r * 0.62, r * 1.18, r * 0.66, 30);
    p.fill(t, color, { w: 5, p: 1, angle: -15 * f });
    p.outline(t, ink);
    for (let i = 0; i < 3; i++) {
      p.pen(arc(c[0] - f * r * 0.05, c[1] - r * (0.5 + i * 0.22), r * (1.05 - i * 0.18), r * 0.35, Math.PI * 1.05, Math.PI * 1.95, 12), { ...ink, w: w * 0.7, p: 0.6, dots: false });
    }
    return;
  }
  if (hat === 'guan') {
    // a Han scholar's small cap of black gauze over the topknot, held on by a hairpin
    const t = smooth(
      [
        [c[0] - r * 0.5, c[1] - r * 0.82],
        [c[0] - r * 0.46, c[1] - r * 1.42],
        [c[0] + r * 0.06, c[1] - r * 1.62],
        [c[0] + r * 0.46, c[1] - r * 1.4],
        [c[0] + r * 0.5, c[1] - r * 0.82],
      ],
      true,
      2
    );
    p.fill(t, color, { w: 4, p: 1, passes: 1, angle: 70 });
    p.outline(t, ink);
    p.wax([[c[0] - r * 0.78, c[1] - r * 1.12], [c[0] + r * 0.78, c[1] - r * 1.2]], C.gold, { w: r * 0.08, p: 1, hand: 0 });
    // the ties under the chin
    p.pen([[c[0] - r * 0.46, c[1] - r * 0.86], [c[0] - r * 0.62, c[1] + r * 0.2], [c[0] - r * 0.2, c[1] + r * 0.98]], { ink: shade(color, 0.3), w: w * 0.5, p: 0.6, dots: false });
    return;
  }
  if (hat === 'kufi') {
    const t = [...arc(c[0], c[1] - r * 0.55, r * 0.95, r * 0.6, Math.PI, Math.PI * 2, 16)] as Pt[];
    p.fill(t, color, { w: 4, p: 1, passes: 1 });
    p.outline(t, ink);
    return;
  }
  if (hat === 'cap' || hat === 'beret') {
    const t = smooth(
      [
        [c[0] - r * 1.05, c[1] - r * 0.35],
        [c[0] - r * 0.6, c[1] - r * 1.25],
        [c[0] + f * r * 0.5, c[1] - r * 1.35],
        [c[0] + f * r * 1.25, c[1] - r * 0.7],
        [c[0] + f * r * 1.0, c[1] - r * 0.4],
      ],
      true,
      2
    );
    p.fill(t, color, { w: 4, p: 1, angle: 30 });
    p.outline(t, ink);
    return;
  }
  if (hat === 'tricorne') {
    // a cocked hat: low crown, brim turned up into three horns, one pointing forward
    const crown = smooth([[c[0] - r * 0.8, c[1] - r * 0.6], [c[0] - r * 0.6, c[1] - r * 1.25], [c[0] + r * 0.6, c[1] - r * 1.3], [c[0] + r * 0.82, c[1] - r * 0.6]], true, 2);
    p.fill(crown, shade(color, 0.08), { w: 4, p: 1, angle: 70 });
    p.outline(crown, ink);
    const brim: Pt[] = smooth(
      [
        [c[0] - f * r * 1.5, c[1] - r * 0.95],
        [c[0] - f * r * 0.9, c[1] - r * 1.15],
        [c[0] - f * r * 0.1, c[1] - r * 0.95],
        [c[0] + f * r * 0.75, c[1] - r * 1.25],
        [c[0] + f * r * 1.35, c[1] - r * 0.62],
        [c[0] + f * r * 0.55, c[1] - r * 0.45],
        [c[0] - f * r * 0.6, c[1] - r * 0.52],
      ],
      true,
      2
    );
    p.fill(brim, color, { w: 4, p: 1, angle: 20 });
    // gold braid along the turned-up edge
    p.wax(smooth([[c[0] - f * r * 1.45, c[1] - r * 0.95], [c[0] - f * r * 0.9, c[1] - r * 1.12], [c[0] - f * r * 0.1, c[1] - r * 0.92], [c[0] + f * r * 0.75, c[1] - r * 1.2], [c[0] + f * r * 1.3, c[1] - r * 0.64]], false, 2), C.marigold, { w: r * 0.09, p: 1, hand: 0.2 });
    p.outline(brim, ink);
    return;
  }
  if (hat === 'tophat') {
    const brim = ellipse(c[0], c[1] - r * 0.7, r * 1.35, r * 0.22, 20);
    const crown: Pt[] = [
      [c[0] - r * 0.85, c[1] - r * 0.75],
      [c[0] - r * 0.9, c[1] - r * 2.2],
      [c[0] + r * 0.9, c[1] - r * 2.2],
      [c[0] + r * 0.85, c[1] - r * 0.75],
    ];
    p.fill(crown, color, { w: 5, p: 1, angle: 80 });
    p.fill(brim, color, { w: 4, p: 1, passes: 1 });
    p.outline(crown, ink);
    p.outline(brim, ink);
    return;
  }
  if (hat === 'plume') {
    // a cloth band round the head, a jade bead at the front and long feathers standing at the back
    const fc = [C.forest, C.teal, C.leaf];
    for (let i = 0; i < 3; i++) {
      const base: Pt = [c[0] - f * r * (0.3 + i * 0.18), c[1] - r * 0.8];
      const tip: Pt = [base[0] - f * r * (0.5 + i * 0.45), base[1] - r * (1.7 - i * 0.25)];
      const mid: Pt = [(base[0] + tip[0]) / 2 + f * r * 0.12, (base[1] + tip[1]) / 2];
      const feather = smooth([base, [mid[0] - r * 0.16, mid[1]], tip, [mid[0] + r * 0.16, mid[1]]], true, 2);
      p.fill(feather, fc[i], { w: 3, p: 1, passes: 1, angle: 70 });
      p.pen([base, mid, tip], { ink: shade(fc[i], 0.4), w: w * 0.5, p: 0.7, dots: false });
      p.outline(feather, { w: w * 0.7, p: 0.75 });
    }
    p.wax(arc(c[0], c[1] - r * 0.15, r * 1.02, r * 0.75, Math.PI * 1.02, Math.PI * 1.98, 14), color, { w: r * 0.24, p: 1, hand: 0 });
    p.fill(ellipse(c[0] + f * r * 0.45, c[1] - r * 0.78, r * 0.14, r * 0.12, 10), C.mint, { w: 2, p: 1, passes: 1 });
    return;
  }
  if (hat === 'band') {
    p.wax(arc(c[0], c[1] - r * 0.15, r * 1.02, r * 0.75, Math.PI * 1.02, Math.PI * 1.98, 14), color, { w: r * 0.2, p: 1, hand: 0 });
    return;
  }
  if (hat === 'headscarf' || hat === 'hood') {
    const color2 = o.hatColor ?? C.rose;
    // the cloth covers the crown and frames the face down to the jaw
    const P = (deg: number, k: number): Pt => [c[0] + Math.cos((deg * Math.PI) / 180) * r * k, c[1] + Math.sin((deg * Math.PI) / 180) * r * k];
    const outer: Pt[] = [];
    for (let a = 150; a <= 390; a += 15) outer.push(P(a, 1.2));
    const inner: Pt[] = [
      [c[0] + r * 0.95, c[1] + r * 0.55],
      [c[0] + r * 0.9, c[1] - r * 0.15],
      [c[0] + r * 0.45 * f, c[1] - r * 0.5],
      [c[0] - r * 0.3 * f, c[1] - r * 0.45],
      [c[0] - r * 0.9, c[1] - r * 0.15],
      [c[0] - r * 0.95, c[1] + r * 0.55],
    ];
    const cloth = smooth([...outer, ...inner], true, 2);
    p.fill(cloth, color2, { w: 6, p: 1, angle: 60 + f * 20 });
    p.clip(cloth, () => {
      // folds sweeping back from the brow
      for (let i = 0; i < 4; i++) {
        const a = 200 + i * 35;
        p.pen(smooth([P(a, 0.75), P(a + 10, 1.0), P(a + 22, 1.18)], false, 2), { ink: shade(color2, -0.3), w: w * 0.5, p: 0.6, dots: false });
      }
    });
    p.outline(cloth, { ...ink, dots: false });
  }
}

/** Little cat, sitting, with warm shadow, inner ears, bright eyes & whiskers. */
export function cat(p: Painter, x: number, y: number, s: number, color: string = C.tangerine, f = 1): void {
  p.glaze(ellipse(x, y + s * 0.02, s * 0.6, s * 0.12, 16), C.indigo, 0.18);
  const dark = color === C.charcoal;
  const stripe = shade(color, dark ? 0.18 : -0.28);
  const line = { w: Math.max(1.2, s * 0.035), p: 0.8 };
  // one silhouette: haunch, back, neck, chest and the straight front legs
  const body = smooth(
    [
      [x - f * s * 0.44, y],
      [x - f * s * 0.52, y - s * 0.32],
      [x - f * s * 0.36, y - s * 0.66],
      [x - f * s * 0.05, y - s * 0.86],
      [x + f * s * 0.28, y - s * 0.74],
      [x + f * s * 0.34, y - s * 0.4],
      [x + f * s * 0.36, y - s * 0.04],
      [x + f * s * 0.1, y],
    ],
    true,
    2
  );
  p.fill(body, color, { w: 5, p: 1, angle: 60 });
  p.clip(body, () => {
    // a pale bib down the chest, and tabby stripes across the back
    p.fill(ellipse(x + f * s * 0.2, y - s * 0.5, s * 0.15, s * 0.3, 14), dark ? C.ivory : shade(color, 0.3), { w: 4, p: 0.9, passes: 1 });
    if (!dark) for (let i = 0; i < 4; i++) {
      const sy = y - s * (0.7 - i * 0.15);
      p.pen(smooth([[x - f * s * 0.55, sy + s * 0.05], [x - f * s * 0.3, sy - s * 0.03], [x - f * s * 0.12, sy + s * 0.04]], false, 2), { ink: stripe, w: s * 0.05, p: 0.8, dots: false });
    }
  });
  p.outline(body, line);
  // the hind leg folded under the haunch, and the two front legs
  p.pen(smooth([[x - f * s * 0.02, y - s * 0.02], [x - f * s * 0.1, y - s * 0.3], [x - f * s * 0.36, y - s * 0.36], [x - f * s * 0.42, y - s * 0.12]], false, 2), { ...line, w: line.w * 0.8, dots: false });
  p.pen([[x + f * s * 0.2, y - s * 0.34], [x + f * s * 0.2, y - s * 0.03]], { ...line, w: line.w * 0.7, dots: false });
  for (const k of [0.13, 0.31]) {
    const paw = ellipse(x + f * s * k, y - s * 0.03, s * 0.08, s * 0.045, 10);
    p.fill(paw, dark ? C.ivory : shade(color, 0.25), { w: 2, p: 1, passes: 1 });
    p.outline(paw, { ...line, w: line.w * 0.7 });
  }
  // the tail wraps round in front of the paws and curls up at the tip
  const tail = smooth([[x - f * s * 0.44, y - s * 0.05], [x - f * s * 0.2, y + s * 0.04], [x + f * s * 0.2, y + s * 0.03], [x + f * s * 0.46, y - s * 0.06], [x + f * s * 0.5, y - s * 0.18]], false, 2);
  p.wax(tail, color, { w: s * 0.12, p: 1, hand: 0.2 });
  if (!dark) for (let i = 1; i < 4; i++) {
    const q = tail[Math.floor((tail.length - 1) * (i / 4))];
    p.pen([[q[0], q[1] - s * 0.05], [q[0] + f * s * 0.02, q[1] + s * 0.05]], { ink: stripe, w: s * 0.035, p: 0.8, dots: false });
  }
  // head: round cheeks, ears with pink insides, stripes on the brow
  const hx = x + f * s * 0.1;
  const hy = y - s * 1.0;
  const head = smooth([[hx - s * 0.3, hy + s * 0.02], [hx - s * 0.26, hy - s * 0.18], [hx, hy - s * 0.26], [hx + s * 0.26, hy - s * 0.18], [hx + s * 0.3, hy + s * 0.02], [hx + s * 0.18, hy + s * 0.2], [hx, hy + s * 0.24], [hx - s * 0.18, hy + s * 0.2]], true, 2);
  for (const e of [-1, 1]) {
    const ear: Pt[] = [[hx + e * s * 0.27, hy - s * 0.08], [hx + e * s * 0.24, hy - s * 0.42], [hx + e * s * 0.06, hy - s * 0.22]];
    p.fill(ear, color, { w: 3, p: 1, passes: 1 });
    p.fill(ear.map(([ax, ay]) => [lerp(ax, hx + e * s * 0.19, 0.4), lerp(ay, hy - s * 0.24, 0.4)] as Pt), C.blush, { w: 2, p: 1, passes: 1 });
    p.outline(ear, line);
  }
  p.fill(head, color, { w: 4, p: 1, passes: 1 });
  p.clip(head, () => {
    if (!dark) for (const dx of [-0.08, 0, 0.08]) p.pen([[hx + dx * s, hy - s * 0.25], [hx + dx * s * 1.3, hy - s * 0.12]], { ink: stripe, w: s * 0.03, p: 0.8, dots: false });
    p.fill(ellipse(hx, hy + s * 0.12, s * 0.16, s * 0.1, 12), dark ? C.ivory : shade(color, 0.3), { w: 2, p: 0.9, passes: 1 });
  });
  p.outline(head, line);
  // almond eyes with slit pupils
  for (const e of [-1, 1]) {
    const ex = hx + e * s * 0.11;
    const ey = hy - s * 0.03;
    const eye: Pt[] = smooth([[ex - s * 0.06, ey], [ex, ey - s * 0.045], [ex + s * 0.06, ey], [ex, ey + s * 0.045]], true, 2);
    p.fill(eye, C.lemon, { w: 2, p: 1, passes: 1 });
    p.wax([[ex, ey - s * 0.035], [ex, ey + s * 0.035]], C.night, { w: Math.max(1.2, s * 0.022), p: 1, hand: 0 });
    p.outline(eye, { ...line, w: line.w * 0.6 });
  }
  const nose: Pt[] = [[hx - s * 0.035, hy + s * 0.06], [hx + s * 0.035, hy + s * 0.06], [hx, hy + s * 0.1]];
  p.fill(nose, C.blush, { w: 2, p: 1, passes: 1 });
  // a little ω under the nose: each side dips and turns up again
  for (const e of [-1, 1]) p.pen(smooth([[hx, hy + s * 0.1], [hx + e * s * 0.03, hy + s * 0.15], [hx + e * s * 0.075, hy + s * 0.13]], false, 2), { ...line, w: line.w * 0.55, dots: false });
  for (const side of [-1, 1]) {
    for (const dy of [-0.02, 0.03]) {
      p.pen(
        [
          [hx + side * s * 0.12, hy + s * (0.1 + dy)],
          [hx + side * s * 0.42, hy + s * (0.07 + dy * 2)],
        ],
        { ink: dark ? 'white' : 'dark', w: 1, p: 0.55, dots: false, wobble: 0 }
      );
    }
  }
}

/** Hopping rabbit with ground shadow & soft inner ears. */
export function rabbit(p: Painter, x: number, y: number, s: number, color: string = C.stone, f = 1): void {
  p.glaze(ellipse(x, y + s * 0.02, s * 0.58, s * 0.11, 16), C.indigo, 0.16);
  const line = { w: Math.max(1.1, s * 0.03), p: 0.8 };
  // crouched: a round rump, the back sloping to the shoulders, a front paw tucked in
  const body = smooth(
    [
      [x - f * s * 0.5, y - s * 0.05],
      [x - f * s * 0.56, y - s * 0.38],
      [x - f * s * 0.3, y - s * 0.66],
      [x + f * s * 0.12, y - s * 0.62],
      [x + f * s * 0.36, y - s * 0.42],
      [x + f * s * 0.38, y - s * 0.08],
      [x + f * s * 0.2, y],
    ],
    true,
    2
  );
  p.fill(body, color, { w: 5, p: 1, angle: 50 });
  p.clip(body, () => p.fill(ellipse(x + f * s * 0.15, y - s * 0.22, s * 0.2, s * 0.18, 12), shade(color, 0.18), { w: 3, p: 0.8, passes: 1 }));
  p.outline(body, line);
  p.pen(smooth([[x - f * s * 0.05, y - s * 0.02], [x - f * s * 0.12, y - s * 0.3], [x - f * s * 0.38, y - s * 0.34]], false, 2), { ...line, w: line.w * 0.7, dots: false });
  const paw = ellipse(x + f * s * 0.3, y - s * 0.03, s * 0.12, s * 0.05, 10);
  p.fill(paw, shade(color, 0.12), { w: 2, p: 1, passes: 1 });
  p.outline(paw, { ...line, w: line.w * 0.7 });
  p.spot(x - f * s * 0.54, y - s * 0.32, s * 0.13, C.ivory);
  // long ears laid back, then the head over them
  for (const k of [0, 1]) {
    const ear = ellipse(x + f * s * (0.22 + k * 0.1), y - s * 0.98, s * 0.08, s * 0.27, 12, f * (-0.35 + k * 0.25));
    p.fill(ear, color, { w: 3, p: 1, passes: 1 });
    p.fill(ellipse(x + f * s * (0.22 + k * 0.1), y - s * 0.97, s * 0.035, s * 0.17, 8, f * (-0.35 + k * 0.25)), C.blush, { w: 2, p: 0.9, passes: 1 });
    p.outline(ear, line);
  }
  const head = smooth([[x + f * s * 0.14, y - s * 0.62], [x + f * s * 0.18, y - s * 0.8], [x + f * s * 0.4, y - s * 0.84], [x + f * s * 0.56, y - s * 0.66], [x + f * s * 0.48, y - s * 0.54], [x + f * s * 0.28, y - s * 0.52]], true, 2);
  p.fill(head, color, { w: 3, p: 1, passes: 1 });
  p.outline(head, line);
  p.dot(x + f * s * 0.38, y - s * 0.72, Math.max(1.6, s * 0.035), 'dark');
  p.dot(x + f * s * 0.39, y - s * 0.735, Math.max(0.6, s * 0.012), 'white', 0.9);
  p.dot(x + f * s * 0.55, y - s * 0.64, Math.max(1.2, s * 0.025), C.blush);
  for (const dy of [-0.02, 0.03]) p.pen([[x + f * s * 0.5, y - s * (0.62 + dy)], [x + f * s * 0.72, y - s * (0.64 + dy * 2)]], { ink: 'dark', w: 0.8, p: 0.45, dots: false, wobble: 0 });
}

/** Long-legged wading bird. With `curved`, a sacred ibis: white, with a bare black head and neck and dark plumes. */
export function wader(p: Painter, x: number, y: number, s: number, color: string = C.ivory, beak: string = C.charcoal, f = 1, curved = false): void {
  const line = { w: Math.max(1.2, s * 0.016), p: 0.8 };
  const legC = curved ? C.charcoal : C.ochre;
  for (const k of [-1, 1]) {
    p.pen([[x + k * s * 0.07, y - s * 0.56], [x + k * s * 0.06 + f * s * 0.02, y - s * 0.3], [x + k * s * 0.09, y]], { ink: legC, w: Math.max(1.6, s * 0.022), p: 0.9, dots: false, wobble: 0 });
    p.pen([[x + k * s * 0.09 - f * s * 0.05, y], [x + k * s * 0.09 + f * s * 0.08, y]], { ink: legC, w: 1.2, p: 0.85, dots: false, wobble: 0 });
  }
  p.glaze(ellipse(x, y + s * 0.01, s * 0.25, s * 0.04, 12), C.indigo, 0.16);
  // tail plumes behind the body
  if (curved) for (let k = 0; k < 3; k++) p.wax([[x - f * s * 0.2, y - s * 0.66], [x - f * s * (0.42 + k * 0.03), y - s * (0.56 - k * 0.04)]], C.charcoal, { w: s * 0.05, p: 1, hand: 0.4 });
  const body = smooth([[x - f * s * 0.36, y - s * 0.6], [x - f * s * 0.1, y - s * 0.84], [x + f * s * 0.24, y - s * 0.82], [x + f * s * 0.3, y - s * 0.66], [x + f * s * 0.05, y - s * 0.52]], true, 2);
  p.fill(body, color, { w: 4, p: 1, angle: 20 });
  p.clip(body, () => {
    for (let k = 0; k < 3; k++) p.pen(smooth([[x - f * s * (0.28 - k * 0.1), y - s * 0.72], [x - f * s * (0.15 - k * 0.1), y - s * 0.64], [x - f * s * (0.02 - k * 0.1), y - s * 0.6]], false, 2), { ink: shade(color, -0.2), w: 1, p: 0.6, dots: false });
  });
  p.outline(body, line);
  const neckC = curved ? C.charcoal : color;
  const neck = smooth([[x + f * s * 0.2, y - s * 0.78], [x + f * s * 0.34, y - s * 0.98], [x + f * s * 0.22, y - s * 1.16]], false, 2);
  p.wax(neck, neckC, { w: s * 0.07, p: 1, hand: 0 });
  const head = ellipse(x + f * s * 0.25, y - s * 1.2, s * 0.075, s * 0.065, 12);
  p.fill(head, neckC, { w: 3, p: 1, passes: 1 });
  p.dot(x + f * s * 0.27, y - s * 1.22, Math.max(1, s * 0.012), curved ? 'white' : 'dark', 0.9);
  const bk = curved
    ? smooth([[x + f * s * 0.3, y - s * 1.2], [x + f * s * 0.48, y - s * 1.14], [x + f * s * 0.58, y - s * 0.98]], false, 2)
    : ([[x + f * s * 0.3, y - s * 1.2], [x + f * s * 0.55, y - s * 1.16]] as Pt[]);
  p.pen(bk, { ink: beak, w: Math.max(2, s * 0.026), p: 0.95, dots: false, wobble: 0 });
}

/**
 * A storybook hand: a soft mitten with a thumb, pointing along `dir` from the
 * wrist, thumb turned up (or toward where the figure faces when the arm hangs),
 * with two crayon creases for fingers.
 */
function drawHand(p: Painter, wrist: Pt, dir: number, s: number, skin: string, skinInk: { ink: string; w: number; p: number }, f: number, side: number): void {
  const c = Math.cos(dir);
  const sn = Math.sin(dir);
  // which side the thumb is on: the side of the hand that points up, or forward
  const up = -c;
  let t = Math.abs(up) > 0.25 ? Math.sign(up) : f * side > 0 ? -1 : 1;
  if (Math.abs(up) <= 0.25 && Math.abs(c) < 0.3) t = sn > 0 ? f : -f;
  const L = (x: number, y: number): Pt => [wrist[0] + (x * c - y * t * sn) * s, wrist[1] + (x * sn + y * t * c) * s];
  const mitt: Pt[] = smooth(
    [
      L(-0.1, 0.32),
      L(0.22, 0.4),
      L(0.64, 0.4),
      L(1.0, 0.3),
      L(1.18, 0.08),
      L(1.12, -0.18),
      L(0.86, -0.34),
      L(0.54, -0.36),
      L(0.64, -0.62),
      L(0.48, -0.78),
      L(0.26, -0.64),
      L(0.08, -0.4),
      L(-0.1, -0.3),
    ],
    true,
    2
  );
  p.fill(mitt, skin, { w: 4, p: 1, passes: 1, under: 0.9 });
  p.clip(mitt, () => {
    p.fill([L(-0.2, 0.5), L(1.3, 0.5), L(1.3, 0.1), L(-0.2, 0.15)], shade(skin, -0.14), { w: 3, p: 0.68, passes: 1, under: 0.2 });
    p.glaze(ellipse(L(0.55, -0.05)[0], L(0.55, -0.05)[1], s * 0.24, s * 0.18, 10), C.coral, 0.18);
  });
  p.outline(mitt, { ...skinInk, w: skinInk.w * 0.84, p: 0.82 });
  for (const k of [-0.02, 0.18]) p.pen([L(1.1, k), L(0.76, k + 0.02)], { ...skinInk, w: skinInk.w * 0.52, p: 0.55, dots: false, wobble: 0 });
}

/** Running stitches along a line: short dashes, the way thread shows on cloth. */
function stitches(p: Painter, pts: Pt[], color: string, w: number, step: number): void {
  let carry = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, ay] = pts[i];
    const [bx, by] = pts[i + 1];
    const len = Math.hypot(bx - ax, by - ay);
    let t = carry;
    while (t < len) {
      const t1 = Math.min(len, t + step * 0.55);
      p.pen(
        [
          [ax + ((bx - ax) * t) / len, ay + ((by - ay) * t) / len],
          [ax + ((bx - ax) * t1) / len, ay + ((by - ay) * t1) / len],
        ],
        { ink: color, w, p: 0.6, dots: false, wobble: 0.2 }
      );
      t += step;
    }
    carry = t - len;
  }
}

interface Garment {
  outfit: Outfit;
  body: Pt[];
  hipX: number;
  waistY: number;
  waistW: number;
  shoulderY: number;
  hemBottom: number;
  flare: number;
  sway: number;
  u: number;
  f: number;
  color: string;
  trim?: string;
  ink: { w: number; p: number };
  longHem: boolean;
  sit: boolean;
  R: () => number;
}

/** Hand-made clothes: an embroidered border, seams with visible stitches, pockets and pleats. */
function garmentDetail(p: Painter, g: Garment): void {
  const { outfit, body, hipX, waistY, waistW, shoulderY, hemBottom, flare, sway, u, f, color, trim, ink } = g;
  const thread = shade(color, -0.34);
  const tw = Math.max(0.8, ink.w * 0.42);
  const hemAt = (t: number, lift: number): Pt => [lerp(hipX - flare + sway, hipX + flare + sway, t), hemBottom - lift + lerp(0.06, -0.06, t) * u * f * (g.sit ? 0 : 1)];
  p.clip(body, () => {
    // the weave of the cloth: straight grain on robes, a diagonal twill on tailored things
    const tailored = outfit === 'coat' || outfit === 'suit' || outfit === 'shirt';
    p.hatch(body, { angle: tailored ? 62 : 88, gap: (tailored ? 0.2 : 0.26) * u, ink: shade(color, -0.16), w: tw, p: 0.3 });
    const bordered = outfit === 'robe' || outfit === 'tunic' || outfit === 'dress' || outfit === 'skirt' || outfit === 'wrap' || outfit === 'toga';
    if (bordered && !g.sit) {
      // a woven border just above the hem with a repeating diamond motif
      const lift = 0.4 * u;
      if (!trim) p.wax([hemAt(-0.1, lift), hemAt(1.1, lift)], shade(color, -0.18), { w: 0.42 * u, p: 1, hand: 0.2 });
      const n = Math.max(4, Math.round((2 * flare) / (0.46 * u)));
      for (let i = 0; i <= n; i++) {
        const [mx, my] = hemAt(i / n, lift);
        const d = 0.16 * u;
        const motif: Pt[] = [[mx, my - d], [mx + d, my], [mx, my + d], [mx - d, my]];
        p.fill(motif, i % 2 ? C.ivory : C.marigold, { w: 2, p: 1, passes: 1 });
      }
      stitches(p, [hemAt(-0.1, lift + 0.26 * u), hemAt(1.1, lift + 0.26 * u)], thread, tw, 0.3 * u);
    }
    if (outfit === 'robe' || outfit === 'dress' || outfit === 'tunic') {
      // the front seam, stitched, following the sway of the cloth
      const seam = smooth([[hipX + f * 0.08 * u, shoulderY + 0.55 * u], [hipX + f * 0.02 * u + sway * 0.3, waistY + 0.6 * u], [hipX + sway * 0.8, hemBottom - 0.7 * u]], false, 2);
      if (!g.sit) stitches(p, seam, thread, tw, 0.28 * u);
    }
    if (outfit === 'dress') {
      // bodice seam and a few pleats gathered at the waist
      p.pen(smooth([[hipX - waistW, waistY + 0.1 * u], [hipX, waistY + 0.28 * u], [hipX + waistW, waistY + 0.1 * u]], false, 2), { ...ink, w: ink.w * 0.55, p: 0.5, dots: false });
      for (let i = -2; i <= 2; i++) {
        const x0 = hipX + i * waistW * 0.4;
        p.pen([[x0, waistY + 0.3 * u], [x0 + i * 0.12 * u, waistY + 1.1 * u]], { ink: thread, w: tw, p: 0.5, dots: false });
      }
    }
    if (outfit === 'coat' || outfit === 'suit') {
      // pocket flaps either side, a little askew
      for (const sdx of [-1, 1]) {
        const px = hipX + sdx * 0.62 * u;
        const py = waistY + (outfit === 'coat' ? 1.0 : 0.6) * u;
        const tilt = (g.R() - 0.5) * 0.06 * u;
        const flap: Pt[] = [[px - 0.36 * u, py - tilt], [px + 0.36 * u, py + tilt], [px + 0.33 * u, py + 0.24 * u + tilt], [px - 0.33 * u, py + 0.24 * u - tilt]];
        p.fill(flap, shade(color, -0.12), { w: 3, p: 1, passes: 1 });
        p.outline(flap, { ...ink, w: ink.w * 0.55, p: 0.6 });
      }
      stitches(p, [[hipX - waistW * 1.1, shoulderY + 0.3 * u], [hipX - waistW * 1.15, hemBottom - 0.2 * u]], thread, tw, 0.3 * u);
    }
    if (outfit === 'shirt') {
      // a breast pocket with its top stitched
      const px = hipX - f * 0.5 * u;
      const py = shoulderY + 0.75 * u;
      const pocket: Pt[] = [[px - 0.3 * u, py], [px + 0.3 * u, py], [px + 0.28 * u, py + 0.55 * u], [px, py + 0.64 * u], [px - 0.28 * u, py + 0.55 * u]];
      p.outline(pocket, { ...ink, w: ink.w * 0.55, p: 0.6 });
      stitches(p, [[px - 0.26 * u, py + 0.1 * u], [px + 0.26 * u, py + 0.1 * u]], thread, tw, 0.16 * u);
      for (let i = 0; i < 4; i++) p.dot(hipX + f * 0.04 * u, shoulderY + 0.6 * u + i * 0.62 * u, Math.max(1.2, u * 0.08), shade(color, -0.4));
    }
  });
}

/** A shoe (or strapped sandal) with a heel, an instep, a rounded toe and a darker sole. */
function drawShoe(p: Painter, ax: number, y: number, u: number, f: number, color: string, w: number, sandal = false): void {
  const X = (k: number) => ax + f * k * u;
  const shoe: Pt[] = smooth(
    [
      [X(-0.24), y - 0.04 * u],
      [X(-0.24), y - (sandal ? 0.26 : 0.36) * u],
      [X(0.12), y - (sandal ? 0.32 : 0.42) * u],
      [X(0.55), y - 0.26 * u],
      [X(0.8), y - 0.1 * u],
      [X(0.64), y + 0.02 * u],
    ],
    true,
    2
  );
  p.fill(shoe, color, { w: 4, p: 1, passes: 1, angle: 10 });
  p.wax([[X(-0.22), y - 0.01 * u], [X(0.68), y]], shade(color, -0.36), { w: Math.max(2, 0.11 * u), p: 1, hand: 0.15 });
  if (sandal) {
    // Criss-cross leather sandal straps over the instep
    p.pen([[X(-0.08), y - 0.28 * u], [X(0.46), y - 0.08 * u]], { ink: shade(color, -0.45), w: w * 0.6, p: 0.78, dots: false });
    p.pen([[X(0.16), y - 0.3 * u], [X(0.02), y - 0.06 * u]], { ink: shade(color, -0.45), w: w * 0.55, p: 0.75, dots: false });
  } else {
    // Warm leather toe highlight + tiny brass buckle/lace glint on the instep
    p.glaze(ellipse(X(0.44), y - 0.26 * u, 0.15 * u, 0.055 * u, 10, -0.4 * f), C.ivory, 0.45);
    p.dot(X(0.16), y - 0.28 * u, Math.max(1.2, u * 0.06), C.brass, 0.75);
  }
  p.outline(shoe, { ink: shade(color, -0.52), w: w * 0.78, p: 0.8 });
}
