import { Pt, arc, circle, ellipse, rect, spline } from '../engine/geom';
import { C, shade } from '../engine/palette';
import { Painter } from '../engine/painter';
import { TAU, rng } from '../engine/rng';
import { house } from '../kit/build';
import { birds, cloud, land, sky, tree, water } from '../kit/nature';
import { person } from '../kit/people';
import { butterfly } from '../kit/life';
import { SceneDef, portalOf } from './types';
import { offset, organic } from './shapes';
import { snail, tally } from '../kit/motif';

const ID = 'euler';
const P = portalOf(ID);

/*
 * Königsberg seen from above, as on the old town plans. The Pregel comes from the
 * east in two arms around the Lomse (D), the arms meet, part again around the
 * Kneiphof (A) and meet again to the west. Euler's letters: A the Kneiphof, B the
 * north bank, C the south bank, D the Lomse; bridges a, b join A and B, c, d join A
 * and C, e joins A and D, f joins B and D, g joins C and D. Degrees: A 5, B 3, C 3,
 * D 3, so no walk crosses every bridge once.
 */

/** The Kneiphof, the island of the cathedral: the way through. */
const KNEIPHOF: Pt[] = organic(P.x, P.y, 250, 172, 'kneiphof', 0.03);
/** The Lomse runs on east past the edge of the picture; only its west tip is rounded. */
const LOMSE: Pt[] = (() => {
  const tip = organic(470, -40, 170, 150, 'lomse', 0.04).filter(([x]) => x < 470);
  tip.sort((a, b) => Math.atan2(a[1] + 40, a[0] - 470) - Math.atan2(b[1] + 40, b[0] - 470));
  const top = tip.filter(([, y]) => y < -40).sort((a, b) => b[0] - a[0]);
  const bot = tip.filter(([, y]) => y >= -40).sort((a, b) => a[0] - b[0]);
  return [[900, -196], ...top, ...bot, [900, 116]] as Pt[];
})();
const NORTH = -304;
const SOUTH = 228;

/** Where a vertical line at x meets an outline: its top and bottom. */
function span(poly: Pt[], x: number): [number, number] {
  let lo = Infinity;
  let hi = -Infinity;
  for (let i = 0; i < poly.length; i++) {
    const [ax, ay] = poly[i];
    const [bx, by] = poly[(i + 1) % poly.length];
    if ((ax - x) * (bx - x) > 0 || ax === bx) continue;
    const y = ay + ((x - ax) / (bx - ax)) * (by - ay);
    lo = Math.min(lo, y);
    hi = Math.max(hi, y);
  }
  return [lo, hi];
}

/** Where a horizontal line at y meets an outline: its left and right ends. */
function across(poly: Pt[], y: number): [number, number] {
  let lo = Infinity;
  let hi = -Infinity;
  for (let i = 0; i < poly.length; i++) {
    const [ax, ay] = poly[i];
    const [bx, by] = poly[(i + 1) % poly.length];
    if ((ay - y) * (by - y) > 0 || ay === by) continue;
    const x = ax + ((y - ay) / (by - ay)) * (bx - ax);
    lo = Math.min(lo, x);
    hi = Math.max(hi, x);
  }
  return [lo, hi];
}

interface Bridge {
  name: string;
  a: Pt;
  b: Pt;
}

const [kTop1, kBot1] = span(KNEIPHOF, -170);
const [kTop2, kBot2] = span(KNEIPHOF, 60);
const [, kEast] = across(KNEIPHOF, P.y);
const [lWest] = across(LOMSE, P.y);
const [lTop, lBot] = span(LOMSE, 470);

