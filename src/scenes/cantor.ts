import { Pt, arc, circle, ellipse, rect, smooth } from '../engine/geom';
import { C, mix, shade } from '../engine/palette';
import { Painter } from '../engine/painter';
import { rng } from '../engine/rng';
import { cloud, sky } from '../kit/nature';
import { curtain, floor, groundShadow, rug, turnedLeg, woodGrain } from '../kit/build';
import { motes } from '../kit/life';
import { snail, tally } from '../kit/motif';
import { SceneDef, portalOf } from './types';
import { offset } from './shapes';

const ID = 'cantor';
const P = portalOf(ID);

/** The oval looking-glass: the way through. */
const RX = 152;
const RY = 192;
const HOLE: Pt[] = ellipse(P.x, P.y, RX, RY, 80);

const PAPER = mix(C.forest, C.pine, 0.4);
const GILT = C.gold;

/** A gilt oval frame: a thick band with a bead along it. */
function giltRing(p: Painter, x: number, y: number, rx: number, ry: number, w: number): void {
  const ring = ellipse(x, y, rx, ry, 60);
  p.wax([...ring, ring[0]], GILT, { w, p: 1, hand: 0.1 });
  p.wax(arc(x, y, rx, ry, Math.PI * 1.05, Math.PI * 1.6, 20), C.butter, { w: w * 0.35, p: 0.8, hand: 0.1 });
  p.wax(arc(x, y, rx, ry, Math.PI * 0.05, Math.PI * 0.6, 20), shade(GILT, -0.35), { w: w * 0.35, p: 0.8, hand: 0.1 });
  if (w > 6) {
    p.pen([...ellipse(x, y, rx + w / 2, ry + w / 2, 60), ellipse(x, y, rx + w / 2, ry + w / 2, 60)[0]], { ink: shade(GILT, -0.5), w: Math.max(1, w * 0.1), p: 0.8, dots: false });
    p.pen([...ellipse(x, y, rx - w / 2, ry - w / 2, 60), ellipse(x, y, rx - w / 2, ry - w / 2, 60)[0]], { ink: shade(GILT, -0.5), w: Math.max(1, w * 0.1), p: 0.8, dots: false });
  }
}

/**
 * What the glass shows: the mirror on the wall behind the onlooker holds this one,
 * which holds that one, and so on, each smaller and a little further in.
 */
function reflections(p: Painter): void {
  let x = P.x;
  let y = P.y;
  let rx = RX + 8;
  let ry = RY + 8;
  for (let i = 0; i < 8; i++) {
    const e = ellipse(x, y, rx, ry, 60);
    p.fill(e, shade(PAPER, -0.08 * i), { w: Math.max(3, 10 - i), p: 1, angle: 80 });
    // the window of the room behind, caught in the glass, and the damask spots
    p.clip(e, () => {
      p.fill(rect(x - rx * 0.95, y - ry * 0.55, rx * 0.4, ry * 0.75), mix(C.sky, C.ivory, 0.4), { w: Math.max(2, 6 - i * 0.6), p: 1, passes: 1 });
      p.pen([[x - rx * 0.75, y - ry * 0.55], [x - rx * 0.75, y + ry * 0.2]], { ink: C.cocoa, w: Math.max(1, 3 - i * 0.3), p: 0.8, dots: false });
      if (i < 4) for (let k = 0; k < 8; k++) p.spot(x + rx * (-0.1 + (k % 4) * 0.28), y + ry * (-0.6 + Math.floor(k / 4) * 0.5), Math.max(1.4, 5 - i), shade(PAPER, 0.25), 0.7);
    });
    const nrx = rx * 0.7;
    const nry = ry * 0.7;
    x += rx * 0.06;
    y += ry * 0.04;
    giltRing(p, x, y, nrx, nry, Math.max(2, 18 * Math.pow(0.7, i + 1)));
    rx = nrx - 2;
    ry = nry - 2;
  }
  // the glass itself: a pale sheen across it
  p.glaze([[P.x - RX, P.y + RY * 0.3], [P.x - RX * 0.2, P.y - RY], [P.x + RX * 0.1, P.y - RY], [P.x - RX * 0.8, P.y + RY * 0.6]], C.white, 0.18);
}

