import { Pt, circle, ellipse, rect, smooth, spline } from '../engine/geom';
import { C, mix, shade } from '../engine/palette';
import { Painter } from '../engine/painter';
import { TAU, rng } from '../engine/rng';
import { birds, ridge, sky } from '../kit/nature';
import { groundShadow, woodGrain } from '../kit/build';
import { butterfly, steam } from '../kit/life';
import { snail, tally } from '../kit/motif';
import { SceneDef, portalOf } from './types';
import { offset } from './shapes';

const ID = 'wei';
const P = portalOf(ID);

/** The bronze mirror hanging in its stand: the way through. */
const MR = 170;
const HOLE: Pt[] = circle(P.x, P.y, MR, 80);

/** A stalk of bamboo with its nodes, bending a little toward the top. */
function bamboo(p: Painter, x: number, y0: number, y1: number, w: number, lean: number, color: string, seed: string): void {
  const R = rng('bamboo', seed);
  const top: Pt = [x + lean, y1];
  const line = spline([[x, y0], [x + lean * 0.3, (y0 + y1) / 2], top], 8);
  p.wax(line, color, { w, p: 1, hand: 0.1 });
  p.wax(line.map(([a, b]) => [a - w * 0.22, b] as Pt), shade(color, 0.25), { w: w * 0.25, p: 0.7, hand: 0.1 });
  const n = Math.round((y0 - y1) / 70);
  for (let k = 1; k < n; k++) {
    const t = k / n;
    const [nx, ny] = line[Math.round(t * (line.length - 1))];
    p.pen([[nx - w * 0.6, ny], [nx + w * 0.6, ny + 2]], { ink: shade(color, -0.45), w: 1.6, p: 0.8, dots: false, wobble: 0 });
    if (R() < 0.45) {
      // a twig of narrow leaves from the node
      const d = R() < 0.5 ? -1 : 1;
      for (let j = 0; j < 3; j++) {
        const a = d * (0.4 + j * 0.35) - Math.PI / 2 + (d > 0 ? Math.PI / 2 : -Math.PI / 2) * 0.6;
        const L = 34 + R() * 20;
        const ex = nx + Math.cos(a) * L * d;
        const ey = ny + Math.sin(a) * L * 0.4 + j * 8;
        p.wax(smooth([[nx, ny], [(nx + ex) / 2, (ny + ey) / 2 - 4], [ex, ey]], false, 1), shade(C.leaf, (j - 1) * 0.12), { w: 7, p: 0.9, hand: 0.2 });
      }
    }
  }
}

/**
 * The back of a TLV mirror: a knob in a square, a T at the middle of each side of the
 * square, an L opposite each T at the edge, a V opposite each corner, eight bosses,
 * a comb band and a band of saw teeth round the rim.
 */
