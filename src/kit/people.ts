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
export type Hat = 'turban' | 'cap' | 'headscarf' | 'tophat' | 'band' | 'hood' | 'beret' | 'kufi' | 'none';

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
  const ink = { w: Math.max(1.5, u * 0.085), p: 0.85 };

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
  const torsoLen = child ? 2.6 * u : 3.2 * u;
  const waistY = hipY - torsoLen * 0.32;
  const shoulderY = hipY - torsoLen;
  const headR = child ? 1.3 * u : 1.05 * u;
  const neckY = shoulderY - 0.35 * u;
  const headC: Pt = [hipX + f * 0.12 * u, neckY - headR * 0.92];
  const sw = (child ? 0.9 : 1.08) * u;
  const shoulders = { l: [hipX - sw, shoulderY + 0.2 * u] as Pt, r: [hipX + sw, shoulderY + 0.2 * u] as Pt };
  const l1 = (child ? 1.4 : 1.75) * u;
  const l2 = (child ? 1.3 : 1.65) * u;
  const defaultHand = (side: -1 | 1): Pt => [hipX + side * (sw + 0.35 * u), shoulderY + (l1 + l2) * 0.93];
  const handL = o.hands?.l ?? defaultHand(-1);
  const handR = o.hands?.r ?? defaultHand(1);

  const sleeveColor = o.sleeves === 'none' ? skin : color;
  const armShape = (side: -1 | 1, target: Pt) => {
    const root = side < 0 ? shoulders.l : shoulders.r;
    const a = ik(root, target, l1, l2, 1);
    const b = ik(root, target, l1, l2, -1);
    const score = (e: Pt) => e[1] + Math.abs(e[0] - hipX) * 0.8;
    const elbow = score(a) > score(b) ? a : b;
    const d = Math.hypot(target[0] - root[0], target[1] - root[1]);
    const reach = Math.min(1, (l1 + l2) / Math.max(1, d));
    const hand: Pt = [root[0] + (target[0] - root[0]) * Math.min(1, reach), root[1] + (target[1] - root[1]) * Math.min(1, reach)];
    return { root, elbow, hand };
  };
  const drawArm = (side: -1 | 1, target: Pt) => {
    const { root, elbow, hand } = armShape(side, target);
    const upper = smooth([root, elbow, hand], false, 2);
    const wTop = (child ? 0.62 : 0.58) * u;
    const wEnd = (child ? 0.46 : 0.42) * u;
    const shape = thicken(upper, upper.map((_, i) => lerp(wTop, wEnd, i / (upper.length - 1))));
    if (o.sleeves === 'short') {
      const top = smooth([root, elbow], false, 1);
      const sleeve = thicken(top, top.map(() => wTop * 1.05));
      p.fill(shape, skin, { w: 5, p: 0.95, angle: 60 });
      p.outline(shape, ink);
      p.fill(sleeve, color, { w: 6, p: 0.95, angle: 50 });
      p.outline(sleeve, ink);
    } else {
      p.fill(shape, sleeveColor, { w: 6, p: 0.95, angle: 50, seed: side });
      p.outline(shape, ink);
      if (o.trim && sleeveColor !== skin) {
        const [ex, ey] = upper[upper.length - 2];
        p.wax([[ex, ey], hand], o.trim, { w: wEnd * 0.5, p: 0.9, hand: 0 });
      }
    }
    const hs = ellipse(hand[0], hand[1], 0.3 * u, 0.28 * u, 16);
    p.fill(hs, skin, { w: 4, p: 1, passes: 1, under: 0.9 });
    p.outline(hs, { ...ink, w: ink.w * 0.85 });
    return hand;
  };

  // far arm (on the side the person faces) sits behind the torso
  const farSide: -1 | 1 = f > 0 ? 1 : -1;
  const nearSide: -1 | 1 = (-farSide) as -1 | 1;
  const farTarget = farSide < 0 ? handL : handR;
  const nearTarget = nearSide < 0 ? handL : handR;
  const farHand = drawArm(farSide, farTarget);

  // back hair
  drawBackHair(p, o, headC, headR, shoulderY, u, f);

  // ---- legs
  const shoes = o.shoes ?? C.umber;
  const legC = outfit === 'coat' ? o.second ?? C.charcoal : outfit === 'suit' || outfit === 'shirt' ? second : skin;
  let lap: Pt | undefined;
  const longHem = outfit === 'robe' || outfit === 'dress' || outfit === 'toga';
  if (pose === 'sit') {
    const knee: Pt = [hipX + f * 2.3 * u, hipY + 0.05 * u];
    const foot: Pt = [knee[0] + f * 0.15 * u, y - 0.25 * u];
    for (const off of [-0.25, 0.25]) {
      const k: Pt = [knee[0] + off * u * 0.6, knee[1]];
      const ft: Pt = [foot[0] + off * u * 0.7, foot[1]];
      const leg = thicken([[hipX, hipY], k, ft], [0.9 * u, 0.62 * u, 0.48 * u]);
      p.fill(leg, longHem ? color : legC, { w: 6, p: 0.95, angle: 20 });
      p.outline(leg, ink);
      const shoe = ellipse(ft[0] + f * 0.25 * u, y - 0.2 * u, 0.55 * u, 0.25 * u, 14);
      p.fill(shoe, shoes, { w: 4, p: 1, passes: 1 });
      p.outline(shoe, { ...ink, w: ink.w * 0.8 });
    }
    lap = [lerp(hipX, knee[0], 0.6), hipY - 0.4 * u];
  } else {
    const spread = pose === 'walk' ? 1.1 * u : 0.42 * u;
    const hemY = longHem ? y - 0.45 * u : outfit === 'tunic' || outfit === 'wrap' || outfit === 'skirt' ? y - 3.3 * u : y - 0.2 * u;
    for (const s of [-1, 1]) {
      const foot: Pt = [hipX + s * spread + (pose === 'walk' && s === f ? f * 0.3 * u : 0), y - 0.22 * u];
      if (!longHem) {
        const top: Pt = [hipX + s * 0.48 * u, hipY];
        const leg = thicken([top, [lerp(top[0], foot[0], 0.5), lerp(top[1], foot[1], 0.5)], foot], [0.72 * u, 0.56 * u, 0.45 * u]);
        p.fill(leg, legC, { w: 5, p: 0.95, angle: 80 });
        p.outline(leg, ink);
      }
      const shoe = ellipse(foot[0] + f * 0.25 * u, y - 0.18 * u, 0.5 * u, 0.22 * u, 14);
      p.fill(shoe, shoes, { w: 4, p: 1, passes: 1 });
      p.outline(shoe, { ...ink, w: ink.w * 0.8 });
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
  const body: Pt[] = smooth(
    [
      [hipX - sw * 0.95, shoulderY - 0.05 * u],
      [hipX - sw * 1.02, shoulderY + 0.5 * u],
      [hipX - waistW, waistY],
      [hipX - flare, hemBottom],
      [hipX + flare, hemBottom],
      [hipX + waistW, waistY],
      [hipX + sw * 1.02, shoulderY + 0.5 * u],
      [hipX + sw * 0.95, shoulderY - 0.05 * u],
      [hipX + 0.35 * u, shoulderY - 0.25 * u],
      [hipX - 0.35 * u, shoulderY - 0.25 * u],
    ],
    true,
    2
  );
  if (outfit === 'wrap' || outfit === 'toga') {
    // bare torso under a garment slung over one shoulder
    p.fill(body, skin, { w: 6, p: 0.95, angle: 70 });
    const s0 = f > 0 ? -1 : 1;
    const drape: Pt[] = smooth(
      [
        [hipX + s0 * sw * 1.05, shoulderY - 0.1 * u],
        [hipX + s0 * sw * 0.2, shoulderY - 0.2 * u],
        [hipX - s0 * waistW * 1.05, waistY + 0.2 * u],
        [hipX - s0 * flare, hemBottom],
        [hipX + s0 * flare, hemBottom],
        [hipX + s0 * waistW * 1.05, waistY],
      ],
      true,
      2
    );
    p.fill(drape, color, { w: 6, p: 0.95, angle: 35, cross: true });
    if (o.trim) p.wax(drape.slice(0, Math.floor(drape.length * 0.3)), o.trim, { w: u * 0.25, p: 0.9, hand: 0 });
    p.outline(body, ink);
    p.outline(drape, ink);
    for (let i = 0; i < 4; i++) {
      const t = 0.2 + i * 0.18;
      p.pen(
        [
          [lerp(hipX + s0 * sw * 0.4, hipX - s0 * flare * 0.6, t), lerp(shoulderY, hemBottom, t)],
          [lerp(hipX + s0 * sw * 0.4, hipX - s0 * flare * 0.6, t) + s0 * u * 0.6, lerp(shoulderY, hemBottom, t) + u * 0.9],
        ],
        { ...ink, w: ink.w * 0.6, p: 0.45, dots: false }
      );
    }
  } else {
    p.fill(body, color, { w: 7, p: 0.95, angle: 65, cross: true });
    // fold shading on the side away from light
    const side = body.map(([bx, by]) => [lerp(bx, hipX + f * flare * 0.9, 0.35), by] as Pt);
    p.fill(side, shade(color, -0.12), { w: 6, p: 0.6, passes: 1, under: 0 });
    if (outfit === 'coat' || outfit === 'suit') {
      const front: Pt[] = [
        [hipX - 0.35 * u, shoulderY - 0.2 * u],
        [hipX + 0.35 * u, shoulderY - 0.2 * u],
        [hipX + 0.45 * u, waistY + 0.6 * u],
        [hipX, waistY + 1.1 * u],
        [hipX - 0.45 * u, waistY + 0.6 * u],
      ];
      p.fill(front, outfit === 'coat' ? o.second ?? C.cream : C.ivory, { w: 4, p: 0.95, passes: 1 });
      p.outline(front, { ...ink, w: ink.w * 0.8 });
      if (outfit === 'suit') {
        p.wax([[hipX, shoulderY], [hipX + f * 0.1 * u, waistY + 0.4 * u]], o.trim ?? C.red, { w: 0.32 * u, p: 1, hand: 0 });
      }
      for (let i = 0; i < 4; i++) p.dot(hipX + f * 0.55 * u, shoulderY + 0.9 * u + i * 0.8 * u, Math.max(1.4, u * 0.12), o.trim ? o.trim : 'dark');
    }
    if (outfit === 'shirt') {
      p.pen([[hipX - 0.4 * u, shoulderY - 0.2 * u], [hipX, shoulderY + 0.35 * u], [hipX + 0.4 * u, shoulderY - 0.2 * u]], { ...ink, w: ink.w * 0.7, dots: false });
    }
    if (o.trim && outfit !== 'coat' && outfit !== 'suit') {
      const hem = body.filter(([, by]) => by > hemBottom - 0.6 * u);
      if (hem.length > 2) p.wax(hem, o.trim, { w: 0.45 * u, p: 0.95, hand: 0.3 });
      p.wax(
        [
          [hipX - 0.4 * u, shoulderY - 0.15 * u],
          [hipX, shoulderY + 0.5 * u],
          [hipX + 0.4 * u, shoulderY - 0.15 * u],
        ],
        o.trim,
        { w: 0.3 * u, p: 0.95, hand: 0 }
      );
    }
    if (o.belt) {
      p.wax([[hipX - waistW * 1.05, waistY], [hipX + waistW * 1.05, waistY]], o.belt, { w: 0.42 * u, p: 1, hand: 0.2 });
    }
    p.outline(body, ink);
    // folds
    for (let i = 0; i < 3; i++) {
      const fx = hipX + (i - 1) * flare * 0.45;
      p.pen([[fx * 0.7 + hipX * 0.3, waistY + u * 0.7], [fx, hemBottom - u * 0.25]], { ...ink, w: ink.w * 0.6, p: 0.4, dots: false });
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
  p.fill(neck, shade(skin, -0.08), { w: 4, p: 1, passes: 1, under: 0.9 });
  const [hx, hy] = headC;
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
  p.fill(head, skin, { w: 5, p: 1, angle: 40, under: 0.95 });
  p.fill(head.map(([a, b]) => [lerp(a, hx - f * headR, 0.45), b] as Pt), shade(skin, -0.1), { w: 4, p: 0.55, passes: 1, under: 0 });
  p.outline(head, ink);
  p.fill(ear, shade(skin, -0.05), { w: 3, p: 1, passes: 1 });
  p.outline(ear, { ...ink, w: ink.w * 0.8 });

  // face
  const eyeY = hy - headR * 0.02;
  const e1: Pt = [hx + f * headR * 0.12, eyeY];
  const e2: Pt = [hx + f * headR * 0.58, eyeY - headR * 0.02];
  const er = Math.max(1.6, headR * 0.1);
  for (const e of [e1, e2]) {
    p.dot(e[0], e[1], er * 1.55, '#fffaf0', 0.95);
    p.dot(e[0] + f * er * 0.3, e[1] + er * 0.1, er, 'dark', 0.95);
    p.dot(e[0] + f * er * 0.55, e[1] - er * 0.2, er * 0.3, 'white', 0.9);
  }
  const browC = o.hairColor && o.hair !== 'bald' ? o.hairColor : C.cocoa;
  for (const e of [e1, e2]) {
    p.pen([[e[0] - headR * 0.14, e[1] - headR * 0.25], [e[0] + headR * 0.14, e[1] - headR * 0.29]], { ink: browC, w: Math.max(1.4, headR * 0.07), p: 0.75, dots: false, wobble: 0 });
  }
  p.pen(
    [
      [hx + f * headR * 0.8, eyeY + headR * 0.08],
      [hx + f * headR * 1.0, eyeY + headR * 0.36],
      [hx + f * headR * 0.78, eyeY + headR * 0.42],
    ],
    { ...ink, w: ink.w * 0.8, dots: false, wobble: 0 }
  );
  p.spot(hx + f * headR * 0.2, hy + headR * 0.42, headR * 0.17, C.rose, 0.5);
  const mouth = o.mouth ?? 'smile';
  const mx = hx + f * headR * 0.5;
  const my = hy + headR * 0.62;
  if (mouth === 'open') {
    const m = ellipse(mx, my, headR * 0.12, headR * 0.1, 10);
    p.fill(m, C.brick, { w: 3, p: 1, passes: 1 });
    p.outline(m, { ...ink, w: ink.w * 0.7 });
  } else {
    p.pen(
      mouth === 'smile'
        ? [
            [mx - headR * 0.16, my - headR * 0.04],
            [mx, my + headR * 0.06],
            [mx + headR * 0.14, my - headR * 0.05],
          ]
        : [
            [mx - headR * 0.14, my],
            [mx + headR * 0.14, my],
          ],
      { ...ink, w: ink.w * 0.75, dots: false, wobble: 0, smooth: 1 }
    );
  }
  if (o.glasses) {
    for (const e of [e1, e2]) p.outline(ellipse(e[0], e[1], headR * 0.2, headR * 0.17, 14), { ink: 'dark', w: ink.w * 0.8, p: 0.9 });
    p.pen([[e1[0] + headR * 0.2, e1[1]], [e2[0] - headR * 0.2, e2[1]]], { ink: 'dark', w: ink.w * 0.7, dots: false, wobble: 0 });
  }

  drawBeard(p, o, headC, headR, f, ink.w);
  drawFrontHair(p, o, headC, headR, f, ink.w, R);
  drawHat(p, o, headC, headR, f, ink.w);

  // near arm in front
  let nearHand: Pt;
  if (o.arm) {
    const back = p.layerName;
    const root = nearSide < 0 ? shoulders.l : shoulders.r;
    p.layer(o.arm.layer, { rho: p.layerRho, anim: { pivot: root, rot: o.arm.rot } });
    nearHand = drawArm(nearSide, nearTarget);
    p.layer(back);
  } else {
    nearHand = drawArm(nearSide, nearTarget);
  }
  const hands = nearSide < 0 ? { l: nearHand, r: farHand } : { l: farHand, r: nearHand };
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
    const fr = [P(150 * deg, 1.02), P(170 * deg, 1.05), P(195 * deg, 1.04), P(215 * deg, 0.98)];
    p.wax(fr, color, { w: r * 0.3, p: 0.95, hand: 0.3 });
    return;
  }
  if (style === 'curly' || style === 'wig') {
    for (let i = 0; i < 11; i++) {
      const a = lerp(150, 330, i / 10) * deg;
      const q = P(a, 0.92);
      p.spot(q[0], q[1], r * 0.34, shade(color, (R() - 0.5) * 0.2));
    }
    const top = [P(150 * deg, 1.18), P(240 * deg, 1.28), P(330 * deg, 1.12)];
    p.pen(smooth(top, false, 2), { ...ink, dots: false });
    return;
  }
  const front = style === 'crop' ? 300 : 322;
  const outer: Pt[] = [];
  for (let a = 150; a <= front; a += 12) outer.push(P(a * deg, style === 'crop' ? 1.04 : 1.1));
  const inner: Pt[] = [
    P(front * deg, 0.82),
    [c[0] + f * r * 0.35, c[1] - r * 0.6],
    [c[0] - f * r * 0.1, c[1] - r * 0.45],
    [c[0] - f * r * 0.5, c[1] - r * 0.15],
    P(165 * deg, 0.9),
  ];
  const cap = smooth([...outer, ...inner], true, 2);
  p.fill(cap, color, { w: 5, p: 1, angle: 20 + f * 30 });
  p.outline(cap, ink);
  for (let i = 0; i < 3; i++) {
    const a = (200 + i * 35) * deg;
    p.pen([P(a, 1.0), P(a + 18 * deg, 0.82)], { ...ink, w: w * 0.6, p: 0.5, dots: false });
  }
  if (style === 'bun') {
    const b = P(215 * deg, 1.15);
    const bun = ellipse(b[0], b[1], r * 0.42, r * 0.38, 16);
    p.fill(bun, color, { w: 4, p: 1, passes: 1 });
    p.outline(bun, ink);
  }
  if (style === 'braid') {
    const b0 = P(160 * deg, 1.0);
    for (let i = 0; i < 5; i++) {
      const q: Pt = [b0[0] - f * r * 0.1, b0[1] + r * (0.4 + i * 0.38)];
      const s = ellipse(q[0], q[1], r * 0.22, r * 0.24, 10);
      p.fill(s, color, { w: 3, p: 1, passes: 1 });
      p.outline(s, { ...ink, w: w * 0.7 });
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
  p.outline(shape, { w, p: 0.75 });
  // mouth line peeks through
  p.pen([[c[0] + f * r * 0.38, c[1] + r * 0.66], [c[0] + f * r * 0.62, c[1] + r * 0.64]], { ink: 'white', w: w * 0.7, p: 0.7, dots: false, wobble: 0 });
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
  if (hat === 'band') {
    p.wax(arc(c[0], c[1] - r * 0.15, r * 1.02, r * 0.75, Math.PI * 1.02, Math.PI * 1.98, 14), color, { w: r * 0.2, p: 1, hand: 0 });
    return;
  }
  if (hat === 'headscarf' || hat === 'hood') {
    const color2 = o.hatColor ?? C.rose;
    const face = [
      [c[0] - r * 1.15, c[1] + r * 0.4],
      [c[0] - r * 1.18, c[1] - r * 0.4],
      [c[0], c[1] - r * 1.3],
      [c[0] + r * 1.18, c[1] - r * 0.4],
      [c[0] + r * 1.15, c[1] + r * 0.4],
    ] as Pt[];
    const frame = smooth(face, false, 2);
    p.wax(frame, color2, { w: r * 0.35, p: 1, hand: 0.2 });
    p.pen(frame, { ...ink, dots: false });
  }
}

/** Little cat, sitting. */
export function cat(p: Painter, x: number, y: number, s: number, color: string = C.tangerine, f = 1): void {
  const body = ellipse(x, y - s * 0.45, s * 0.42, s * 0.45, 20);
  const head = ellipse(x + f * s * 0.15, y - s * 1.0, s * 0.3, s * 0.27, 16);
  const tail = [[x - f * s * 0.35, y - s * 0.1], [x - f * s * 0.7, y - s * 0.25], [x - f * s * 0.65, y - s * 0.6]] as Pt[];
  p.wax(smooth(tail, false, 2), color, { w: s * 0.12, p: 1, hand: 0 });
  p.fill(body, color, { w: 5, p: 1 });
  p.fill(head, color, { w: 4, p: 1, passes: 1 });
  for (const e of [-1, 1]) {
    const ear: Pt[] = [
      [x + f * s * 0.15 + e * s * 0.22, y - s * 1.15],
      [x + f * s * 0.15 + e * s * 0.2, y - s * 1.35],
      [x + f * s * 0.15 + e * s * 0.05, y - s * 1.22],
    ];
    p.fill(ear, color, { w: 3, p: 1, passes: 1 });
    p.outline(ear, { w: 1.6, p: 0.8 });
  }
  p.outline(body, { w: 1.8, p: 0.8 });
  p.outline(head, { w: 1.8, p: 0.8 });
  p.dot(x + f * s * 0.08, y - s * 1.02, 1.8, 'dark');
  p.dot(x + f * s * 0.26, y - s * 1.02, 1.8, 'dark');
}

/** Hopping rabbit. */
export function rabbit(p: Painter, x: number, y: number, s: number, color: string = C.stone, f = 1): void {
  const body = ellipse(x, y - s * 0.35, s * 0.5, s * 0.35, 20);
  const head = ellipse(x + f * s * 0.45, y - s * 0.65, s * 0.24, s * 0.22, 14);
  for (const k of [0, 1]) {
    const ear = ellipse(x + f * s * (0.38 + k * 0.1), y - s * 1.05, s * 0.07, s * 0.24, 10, f * (0.2 + k * 0.2));
    p.fill(ear, color, { w: 3, p: 1, passes: 1 });
    p.outline(ear, { w: 1.5, p: 0.8 });
  }
  p.fill(body, color, { w: 5, p: 1 });
  p.fill(head, color, { w: 3, p: 1, passes: 1 });
  p.spot(x - f * s * 0.48, y - s * 0.38, s * 0.12, C.ivory);
  p.outline(body, { w: 1.6, p: 0.8 });
  p.outline(head, { w: 1.6, p: 0.8 });
  p.dot(x + f * s * 0.52, y - s * 0.68, 1.6, 'dark');
}

/** Long-legged wading bird (heron, ibis). */
export function wader(p: Painter, x: number, y: number, s: number, color: string = C.ivory, beak: string = C.charcoal, f = 1, curved = false): void {
  for (const k of [-1, 1]) p.pen([[x + k * s * 0.08, y - s * 0.55], [x + k * s * 0.1, y]], { ink: 'dark', w: 1.8, p: 0.85, dots: false, wobble: 0 });
  const body = ellipse(x, y - s * 0.7, s * 0.32, s * 0.18, 18, -f * 0.25);
  p.fill(body, color, { w: 4, p: 1, passes: 1 });
  const neck = smooth([[x + f * s * 0.2, y - s * 0.78], [x + f * s * 0.32, y - s * 1.0], [x + f * s * 0.22, y - s * 1.18]], false, 2);
  p.wax(neck, color, { w: s * 0.08, p: 1, hand: 0 });
  const head = ellipse(x + f * s * 0.25, y - s * 1.2, s * 0.08, s * 0.07, 10);
  p.fill(head, beak === C.charcoal ? C.charcoal : color, { w: 3, p: 1, passes: 1 });
  const bk = curved
    ? smooth([[x + f * s * 0.3, y - s * 1.2], [x + f * s * 0.48, y - s * 1.13], [x + f * s * 0.58, y - s * 0.98]], false, 2)
    : [[x + f * s * 0.3, y - s * 1.2], [x + f * s * 0.55, y - s * 1.16]] as Pt[];
  p.pen(bk, { ink: beak, w: 2.4, p: 0.95, dots: false, wobble: 0 });
  p.outline(body, { w: 1.6, p: 0.8 });
  p.pen(neck, { w: 1.4, p: 0.6, dots: false });
}