const BRIDGES: Bridge[] = [
  { name: 'a', a: [-170, NORTH + 6], b: [-170, kTop1 + 10] },
  { name: 'b', a: [60, NORTH + 6], b: [60, kTop2 + 10] },
  { name: 'c', a: [-170, kBot1 - 10], b: [-170, SOUTH - 6] },
  { name: 'd', a: [60, kBot2 - 10], b: [60, SOUTH - 6] },
  { name: 'e', a: [kEast - 10, P.y], b: [lWest + 10, P.y] },
  { name: 'f', a: [470, NORTH + 6], b: [470, lTop + 10] },
  { name: 'g', a: [470, lBot - 10], b: [470, SOUTH - 6] },
];

/** A stone bridge seen from above, with arches showing on its downstream side. */
function bridge(p: Painter, br: Bridge): void {
  const { a, b } = br;
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const len = Math.hypot(dx, dy);
  const ux = dx / len;
  const uy = dy / len;
  const w = 20;
  const nx = -uy * w;
  const ny = ux * w;
  const deck: Pt[] = [[a[0] + nx, a[1] + ny], [b[0] + nx, b[1] + ny], [b[0] - nx, b[1] - ny], [a[0] - nx, a[1] - ny]];
  // shadow on the water
  p.glaze(deck.map(([x, y]) => [x + 8, y + 10] as Pt), C.night, 0.25);
  p.fill(deck, C.stone, { w: 6, p: 1, passes: 1, angle: Math.atan2(dy, dx) * (180 / Math.PI) + 90 });
  // parapets
  p.wax([deck[0], deck[1]], C.ash, { w: 5, p: 1, hand: 0.2 });
  p.wax([deck[3], deck[2]], C.ash, { w: 5, p: 1, hand: 0.2 });
  p.pen([deck[0], deck[1]], { ink: 'sepia', w: 1.8, p: 0.85, dots: false });
  p.pen([deck[3], deck[2]], { ink: 'sepia', w: 1.8, p: 0.85, dots: false });
  // little arches on the side facing us (or the south side of an east-west bridge)
  const n = Math.max(2, Math.round(len / 34));
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n;
    const cx = a[0] + dx * t;
    const cy = a[1] + dy * t;
    const half = (len / n) * 0.38;
    const archPts = Math.abs(uy) > 0.5 ? arc(cx + w, cy, 9, half, -Math.PI / 2, Math.PI / 2, 10) : arc(cx, cy + w, half, 9, 0, Math.PI, 10);
    p.glaze(archPts, C.night, 0.55);
    p.pen(archPts, { ink: 'dark', w: 1.4, p: 0.7, dots: false });
  }
  // paving
  for (let k = 1; k < 6; k++) {
    const t = k / 6;
    p.pen([[a[0] + dx * t + nx * 0.8, a[1] + dy * t + ny * 0.8], [a[0] + dx * t - nx * 0.8, a[1] + dy * t - ny * 0.8]], { ink: 'sepia', w: 1, p: 0.35, dots: false });
  }
}

/** A tiny townsperson seen from above and in front. */
function walker(p: Painter, x: number, y: number, coat: string, hat: string): void {
  p.wax([[x - 5, y + 8], [x - 6, y + 20]], C.charcoal, { w: 4, p: 1, hand: 0 });
  p.wax([[x + 5, y + 8], [x + 6, y + 20]], C.charcoal, { w: 4, p: 1, hand: 0 });
  p.fill([[x - 10, y + 10], [x - 8, y - 8], [x + 8, y - 8], [x + 10, y + 10]], coat, { w: 4, p: 1, passes: 1 });
  p.spot(x, y - 15, 8, C.skin1);
  p.wax([[x - 9, y - 21], [x + 9, y - 21]], hat, { w: 5, p: 1, hand: 0 });
  p.wax([[x - 5, y - 27], [x + 5, y - 27]], hat, { w: 8, p: 1, hand: 0 });
}