/** The Marktkirche in Halle: two slender blue spires to the west, two towers joined by a bridge to the east. */
function marktkirche(p: Painter, x: number, y: number, s: number): void {
  const stone = mix(C.stone, C.mist, 0.25);
  const ink = { ink: mix(C.charcoal, C.mist, 0.3), w: 1.2, p: 0.7 };
  // the nave between them
  const nave: Pt[] = [[x - s * 0.9, y], [x - s * 0.9, y - s * 0.5], [x + s * 0.9, y - s * 0.5], [x + s * 0.9, y]];
  p.fill(nave, stone, { w: 4, p: 1, passes: 1 });
  p.fill([[x - s * 0.9, y - s * 0.5], [x, y - s * 0.75], [x + s * 0.9, y - s * 0.5]], mix(C.slate, C.mist, 0.3), { w: 4, p: 1, passes: 1 });
  for (let k = 0; k < 4; k++) p.fill(rect(x - s * 0.6 + k * s * 0.35, y - s * 0.4, s * 0.12, s * 0.28), mix(C.cocoa, C.mist, 0.3), { w: 2, p: 1, passes: 1 });
  p.outline(nave, ink);
  // the Blue Towers, octagonal with tall pointed spires
  for (const dx of [-s * 1.15, -s * 0.72]) {
    const t = rect(x + dx - s * 0.13, y - s * 1.5, s * 0.26, s * 1.5);
    p.fill(t, stone, { w: 3, p: 1, passes: 1, angle: 88 });
    p.outline(t, ink);
    const spire: Pt[] = [[x + dx - s * 0.15, y - s * 1.5], [x + dx, y - s * 2.35], [x + dx + s * 0.15, y - s * 1.5]];
    p.fill(spire, mix(C.dusk, C.mist, 0.2), { w: 3, p: 1, passes: 1, angle: 80 });
    p.outline(spire, ink);
    p.fill(rect(x + dx - s * 0.04, y - s * 1.2, s * 0.08, s * 0.14), mix(C.cocoa, C.mist, 0.3), { w: 2, p: 1, passes: 1 });
  }
  // the Hausmann towers, with a bridge between them and lantern caps
  for (const dx of [s * 0.72, s * 1.15]) {
    const t = rect(x + dx - s * 0.15, y - s * 1.35, s * 0.3, s * 1.35);
    p.fill(t, stone, { w: 3, p: 1, passes: 1, angle: 88 });
    p.outline(t, ink);
    const cap = smooth([[x + dx - s * 0.17, y - s * 1.35], [x + dx - s * 0.1, y - s * 1.55], [x + dx, y - s * 1.62], [x + dx + s * 0.1, y - s * 1.55], [x + dx + s * 0.17, y - s * 1.35]], false, 2);
    p.fill([...cap, [x + dx - s * 0.17, y - s * 1.35]], mix(C.slate, C.mist, 0.2), { w: 3, p: 1, passes: 1 });
    p.wax([[x + dx, y - s * 1.62], [x + dx, y - s * 1.8]], mix(C.slate, C.mist, 0.2), { w: s * 0.05, p: 1, hand: 0 });
  }
  const bridge = rect(x + s * 0.85, y - s * 1.2, s * 0.17, s * 0.1);
  p.fill(bridge, stone, { w: 2, p: 1, passes: 1 });
  p.outline(bridge, ink);
}

