import { Pt, circle, ellipse, rect, smooth, spline } from '../engine/geom';
import { C, mix, shade } from '../engine/palette';
import { Painter } from '../engine/painter';
import { rng } from '../engine/rng';
import { cloud, sky } from '../kit/nature';
import { curtain, groundShadow, stool, table, woodGrain } from '../kit/build';
import { book, candle, candleHalo, globeStand } from '../kit/props';
import { snail, tally } from '../kit/motif';
import { SceneDef, portalOf } from './types';

const ID = 'descartes';
const P = portalOf(ID);

/** One square light of the leaded window: the way through. */
const HALF = 160;
const HOLE: Pt[] = rect(P.x - HALF, P.y - HALF, HALF * 2, HALF * 2);

/** The whole window opening, and the frame round it. */
const WX0 = -60;
const WX1 = 640;
const WY0 = -430;
const WY1 = 30;

/** Lead cames over a glazed area: a grid of small square quarries. */
function quarries(p: Painter, box: { x0: number; y0: number; x1: number; y1: number }, q = 40): void {
  const shape = rect(box.x0, box.y0, box.x1 - box.x0, box.y1 - box.y0);
  p.glaze(shape, C.mint, 0.12);
  // the old glass is a little uneven: a pale sheen across each light
  p.clip(shape, () => {
    p.glaze([[box.x0, box.y1], [box.x0 + (box.x1 - box.x0) * 0.3, box.y0], [box.x0 + (box.x1 - box.x0) * 0.45, box.y0], [box.x0 + (box.x1 - box.x0) * 0.15, box.y1]], C.white, 0.16);
  });
  const lead = { ink: C.slate, w: 2.2, p: 0.9, dots: false, wobble: 0.1 };
  for (let x = box.x0 + q; x < box.x1 - 2; x += q) p.pen([[x, box.y0], [x, box.y1]], lead);
  for (let y = box.y0 + q; y < box.y1 - 2; y += q) p.pen([[box.x0, y], [box.x1, y]], lead);
}

/** What lies outside: a canal under a wide sky, gabled houses, the far fields. */
function view(p: Painter, R: () => number): void {
  sky(p, [
    { t: 0, color: C.sky },
    { t: 0.6, color: C.mist },
    { t: 1, color: C.ivory },
  ], -100, { angle: 2 });
  // the far bank and the polder, flat to the horizon
  p.fill(rect(WX0 - 20, -130, WX1 - WX0 + 40, 30), mix(C.grass, C.mist, 0.35), { w: 8, p: 1, passes: 1, angle: 0 });
  p.pen([[WX0 - 20, -130], [WX1 + 20, -130]], { ink: mix(C.pine, C.mist, 0.3), w: 1.4, p: 0.6, dots: false });
  // the canal, with the sky in it
  p.bands(rect(WX0 - 20, -100, WX1 - WX0 + 40, 140), [{ t: 0, color: mix(C.sky, C.ivory, 0.3) }, { t: 1, color: C.cerulean }], { axis: 90, w: 10, p: 0.9, angle: 0, len: 120 });
  for (let k = 0; k < 14; k++) {
    const gx = WX0 + R() * (WX1 - WX0);
    const gy = -90 + R() * 120;
    p.wax([[gx, gy], [gx + 30 + R() * 30, gy]], C.ivory, { w: 3, p: 0.7, hand: 0.2 });
  }
  // a row of brick houses with stepped gables along the far quay
  const cols = [C.brick, C.rust, shade(C.brick, 0.15), C.terracotta];
  for (let k = 0; k < 6; k++) {
    const hx = WX0 - 10 + k * 64;
    const w = 56 + R() * 6;
    const h = 70 + R() * 40;
    const base = -128;
    const steps: Pt[] = [[hx, base], [hx, base - h]];
    for (let s = 0; s < 3; s++) {
      steps.push([hx + (s * w) / 7, base - h - s * 12], [hx + ((s + 1) * w) / 7, base - h - s * 12]);
    }
    steps.push([hx + w / 2 - 5, base - h - 36], [hx + w / 2 + 5, base - h - 36]);
    for (let s = 2; s >= 0; s--) steps.push([hx + w - ((s + 1) * w) / 7, base - h - s * 12], [hx + w - (s * w) / 7, base - h - s * 12]);
    steps.push([hx + w, base - h], [hx + w, base]);
    p.fill(steps, cols[k % cols.length], { w: 4, p: 1, passes: 1, angle: 80 });
    for (let r = 0; r < 2; r++) for (let c = 0; c < 2; c++) p.fill(rect(hx + 10 + c * (w / 2), base - h + 14 + r * 30, 12, 18), C.ivory, { w: 2, p: 1, passes: 1 });
    p.outline(steps, { ink: 'sepia', w: 1.2, p: 0.7 });
  }
  // willows on the bank
  for (const tx of [380, 600]) {
    p.wax([[tx, -128], [tx, -170]], C.bark, { w: 6, p: 1, hand: 0.2 });
    p.fill(ellipse(tx, -190, 40, 30, 16), mix(C.moss, C.mist, 0.2), { w: 6, p: 1, passes: 1 });
  }
}

