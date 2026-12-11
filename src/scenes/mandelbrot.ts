import { Pt, circle, ellipse, rect, smooth } from '../engine/geom';
import { C, mix, shade } from '../engine/palette';
import { Box, Painter } from '../engine/painter';
import { TAU, lerp, rng } from '../engine/rng';
import { floor, table } from '../kit/build';
import { birds, cloud, fern, land, ridge, sky, tree } from '../kit/nature';
import { potPlant } from '../kit/props';
import { butterfly } from '../kit/life';
import { SceneDef, portalOf } from './types';
import { offset, organic, roundRect } from './shapes';
import { snail, tally } from '../kit/motif';

const ID = 'mandelbrot';
const P = portalOf(ID);
/** Scene units per unit of c. P sits on c = -1/4, the centre of the main cardioid. */
const S = 300;
const C0 = -0.25;
const SHEET = { x0: -580, x1: 300, y0: -520, y1: 330 };
const INSET = { x0: -810, x1: -610, y0: -470, y1: -270 };
const MINI = { re: -1.7549, im: 0, w: 0.06 };
const FLOOR = 360;
const SET_INK = '#2a2558';

/**
 * The main cardioid, c = e^{it}/2 - e^{2it}/4. Its largest inscribed circle has
 * radius 1/2 about c = -1/4, so at S = 300 the portal keeps 150 units clear.
 */
const CARDIOID: Pt[] = Array.from({ length: 160 }, (_, i) => {
  const t = (i / 160) * TAU;
  const re = Math.cos(t) / 2 - Math.cos(2 * t) / 4;
  const im = Math.sin(t) / 2 - Math.sin(2 * t) / 4;
  return [P.x + (re - C0) * S, P.y + im * S] as Pt;
});

const RAMP = [C.ivory, C.mist, C.sky, C.cerulean, C.lilac, C.rose, C.marigold, C.lemon];

function escape(cr: number, ci: number, maxIt: number): number {
  let zr = 0;
  let zi = 0;
  let i = 0;
  while (i < maxIt && zr * zr + zi * zi < 4) {
    const t = zr * zr - zi * zi + cr;
    zi = 2 * zr * zi + ci;
    zr = t;
    i++;
  }
  return i;
}

/** A printout of the set, really computed, in coloured printer cells. */
function print(p: Painter, box: Box, toC: (x: number, y: number) => [number, number], cell: number, maxIt: number): void {
  const buckets = new Map<string, Array<[number, number]>>();
  for (let y = box.y0; y < box.y1; y += cell) {
    for (let x = box.x0; x < box.x1; x += cell) {
      const [cr, ci] = toC(x + cell / 2, y + cell / 2);
      const i = escape(cr, ci, maxIt);
      let color: string;
      if (i >= maxIt) color = SET_INK;
      else if (i < 3) continue;
      else color = RAMP[Math.min(RAMP.length - 1, Math.max(0, Math.floor(Math.log2(i - 1) * 1.9) - 1))];
      let list = buckets.get(color);
      if (!list) buckets.set(color, (list = []));
      list.push([x, y]);
    }
  }
  const list: Array<{ x: number; y: number; w: number; h: number; color: string }> = [];
  for (const [color, cells] of buckets) {
    const c = mix(color, C.paper, 0.08);
    for (const [x, y] of cells) list.push({ x: x + cell * 0.04, y: y + cell * 0.04, w: cell * 0.92, h: cell * 0.92, color: c });
  }
  p.cells(list, box);
}

function hills(p: Painter): void {
  const R = rng('westchester');
  sky(p, [{ t: 0, color: C.sky }, { t: 0.7, color: C.mist }, { t: 1, color: C.butter }], -120);
  land(p, ridge(R, 380, 820, -260, 40, 8, 0.2), [{ t: 0, color: C.moss }, { t: 1, color: C.olive }], { w: 14, bottom: -100 });
  land(p, ridge(R, 380, 820, -200, 30, 8, 0.2), [{ t: 0, color: C.leaf }, { t: 1, color: C.moss }], { w: 14, bottom: -100 });
  for (let i = 0; i < 6; i++) tree(p, 440 + i * 70, -170 + (i % 2) * 14, 110 + (i % 3) * 30, { kind: i % 2 ? 'pine' : 'round', colors: [C.forest, C.leaf], seed: `wc${i}` });
}