function tlv(p: Painter, x: number, y: number, r: number): void {
  const face = circle(x, y, r + 8, 72);
  p.bands(face, [{ t: 0, color: C.bronze }, { t: 0.5, color: C.brass }, { t: 1, color: shade(C.bronze, -0.15) }], { axis: 60, w: 10, p: 1, angle: 40, under: 0.9 });
  p.light(x - r * 0.3, y - r * 0.35, r * 0.7, C.butter, 0.25);
  const ink = { ink: shade(C.bronze, -0.55), w: 2.2, p: 0.85, dots: false, wobble: 0.15 };
  // the rim bands
  const tooth: Pt[] = [];
  const nT = 40;
  for (let i = 0; i <= nT * 2; i++) {
    const a = (i / (nT * 2)) * TAU;
    const rr = i % 2 ? r * 0.86 : r * 0.94;
    tooth.push([x + Math.cos(a) * rr, y + Math.sin(a) * rr]);
  }
  p.pen(tooth, ink);
  p.pen([...circle(x, y, r * 0.82, 60), circle(x, y, r * 0.82, 60)[0]], ink);
  for (let i = 0; i < 64; i++) {
    const a = (i / 64) * TAU;
    p.pen([[x + Math.cos(a) * r * 0.74, y + Math.sin(a) * r * 0.74], [x + Math.cos(a) * r * 0.81, y + Math.sin(a) * r * 0.81]], { ...ink, w: 1.4, p: 0.6 });
  }
  p.pen([...circle(x, y, r * 0.73, 60), circle(x, y, r * 0.73, 60)[0]], ink);
  // the square, the knob and its seat
  const s = r * 0.3;
  const sq: Pt[] = [[x - s, y - s], [x + s, y - s], [x + s, y + s], [x - s, y + s], [x - s, y - s]];
  p.pen(sq, { ...ink, w: 2.6 });
  p.pen(rect(x - s * 0.84, y - s * 0.84, s * 1.68, s * 1.68).concat([[x - s * 0.84, y - s * 0.84]]), { ...ink, w: 1.3, p: 0.6 });
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * TAU + Math.PI / 4;
    const petal = ellipse(x + Math.cos(a) * s * 0.42, y + Math.sin(a) * s * 0.42, s * 0.3, s * 0.16, 14, a);
    p.fill(petal, shade(C.brass, 0.1), { w: 3, p: 1, passes: 1 });
    p.outline(petal, { ...ink, w: 1.3 });
  }
  const knob = circle(x, y, s * 0.36, 24);
  p.fill(knob, shade(C.brass, 0.25), { w: 3, p: 1, passes: 1 });
  p.outline(knob, ink);
  // T, L and V, turned to each of the four sides
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * TAU;
    const ux = Math.cos(a);
    const uy = Math.sin(a);
    const vx = -uy;
    const vy = ux;
    const at = (u: number, v: number): Pt => [x + ux * u + vx * v, y + uy * u + vy * v];
    // T: a stem out of the middle of the side, its bar further out
    p.pen([at(s, 0), at(s * 1.5, 0)], { ...ink, w: 2.6 });
    p.pen([at(s * 1.5, -s * 0.42), at(s * 1.5, s * 0.42)], { ...ink, w: 2.6 });
    // L: opposite the T, out from the inner ring, its foot turned
    p.pen([at(r * 0.73, 0), at(r * 0.56, 0), at(r * 0.56, s * 0.38)], { ...ink, w: 2.6 });
    // V: opposite each corner, opening outward
    const b = a + Math.PI / 4;
    const cx = x + Math.cos(b) * r * 0.56;
    const cy = y + Math.sin(b) * r * 0.56;
    const ox = Math.cos(b) * r * 0.16;
    const oy = Math.sin(b) * r * 0.16;
    p.pen([[cx + ox - oy * 0.7, cy + oy + ox * 0.7], [cx, cy], [cx + ox + oy * 0.7, cy + oy - ox * 0.7]], { ...ink, w: 2.6 });
    // two of the eight bosses on each side, between the T and the V's
    for (const d of [-1, 1]) {
      const ba = a + d * 0.42;
      const boss = circle(x + Math.cos(ba) * r * 0.5, y + Math.sin(ba) * r * 0.5, r * 0.045, 12);
      p.fill(boss, shade(C.brass, 0.3), { w: 2, p: 1, passes: 1 });
      p.outline(boss, { ...ink, w: 1.2 });
    }
  }
  // small cloud scrolls in the field between the marks
  const R = rng('tlv-scroll');
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * TAU + 0.2;
    const rr = r * (0.42 + R() * 0.24);
    const qx = x + Math.cos(a) * rr;
    const qy = y + Math.sin(a) * rr;
    p.pen(smooth([[qx - 6, qy + 3], [qx - 2, qy - 4], [qx + 4, qy - 2], [qx + 2, qy + 3]], false, 2), { ...ink, w: 1.1, p: 0.45 });
  }
}

