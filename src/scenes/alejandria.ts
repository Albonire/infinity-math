import { Pt, circle, ellipse, rect, spline } from '../engine/geom';
import { C } from '../engine/palette';
import { Painter } from '../engine/painter';
import { rng } from '../engine/rng';
import { birds, cloud, sky, water } from '../kit/nature';
import { column, floor, shelf } from '../kit/build';
import { person } from '../kit/people';
import { compass, potPlant, scroll, ship } from '../kit/props';
import { SceneDef, portalOf } from './types';
import { offset } from './shapes';

const ID = 'alejandria';
const P = portalOf(ID);

/** Elements I.1 on the board: AB, the two circles, and the triangle ABΓ. */
const SIDE = 532;
const INR = SIDE / (2 * Math.sqrt(3));
const A: Pt = [P.x - SIDE / 2, P.y + INR];
const B: Pt = [P.x + SIDE / 2, P.y + INR];
const G: Pt = [P.x, P.y + INR - (SIDE * Math.sqrt(3)) / 2];
const TRI: Pt[] = [A, G, B];
const BOARD = { x0: P.x - 390, x1: P.x + 390, y0: G[1] - 50, y1: A[1] + 44 };

function pharos(p: Painter, x: number, y: number, h: number): void {
  const tiers: Array<[number, number, string]> = [
    [h * 0.32, h * 0.5, C.ivory],
    [h * 0.22, h * 0.3, C.cream],
    [h * 0.14, h * 0.15, C.ivory],
  ];
  let yy = y;
  for (const [w, th, c] of tiers) {
    const block: Pt[] = [[x - w / 2, yy], [x - w * 0.45, yy - th], [x + w * 0.45, yy - th], [x + w / 2, yy]];
    p.fill(block, c, { w: 8, angle: 85, p: 1 });
    p.outline(block, { w: 1.8, p: 0.8, ink: 'light' });
    for (let k = 1; k < 4; k++) p.dot(x, yy - (th * k) / 4, 3, 'light');
    yy -= th;
  }
  p.with({ glow: 1 }, () => {
    p.light(x, yy - 20, 90, C.marigold, 0.5);
    p.spot(x, yy - 14, 16, C.marigold);
    p.spot(x, yy - 14, 8, C.lemon);
  });
}

/** Points of a straight segment, so it can be resampled and wobble like a hand line. */
function seg(a: Pt, b: Pt, n = 12): Pt[] {
  return Array.from({ length: n + 1 }, (_, i) => [a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n] as Pt);
}

/** Elements I.47 in a corner of the board: a right triangle with a square on each side. */
function windmill(p: Painter, x: number, y: number, s: number): void {
  const a = s * 0.6;
  const b = s * 0.8;
  const C0: Pt = [x, y];
  const A0: Pt = [x + b, y];
  const B0: Pt = [x, y - a];
  const sq = (u: Pt, v: Pt): Pt[] => {
    const dx = v[0] - u[0];
    const dy = v[1] - u[1];
    return [u, v, [v[0] - dy, v[1] + dx], [u[0] - dy, u[1] + dx]];
  };
  const ink = { ink: 'sepia', w: 1.8, p: 0.8, dots: false, closed: true } as const;
  p.pen([C0, A0, B0], ink);
  p.pen(sq(C0, A0).reverse(), ink);
  p.pen(sq(B0, C0), ink);
  p.pen(sq(A0, B0), ink);
}