/** An IBM tape drive reel: a disc with three cut-outs and a wound band of tape. */
function reel(p: Painter, x: number, y: number, r: number, wound: number): void {
  p.fill(circle(x, y, r, 30), C.ash, { w: 4, p: 1, passes: 1 });
  p.fill(circle(x, y, r * wound, 26), C.cocoa, { w: 5, p: 1, passes: 1 });
  p.fill(circle(x, y, r * 0.34, 18), C.ivory, { w: 3, p: 1, passes: 1 });
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * TAU;
    p.fill(circle(x + Math.cos(a) * r * 0.2, y + Math.sin(a) * r * 0.2, r * 0.08, 10), C.charcoal, { w: 2, p: 1, passes: 1 });
  }
  p.wax([[x, y - r * 0.34], [x, y - r * wound]], C.lemon, { w: 4, p: 1, hand: 0 });
  p.outline(circle(x, y, r, 30), { w: 1.8, p: 0.85 });
}

function draw(p: Painter): void {
  const R = rng(ID);

  // ---------------------------------------------------------------- the woods outside the research centre
  p.layer('hills', { rho: 0.75 });
  hills(p);
  p.layer('clouds', { rho: 0.72, anim: { pivot: [600, -380], move: [60, 0, 30, 0] } });
  cloud(p, 560, -400, 150, 50, { under: C.blush, seed: 'ibm-c1' });
  cloud(p, 720, -330, 110, 36, { under: C.mist, seed: 'ibm-c2' });
  p.layer('birds', { rho: 0.74, anim: { pivot: [620, -300], move: [80, 16, 14, 0] } });
  birds(p, 620, -300, 4, 60, 'ibm-birds');

  // ---------------------------------------------------------------- the lab: fieldstone wall, a window, the printout
  p.layer('main');
  const WIN = { x0: 400, x1: 790, y0: -470, y1: -120 };
  const wall = [rect(-820, -820, 1640, WIN.y0 + 820), rect(-820, WIN.y1, 1640, FLOOR - WIN.y1), rect(-820, WIN.y0, WIN.x0 + 820, WIN.y1 - WIN.y0), rect(WIN.x1, WIN.y0, 30, WIN.y1 - WIN.y0)];
  for (const piece of wall) p.fill(piece, C.stone, { w: 22, angle: 85, p: 0.9, len: 300 });
  // fieldstones, roughly coursed
  for (let y = -800, row = 0; y < FLOOR; y += 62, row++) {
    let x = -840 + (row % 2) * 40;
    while (x < 840) {
      const w = 70 + R() * 60;
      if (!(x + w > WIN.x0 - 30 && x < WIN.x1 + 10 && y > WIN.y0 - 60 && y < WIN.y1)) {
        const st = organic(x + w / 2, y + 30, w / 2 - 4, 27, `fs${row}-${Math.round(x)}`, 0.16, 14);
        p.glaze(st, [C.ash, C.wheat, C.sand, C.slate][Math.floor(R() * 4)], 0.16 + R() * 0.1);
        p.pen([...st, st[0]], { ink: 'dark', w: 1, p: 0.22, dots: false });
      }
      x += w + 4;
    }
  }
  floor(p, FLOOR, 820, C.slate, { kind: 'tiles', second: C.ash, vx: 0 });
  for (const fr of [rect(WIN.x0 - 18, WIN.y0 - 18, WIN.x1 - WIN.x0 + 36, 18), rect(WIN.x0 - 18, WIN.y0, 18, WIN.y1 - WIN.y0), rect(WIN.x0 - 30, WIN.y1, WIN.x1 - WIN.x0 + 60, 22)]) {
    p.fill(fr, C.charcoal, { w: 5, p: 1, passes: 1 });
    p.outline(fr, { w: 1.6, p: 0.8 });
  }
  p.wax([[(WIN.x0 + WIN.x1) / 2, WIN.y0], [(WIN.x0 + WIN.x1) / 2, WIN.y1]], C.charcoal, { w: 8, p: 1, hand: 0 });

  // the continuous-feed printout, pinned up
  const sheet = rect(SHEET.x0, SHEET.y0, SHEET.x1 - SHEET.x0, SHEET.y1 - SHEET.y0);
  p.fill(sheet, C.ivory, { w: 18, angle: 5, p: 1, under: 0.95 });
  for (let y = SHEET.y0 + 120; y < SHEET.y1; y += 120) p.pen([[SHEET.x0, y], [SHEET.x1, y]], { ink: 'light', w: 1, p: 0.4, dots: false });
  const art: Box = { x0: SHEET.x0 + 40, x1: SHEET.x1 - 30, y0: SHEET.y0 + 70, y1: SHEET.y1 - 30 };
  print(p, art, (x, y) => [C0 + (x - P.x) / S, (y - P.y) / S], 6, 72);
  for (const x of [SHEET.x0 + 16, SHEET.x1 - 16]) for (let y = SHEET.y0 + 14; y < SHEET.y1; y += 28) p.outline(circle(x, y, 5, 10), { w: 1.2, p: 0.6 });
  p.fill(sheet, C.ivory, { w: 14, p: 0.12, passes: 1, under: 0, angle: 20 });
  p.outline(sheet, { w: 2.2, p: 0.85 });
  p.text('z → z² + c', SHEET.x0 + 60, SHEET.y0 + 40, { size: 40, ink: 'dark', align: 'left' });
  p.text('IBM · Yorktown Heights · 1980', SHEET.x1 - 40, SHEET.y0 + 40, { size: 20, ink: 'sepia', align: 'right' });
  for (const x of [SHEET.x0 + 60, SHEET.x1 - 60]) {
    const tape = rect(x - 34, SHEET.y0 - 18, 68, 30);
    p.glaze(tape, C.butter, 0.6);
    p.outline(tape, { ink: 'sepia', w: 1, p: 0.4 });
  }
  // a little copy of the whole set, far out on the needle: the inset shows it
  const mx = P.x + (MINI.re - C0) * S;
  const my = P.y + MINI.im * S;
  const half = (MINI.w * S) / 2;
  p.pen(rect(mx - half, my - half, half * 2, half * 2), { ink: 'red', w: 2.4, p: 0.9, dots: false, closed: true });
  const inset = rect(INSET.x0 - 14, INSET.y0 - 14, INSET.x1 - INSET.x0 + 28, INSET.y1 - INSET.y0 + 54);
  p.fill(inset, C.ivory, { w: 8, p: 1, passes: 1 });
  print(p, INSET, (x, y) => [MINI.re + ((x - (INSET.x0 + INSET.x1) / 2) / (INSET.x1 - INSET.x0)) * MINI.w, ((y - (INSET.y0 + INSET.y1) / 2) / (INSET.y1 - INSET.y0)) * MINI.w], 3, 160);
  p.outline(inset, { w: 1.8, p: 0.8 });
  p.text('¡otra vez!', (INSET.x0 + INSET.x1) / 2, INSET.y1 + 22, { size: 24, ink: 'red' });
  p.pen([[mx - half, my - half], [INSET.x1 + 14, INSET.y0 - 14]], { ink: 'red', w: 1.6, p: 0.7, dots: false });
  p.pen([[mx - half, my + half], [INSET.x1 + 14, INSET.y1 + 40]], { ink: 'red', w: 1.6, p: 0.7, dots: false });

  // the tape drive, its reels turning
  const drive = rect(400, -60, 300, 420);
  p.fill(drive, C.cream, { w: 10, angle: 88, p: 1 });
  p.outline(drive, { w: 2.2, p: 0.85 });
  const glass = rect(424, -40, 252, 300);
  p.fill(glass, C.charcoal, { w: 6, p: 1, passes: 1 });
  p.glaze(glass, C.mist, 0.12);
  p.outline(glass, { w: 1.6, p: 0.8 });
  p.fill(rect(400, 290, 300, 40), C.cobalt, { w: 5, p: 1, passes: 1 });
  p.text('IBM 3420', 550, 310, { size: 22, ink: 'white', weight: 700 });
  for (const [i, x, y, w] of [[0, 550, 40, 0.86], [1, 550, 190, 0.6]] as Array<[number, number, number, number]>) {
    p.layer(`reel${i}`, { anim: { pivot: [x, y], spin: 1.4 + i * 0.6 } });
    reel(p, x, y, 66, w);
  }
  p.layer('main');

  // ---------------------------------------------------------------- the way in: the heart of the set
  p.portal();
  p.layer('veil', { veil: true });
  p.fill(offset(CARDIOID, 8), SET_INK, { w: 10, p: 1, angle: 30, cross: true, under: 0.95 });
  for (let i = 0; i < 10; i++) {
    const a = R() * TAU;
    p.glaze(ellipse(P.x + Math.cos(a) * 70, P.y + Math.sin(a) * 60, 40, 12, 10, a), C.indigo, 0.3);
  }
  p.layer('rim');
  p.pen([...CARDIOID, CARDIOID[0]], { ink: 'dark', w: 3.4, p: 0.9, dots: false });
  p.pen([...CARDIOID, CARDIOID[0]].map(([x, y]) => [x + (x - P.x) * 0.02, y + (y - P.y) * 0.02] as Pt), { ink: C.lemon, w: 1.8, p: 0.6, dots: false });

  // ---------------------------------------------------------------- Mandelbrot, the terminal and a child with a fern
  p.layer('near', { rho: 1.2 });
  table(p, 520, 560, 400, 180, C.ash);
  // a green-screen terminal: a deep cream case, the glass bulging inside a rounded bezel
  const crt = rect(430, 210, 210, 180);
  const back: Pt[] = [[452, 212], [618, 212], [604, 182], [466, 182]];
  p.fill(back, shade(C.cream, -0.14), { w: 5, p: 1, passes: 1 });
  p.outline(back, { w: 1.6, p: 0.75 });
  p.fill(crt, C.cream, { w: 6, p: 1, passes: 1 });
  p.glaze(rect(590, 210, 50, 180), C.night, 0.14);
  p.glaze(rect(430, 210, 30, 180), shade(C.cream, 0.4), 0.4);
  p.outline(crt, { w: 2, p: 0.85 });
  const bezel = roundRect(535, 293, 182, 142, 14);
  p.fill(bezel, shade(C.cream, -0.22), { w: 4, p: 1, passes: 1 });
  // the glass bulges a little at its sides
  const screen = roundRect(535, 294, 168, 128, 18).map(([x, y]) => [x + (x - 535) * 0.02 * Math.cos(((y - 294) / 64) * 1.2), y] as Pt);
  p.fill(screen, '#13301f', { w: 6, p: 1, passes: 1, under: 0.95 });
  p.with({ glow: 0.6 }, () => {
    ['Z = 0', 'DO 10 N = 1, 100', '  Z = Z*Z + C', '  IF (ABS(Z).GT.2) ...', '10 CONTINUE'].forEach((l, i) => p.text(l, 458, 246 + i * 22, { size: 16, ink: '#7dff9a', align: 'left' }));
    p.wax([[460, 358 - 14], [474, 358 - 14]], '#7dff9a', { w: 6, p: 0.9, hand: 0 });
  });
  p.clip(screen, () => {
    // scan lines, and the reflection of the room on the curved glass
    for (let yy = 234; yy < 358; yy += 5) p.pen([[450, yy], [620, yy]], { ink: '#0a1f14', w: 1, p: 0.25, dots: false, wobble: 0 });
    p.glaze(smooth([[462, 238], [540, 236], [470, 290]], true, 2), C.white, 0.14);
  });
  p.outline(screen, { w: 1.6, p: 0.85 });
  p.text('IBM', 470, 380, { size: 14, ink: 'dark' });
  for (let k = 0; k < 5; k++) p.pen([[560 + k * 12, 372], [566 + k * 12, 384]], { ink: shade(C.cream, -0.4), w: 1.4, p: 0.7, dots: false, wobble: 0 });
  p.spot(622, 378, 3.5, C.lime);
  // the keyboard: a sloped slab with rows of keys, and its coiled cable
  const kb: Pt[] = [[430, 410], [640, 410], [660, 450], [410, 450]];
  p.fill(kb, C.cream, { w: 4, p: 1, passes: 1 });
  p.fill([[410, 450], [660, 450], [660, 458], [410, 458]], shade(C.cream, -0.25), { w: 3, p: 1, passes: 1 });
  for (let r = 0; r < 4; r++) {
    const t = (r + 0.5) / 4;
    const yy = 410 + t * 40;
    const x0 = 430 - 20 * t + 8;
    const x1 = 640 + 20 * t - 8;
    const n = 12;
    // the shadow line under each row of keys
    p.pen([[x0, yy + 3.5], [x1, yy + 3.5]], { ink: shade(C.cream, -0.45), w: 1, p: 0.6, dots: false, wobble: 0 });
    for (let k = 0; k < n; k++) {
      const kx = x0 + ((x1 - x0) * k) / n;
      const kw = (x1 - x0) / n - 2.5;
      const key = rect(kx, yy - 3.5, kw, 7);
      p.fill(key, r === 3 && k > 3 && k < 9 ? C.cream : shade(C.cream, -0.14), { w: 2, p: 1, passes: 1 });
    }
  }
  p.outline(kb, { w: 1.6, p: 0.8 });
  const coil: Pt[] = [];
  for (let k = 0; k <= 40; k++) {
    const t = k / 40;
    coil.push([lerp(640, 690, t) + Math.cos(t * TAU * 6) * 4, lerp(412, 396, t) + Math.sin(t * TAU * 6) * 4]);
  }
  p.pen(coil, { ink: C.charcoal, w: 1.6, p: 0.85, dots: false });
  p.glaze(ellipse(270, 558, 92, 16, 22), C.indigo, 0.16);
  p.glaze(ellipse(270, 556, 62, 10, 18), C.umber, 0.18);
  p.layer('mandelbrot', {
    rho: 1.2,
    sprite: {
      src: '/assets/sprites/mandelbrot_10.jpg',
      cols: 5,
      rows: 2,
      anchor: [270, 560],
      height: 465,
      frames: [
        { index: 2, dur: 0.72 },
        { index: 4, dur: 0.66 },
        { index: 7, dur: 0.74 },
        { index: 8, dur: 0.68 },
      ],
      pokeFrame: { index: 2 },
    },
    anim: { pivot: [270, 560], rot: [0.008, 4.7, 0.15], group: 'mandelbrot' },
  });
  p.hot('mandelbrot', rect(140, 85, 260, 480));
  p.layer('near');
  // the child and the fern
  potPlant(p, -340, 560, 90, C.leaf);
  fern(p, -340, 470, 230, 1, C.leaf, 'fernA');
  fern(p, -340, 470, 190, -1, C.grass, 'fernB');
  fern(p, -340, 470, 150, 0.3, C.moss, 'fernC');
  p.glaze(ellipse(-550, 558, 72, 13, 20), C.indigo, 0.16);
  p.glaze(ellipse(-550, 556, 46, 8, 16), C.umber, 0.18);
  p.layer('kid', {
    rho: 1.2,
    sprite: {
      src: '/assets/sprites/mandelbrot_kid_10.jpg',
      cols: 5,
      rows: 2,
      anchor: [-550, 560],
      height: 335,
      frames: [
        { index: 0, dur: 0.64 },
        { index: 1, dur: 0.68 },
        { index: 2, dur: 0.58 },
        { index: 3, dur: 0.62 },
        { index: 4, dur: 0.7 },
        { index: 5, dur: 0.66 },
        { index: 6, dur: 0.6 },
        { index: 7, dur: 0.74 },
        { index: 8, dur: 0.62 },
        { index: 9, dur: 0.56 },
      ],
      pokeFrame: { index: 7 },
    },
    anim: { pivot: [-550, 560], rot: [0.01, 4.2, 0.6], group: 'kid' },
  });
  p.hot('kid', rect(-660, 220, 220, 350));

  // ---------------------------------------------------------------- foreground: printer paper spilling, a romanesco
  butterfly(p, 'butterfly', -170, 290, 18, { rho: 1.25, color: C.marigold, range: [120, 70] });
  p.layer('fore', { rho: 1.4 });
  const desk = rect(-860, 640, 1720, 220);
  p.fill(desk, C.ochre, { w: 14, p: 1, angle: 2 });
  p.outline(desk, { w: 2, p: 0.8 });
  // continuous greenbar printout: a stack on the desk, then one strip folding down over the edge
  const GB = '#dcebd2';
  const panel = (q: Pt[], shadeK: number) => {
    p.fill(q, shadeK < 0 ? shade(C.ivory, shadeK) : C.ivory, { w: 5, p: 1, passes: 1 });
    p.clip(q, () => {
      const [a0, a1, a2, a3] = q;
      for (let k = 0; k < 4; k++) {
        const t0 = (k * 2 + 0.5) / 8;
        const t1 = (k * 2 + 1.5) / 8;
        const L = (t: number): Pt => [a0[0] + (a3[0] - a0[0]) * t, a0[1] + (a3[1] - a0[1]) * t];
        const Rr = (t: number): Pt => [a1[0] + (a2[0] - a1[0]) * t, a1[1] + (a2[1] - a1[1]) * t];
        p.glaze([L(t0), Rr(t0), Rr(t1), L(t1)], shadeK < 0 ? shade(GB, shadeK) : GB, 0.9);
      }
      // tractor-feed holes down both margins
      for (const side of [0, 1]) {
        const top = side ? a1 : a0;
        const bot = side ? a2 : a3;
        const inX = side ? -12 : 12;
        for (let k = 1; k < 4; k++) {
          const t = k / 4;
          p.spot(top[0] + (bot[0] - top[0]) * t + inX, top[1] + (bot[1] - top[1]) * t, 3.2, shade(C.ochre, -0.35), 0.9);
        }
      }
    });
    p.outline(q, { w: 1.2, p: 0.6 });
  };
  // the stack: sheets seen edge-on, each a hair offset
  const stack: Pt[] = [[-214, 600], [186, 596], [196, 648], [-204, 652]];
  p.fill(stack, shade(C.ivory, -0.06), { w: 4, p: 1, passes: 1 });
  for (let i = 1; i < 9; i++) p.pen([[-212 + i * 1.2, 600 + i * 5.8], [188 + i * 1.2, 596 + i * 5.8]], { ink: shade(C.ivory, -0.3), w: 0.8, p: 0.5, dots: false, wobble: 0.3 });
  p.outline(stack, { w: 1.3, p: 0.7 });
  panel([[-220, 578], [180, 574], [188, 602], [-212, 606]], 0);
  // the strip: alternating panels lean in and out, the inward ones a shade darker
  let yA = 652;
  for (let j = 0; j < 5; j++) {
    const h = 40;
    const lean = j % 2 ? 26 : -18;
    const x0 = -204 + (j % 2 ? -18 : 0);
    const q: Pt[] = [[x0, yA], [x0 + 400, yA - 2], [x0 + 400 + lean, yA + h], [x0 + lean, yA + h + 2]];
    panel(q, j % 2 ? -0.12 : 0);
    // the crease
    p.pen([q[3], q[2]], { ink: shade(C.ivory, -0.4), w: 1, p: 0.6, dots: false });
    yA += h;
  }
  // romanesco: a cone made of cones, laid out on the golden angle
  const rx = 540;
  const ry = 700;
  const body: Pt[] = [[rx - 104, ry], [rx - 84, ry - 70], [rx - 40, ry - 130], [rx, ry - 150], [rx + 40, ry - 130], [rx + 84, ry - 70], [rx + 104, ry]];
  for (const [lx, ang, len] of [[-1, -2.95, 185], [1, -0.2, 185], [-1, -2.45, 165], [1, -0.7, 165]] as Array<[number, number, number]>) {
    const tip: Pt = [rx + Math.cos(ang) * len, ry + 10 + Math.sin(ang) * len * 0.55];
    const leaf = smooth([[rx + lx * 30, ry + 14], [lerp(rx, tip[0], 0.5) - 18 * Math.sin(ang), lerp(ry, tip[1], 0.5) - 34], tip, [lerp(rx, tip[0], 0.55) + 14 * Math.sin(ang), lerp(ry, tip[1], 0.55) + 22], [rx + lx * 10, ry + 20]], true, 2);
    p.fill(leaf, C.forest, { w: 5, p: 1, angle: 40 });
    p.pen([[rx + lx * 20, ry + 16], tip], { ink: C.mint, w: 1.6, p: 0.7, dots: false });
    p.outline(leaf, { w: 1.2, p: 0.7 });
  }
  p.fill(smooth(body, true, 2), C.lime, { w: 6, p: 1, passes: 1 });
  for (let k = 60; k > 0; k--) {
    const t = Math.sqrt(k / 60);
    const a = k * 2.39996;
    const front = Math.sin(a);
    if (front < -0.25) continue;
    const cx = rx + Math.cos(a) * 92 * Math.sin(t * 1.4);
    const cy = ry - 150 * Math.cos(t * 1.3) - 2 + front * 10 * t;
    const sz = 8 + 14 * t;
    const cone: Pt[] = [[cx - sz, cy + sz * 0.5], [cx, cy - sz * 1.1], [cx + sz, cy + sz * 0.5]];
    p.fill(cone, front > 0.4 ? C.lime : C.leaf, { w: 3, p: 1, passes: 1 });
    p.outline(cone, { w: 1, p: 0.6 });
  }
  p.text('fractal, 1975', -600, 720, { size: 28, ink: 'sepia' });
  void shade;

  // the snail and the five notches that turn up in every drawing
  snail(p, 60, 290, 15, { f: -1 });
  tally(p, -600, 150, 24, { ink: 'dark' });
}

export const mandelbrot: SceneDef = {
  id: ID,
  hole: CARDIOID,
  draw,
  paper: '#edece4',
  atmos: { haze: '#d4e0e6', light: [-0.58, -0.81], grade: { tint: '#8ca2b8', amount: 0.07, sat: 0.9 } },
};