/** Rod numerals laid on the board: units upright, tens flat, and so on in turn; red rods. */
function rods(p: Painter, x: number, y: number, digit: number, upright: boolean, s: number, color: string): void {
  const r = { w: s * 0.12, p: 1, hand: 0 };
  const lines: Array<[Pt, Pt]> = [];
  const five = digit >= 6;
  const n = five ? digit - 5 : digit;
  if (upright) {
    // n upright rods side by side, and for 6 to 9 a flat rod across their tops
    const top = five ? y - s * 0.3 : y - s * 0.5;
    for (let i = 0; i < n; i++) {
      const xi = x + (i - (n - 1) / 2) * s * 0.22;
      lines.push([[xi, top], [xi, y + s * 0.5]]);
    }
    if (five) lines.push([[x - s * 0.4, y - s * 0.45], [x + s * 0.4, y - s * 0.45]]);
  } else {
    // n flat rods one above the other, and for 6 to 9 a short upright rod above them
    const top = five ? y : y - ((n - 1) / 2) * s * 0.22;
    for (let i = 0; i < n; i++) {
      const yi = top + i * s * 0.22;
      lines.push([[x - s * 0.45, yi], [x + s * 0.45, yi]]);
    }
    if (five) lines.push([[x, y - s * 0.5], [x, y - s * 0.12]]);
  }
  for (const [a, b] of lines) p.wax([a, b], color, r);
}