function draw(p: Painter): void {
  const R = rng(ID);

  // ---------------------------------------------------------------- sky and sea
  p.layer('sky', { rho: 0.55 });
  sky(p, [
    { t: 0, color: C.cerulean },
    { t: 0.35, color: C.sky },
    { t: 0.6, color: C.mist },
    { t: 0.7, color: C.butter },
  ], 60);
  p.layer('clouds', { rho: 0.6, anim: { pivot: [0, -500], move: [44, 0, 50, 0.1] } });
  cloud(p, -520, -600, 300, 80, { under: C.blush });
  cloud(p, 360, -650, 260, 70, { under: C.peach });
  cloud(p, 680, -380, 180, 50, { under: C.peach });
  p.layer('birds', { rho: 0.65, anim: { pivot: [560, -300], move: [70, 20, 18, 0.6] } });
  birds(p, 560, -300, 7, 220);

  p.layer('sea', { rho: 0.8 });
  water(p, rect(-820, -60, 1640, 130), [{ t: 0, color: C.aqua }, { t: 0.5, color: C.teal }, { t: 1, color: C.cobalt }], { region: { x0: -800, x1: 800, y0: -50, y1: 60 }, ripples: 40, seed: 'aegean' });
  const island: Pt[] = spline([[480, -40], [560, -70], [700, -72], [800, -40]], 6);
  p.fill([...island, [800, -30], [480, -30]], C.sand, { w: 10, p: 1 });
  pharos(p, 640, -66, 380);
  p.layer('ship1', { rho: 0.8, anim: { pivot: [-560, 10], move: [40, 2, 22, 0], rot: [0.03, 4, 0] } });
  ship(p, -560, 10, 110, { sail: C.ivory, hull: C.umber, f: 1 });
  p.layer('ship2', { rho: 0.8, anim: { pivot: [470, 30], move: [-34, 2, 26, 0.4], rot: [0.03, 4.4, 0.3] } });
  ship(p, 470, 30, 80, { sail: C.peach, hull: C.bark, f: -1 });

  // ---------------------------------------------------------------- portico of the Mouseion
  p.layer('main');
  floor(p, 110, 820, C.cream, { kind: 'tiles', second: C.sand, vx: 0 });
  p.glaze(rect(-820, 110, 1640, 30), C.stone, 0.25);
  const roof: Pt[] = rect(-820, -620, 1640, 90);
  p.fill(roof, C.ivory, { w: 14, angle: 2, p: 1 });
  const frieze = rect(-820, -560, 1640, 40);
  p.fill(frieze, C.cerulean, { w: 8, p: 1, passes: 1 });
  for (let i = 0; i < 26; i++) {
    const fx = -810 + i * 64;
    p.fill(rect(fx, -552, 24, 26), C.ivory, { w: 4, p: 1, passes: 1 });
    for (const dx of [4, 12, 20]) p.pen([[fx + dx, -552], [fx + dx, -526]], { w: 1.2, p: 0.6, dots: false, wobble: 0 });
  }
  p.outline(roof, { w: 2, p: 0.8 });
  p.outline(frieze, { w: 2, p: 0.8 });
  for (const x of [-740, 740]) column(p, x, 110, 640, 76, C.ivory, 'ionic');
  shelf(p, -620, 100, 190, 300, 3, 'scrolls', 'alex-shelf');
  const amph = spline([[640, 110], [610, 60], [620, 0], [660, -20], [700, 0], [710, 60], [680, 110]], 5);
  p.fill(amph, C.terracotta, { w: 6, p: 1, angle: 80 });
  p.outline(amph, { w: 1.8, p: 0.8 });

  // the sand board on its stand
  for (const sx of [-1, 1]) {
    const leg = rect(P.x + sx * 300 - 16, BOARD.y1, 32, 300 - BOARD.y1 + 160);
    p.fill(leg, C.umber, { w: 6, angle: 88, p: 1, passes: 1 });
    p.outline(leg, { w: 1.8, p: 0.8 });
  }
  const frame = rect(BOARD.x0 - 22, BOARD.y0 - 22, BOARD.x1 - BOARD.x0 + 44, BOARD.y1 - BOARD.y0 + 44);
  p.fill(frame, C.umber, { w: 10, p: 1, angle: 0 });
  p.outline(frame, { w: 2.2, p: 0.85 });
  const board = rect(BOARD.x0, BOARD.y0, BOARD.x1 - BOARD.x0, BOARD.y1 - BOARD.y0);
  p.fill(board, C.sand, { w: 12, p: 0.95, angle: 15, cross: true });
  for (let i = 0; i < 50; i++) p.spot(BOARD.x0 + R() * (BOARD.x1 - BOARD.x0), BOARD.y0 + R() * (BOARD.y1 - BOARD.y0), 3, C.wheat);
  p.outline(board, { ink: 'sepia', w: 1.8, p: 0.7 });
  windmill(p, BOARD.x1 - 120, BOARD.y0 + 150, 90);

  // ---------------------------------------------------------------- the way in: the triangle
  p.portal();
  p.layer('veil', { veil: true });
  const tri = offset(TRI, 8);
  p.fill(tri, C.wheat, { w: 12, p: 1, angle: -20, cross: true });
  for (let i = 0; i < 40; i++) {
    const t = R();
    const u = R() * (1 - t);
    p.spot(A[0] + (B[0] - A[0]) * t + (G[0] - A[0]) * u, A[1] + (G[1] - A[1]) * u, 3, C.sand);
  }
  // Elements I.1 in Heiberg's Greek: "on a given finite straight line to construct an equilateral triangle"
  p.text('Ἐπὶ τῆς δοθείσης', P.x, P.y + 20, { size: 24, ink: 'sepia', align: 'center' });
  p.text('εὐθείας πεπερασμένης', P.x, P.y + 56, { size: 24, ink: 'sepia', align: 'center' });
  p.text('τρίγωνον ἰσόπλευρον', P.x, P.y + 92, { size: 24, ink: 'sepia', align: 'center' });
  p.text('συστήσασθαι.', P.x, P.y + 128, { size: 24, ink: 'sepia', align: 'center' });
  p.text('α′', P.x, P.y - 70, { size: 54, ink: 'sepia', align: 'center' });

  // the construction, scratched into the sand over everything inside
  p.layer('rim');
  p.wax([...tri, tri[0]], C.umber, { w: 10, p: 0.7, hand: 0.3 });
  p.clip(board, () => {
    // circle about A through B and Γ, circle about B through A and Γ
    for (const [c, from, to] of [[A, -Math.PI / 3 - 0.55, 0.12], [B, -Math.PI - 0.12, (-2 * Math.PI) / 3 + 0.55]] as const) {
      const arcPts = Array.from({ length: 80 }, (_, i) => {
        const a = from + (i / 79) * (to - from);
        return [c[0] + Math.cos(a) * SIDE, c[1] + Math.sin(a) * SIDE] as Pt;
      });
      p.pen(arcPts, { ink: 'sepia', w: 2, p: 0.7, dots: false });
    }
  });
  for (const [u, v] of [[A, B], [B, G], [G, A]] as const) p.pen(seg(u, v), { ink: 'sepia', w: 3, p: 0.9, dots: false });
  for (const [q, l, dx, dy] of [[A, 'A', -30, 26], [B, 'B', 14, 26], [G, 'Γ', 18, -6]] as Array<[Pt, string, number, number]>) {
    p.dot(q[0], q[1], 5, 'sepia');
    p.text(l, q[0] + dx, q[1] + dy, { size: 30, ink: 'sepia' });
  }

  // ---------------------------------------------------------------- students and Euclid
  p.layer('near', { rho: 1.2 });
  person(p, {
    x: -520,
    y: 470,
    h: 420,
    facing: 1,
    skin: C.skin2,
    outfit: 'toga',
    color: C.ivory,
    trim: C.cerulean,
    hair: 'curly',
    hairColor: C.cocoa,
    hands: { l: [-570, 330], r: [-400, 280] },
    seed: 'st1',
  });
  scroll(p, -420, 270, 140, 70, { lines: ['IX.20'], ink: 'sepia', size: 26, rot: -0.1 });
  person(p, {
    x: -300,
    y: 500,
    h: 330,
    child: true,
    facing: 1,
    skin: C.skin3,
    outfit: 'tunic',
    color: C.coral,
    belt: C.ochre,
    hair: 'short',
    hairColor: C.cocoa,
    mouth: 'open',
    hands: { l: [-340, 330], r: [-220, 250] },
    arm: { layer: 'student-arm', rot: [0.1, 1.1, 0.5] },
    seed: 'st2',
  });
  person(p, {
    x: 440,
    y: 480,
    h: 470,
    facing: -1,
    skin: C.skin2,
    outfit: 'toga',
    color: C.ivory,
    trim: C.terracotta,
    hair: 'bald',
    hairColor: C.ash,
    beard: 'full',
    beardColor: C.ash,
    hands: { l: [300, 120], r: [520, 260] },
    arm: { layer: 'euclid-arm', rot: [0.05, 2.6, 0] },
    seed: 'euclid',
  });
  p.layer('euclid-arm');
  compass(p, 284, 200, 120, 0.3, -0.25);
  p.layer('near');
  scroll(p, 560, 250, 120, 60, { lines: ['Στοιχεῖα'], ink: 'sepia', size: 22, rot: 0.15 });

  // ---------------------------------------------------------------- foreground
  p.layer('fore', { rho: 1.45 });
  // a counting board with pebbles, as Greek reckoners used
  const abax = rect(-250, 600, 500, 150);
  p.fill(abax, C.ivory, { w: 10, p: 1, angle: 2 });
  for (let i = 0; i <= 8; i++) p.pen([[-230 + i * 57, 615], [-230 + i * 57, 735]], { ink: 'sepia', w: 1.6, p: 0.7, dots: false });
  for (let i = 0; i < 8; i++) {
    const n = Math.floor(R() * 5);
    for (let k = 0; k < n; k++) p.spot(-202 + i * 57, 640 + k * 22, 9, k % 2 ? C.slate : C.charcoal);
  }
  p.outline(abax, { ink: 'sepia', w: 2, p: 0.8 });
  p.layer('plants', { rho: 1.5 });
  p.with({ wind: 0.5 }, () => {
    potPlant(p, -700, 820, 300, C.leaf);
    potPlant(p, 700, 820, 280, C.moss);
  });
  void ellipse;
  void circle;
}

export const alejandria: SceneDef = { id: ID, hole: TRI, draw };