/** A row of gabled houses along a street, front on. */
function row(p: Painter, x0: number, x1: number, y: number, h: number, seed: string, skip: (x: number) => boolean = () => false): void {
  const R = rng('row', seed);
  let x = x0;
  while (x < x1) {
    const w = 40 + R() * 26;
    if (!skip(x + w / 2)) {
      house(p, x + w / 2, y, w, h * (0.8 + R() * 0.45), {
        wall: R.pick([C.peach, C.cream, C.blush, C.butter, C.wheat]),
        roof: R.pick([C.brick, C.terracotta, C.rust]),
        roofKind: R() < 0.6 ? 'step' : 'gable',
        windows: 2,
        floors: 2,
        glow: R() < 0.3,
        seed: `${seed}${Math.round(x)}`,
      });
    }
    x += w + 2;
  }
}

function draw(p: Painter): void {
  const R = rng(ID);

  // ---------------------------------------------------------------- sky and the country beyond
  p.layer('sky', { rho: 0.55 });
  sky(p, [
    { t: 0, color: C.dusk },
    { t: 0.22, color: C.lilac },
    { t: 0.36, color: C.rose },
    { t: 0.46, color: C.peach },
    { t: 0.54, color: C.butter },
  ], -240);
  p.layer('clouds', { rho: 0.6, anim: { pivot: [0, -600], move: [40, 0, 44, 0.2] } });
  cloud(p, -460, -620, 300, 80, { under: C.rose, body: C.blush });
  cloud(p, 520, -680, 240, 60, { under: C.lilac, body: C.peach });
  cloud(p, 180, -470, 160, 40, { under: C.rose, body: C.blush });
  p.layer('birds', { rho: 0.65, anim: { pivot: [-260, -430], move: [70, 16, 22, 0.5] } });
  birds(p, -260, -430, 6, 220);

  p.layer('far', { rho: 0.8 });
  // the lagoon to the west and fields to the east
  water(p, [[-820, -500], [-300, -500], [-200, -400], [-820, -400]], [{ t: 0, color: C.rose }, { t: 1, color: C.lilac }]);
  land(p, spline([[-260, -500], [0, -515], [400, -505], [820, -520]], 6), [{ t: 0, color: C.olive }, { t: 1, color: C.moss }], { bottom: -380, w: 14, p: 0.9, ink: 'light' });
  for (let i = 0; i < 8; i++) tree(p, -100 + i * 120 + R() * 40, -430, 50 + R() * 30, { kind: 'round', colors: [C.forest, C.pine], seed: `far${i}` });
  // a windmill on the rise
  const mill: Pt = [620, -500];
  p.fill([[mill[0] - 22, mill[1] + 70], [mill[0] - 14, mill[1]], [mill[0] + 14, mill[1]], [mill[0] + 22, mill[1] + 70]], C.cream, { w: 5, p: 1, passes: 1 });
  p.fill([[mill[0] - 18, mill[1]], [mill[0], mill[1] - 20], [mill[0] + 18, mill[1]]], C.brick, { w: 4, p: 1, passes: 1 });
  p.layer('sails', { rho: 0.8, anim: { pivot: mill, spin: 0.5 } });
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * TAU + 0.3;
    const tip: Pt = [mill[0] + Math.cos(a) * 64, mill[1] + Math.sin(a) * 64];
    p.wax([mill, tip], C.bark, { w: 4, p: 1, hand: 0 });
    const n: Pt = [-Math.sin(a) * 12, Math.cos(a) * 12];
    p.fill([[mill[0] + Math.cos(a) * 18, mill[1] + Math.sin(a) * 18], tip, [tip[0] + n[0], tip[1] + n[1]], [mill[0] + Math.cos(a) * 18 + n[0], mill[1] + Math.sin(a) * 18 + n[1]]], C.ivory, { w: 3, p: 1, passes: 1 });
  }

  // ---------------------------------------------------------------- the town and the river
  p.layer('main');
  water(p, rect(-820, NORTH - 20, 1640, SOUTH - NORTH + 40), [{ t: 0, color: C.peach }, { t: 0.45, color: C.lilac }, { t: 1, color: C.dusk }], {
    region: { x0: -800, x1: 800, y0: NORTH, y1: SOUTH },
    ripples: 50,
    glints: C.butter,
    seed: 'pregel',
  });
  // north bank (B): the old town and the castle
  p.fill(rect(-820, -420, 1640, 120), C.wheat, { w: 14, p: 1, angle: 4 });
  p.wax([[-820, NORTH + 2], [820, NORTH + 2]], C.stone, { w: 10, p: 1, hand: 0.3 });
  row(p, -820, 820, -372, 64, 'north-back', (x) => Math.abs(x + 360) < 80);
  row(p, -800, 820, NORTH - 14, 54, 'north-front', (x) => [-170, 60, 470].some((bx) => Math.abs(x - bx) < 36));
  // the castle with its tall tower
  const castle = rect(-440, -420, 160, 90);
  p.fill(castle, C.brick, { w: 8, p: 1, angle: 80 });
  p.outline(castle, { w: 1.8, p: 0.8 });
  const keep = rect(-380, -530, 46, 120);
  p.fill(keep, C.brick, { w: 6, p: 1, angle: 88 });
  p.fill([[-386, -530], [-357, -600], [-328, -530]], C.teal, { w: 5, p: 1, passes: 1 });
  p.outline(keep, { w: 1.8, p: 0.8 });
  // south bank (C)
  const southBank: Pt[] = [[-820, SOUTH - 4], [820, SOUTH - 8], [820, 500], [-820, 500]];
  p.fill(southBank, C.wheat, { w: 14, p: 1, angle: 4 });
  p.wax([[-820, SOUTH - 2], [820, SOUTH - 6]], C.stone, { w: 10, p: 1, hand: 0.3 });
  row(p, -820, 820, SOUTH + 76, 54, 'south-front', (x) => [-170, 60, 470].some((bx) => Math.abs(x - bx) < 36));
  row(p, -810, 820, SOUTH + 156, 60, 'south-back');
  // the Lomse (D): gardens and timber yards
  p.fill(LOMSE, C.leaf, { w: 12, p: 1, angle: 20 });
  p.wax([...LOMSE, LOMSE[0]], C.stone, { w: 9, p: 1, hand: 0.3 });
  p.outline(LOMSE, { ink: 'sepia', w: 1.8, p: 0.8 });
  p.clip(LOMSE, () => {
    for (let i = 0; i < 7; i++) p.pen([[300 + i * 90, -200], [330 + i * 90, 130]], { ink: C.moss, w: 3, p: 0.7, dots: false });
    for (let i = 0; i < 8; i++) tree(p, 380 + i * 60 + R() * 20, -80 + (i % 2) * 80, 52, { kind: 'round', colors: [C.forest, C.moss], seed: `lomse${i}` });
    for (let i = 0; i < 4; i++) {
      const stack = rect(600 + i * 44, 50, 34, 16);
      p.fill(stack, C.ochre, { w: 4, p: 1, passes: 1 });
    }
  });
  // Euler's letters for the land
  for (const [l, x, y] of [['B', -700, NORTH - 40], ['C', -700, SOUTH + 30], ['D', 700, -40]] as const) {
    p.fill(ellipse(x, y - 12, 32, 32, 20), C.ivory, { w: 5, p: 1, passes: 1 });
    p.outline(ellipse(x, y - 12, 32, 32, 20), { ink: 'blue', w: 2, p: 0.8 });
    p.text(l, x, y - 12, { size: 44, ink: 'blue', align: 'center' });
  }
  // the bridges between the banks and the Lomse
  for (const br of BRIDGES.slice(5)) bridge(p, br);
  p.layer('boat', { rho: 1, anim: { pivot: [-560, -60], move: [70, 0, 26, 0] } });
  for (const k of [-1, 1]) p.fill([[-600, -60 + k * 4], [-520, -60 + k * 4], [-540, -60 + k * 14], [-590, -60 + k * 14]], C.umber, { w: 4, p: 1, passes: 1 });
  p.wax([[-560, -60], [-560, -120]], C.bark, { w: 3, p: 1, hand: 0 });
  p.fill([[-560, -118], [-520, -70], [-560, -70]], C.ivory, { w: 4, p: 1, passes: 1 });

  // ---------------------------------------------------------------- the way in: the Kneiphof
  p.portal();
  p.layer('veil', { veil: true });
  const isl = offset(KNEIPHOF, 8);
  p.fill(isl, C.sand, { w: 12, p: 1, angle: 10 });
  p.clip(isl, () => {
    // the long street across the island, and houses either side
    p.wax([[-40, -220], [-60, 140]], C.wheat, { w: 26, p: 1, hand: 0.3 });
    p.wax([[-300, -40], [160, -50]], C.wheat, { w: 18, p: 1, hand: 0.3 });
    for (const [x0, x1, y, h] of [[-280, 160, -150, 34], [-300, 160, -90, 34], [-300, 160, -10, 34], [-300, 160, 60, 34], [-260, 120, 120, 32]] as const) row(p, x0, x1, y, h, `isle${y}`, (x) => Math.abs(x + 50) < 24 || x > 70);
    // the cathedral at the east end, with the university beside it
    // brick Gothic: a steep tiled roof over pointed windows; of the two west towers
    // only the southern kept its tall spire after the fire of 1544
    const nave = rect(96, -110, 120, 90);
    p.fill(nave, C.brick, { w: 8, p: 1, angle: 80 });
    p.clip(nave, () => {
      for (let yy = -104; yy < -20; yy += 9) p.pen([[96, yy], [216, yy]], { ink: shade(C.brick, -0.35), w: 1, p: 0.35, dots: false, wobble: 0 });
      p.glaze(rect(176, -110, 40, 90), C.night, 0.18);
    });
    for (let i = 0; i < 4; i++) {
      const wx = 112 + i * 27;
      const win = [[wx - 7, -36], [wx - 7, -76], [wx, -90], [wx + 7, -76], [wx + 7, -36]] as Pt[];
      p.fill(win, i === 1 ? C.butter : C.indigo, { w: 3, p: 1, passes: 1 });
      p.pen([[wx, -88], [wx, -36]], { ink: C.ivory, w: 1, p: 0.6, dots: false, wobble: 0 });
      p.outline(win, { w: 1.2, p: 0.75 });
    }
    const roofN: Pt[] = [[90, -110], [120, -168], [192, -168], [222, -110]];
    p.fill(roofN, C.rust, { w: 5, p: 1, passes: 1, angle: 20 });
    p.clip(roofN, () => {
      for (let k = 1; k < 6; k++) p.pen([[80, -110 - k * 10], [232, -110 - k * 10]], { ink: shade(C.rust, -0.4), w: 1, p: 0.45, dots: false, wobble: 0.2 });
    });
    p.outline(roofN, { w: 1.6, p: 0.8 });
    p.outline(nave, { w: 1.8, p: 0.8 });
    // the north tower, cut short under a saddle roof
    const tN = rect(92, -176, 36, 156);
    p.fill(tN, shade(C.brick, -0.08), { w: 6, p: 1, angle: 88 });
    p.fill([[88, -176], [110, -204], [132, -176]], C.rust, { w: 4, p: 1, passes: 1 });
    p.outline(tN, { w: 1.6, p: 0.8 });
    // the south tower, taller, with its copper spire and a clock
    const tS = rect(58, -200, 44, 180);
    p.fill(tS, C.brick, { w: 6, p: 1, angle: 88 });
    p.glaze(rect(86, -200, 16, 180), C.night, 0.2);
    for (const yy of [-180, -140]) {
      const bw = [[72, yy + 26], [72, yy + 6], [80, yy - 4], [88, yy + 6], [88, yy + 26]] as Pt[];
      p.fill(bw, C.charcoal, { w: 3, p: 1, passes: 1 });
    }
    p.fill(circle(80, -96, 9, 14), C.ivory, { w: 3, p: 1, passes: 1 });
    p.pen([[80, -96], [80, -102]], { ink: 'dark', w: 1.2, p: 0.9, dots: false, wobble: 0 });
    p.pen([[80, -96], [85, -94]], { ink: 'dark', w: 1.2, p: 0.9, dots: false, wobble: 0 });
    p.outline(tS, { w: 1.8, p: 0.8 });
    const spire: Pt[] = [[52, -200], [80, -300], [108, -200]];
    p.fill(spire, C.teal, { w: 5, p: 1, passes: 1, angle: 80 });
    p.glaze([[80, -300], [108, -200], [86, -200]], C.night, 0.2);
    p.outline(spire, { w: 1.6, p: 0.8 });
    p.pen([[80, -300], [80, -318]], { ink: 'dark', w: 1.6, p: 0.9, dots: false, wobble: 0 });
    p.spot(80, -320, 3.5, C.gold);
    // the Albertina, the university, beside it
    const uni = rect(100, 0, 110, 60);
    p.fill(uni, C.cream, { w: 6, p: 1, angle: 80 });
    p.fill([[96, 0], [155, -22], [214, 0]], C.brick, { w: 4, p: 1, passes: 1 });
    for (let i = 0; i < 5; i++) {
      p.fill(rect(108 + i * 20, 12, 9, 16), C.indigo, { w: 2, p: 1, passes: 1 });
      p.fill(rect(108 + i * 20, 36, 9, 16), C.indigo, { w: 2, p: 1, passes: 1 });
    }
    p.outline(uni, { w: 1.6, p: 0.8 });
    for (let i = 0; i < 5; i++) tree(p, -260 + i * 30, 120, 40, { kind: 'round', colors: [C.leaf, C.moss], seed: `isle-tree${i}` });
  });

  // the quay round the island, the five bridges that reach it, and the letters
  p.layer('rim');
  p.wax([...KNEIPHOF, KNEIPHOF[0]], C.stone, { w: 16, p: 1, hand: 0.3 });
  p.pen([...offset(KNEIPHOF, 7), offset(KNEIPHOF, 7)[0]], { ink: 'sepia', w: 2, p: 0.85, dots: false });
  for (const br of BRIDGES.slice(0, 5)) bridge(p, br);
  for (const br of BRIDGES) {
    const mx = (br.a[0] + br.b[0]) / 2;
    const my = (br.a[1] + br.b[1]) / 2;
    const vertical = Math.abs(br.b[1] - br.a[1]) > Math.abs(br.b[0] - br.a[0]);
    const lx = mx + (vertical ? -44 : 0);
    const ly = my + (vertical ? 0 : -44);
    p.fill(ellipse(lx, ly - 2, 22, 22, 16), C.ivory, { w: 4, p: 1, passes: 1 });
    p.text(br.name, lx, ly - 2, { size: 36, ink: 'red', align: 'center' });
  }
  p.fill(ellipse(-290, -150, 32, 32, 20), C.ivory, { w: 5, p: 1, passes: 1 });
  p.outline(ellipse(-290, -150, 32, 32, 20), { ink: 'blue', w: 2, p: 0.8 });
  p.text('A', -290, -150, { size: 44, ink: 'blue', align: 'center' });

  // townsfolk pacing the bridges, each trying to cross every one once
  BRIDGES.forEach((br, i) => {
    const dx = br.b[0] - br.a[0];
    const dy = br.b[1] - br.a[1];
    const mx = (br.a[0] + br.b[0]) / 2;
    const my = (br.a[1] + br.b[1]) / 2;
    const vertical = Math.abs(dy) > Math.abs(dx);
    const amp = (vertical ? Math.abs(dy) : Math.abs(dx)) * 0.32;
    p.layer(`walk-${br.name}`, { anim: { pivot: [mx, my], move: vertical ? [0, amp, 7 + i * 1.3, i * 0.17] : [amp, 0, 7 + i * 1.3, i * 0.17] } });
    walker(p, mx, my, R.pick([C.red, C.cobalt, C.forest, C.plum, C.ochre]), C.charcoal);
  });

  // ---------------------------------------------------------------- townsfolk on a terrace above the town
  p.layer('near', { rho: 1.2 });
  const terrace = rect(-820, 520, 1640, 300);
  p.fill(terrace, C.stone, { w: 14, p: 1, angle: 2 });
  p.clip(terrace, () => {
    for (let y = 540; y < 820; y += 40) p.pen([[-820, y], [820, y]], { ink: 'sepia', w: 1.2, p: 0.3, dots: false });
  });
  for (let x = -800; x < 820; x += 54) {
    const bal: Pt[] = [[x - 9, 520], [x - 13, 490], [x - 7, 466], [x + 7, 466], [x + 13, 490], [x + 9, 520]];
    p.fill(bal, C.ivory, { w: 4, p: 1, passes: 1 });
    p.outline(bal, { w: 1.4, p: 0.7 });
  }
  const rail = rect(-820, 454, 1640, 16);
  p.fill(rail, C.ivory, { w: 6, p: 1, passes: 1 });
  p.outline(rail, { w: 1.8, p: 0.8 });
  p.glaze(ellipse(615, 576, 86, 15, 22), C.indigo, 0.16);
  p.glaze(ellipse(615, 574, 56, 9, 18), C.umber, 0.18);
  p.layer('citizen1', {
    rho: 1.2,
    sprite: {
      src: '/assets/sprites/euler_citizen_10.jpg',
      cols: 5,
      rows: 2,
      anchor: [615, 578],
      height: 425,
      frames: [
        { index: 0, flipX: true, dur: 0.62 },
        { index: 1, flipX: true, dur: 0.72 },
        { index: 2, flipX: true, dur: 0.68 },
        { index: 3, flipX: true, dur: 0.78 },
        { index: 5, flipX: true, dur: 0.64 },
        { index: 6, flipX: true, dur: 0.68 },
        { index: 7, flipX: true, dur: 0.64 },
      ],
      pokeFrame: { index: 3, flipX: true },
    },
    anim: { pivot: [615, 578], rot: [0.008, 4.7, 0.2], group: 'citizen1' },
  });
  p.hot('citizen1', rect(490, 145, 250, 440));
  p.layer('near');
  person(p, { x: 770, y: 590, h: 400, facing: -1, skin: C.skin2, outfit: 'dress', color: C.teal, trim: C.ivory, hair: 'bun', hairColor: C.umber, hands: { l: [700, 430], r: [820, 430] }, seed: 'citizen2' });
  person(p, {
    x: -320,
    y: 600,
    h: 300,
    child: true,
    facing: 1,
    skin: C.skin1,
    outfit: 'coat',
    color: C.marigold,
    second: C.ivory,
    hair: 'short',
    hairColor: C.ochre,
    mouth: 'open',
    hands: { l: [-370, 440], r: [-250, 380] },
    arm: { layer: 'kid-arm', rot: [0.12, 1, 0.3] },
    seed: 'citizen3',
  });

  // ---------------------------------------------------------------- foreground: Euler's paper on the table
  butterfly(p, 'butterfly', -640, 170, 18, { rho: 1.25, color: C.lemon, range: [110, 60] });
  p.layer('fore', { rho: 1.45 });
  const desk = rect(-820, 660, 1640, 160);
  p.fill(desk, C.cocoa, { w: 18, p: 1, angle: 4 });
  const letter: Pt[] = [[-330, 560], [300, 548], [316, 800], [-318, 812]];
  p.fill(letter, C.ivory, { w: 8, p: 1, angle: -4 });
  p.outline(letter, { ink: 'sepia', w: 1.8, p: 0.8 });
  p.text('Solutio problematis ad', -20, 600, { size: 30, ink: 'sepia', align: 'center', rot: -0.02 });
  p.text('geometriam situs pertinentis', -20, 636, { size: 30, ink: 'sepia', align: 'center', rot: -0.02 });
  // Euler's own figure: not a graph (that drawing only came in 1892) but a map of the
  // river, with the land masses A to D and the bridges a to g
  const north: Pt[] = [[-300, 688], [40, 682], [40, 698], [-300, 706]];
  const south: Pt[] = [[-300, 748], [40, 744], [40, 760], [-300, 766]];
  const cross: Pt[] = [[-112, 702], [-96, 702], [-96, 748], [-112, 748]];
  for (const w of [north, south, cross]) p.fill(w, C.sky, { w: 4, p: 0.9, passes: 1, angle: 4, under: 0.6 });
  for (const w of [north, south]) {
    p.pen([w[0], w[1]], { ink: 'sepia', w: 1.3, p: 0.7, dots: false });
    p.pen([w[3], w[2]], { ink: 'sepia', w: 1.3, p: 0.7, dots: false });
  }
  p.pen([[-112, 706], [-112, 748]], { ink: 'sepia', w: 1.3, p: 0.7, dots: false });
  p.pen([[-96, 700], [-96, 746]], { ink: 'sepia', w: 1.3, p: 0.7, dots: false });
  // bridges as little planks across the water, each with its letter
  const bridges: Array<[number, number, boolean, string]> = [
    [-240, 697, true, 'a'], [-170, 696, true, 'b'],
    [-240, 757, true, 'c'], [-170, 756, true, 'd'],
    [-104, 726, false, 'e'],
    [-20, 690, true, 'f'], [-20, 752, true, 'g'],
  ];
  for (const [bx, by, vertical, l] of bridges) {
    const plank = vertical ? rect(bx - 5, by - 13, 10, 26) : rect(bx - 13, by - 5, 26, 10);
    p.fill(plank, C.umber, { w: 3, p: 1, passes: 1 });
    p.outline(plank, { ink: 'sepia', w: 1, p: 0.7 });
    p.text(l, vertical ? bx + 9 : bx, vertical ? by - 4 : by - 9, { size: 15, ink: 'sepia', align: vertical ? 'left' : 'center' });
  }
  for (const [x, y, l] of [[-190, 732, 'A'], [-120, 668, 'B'], [-120, 790, 'C'], [-30, 728, 'D']] as Array<[number, number, string]>) {
    p.text(l, x, y, { size: 24, ink: 'blue', align: 'center' });
  }
  p.text('A 5 · B 3 · C 3 · D 3', 160, 700, { size: 26, ink: 'red', align: 'center' });
  p.text('cuatro impares:', 160, 740, { size: 26, ink: 'red', align: 'center' });
  p.text('no hay paseo', 160, 774, { size: 26, ink: 'red', align: 'center' });
  p.wax([[380, 640], [520, 540]], C.ivory, { w: 8, p: 1, hand: 0 });
  const inkpot = ellipse(420, 680, 34, 16, 16);
  p.fill(inkpot, C.indigo, { w: 4, p: 1, passes: 1 });
  p.outline(inkpot, { w: 1.6, p: 0.8 });

  // the snail and the five notches that turn up in every drawing
  snail(p, 250, 196, 13, { f: -1 });
  tally(p, -80, 130, 20, { ink: 'dark' });
}

export const euler: SceneDef = {
  id: ID,
  hole: KNEIPHOF,
  draw,
  paper: '#efe9d8',
  atmos: { haze: '#d8e0e4', light: [-0.66, -0.75], grade: { tint: '#a89a82', amount: 0.07, sat: 0.88 } },
};