/** A Dutch windmill's tower and cap; its sails are drawn by the caller so they can turn. */
function millTower(p: Painter, x: number, y: number, h: number): void {
  const tower: Pt[] = [[x - h * 0.2, y], [x - h * 0.12, y - h], [x + h * 0.12, y - h], [x + h * 0.2, y]];
  p.fill(tower, C.umber, { w: 5, p: 1, angle: 85 });
  p.fill(rect(x - 8, y - 26, 16, 26), C.cocoa, { w: 3, p: 1, passes: 1 });
  p.fill(rect(x - 6, y - h * 0.6, 12, 14), C.cream, { w: 2, p: 1, passes: 1 });
  p.outline(tower, { ink: 'dark', w: 1.4, p: 0.8 });
  const cap = smooth([[x - h * 0.16, y - h], [x - h * 0.1, y - h * 1.14], [x + h * 0.1, y - h * 1.14], [x + h * 0.16, y - h]], true, 2);
  p.fill(cap, C.slate, { w: 3, p: 1, passes: 1 });
  p.outline(cap, { ink: 'dark', w: 1.4, p: 0.8 });
}

function draw(p: Painter): void {
  const R = rng(ID);

  // ---------------------------------------------------------------- outside the window
  p.layer('outside', { rho: 0.72 });
  view(p, rng(ID, 'view'));
  millTower(p, 470, -128, 150);
  p.layer('clouds', { rho: 0.7, anim: { pivot: [300, -360], move: [40, 0, 44, 0.3] } });
  cloud(p, 120, -360, 200, 50, { under: C.mist });
  cloud(p, 520, -330, 160, 44, { under: C.mist });
  p.layer('sails', { rho: 0.72, anim: { pivot: [470, -280], spin: 0.35 } });
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * Math.PI * 2 + 0.3;
    const ux = Math.cos(a);
    const uy = Math.sin(a);
    const L = 120;
    const at = (t: number, v: number): Pt => [470 + ux * L * t - uy * v, -280 + uy * L * t + ux * v];
    p.wax([at(0, 0), at(1, 0)], C.bark, { w: 4, p: 1, hand: 0 });
    const sail: Pt[] = [at(0.22, 0), at(1, 0), at(1, 22), at(0.22, 22)];
    p.fill(sail, C.ivory, { w: 3, p: 1, passes: 1 });
    for (let j = 1; j < 5; j++) p.pen([at(0.22 + j * 0.156, 0), at(0.22 + j * 0.156, 22)], { ink: C.bark, w: 1, p: 0.6, dots: false });
    p.outline(sail, { ink: C.bark, w: 1.2, p: 0.7 });
  }
  p.fill(circle(470, -280, 7, 10), C.cocoa, { w: 2, p: 1, passes: 1 });
  p.layer('boat', { rho: 0.72, anim: { pivot: [520, -40], move: [40, 0, 30, 0.2] } });
  const hull = smooth([[470, -50], [570, -50], [556, -30], [484, -30]], true, 1);
  p.fill(hull, C.umber, { w: 3, p: 1, passes: 1 });
  p.outline(hull, { ink: 'dark', w: 1.2, p: 0.8 });
  p.wax([[520, -50], [520, -116]], C.bark, { w: 3, p: 1, hand: 0 });
  p.fill([[522, -112], [560, -60], [522, -60]], C.cream, { w: 3, p: 1, passes: 1 });

  // ---------------------------------------------------------------- the room
  p.layer('main');
  // the plastered wall round the window
  const wallC = C.cream;
  for (const w of [rect(-820, -820, 1640, WY0 + 820), rect(-820, WY0, WX0 + 820, 260 - WY0), rect(WX1, WY0, 820 - WX1, 260 - WY0), rect(WX0, WY1, WX1 - WX0, 260 - WY1)]) {
    p.fill(w, wallC, { w: 12, p: 0.95, angle: 80 });
  }
  // daylight falling from the window across the wall
  p.light(P.x + 200, P.y + 80, 700, C.ivory, 0.3);
  // the beamed ceiling
  const ceil = rect(-820, -820, 1640, 380);
  p.fill(ceil, shade(C.umber, -0.1), { w: 12, p: 1, angle: 2 });
  for (let k = 0; k < 4; k++) {
    const by = -820 + k * 100;
    p.fill(rect(-820, by, 1640, 40), shade(C.umber, 0.12), { w: 6, p: 1, passes: 1 });
    p.pen([[-820, by + 40], [820, by + 40]], { ink: 'dark', w: 1.4, p: 0.7, dots: false });
  }
  p.wax([[-820, -440], [820, -440]], C.cocoa, { w: 10, p: 1, hand: 0 });

  // the map of Holland on its rods
  const mx0 = -740;
  const my0 = -330;
  const mw = 360;
  const mh = 250;
  const map = rect(mx0, my0, mw, mh);
  groundShadow(p, mx0 + mw / 2 + 10, my0 + mh + 10, mw * 0.5, 6);
  p.fill(map, mix(C.cream, C.wheat, 0.3), { w: 6, p: 1, passes: 1 });
  p.clip(map, () => {
    p.fill(rect(mx0, my0, mw * 0.45, mh), mix(C.sky, C.cream, 0.4), { w: 6, p: 0.9, passes: 1 });
    const coast = spline([[mx0 + mw * 0.42, my0 - 10], [mx0 + mw * 0.36, my0 + mh * 0.3], [mx0 + mw * 0.5, my0 + mh * 0.45], [mx0 + mw * 0.4, my0 + mh * 0.7], [mx0 + mw * 0.48, my0 + mh + 10]], 6);
    p.pen(coast, { ink: 'sepia', w: 1.8, p: 0.85, dots: false });
    p.fill(ellipse(mx0 + mw * 0.62, my0 + mh * 0.3, 40, 24, 16), mix(C.sky, C.cream, 0.4), { w: 4, p: 0.9, passes: 1 });
    p.fill(rect(mx0 + mw * 0.5, my0 + mh * 0.5, mw * 0.5, mh * 0.5), mix(C.olive, C.cream, 0.6), { w: 6, p: 0.8, passes: 1 });
    for (let k = 0; k < 10; k++) p.spot(mx0 + mw * (0.5 + R() * 0.45), my0 + mh * (0.1 + R() * 0.8), 3, C.red, 0.8);
    for (let k = 0; k < 3; k++) {
      const sx = mx0 + 40 + k * 50;
      p.pen(spline([[sx, my0 + 140 + k * 30], [sx + 12, my0 + 132 + k * 30], [sx + 24, my0 + 140 + k * 30]], 4), { ink: 'sepia', w: 1, p: 0.6, dots: false });
    }
  });
  p.text('HOLLANDIA', mx0 + mw * 0.72, my0 + 34, { size: 22, ink: 'sepia', font: 'gentium' });
  p.outline(map, { ink: 'sepia', w: 1.6, p: 0.8 });
  for (const ry of [my0 - 6, my0 + mh + 6]) p.wax([[mx0 - 14, ry], [mx0 + mw + 14, ry]], C.cocoa, { w: 10, p: 1, hand: 0 });
  p.pen([[mx0 + 40, my0 - 6], [mx0 + mw / 2, my0 - 60], [mx0 + mw - 40, my0 - 6]], { ink: 'dark', w: 1.4, p: 0.8, dots: false });

  // the window: frame, mullion, transom, the lights glazed with leaded quarries
  quarries(p, { x0: P.x + HALF + 20, y0: P.y - HALF, x1: WX1 - 20, y1: P.y + HALF });
  quarries(p, { x0: WX0 + 20, y0: WY0 + 20, x1: WX1 - 20, y1: P.y - HALF - 20 });
  const wood = C.bark;
  const frame = (x: number, y: number, w: number, h: number) => {
    const b = rect(x, y, w, h);
    p.fill(b, wood, { w: 5, p: 1, passes: 1, angle: w > h ? 2 : 88 });
    p.outline(b, { w: 1.6, p: 0.85 });
  };
  frame(WX0, WY0, WX1 - WX0, 20);
  frame(WX0, WY0, 20, WY1 - WY0);
  frame(WX1 - 20, WY0, 20, WY1 - WY0);
  frame(WX0, P.y - HALF - 20, WX1 - WX0, 20);
  frame(P.x + HALF, P.y - HALF, 20, HALF * 2);
  const sill: Pt[] = [[WX0 - 30, WY1], [WX1 + 30, WY1], [WX1 + 40, WY1 + 26], [WX0 - 40, WY1 + 26]];
  p.fill(sill, shade(wood, 0.15), { w: 5, p: 1, passes: 1 });
  p.outline(sill, { w: 1.6, p: 0.85 });
  tally(p, 560, WY1 + 14, 18, { ink: C.cream });
  curtain(p, WX1 + 10, WX1 + 170, WY0 - 20, 240, C.forest);

  // the skirting of Delft tiles, white with blue figures
  const ty0 = 120;
  const tyl = 260;
  p.fill(rect(-820, ty0, 1640, tyl - ty0), C.ivory, { w: 8, p: 1, passes: 1, angle: 0 });
  const T = 35;
  for (let x = -820; x <= 820; x += T) p.pen([[x, ty0], [x, tyl]], { ink: C.ash, w: 1, p: 0.6, dots: false, wobble: 0 });
  for (let y = ty0; y <= tyl; y += T) p.pen([[-820, y], [820, y]], { ink: C.ash, w: 1, p: 0.6, dots: false, wobble: 0 });
  for (let x = -820; x < 820; x += T) {
    for (let y = ty0; y < tyl - 2; y += T) {
      const cx = x + T / 2;
      const cy = y + T / 2;
      const k = Math.floor(R() * 4);
      if (k === 0) p.spot(cx, cy, 5, C.blue, 0.85);
      else if (k === 1) p.pen(spline([[cx - 8, cy + 4], [cx - 2, cy - 6], [cx + 6, cy - 2], [cx + 8, cy + 6]], 3), { ink: C.blue, w: 1.6, p: 0.8, dots: false });
      else if (k === 2) {
        p.pen([[cx - 8, cy + 6], [cx + 8, cy + 6]], { ink: C.blue, w: 1.6, p: 0.8, dots: false });
        p.pen([[cx, cy + 6], [cx, cy - 8], [cx + 6, cy + 2]], { ink: C.blue, w: 1.4, p: 0.8, dots: false });
      }
      // the corner motifs where four tiles meet
      p.dot(x, y, 2, C.blue, 0.7);
    }
  }
  p.wax([[-820, ty0], [820, ty0]], C.cocoa, { w: 6, p: 1, hand: 0 });

  // the floor of black and white tiles
  const yh = P.y;
  const fy = tyl;
  p.fill(rect(-820, fy, 1640, 820 - fy), C.ivory, { w: 14, p: 1, angle: 3 });
  const rows: number[] = [fy];
  while (rows[rows.length - 1] < 830) rows.push(yh + (rows[rows.length - 1] - yh) * 1.28);
  const colX = (i: number, y: number) => P.x + i * 150 * ((y - yh) / (fy - yh));
  for (let r = 0; r < rows.length - 1; r++) {
    const y0 = rows[r];
    const y1 = rows[r + 1];
    for (let i = -14; i < 14; i++) {
      if ((i + r) % 2 === 0) continue;
      const cell: Pt[] = [[colX(i, y0), y0], [colX(i + 1, y0), y0], [colX(i + 1, y1), y1], [colX(i, y1), y1]];
      if (cell[1][0] < -830 || cell[0][0] > 830) continue;
      p.fill(cell, C.charcoal, { w: 6, p: 1, passes: 1, angle: 0 });
    }
  }
  p.glaze(rect(-820, fy, 1640, 40), C.night, 0.12);

  // ---------------------------------------------------------------- the way in
  p.portal();
  p.layer('veil', { veil: true });
  p.clip(rect(P.x - HALF - 4, P.y - HALF - 4, HALF * 2 + 8, HALF * 2 + 8), () => {
    view(p, rng(ID, 'view'));
    quarries(p, { x0: P.x - HALF - 4, y0: P.y - HALF - 4, x1: P.x + HALF + 4, y1: P.y + HALF + 4 });
  });
  p.layer('rim');
  for (const [x, y, w, h] of [
    [P.x - HALF - 20, P.y - HALF - 20, HALF * 2 + 40, 20],
    [P.x - HALF - 20, P.y + HALF, HALF * 2 + 40, 20],
    [P.x - HALF - 20, P.y - HALF - 20, 20, HALF * 2 + 40],
    [P.x + HALF, P.y - HALF - 20, 20, HALF * 2 + 40],
  ] as const) {
    const b = rect(x, y, w, h);
    p.fill(b, wood, { w: 5, p: 1, passes: 1, angle: w > h ? 2 : 88 });
    p.outline(b, { w: 1.6, p: 0.85 });
  }
  // the iron latch on the casement
  p.fill(rect(P.x + HALF - 8, P.y - 20, 22, 40), C.charcoal, { w: 3, p: 1, passes: 1 });

  // ---------------------------------------------------------------- the fly on the ceiling
  p.layer('fly', { rho: 1.05, anim: { pivot: [-250, -430], wander: [260, 40, 7, 0.3], rot: [0.5, 1.3, 0] } });
  p.fill(ellipse(-250, -430, 6, 4, 10), C.charcoal, { w: 2, p: 1, passes: 1 });
  p.fill(ellipse(-254, -436, 5, 3, 8, -0.6), C.mist, { w: 2, p: 0.8, passes: 1 });
  p.fill(ellipse(-246, -436, 5, 3, 8, 0.6), C.mist, { w: 2, p: 0.8, passes: 1 });

  // ---------------------------------------------------------------- Descartes at his table
  p.layer('near', { rho: 1.2 });
  candleHalo(p, 120, 230, 60);
  stool(p, -310, 430, 130, 150, C.bark);
  const top = table(p, -30, 420, 400, 190, C.bark, C.rust);
  void top;
  p.glaze(ellipse(-285, 434, 82, 14, 20), C.cocoa, 0.22);
  p.layer('descartes', {
    rho: 1.2,
    sprite: {
      src: '/assets/sprites/descartes_10.jpg',
      cols: 5,
      rows: 2,
      anchor: [-280, 436],
      height: 405,
      frames: [
        { index: 0, dur: 0.64 },
        { index: 1, dur: 0.72 },
        { index: 4, dur: 0.74 },
        { index: 5, dur: 0.66 },
        { index: 6, dur: 0.78 },
        { index: 9, dur: 0.62 },
      ],
      pokeFrame: { index: 6 },
    },
    anim: { pivot: [-280, 436], rot: [0.008, 5.0, 0.2], group: 'descartes' },
  });
  p.hot('descartes', rect(-410, 20, 260, 420));
  p.layer('near');
  // La Géométrie, open at a curve with its lines
  const bx = -10;
  const by = 180;
  book(p, bx, by, 220, 100, { cover: C.cocoa, color: C.ivory, right: ['LIVRE', 'PREMIER'], size: 13 });
  const curve: Pt[] = Array.from({ length: 16 }, (_, i) => {
    const t = i / 15;
    return [bx - 96 + t * 84, by + 34 - Math.pow(t, 1.8) * 70] as Pt;
  });
  p.pen(curve, { ink: 'dark', w: 1.6, p: 0.9, dots: false });
  p.pen([[bx - 100, by + 36], [bx - 8, by + 36]], { ink: 'dark', w: 1.1, p: 0.75, dots: false });
  p.pen([[bx - 80, by + 38], [bx - 24, by - 30]], { ink: 'dark', w: 1.1, p: 0.75, dots: false });
  p.pen([[bx - 48, by + 36], [bx - 48, by + 8]], { ink: 'dark', w: 1.1, p: 0.75, dots: false });
  for (const [lx, ly, s] of [[bx - 96, by + 46, 'A'], [bx - 46, by + 46, 'B'], [bx - 40, by + 4, 'C']] as const) p.text(s, lx, ly, { size: 11, ink: 'dark', font: 'gentium' });
  for (let i = 0; i < 4; i++) p.pen([[bx + 14, by + 4 + i * 10], [bx + 96, by + 4 + i * 10]], { ink: 'dark', w: 1, p: 0.45, dots: false });
  // ink pot and a quill
  p.fill(ellipse(-180, 214, 16, 6, 12), C.charcoal, { w: 2, p: 1, passes: 1 });
  p.fill(rect(-194, 196, 28, 18), C.charcoal, { w: 2, p: 1, passes: 1 });
  candle(p, 120, 230, 60, { halo: false });

  // the chest on the right with maps rolled on it, and the globe
  const cx = 270;
  const cy = 600;
  groundShadow(p, cx, cy + 4, 160, 12);
  const chest = rect(cx - 150, cy - 130, 300, 130);
  p.fill(chest, C.umber, { w: 6, p: 1, angle: 2 });
  woodGrain(p, chest, C.umber, { n: 6, seed: 'chest' });
  for (const hx of [cx - 140, cx + 120]) p.fill(rect(hx, cy - 130, 20, 130), C.charcoal, { w: 3, p: 1, passes: 1 });
  p.fill(rect(cx - 14, cy - 110, 28, 30), C.brass, { w: 3, p: 1, passes: 1 });
  p.outline(chest, { w: 1.8, p: 0.85 });
  for (const [rx, ry, c] of [[cx - 70, cy - 148, C.cream], [cx + 30, cy - 150, C.wheat], [cx - 20, cy - 178, C.ivory]] as const) {
    const roll = rect(rx - 70, ry - 16, 140, 32);
    p.fill(roll, c, { w: 4, p: 1, passes: 1 });
    p.fill(ellipse(rx + 70, ry, 8, 16, 10), shade(c, -0.1), { w: 2, p: 1, passes: 1 });
    p.pen(spline([[rx + 70, ry], [rx + 74, ry - 6], [rx + 70, ry - 10]], 3), { ink: 'sepia', w: 1, p: 0.7, dots: false });
    p.outline(roll, { ink: 'sepia', w: 1.3, p: 0.8 });
  }
  const gx = 560;
  const gy = 280;
  groundShadow(p, gx, gy + 112, 70, 10);
  const globe = circle(gx, gy, 70, 36);
  p.fill(globe, mix(C.sky, C.cream, 0.4), { w: 6, p: 1, angle: 30 });
  p.clip(globe, () => {
    p.fill(smooth([[gx - 40, gy - 50], [gx - 10, gy - 30], [gx - 20, gy + 10], [gx - 50, gy + 20]], true, 2), mix(C.olive, C.cream, 0.4), { w: 4, p: 1, passes: 1 });
    p.fill(smooth([[gx + 10, gy - 20], [gx + 50, gy - 10], [gx + 40, gy + 50], [gx + 14, gy + 40]], true, 2), mix(C.olive, C.cream, 0.4), { w: 4, p: 1, passes: 1 });
    p.glaze(rect(gx + 20, gy - 80, 60, 160), C.night, 0.15);
  });
  p.outline(globe, { w: 1.6, p: 0.85 });
  globeStand(p, gx, gy, 70);
  snail(p, 360, WY1, 14, { f: -1 });

  // ---------------------------------------------------------------- foreground: a chair back and a rug corner
  p.layer('fore', { rho: 1.42 });
  const chair = smooth([[-820, 520], [-640, 520], [-630, 820], [-820, 820]], true, 1);
  p.fill(chair, C.cocoa, { w: 8, p: 1, angle: 88 });
  p.fill(rect(-800, 540, 150, 120), C.rust, { w: 6, p: 1, passes: 1, cross: true });
  for (let k = 0; k < 5; k++) p.spot(-790 + k * 34, 530, 7, C.brass, 1);
  p.outline(chair, { w: 2, p: 0.85 });
}

export const descartes: SceneDef = {
  id: ID,
  hole: HOLE,
  draw,
  paper: '#ece8db',
  atmos: { haze: '#d6e1e6', light: [-0.82, -0.57], grade: { tint: '#8fa3b0', amount: 0.08, sat: 0.86 } },
};