function draw(p: Painter): void {
  const R = rng(ID);

  // ---------------------------------------------------------------- mountains in the mist
  p.layer('sky', { rho: 0.55 });
  sky(p, [
    { t: 0, color: C.mist },
    { t: 0.45, color: C.ivory },
    { t: 0.7, color: C.cream },
  ], 40);
  const far = ridge(R, -820, 820, -200, 260, 11, 0.6);
  p.bands([...far, [820, 40], [-820, 40]], [{ t: 0, color: mix(C.dusk, C.mist, 0.45) }, { t: 1, color: mix(C.mist, C.ivory, 0.5) }], { axis: 90, w: 14, p: 0.85, angle: 70, len: 120 });
  p.pen(far, { ink: mix(C.dusk, C.mist, 0.2), w: 1.6, p: 0.55, dots: false });
  p.layer('mist', { rho: 0.6, anim: { pivot: [0, -150], move: [50, 0, 40, 0.2] } });
  for (const [mx, my, mw] of [[-420, -170, 520], [380, -120, 600], [-80, -60, 700]] as const) {
    p.fill(ellipse(mx, my, mw / 2, 26, 30), C.ivory, { w: 18, p: 0.7, passes: 1, angle: 2 });
  }
  p.layer('cranes', { rho: 0.62, anim: { pivot: [360, -380], wander: [120, 30, 26, 0.6] } });
  birds(p, 360, -380, 4, 160, 'wei-cranes');
  p.layer('hills', { rho: 0.75 });
  const near = ridge(R, -820, 820, -40, 140, 8, 0.3);
  p.bands([...near, [820, 60], [-820, 60]], [{ t: 0, color: mix(C.pine, C.mist, 0.5) }, { t: 1, color: mix(C.moss, C.mist, 0.4) }], { axis: 90, w: 14, p: 0.9, angle: 60, len: 120 });
  p.pen(near, { ink: mix(C.pine, C.mist, 0.3), w: 1.8, p: 0.6, dots: false });
  for (let k = 0; k < 9; k++) {
    const tx = -760 + k * 190 + R() * 60;
    const ty = -30 - R() * 40;
    p.wax([[tx, ty], [tx, ty - 50]], mix(C.bark, C.mist, 0.4), { w: 4, p: 0.8, hand: 0 });
    for (let j = 0; j < 3; j++) p.fill(ellipse(tx + (j - 1) * 6, ty - 46 - j * 14, 28 - j * 6, 8, 12), mix(C.pine, C.mist, 0.35), { w: 4, p: 0.9, passes: 1 });
  }

  // bamboo outside the pavilion, on both sides
  p.layer('bamboo', { rho: 0.88 });
  p.with({ wind: 0.6 }, () => {
    for (let k = 0; k < 7; k++) {
      const bx = -800 + k * 52 + R() * 20;
      bamboo(p, bx, 60, -820, 14 + R() * 6, (R() - 0.5) * 60, R.pick([C.moss, C.olive, shade(C.leaf, -0.1)]), `l${k}`);
    }
    for (let k = 0; k < 7; k++) {
      const bx = 470 + k * 52 + R() * 20;
      bamboo(p, bx, 60, -820, 14 + R() * 6, (R() - 0.5) * 60, R.pick([C.moss, C.olive, shade(C.leaf, -0.1)]), `r${k}`);
    }
  });

  // ---------------------------------------------------------------- the pavilion
  p.layer('main');
  // the floor of boards
  const floorShape: Pt[] = [[-820, 40], [820, 40], [820, 820], [-820, 820]];
  p.bands(floorShape, [{ t: 0, color: shade(C.umber, 0.25) }, { t: 1, color: C.umber }], { axis: 90, w: 18, p: 1, angle: 1, len: 200 });
  for (let k = 0; k < 9; k++) {
    const yy = 40 + Math.pow(k / 8, 1.6) * 780;
    p.pen([[-820, yy], [820, yy]], { ink: shade(C.umber, -0.45), w: 1.4, p: 0.6, dots: false });
  }
  woodGrain(p, floorShape, C.umber, { n: 24, seed: 'wei-floor' });
  // the railing along the edge of the platform, a step lattice between its posts
  const railTop = -40;
  p.wax([[-820, railTop], [820, railTop]], C.vermilion, { w: 14, p: 1, hand: 0 });
  p.wax([[-820, 34], [820, 34]], shade(C.vermilion, -0.2), { w: 12, p: 1, hand: 0 });
  for (let x = -800; x <= 800; x += 160) {
    p.wax([[x, railTop - 10], [x, 40]], shade(C.vermilion, -0.15), { w: 14, p: 1, hand: 0 });
    for (let j = 0; j < 2; j++) {
      const x0 = x + 18 + j * 64;
      const box = rect(x0, railTop + 14, 56, 56);
      p.pen([...box, box[0]], { ink: shade(C.vermilion, -0.3), w: 3, p: 0.9, dots: false, wobble: 0 });
      p.pen([[x0 + 14, railTop + 14], [x0 + 14, railTop + 42], [x0 + 42, railTop + 42], [x0 + 42, railTop + 70]], { ink: shade(C.vermilion, -0.3), w: 2.4, p: 0.8, dots: false, wobble: 0 });
    }
  }
  // the columns and the beam with its brackets, the eave of round tile ends above
  for (const cx of [-660, 660]) {
    const col = rect(cx - 34, -820, 68, 900);
    p.fill(col, C.vermilion, { w: 8, p: 1, angle: 88 });
    p.glaze(rect(cx + 6, -820, 26, 900), C.night, 0.22);
    p.wax([[cx - 26, -820], [cx - 26, 80]], shade(C.vermilion, 0.3), { w: 6, p: 0.6, hand: 0 });
    p.outline(col, { w: 2, p: 0.8 });
    const base = rect(cx - 52, 70, 104, 30);
    p.fill(base, C.stone, { w: 4, p: 1, passes: 1 });
    p.outline(base, { w: 1.6, p: 0.8 });
    // bracket set on top of the column
    for (let j = 0; j < 3; j++) {
      const bw = 70 + j * 46;
      const by = -520 - j * 26;
      const br = rect(cx - bw / 2, by - 22, bw, 22);
      p.fill(br, j % 2 ? C.teal : shade(C.vermilion, -0.1), { w: 4, p: 1, passes: 1 });
      p.outline(br, { w: 1.4, p: 0.8 });
    }
  }
  const beam = rect(-820, -620, 1640, 60);
  p.fill(beam, shade(C.vermilion, -0.1), { w: 8, p: 1, angle: 2 });
  p.fill(rect(-820, -612, 1640, 16), C.teal, { w: 4, p: 1, passes: 1 });
  for (let x = -780; x < 800; x += 120) p.fill(ellipse(x, -588, 30, 12, 16), C.gold, { w: 3, p: 0.9, passes: 1 });
  p.outline(beam, { w: 1.8, p: 0.8 });
  const eave: Pt[] = [[-820, -700], [820, -700], [820, -620], [-820, -620]];
  p.fill(eave, C.cocoa, { w: 8, p: 1, angle: 0 });
  for (let x = -810; x < 820; x += 30) {
    p.wax([[x, -700], [x, -626]], shade(C.cocoa, 0.25), { w: 8, p: 0.7, hand: 0 });
    p.spot(x, -628, 6, C.teal);
  }
  for (let x = -800; x < 820; x += 52) {
    const end = circle(x, -716, 20, 14);
    p.fill(end, C.slate, { w: 3, p: 1, passes: 1 });
    p.pen([...circle(x, -716, 11, 10), circle(x, -716, 11, 10)[0]], { ink: 'dark', w: 1.2, p: 0.6, dots: false });
    p.outline(end, { w: 1.4, p: 0.8 });
  }
  p.fill(rect(-820, -820, 1640, 90), C.slate, { w: 10, p: 1, angle: 80 });
  tally(p, -660, -120, 26, { ink: C.cream });

  // ---------------------------------------------------------------- the mirror stand
  // one lacquered post on a spreading foot, and a cradle that holds the mirror from below
  const by = P.y + MR;
  groundShadow(p, 0, 182, 130, 12);
  const foot: Pt[] = smooth([[-110, 182], [-80, 150], [-26, 140], [26, 140], [80, 150], [110, 182]], false, 2);
  p.fill([...foot, [110, 182]], C.charcoal, { w: 5, p: 1, passes: 1 });
  p.wax(foot.slice(2, 9), shade(C.charcoal, 0.45), { w: 4, p: 0.6, hand: 0 });
  p.outline([...foot, [110, 182]], { w: 1.6, p: 0.8 });
  const postS = rect(-14, by, 28, 146 - by);
  p.fill(postS, C.charcoal, { w: 5, p: 1, angle: 88 });
  p.wax([[-6, by + 4], [-6, 140]], shade(C.charcoal, 0.4), { w: 4, p: 0.6, hand: 0 });
  for (const ry of [by + 30, 110]) p.wax([[-18, ry], [18, ry]], C.vermilion, { w: 5, p: 1, hand: 0 });
  p.outline(postS, { w: 1.6, p: 0.8 });
  const outer: Pt[] = Array.from({ length: 25 }, (_, i) => {
    const a = Math.PI * (0.16 + (0.68 * i) / 24);
    return [P.x + Math.cos(a) * (MR + 26), P.y + Math.sin(a) * (MR + 26)] as Pt;
  });
  const inner: Pt[] = outer.map(([x, y]) => [P.x + (x - P.x) * ((MR + 4) / (MR + 26)), P.y + (y - P.y) * ((MR + 4) / (MR + 26))] as Pt).reverse();
  const cradle = [...outer, ...inner];
  p.fill(cradle, C.charcoal, { w: 4, p: 1, passes: 1 });
  p.pen(outer.map(([x, y]) => [P.x + (x - P.x) * 0.95, P.y + (y - P.y) * 0.95] as Pt), { ink: C.vermilion, w: 2.4, p: 0.9, dots: false });
  p.outline(cradle, { w: 1.6, p: 0.8 });
  // the cradle's two ends curl up like cloud scrolls
  for (const e of [outer[0], outer[outer.length - 1]]) {
    const curl = circle(e[0], e[1] - 6, 12, 14);
    p.fill(curl, C.charcoal, { w: 3, p: 1, passes: 1 });
    p.pen([...circle(e[0], e[1] - 6, 5, 8)], { ink: C.vermilion, w: 1.6, p: 0.9, dots: false });
  }
  // a red silk tassel hanging from each end, swinging a little
  for (const [k, e] of [outer[0], outer[outer.length - 1]].entries()) {
    p.layer(`tassel${k}`, { anim: { pivot: [e[0], e[1] + 6], rot: [0.08, 2.8 + k * 0.4, k * 0.3] } });
    p.pen([[e[0], e[1] + 6], [e[0], e[1] + 30]], { ink: C.red, w: 3, p: 1, dots: false, wobble: 0 });
    p.fill(ellipse(e[0], e[1] + 32, 8, 6, 10), C.gold, { w: 2, p: 1, passes: 1 });
    for (let j = -3; j <= 3; j++) p.pen([[e[0] + j * 2, e[1] + 36], [e[0] + j * 3.4, e[1] + 72]], { ink: C.red, w: 2, p: 0.9, dots: false, wobble: 0.1 });
  }
  p.layer('main');

  // ---------------------------------------------------------------- the way in
  p.portal();
  p.layer('veil', { veil: true });
  p.clip(offset(HOLE, 8), () => tlv(p, P.x, P.y, MR));
  p.layer('rim');
  p.wax([...HOLE, HOLE[0]], C.bronze, { w: 16, p: 1, hand: 0.1 });
  p.wax(circle(P.x, P.y, MR + 4, 60).slice(30, 52), shade(C.bronze, -0.35), { w: 6, p: 0.8, hand: 0.1 });
  p.wax(circle(P.x, P.y, MR - 2, 60).slice(36, 50), C.butter, { w: 4, p: 0.6, hand: 0.2 });
  p.pen([...offset(HOLE, 8), offset(HOLE, 8)[0]], { w: 2, p: 0.85, dots: false });

  // ---------------------------------------------------------------- Liu Hui at his low table
  p.layer('near', { rho: 1.2 });
  // a mat under him
  const mat: Pt[] = [[150, 230], [560, 230], [610, 360], [110, 360]];
  p.fill(mat, C.wheat, { w: 5, p: 1, angle: 0, cross: true });
  for (let k = 1; k < 8; k++) p.pen([[150 + k * 51, 230], [110 + k * 62, 360]], { ink: shade(C.wheat, -0.35), w: 1.1, p: 0.5, dots: false });
  p.outline(mat, { ink: 'sepia', w: 1.6, p: 0.8 });
  p.glaze(ellipse(445, 342, 108, 20, 22), C.umber, 0.2);
  p.layer('liuhui', {
    rho: 1.2,
    sprite: {
      src: '/assets/sprites/wei_liuhui_10.jpg',
      cols: 5,
      rows: 2,
      anchor: [445, 345],
      height: 315,
      frames: [
        { index: 0, flipX: true, dur: 0.62 },
        { index: 1, flipX: true, dur: 0.54 },
        { index: 2, flipX: true, dur: 0.58 },
        { index: 3, dur: 0.72 },
        { index: 4, dur: 0.68 },
        { index: 5, flipX: true, dur: 0.62 },
        { index: 6, flipX: true, dur: 0.56 },
        { index: 7, flipX: true, dur: 0.68 },
        { index: 8, flipX: true, dur: 0.6 },
        { index: 9, flipX: true, dur: 0.54 },
      ],
      pokeFrame: { index: 3 },
    },
    anim: { pivot: [445, 345], rot: [0.008, 4.9, 0.15], group: 'liuhui' },
  });
  p.hot('liuhui', rect(315, 25, 260, 325));
  p.layer('near');
  // the low table, with the bamboo slips, the ink stone and the brush
  const top: Pt[] = [[40, 196], [360, 196], [380, 220], [20, 220]];
  groundShadow(p, 200, 290, 190, 12);
  for (const lx of [46, 364]) p.fill(rect(lx - 8, 216, 16, 72), C.cocoa, { w: 4, p: 1, passes: 1 });
  p.fill(top, C.bark, { w: 5, p: 1, angle: 0 });
  p.outline(top, { w: 1.6, p: 0.85 });
  // bamboo slips tied with two cords, the circle and its polygon drawn across them
  const slipsX = 60;
  for (let k = 0; k < 16; k++) {
    const sx = slipsX + k * 13;
    const sl = rect(sx, 106, 12, 96);
    p.fill(sl, k % 2 ? C.wheat : shade(C.wheat, 0.12), { w: 3, p: 1, passes: 1, angle: 90 });
    p.pen([[sx, 106], [sx, 202]], { ink: shade(C.wheat, -0.4), w: 1, p: 0.6, dots: false, wobble: 0 });
  }
  for (const cy of [112, 186]) p.pen([[slipsX - 4, cy], [slipsX + 212, cy + 2]], { ink: C.umber, w: 1.6, p: 0.9, dots: false });
  const dc: Pt = [slipsX + 64, 154];
  p.pen([...circle(dc[0], dc[1], 34, 32), circle(dc[0], dc[1], 34, 32)[0]], { ink: 'dark', w: 1.6, p: 0.85, dots: false });
  const poly: Pt[] = Array.from({ length: 12 }, (_, i) => [dc[0] + Math.cos((i / 12) * TAU) * 34, dc[1] + Math.sin((i / 12) * TAU) * 34] as Pt);
  p.pen([...poly, poly[0]], { ink: 'dark', w: 1.3, p: 0.8, dots: false });
  for (let i = 0; i < 12; i += 2) p.pen([dc, poly[i]], { ink: 'dark', w: 1, p: 0.6, dots: false });
  for (let k = 0; k < 6; k++) {
    const sx = slipsX + 130 + k * 13 + 6;
    for (let j = 0; j < 5; j++) p.pen([[sx - 3, 124 + j * 14], [sx + 3, 128 + j * 14]], { ink: 'dark', w: 1.5, p: 0.8, dots: false, wobble: 0.3 });
  }
  const stone = ellipse(320, 190, 30, 10, 16);
  p.fill(stone, C.charcoal, { w: 3, p: 1, passes: 1 });
  p.fill(ellipse(314, 189, 14, 5, 10), C.midnight, { w: 2, p: 1, passes: 1 });

  // ---------------------------------------------------------------- the pupil at the counting board
  const board: Pt[] = [[-350, 210], [-10, 210], [20, 330], [-380, 330]];
  groundShadow(p, -180, 334, 210, 12);
  p.fill(board, C.ochre, { w: 6, p: 1, angle: 0 });
  woodGrain(p, board, C.ochre, { n: 8, seed: 'board' });
  p.outline(board, { w: 1.8, p: 0.85 });
  // four columns ruled on the board, and 3072 laid out in red rods: a gap where the hundreds go
  const colX = (i: number, yy: number) => {
    const t = (yy - 210) / 120;
    const l = -350 - 30 * t;
    const r = -10 + 30 * t;
    return l + ((r - l) * (i + 0.5)) / 4;
  };
  for (let i = 1; i < 4; i++) {
    const t0 = -350 + (340 * i) / 4;
    const t1 = -380 + (400 * i) / 4;
    p.pen([[t0, 304], [t1, 416]], { ink: 'sepia', w: 1.2, p: 0.6, dots: false });
  }
  const digits = [3, 0, 7, 2];
  digits.forEach((d, i) => {
    if (d) rods(p, colX(i, 270), 270, d, i % 2 === 1, 62, C.vermilion);
  });
  // spare rods, red and black, in a bundle beside the board
  for (let k = 0; k < 8; k++) p.wax([[40 + k * 4, 290 - k], [100 + k * 5, 314 - k]], k < 4 ? C.vermilion : C.charcoal, { w: 6, p: 1, hand: 0 });
  p.glaze(ellipse(-450, 378, 78, 15, 20), C.indigo, 0.16);
  p.glaze(ellipse(-450, 376, 48, 9, 16), C.umber, 0.18);
  p.layer('pupil', {
    rho: 1.2,
    sprite: {
      src: '/assets/sprites/wei_pupil_10.jpg',
      cols: 5,
      rows: 2,
      anchor: [-450, 380],
      height: 255,
      frames: [
        { index: 0, dur: 0.68 },
        { index: 1, dur: 0.72 },
        { index: 2, dur: 0.66 },
        { index: 7, dur: 0.74 },
        { index: 8, dur: 0.68 },
        { index: 9, dur: 0.64 },
      ],
      pokeFrame: { index: 9 },
    },
    anim: { pivot: [-450, 380], rot: [0.009, 4.3, 0.5], group: 'pupil' },
  });
  p.hot('pupil', rect(-560, 120, 220, 265));
  p.layer('near');
  snail(p, -250, 30, 15, { f: 1 });

  // ---------------------------------------------------------------- foreground
  p.layer('fore', { rho: 1.42 });
  // a hill censer, its lid a mountain, smoke rising out of it
  const cx = -230;
  const cy = 540;
  groundShadow(p, cx, cy + 8, 90, 12);
  const dish = ellipse(cx, cy, 90, 18, 24);
  p.fill(dish, C.bronze, { w: 4, p: 1, passes: 1 });
  p.outline(dish, { w: 1.6, p: 0.8 });
  p.wax([[cx, cy - 4], [cx, cy - 60]], shade(C.bronze, -0.2), { w: 14, p: 1, hand: 0 });
  const cup = smooth([[cx - 60, cy - 100], [cx - 50, cy - 60], [cx + 50, cy - 60], [cx + 60, cy - 100]], false, 2);
  p.fill([...cup, [cx + 60, cy - 100]], C.bronze, { w: 4, p: 1, passes: 1 });
  const lid = spline([[cx - 62, cy - 100], [cx - 40, cy - 150], [cx - 20, cy - 132], [cx, cy - 196], [cx + 22, cy - 140], [cx + 42, cy - 160], [cx + 62, cy - 100]], 4);
  p.fill(lid, C.brass, { w: 4, p: 1, angle: 70 });
  p.hatch(lid, { angle: 50, gap: 1.8, ink: shade(C.bronze, -0.4), w: 1.2, p: 0.5 });
  p.outline([...cup, [cx - 60, cy - 100]], { w: 1.6, p: 0.8 });
  p.outline(lid, { w: 1.6, p: 0.8 });
  steam(p, 'censer', cx, cy - 190, 200, { rho: 1.42, color: C.ivory });
  p.layer('fore');
  // bundles of slips rolled up and tied, waiting on a lacquered tray
  const tray: Pt[] = [[110, 470], [400, 470], [420, 500], [90, 500]];
  groundShadow(p, 255, 506, 180, 12);
  p.fill(tray, C.charcoal, { w: 4, p: 1, passes: 1 });
  p.wax([[100, 492], [410, 492]], C.vermilion, { w: 4, p: 1, hand: 0 });
  p.outline(tray, { w: 1.6, p: 0.8 });
  for (const [rx, rr] of [[160, 34], [240, 40], [330, 30]] as const) {
    const roll = ellipse(rx, 470 - rr, rr * 1.2, rr, 20);
    p.fill(roll, C.wheat, { w: 4, p: 1, angle: 0 });
    p.clip(roll, () => {
      for (let k = 1; k < 5; k++) p.pen([...ellipse(rx + k, 470 - rr, rr * 1.2 * (k / 5), rr * (k / 5), 16), ellipse(rx + k, 470 - rr, rr * 1.2 * (k / 5), rr * (k / 5), 16)[0]], { ink: shade(C.wheat, -0.35), w: 1.1, p: 0.6, dots: false });
    });
    p.outline(roll, { w: 1.5, p: 0.8 });
    p.wax([[rx - 4, 470 - rr * 2], [rx + 4, 470]], C.red, { w: 4, p: 1, hand: 0 });
  }
  butterfly(p, 'wei-butterfly', -300, -260, 18, { color: C.marigold, spot: C.cocoa, rho: 1.1 });
  p.layer('plants', { rho: 1.5 });
  p.with({ wind: 0.6 }, () => {
    for (const [bx, d] of [[-760, 1], [-700, 1], [780, -1]] as const) {
      const R2 = rng('fore-bamboo', bx);
      for (let j = 0; j < 9; j++) {
        const y0 = 860 - j * 30;
        const L = 90 + R2() * 50;
        p.wax(smooth([[bx, y0], [bx + d * L * 0.5, y0 - 30 - R2() * 20], [bx + d * L, y0 - 10 - R2() * 30]], false, 1), shade(C.leaf, (R2() - 0.5) * 0.3), { w: 16, p: 1, hand: 0.3 });
      }
    }
  });
}

export const wei: SceneDef = {
  id: ID,
  hole: HOLE,
  draw,
  paper: '#eef0e4',
  atmos: { haze: '#dce4de', light: [-0.42, -0.9], grade: { tint: '#8ca69c', amount: 0.08, sat: 0.82 } },
};