function draw(p: Painter): void {
  const R = rng(ID);

  // ---------------------------------------------------------------- outside: Halle's market place
  p.layer('outside', { rho: 0.7 });
  sky(p, [
    { t: 0, color: C.sky },
    { t: 0.7, color: C.mist },
    { t: 1, color: C.blush },
  ], 40);
  p.layer('clouds', { rho: 0.68, anim: { pivot: [460, -360], move: [30, 0, 46, 0.4] } });
  cloud(p, 460, -370, 180, 46, { under: C.blush });
  p.layer('outside');
  for (let k = 0; k < 6; k++) {
    const hx = 270 + k * 70;
    const hh = 80 + R() * 50;
    const roof: Pt[] = [[hx, -60], [hx, -60 - hh], [hx + 30, -100 - hh], [hx + 60, -60 - hh], [hx + 60, -60]];
    p.fill(roof, mix(R.pick([C.cream, C.peach, C.sand]), C.mist, 0.25), { w: 4, p: 1, passes: 1, angle: 80 });
    p.fill([[hx - 2, -60 - hh], [hx + 30, -102 - hh], [hx + 62, -60 - hh]], mix(C.brick, C.mist, 0.3), { w: 3, p: 1, passes: 1 });
    for (let r = 0; r < 2; r++) p.fill(rect(hx + 12 + r * 24, -50 - hh * 0.6, 10, 14), mix(C.slate, C.mist, 0.3), { w: 2, p: 1, passes: 1 });
    p.outline(roof, { ink: mix(C.charcoal, C.mist, 0.3), w: 1.1, p: 0.6 });
  }
  marktkirche(p, 470, -170, 110);

  // ---------------------------------------------------------------- the study
  p.layer('main');
  // green damask wallpaper, a window cut in it
  const WX0 = 250;
  const WX1 = 640;
  const WY0 = -470;
  const WY1 = 20;
  for (const w of [rect(-820, -820, 1640, WY0 + 820), rect(-820, WY0, WX0 + 820, 140 - WY0), rect(WX1, WY0, 820 - WX1, 140 - WY0), rect(WX0, WY1, WX1 - WX0, 140 - WY1)]) {
    p.fill(w, PAPER, { w: 12, p: 1, angle: 82 });
  }
  for (let y = -800; y < 140; y += 80) {
    for (let x = -800; x < 820; x += 90) {
      const ox = ((y / 80) % 2) * 45;
      const cx = x + ox;
      if (cx > WX0 - 20 && cx < WX1 + 20 && y > WY0 - 20 && y < WY1 + 20) continue;
      p.pen(smooth([[cx, y - 14], [cx + 10, y], [cx, y + 14], [cx - 10, y]], true, 2), { ink: shade(PAPER, 0.3), w: 1.6, p: 0.6, dots: false });
      p.spot(cx, y, 3, shade(PAPER, 0.3), 0.7);
    }
  }
  // the cornice, the panelled dado
  p.fill(rect(-820, -560, 1640, 26), C.ivory, { w: 5, p: 1, passes: 1 });
  p.pen([[-820, -534], [820, -534]], { ink: 'dark', w: 1.4, p: 0.7, dots: false });
  p.fill(rect(-820, -820, 1640, 260), mix(C.ivory, C.cream, 0.5), { w: 10, p: 1, angle: 2 });
  const dado = rect(-820, 140, 1640, 180);
  p.fill(dado, C.umber, { w: 8, p: 1, angle: 2 });
  for (let x = -800; x < 820; x += 200) {
    const pan = rect(x + 14, 160, 172, 140);
    p.outline(pan, { ink: shade(C.umber, -0.45), w: 1.6, p: 0.75 });
    p.pen([[x + 18, 164], [x + 182, 164]], { ink: shade(C.umber, 0.3), w: 1.4, p: 0.6, dots: false });
  }
  p.wax([[-820, 140], [820, 140]], C.cocoa, { w: 10, p: 1, hand: 0 });
  floor(p, 320, 820, C.umber, { kind: 'planks', vx: P.x, lines: 12, ink: shade(C.umber, -0.5) });

  // the window, its frame and cross, curtains of claret velvet
  const wf = (x: number, y: number, w: number, h: number) => {
    const b = rect(x, y, w, h);
    p.fill(b, C.ivory, { w: 4, p: 1, passes: 1 });
    p.outline(b, { w: 1.4, p: 0.8 });
  };
  wf(WX0 - 14, WY0 - 14, WX1 - WX0 + 28, 18);
  wf(WX0 - 14, WY0, 18, WY1 - WY0);
  wf(WX1 - 4, WY0, 18, WY1 - WY0);
  wf((WX0 + WX1) / 2 - 7, WY0, 14, WY1 - WY0);
  wf(WX0, -170, WX1 - WX0, 14);
  const sillW: Pt[] = [[WX0 - 30, WY1], [WX1 + 30, WY1], [WX1 + 38, WY1 + 22], [WX0 - 38, WY1 + 22]];
  p.fill(sillW, C.ivory, { w: 4, p: 1, passes: 1 });
  p.outline(sillW, { w: 1.4, p: 0.8 });
  p.glaze(rect(WX0, WY0, WX1 - WX0, WY1 - WY0), C.mist, 0.1);
  curtain(p, WX0 - 130, WX0 - 10, WY0 - 40, 140, C.plum);
  curtain(p, WX1 + 10, WX1 + 150, WY0 - 40, 140, C.plum);

  // the regulator clock on the left wall; its pendulum swings in its own layer
  const kx = -560;
  const case0 = rect(kx - 70, -470, 140, 420);
  p.fill(case0, C.cocoa, { w: 6, p: 1, angle: 88 });
  woodGrain(p, case0, C.cocoa, { vertical: true, n: 6, seed: 'clock' });
  p.fill(rect(kx - 52, -300, 104, 236), mix(C.cocoa, C.ivory, 0.15), { w: 4, p: 1, passes: 1 });
  p.glaze(rect(kx - 52, -300, 104, 236), C.mist, 0.15);
  const crest: Pt[] = [[kx - 80, -470], [kx - 50, -520], [kx, -540], [kx + 50, -520], [kx + 80, -470]];
  p.fill(crest, C.cocoa, { w: 4, p: 1, passes: 1 });
  p.outline(crest, { w: 1.6, p: 0.8 });
  const dial = circle(kx, -390, 52, 32);
  p.fill(dial, C.ivory, { w: 4, p: 1, passes: 1 });
  p.outline(dial, { w: 1.6, p: 0.85 });
  for (let k = 0; k < 12; k++) {
    const a = (k / 12) * Math.PI * 2;
    p.pen([[kx + Math.cos(a) * 42, -390 + Math.sin(a) * 42], [kx + Math.cos(a) * 48, -390 + Math.sin(a) * 48]], { ink: 'dark', w: 1.6, p: 0.85, dots: false, wobble: 0 });
  }
  p.pen([[kx, -390], [kx + 22, -404]], { ink: 'dark', w: 2.4, p: 0.9, dots: false, wobble: 0 });
  p.pen([[kx, -390], [kx - 4, -428]], { ink: 'dark', w: 1.8, p: 0.9, dots: false, wobble: 0 });
  p.outline(case0, { w: 1.8, p: 0.85 });
  p.fill(rect(kx - 30, -50, 60, 30), C.cocoa, { w: 3, p: 1, passes: 1 });
  p.layer('pendulum', { anim: { pivot: [kx, -300], rot: [0.12, 2, 0] } });
  p.wax([[kx, -300], [kx, -120]], C.brass, { w: 4, p: 1, hand: 0 });
  const bob = circle(kx, -110, 26, 20);
  p.fill(bob, C.brass, { w: 3, p: 1, passes: 1 });
  p.spot(kx - 8, -118, 7, C.butter, 0.8);
  p.outline(bob, { w: 1.4, p: 0.85 });
  p.layer('main');
  tally(p, kx + 40, -30, 18, { ink: C.cream });

  // the mirror's crest and its shadow on the paper
  groundShadow(p, P.x + 14, P.y + RY + 30, RX * 0.8, 10);
  const crown: Pt[] = smooth([[P.x - 70, P.y - RY - 4], [P.x - 40, P.y - RY - 40], [P.x, P.y - RY - 64], [P.x + 40, P.y - RY - 40], [P.x + 70, P.y - RY - 4]], false, 2);
  p.fill([...crown, [P.x - 70, P.y - RY - 4]], GILT, { w: 4, p: 1, passes: 1 });
  p.pen(smooth([[P.x - 30, P.y - RY - 20], [P.x, P.y - RY - 46], [P.x + 30, P.y - RY - 20]], false, 2), { ink: shade(GILT, -0.5), w: 1.4, p: 0.8, dots: false });
  p.outline([...crown, [P.x - 70, P.y - RY - 4]], { w: 1.4, p: 0.8 });
  p.pen([[P.x, P.y - RY - 64], [P.x, -560]], { ink: C.cocoa, w: 2, p: 0.9, dots: false, wobble: 0 });

  // ---------------------------------------------------------------- the way in
  p.portal();
  p.layer('veil', { veil: true });
  p.clip(offset(HOLE, 8), () => reflections(p));
  p.layer('rim');
  giltRing(p, P.x, P.y, RX + 6, RY + 6, 22);

  // ---------------------------------------------------------------- Cantor at his desk
  p.layer('near', { rho: 1.2 });
  motes(p, 'window-dust', { x0: WX0 - 200, x1: WX1, y0: -300, y1: 100 }, 18, { rho: 1.15, color: C.ivory, size: 2 });
  p.layer('near');
  p.layer('cantor', {
    rho: 1.2,
    sprite: {
      src: '/assets/sprites/cantor_10.jpg',
      cols: 5,
      rows: 2,
      anchor: [330, 424],
      height: 410,
      frames: [
        { index: 1, dur: 0.72 },
        { index: 3, dur: 0.76 },
        { index: 6, dur: 0.68 },
        { index: 9, dur: 0.64 },
      ],
      pokeFrame: { index: 6 },
    },
    anim: { pivot: [330, 424], rot: [0.008, 5.1, 0.2], group: 'cantor' },
  });
  p.hot('cantor', rect(200, 10, 260, 420));
  // the desk in front of him (drawn on its own layer after Cantor so his knees tuck behind it)
  p.layer('near-desk', { rho: 1.2 });
  const dTop: Pt[] = [[-60, 236], [470, 236], [490, 262], [-80, 262]];
  groundShadow(p, 200, 420, 300, 14);
  for (const lx of [-50, 450]) p.fill(turnedLeg(lx, 262, 420, 14), C.cocoa, { w: 4, p: 1, passes: 1 });
  const apron = rect(-70, 262, 550, 50);
  p.fill(apron, C.cocoa, { w: 5, p: 1, angle: 2 });
  p.fill(rect(150, 274, 120, 26), shade(C.cocoa, 0.15), { w: 3, p: 1, passes: 1 });
  p.spot(210, 287, 4, C.brass, 1);
  p.outline(apron, { w: 1.6, p: 0.85 });
  p.fill(dTop, mix(C.cocoa, C.umber, 0.5), { w: 5, p: 1, angle: 0 });
  p.fill([[-20, 238], [430, 238], [440, 256], [-30, 256]], mix(C.forest, C.moss, 0.3), { w: 4, p: 1, passes: 1 });
  p.outline(dTop, { w: 1.6, p: 0.85 });
  // the notebook: a line, and intervals nested one inside the next
  const nb: Pt[] = [[90, 180], [290, 186], [282, 250], [76, 244]];
  p.fill(nb, C.ivory, { w: 4, p: 1, passes: 1, angle: 4 });
  p.outline(nb, { w: 1.4, p: 0.85 });
  const ly = 222;
  p.pen([[100, ly], [270, ly + 4]], { ink: 'dark', w: 1.6, p: 0.9, dots: false });
  for (let k = 0; k < 4; k++) {
    const a = 112 + k * 18;
    const b = 258 - k * 16;
    const h = 14 - k * 3;
    p.pen([[a + 5, ly - h], [a, ly - h], [a, ly + h * 0.6], [a + 5, ly + h * 0.6]], { ink: k % 2 ? C.red : 'dark', w: 1.4, p: 0.9, dots: false, wobble: 0 });
    p.pen([[b - 5, ly - h + 3], [b, ly - h + 3], [b, ly + h * 0.6 + 3], [b - 5, ly + h * 0.6 + 3]], { ink: k % 2 ? C.red : 'dark', w: 1.4, p: 0.9, dots: false, wobble: 0 });
  }
  p.text('ℕ', 112, 202, { size: 18, ink: 'dark', font: 'gentium' });
  // the journal with his paper, and others stacked
  const js: Array<[number, number, string]> = [[-30, 232, C.cream], [-26, 218, C.sand], [-32, 204, C.cream]];
  for (const [jx, jy, c] of js) {
    const j: Pt[] = [[jx - 60, jy - 12], [jx + 60, jy - 12], [jx + 62, jy + 2], [jx - 62, jy + 2]];
    p.fill(j, c, { w: 3, p: 1, passes: 1 });
    p.outline(j, { w: 1.2, p: 0.8 });
  }
  p.text('Crelle 77', -30, 230, { size: 12, ink: 'dark', font: 'gentium' });
  // the oil lamp with its green shade
  const lx = 40;
  const lyB = 236;
  p.fill(smooth([[lx - 30, lyB], [lx - 20, lyB - 30], [lx + 20, lyB - 30], [lx + 30, lyB]], true, 1), C.brass, { w: 3, p: 1, passes: 1 });
  p.fill(rect(lx - 8, lyB - 80, 16, 50), mix(C.mist, C.ivory, 0.5), { w: 3, p: 1, passes: 1 });
  p.with({ glow: 1 }, () => {
    p.light(lx, lyB - 80, 260, C.marigold, 0.28);
    p.fill(ellipse(lx, lyB - 66, 5, 10, 10), C.marigold, { w: 2, p: 1, passes: 1 });
  });
  const shadeL: Pt[] = [[lx - 50, lyB - 80], [lx - 24, lyB - 126], [lx + 24, lyB - 126], [lx + 50, lyB - 80]];
  p.fill(shadeL, C.leaf, { w: 4, p: 1, passes: 1 });
  p.glaze(shadeL, C.forest, 0.3);
  p.outline(shadeL, { w: 1.4, p: 0.85 });
  tally(p, 420, 292, 14, { ink: C.cream });
  snail(p, 400, 236, 13, { f: -1, rho: 1.2 });

  // ---------------------------------------------------------------- the floor: a rug, an armchair, pages
  p.layer('fore', { rho: 1.35 });
  rug(p, 0, 600, 760, 220, [C.red, C.indigo, C.marigold, C.ivory]);
  for (const [px, py, rot] of [[-120, 540, 0.2], [80, 640, -0.3]] as const) {
    const sheet = smooth([[px - 50, py - 34], [px + 50, py - 30], [px + 46, py + 34], [px - 52, py + 30]], true, 1).map(([x, y]) => [px + (x - px) * Math.cos(rot) - (y - py) * Math.sin(rot), py + (x - px) * Math.sin(rot) + (y - py) * Math.cos(rot)] as Pt);
    p.fill(sheet, C.ivory, { w: 3, p: 1, passes: 1 });
    p.pen([[px - 30, py], [px + 30, py + 4]], { ink: 'dark', w: 1.2, p: 0.8, dots: false });
    for (let k = 0; k < 3; k++) {
      p.pen([[px - 22 + k * 8, py - 8 + k * 2], [px - 22 + k * 8, py + 8 - k * 2]], { ink: 'dark', w: 1.1, p: 0.8, dots: false });
      p.pen([[px + 24 - k * 8, py - 8 + k * 2], [px + 24 - k * 8, py + 8 - k * 2]], { ink: 'dark', w: 1.1, p: 0.8, dots: false });
    }
    p.outline(sheet, { w: 1.2, p: 0.75 });
  }
  const ax = -380;
  const ay = 700;
  groundShadow(p, ax, ay + 6, 150, 16);
  const back = smooth([[ax - 120, ay - 140], [ax - 110, ay - 330], [ax + 20, ay - 360], [ax + 110, ay - 300], [ax + 100, ay - 140]], true, 2);
  p.fill(back, C.moss, { w: 6, p: 1, angle: 80 });
  for (let k = 0; k < 6; k++) p.spot(ax - 70 + (k % 3) * 70, ay - 290 + Math.floor(k / 3) * 70, 5, C.brass, 1);
  p.outline(back, { w: 1.8, p: 0.85 });
  const seat = smooth([[ax - 150, ay - 160], [ax + 140, ay - 160], [ax + 150, ay - 60], [ax - 160, ay - 60]], true, 1);
  p.fill(seat, shade(C.moss, -0.1), { w: 6, p: 1, angle: 4 });
  p.outline(seat, { w: 1.8, p: 0.85 });
  for (const sx of [-170, 150]) {
    const arm = smooth([[ax + sx, ay - 210], [ax + sx + 30, ay - 220], [ax + sx + 34, ay - 60], [ax + sx + 2, ay - 60]], true, 1);
    p.fill(arm, C.moss, { w: 5, p: 1, angle: 88 });
    p.outline(arm, { w: 1.6, p: 0.85 });
  }
  for (const fx of [ax - 140, ax + 130]) p.fill(turnedLeg(fx, ay - 60, ay, 10), C.cocoa, { w: 3, p: 1, passes: 1 });
}

export const cantor: SceneDef = {
  id: ID,
  hole: HOLE,
  draw,
  paper: '#ede9df',
  atmos: { haze: '#cfd8e6', light: [-0.78, -0.62], grade: { tint: '#8d9cb8', amount: 0.08, sat: 0.86 } },
};
