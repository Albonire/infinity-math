import { Pt, circle, rect } from '../engine/geom';
import { C, mix } from '../engine/palette';
import { Painter } from '../engine/painter';
import { rng } from '../engine/rng';
import { floor, opening, table } from '../kit/build';
import { cloud, fern, sky, water } from '../kit/nature';
import { person } from '../kit/people';
import { potPlant } from '../kit/props';
import { SceneDef, portalOf, portalShape } from './types';

const ID = 'mandelbrot';

/**
 * The Mandelbrot set, computed for real (z -> z^2 + c), drawn as printer cells.
 * Scale is chosen so the period-2 disc (centre -1, radius 1/4) is exactly the portal.
 */
function mandelbrotPrint(p: Painter, frame: Pt[], P: { x: number; y: number; r: number }): void {
  const S = P.r / 0.25;
  const x0 = frame[0][0];
  const y0 = frame[0][1];
  const x1 = frame[2][0];
  const y1 = frame[2][1];
  const cell = 7;
  const maxIt = 64;
  const ramp = [C.ivory, C.mist, C.sky, C.cerulean, C.lilac, C.rose, C.marigold, C.lemon];
  const buckets = new Map<string, Array<[number, number]>>();
  for (let y = y0; y < y1; y += cell) {
    for (let x = x0; x < x1; x += cell) {
      const cr = -1 + (x + cell / 2 - P.x) / S;
      const ci = (y + cell / 2 - P.y) / S;
      let zr = 0;
      let zi = 0;
      let i = 0;
      while (i < maxIt && zr * zr + zi * zi < 4) {
        const t = zr * zr - zi * zi + cr;
        zi = 2 * zr * zi + ci;
        zr = t;
        i++;
      }
      let color: string;
      if (i >= maxIt) color = C.indigo;
      else if (i < 3) continue;
      else color = ramp[Math.min(ramp.length - 1, Math.floor(Math.log2(i) * 1.4) - 1)] ?? ramp[0];
      let list = buckets.get(color);
      if (!list) buckets.set(color, (list = []));
      list.push([x, y]);
    }
  }
  const ctx = p.ctx;
  ctx.save();
  for (const [color, cells] of buckets) {
    ctx.fillStyle = mix(color, C.paper, 0.08);
    ctx.beginPath();
    for (const [x, y] of cells) ctx.rect(x + 0.6, y + 0.6, cell - 1.2, cell - 1.2);
    ctx.fill();
  }
  ctx.restore();
  // crayon tooth over the print
  p.fill(frame, C.ivory, { w: 14, p: 0.3, passes: 1, under: 0, angle: 20 });
}

function coast(p: Painter): void {
  sky(p, [{ t: 0, color: C.sky }, { t: 0.7, color: C.mist }], 100);
  cloud(p, 640, -480, 200, 70, { under: C.mist });
  water(p, rect(-820, -330, 1640, 400), [{ t: 0, color: C.aqua }, { t: 1, color: C.teal }]);
  // a fractal coastline
  const R = rng('coast');
  let pts: Pt[] = [[540, -330], [600, -250], [700, -300], [820, -220]];
  for (let it = 0; it < 4; it++) {
    const next: Pt[] = [];
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i];
      const b = pts[i + 1];
      next.push(a, [(a[0] + b[0]) / 2 + (R() - 0.5) * 30 / (it + 1), (a[1] + b[1]) / 2 + (R() - 0.5) * 50 / (it + 1)]);
    }
    next.push(pts[pts.length - 1]);
    pts = next;
  }
  p.fill([...pts, [820, -100], [540, -100]], C.olive, { w: 10, p: 1 });
  p.pen(pts, { w: 1.6, p: 0.8, dots: false });
}

function draw(p: Painter): void {
  const P = portalOf(ID);

  const wall = rect(-820, -820, 1640, 1000);
  p.fill(wall, C.stone, { w: 22, angle: 85, p: 0.9, len: 300 });
  p.clip(wall, () => {
    for (let x = -820; x < 820; x += 120) p.pen([[x, -820], [x, 180]], { ink: 'light', w: 1.3, p: 0.3, dots: false });
  });
  floor(p, 180, 820, C.slate, { kind: 'tiles', second: C.ash, vx: 0 });

  // window with a fractal coast and clouds
  opening(p, 690, -380, 220, 260, { kind: 'flat', frame: C.ivory, frameW: 16, panes: true, view: () => coast(p) });

  // the printout hung on the wall, with tractor-feed holes
  const paper = rect(-660, -600, 1220, 980);
  p.fill(paper, C.ivory, { w: 18, angle: 5, p: 1, under: 0.95 });
  const print = rect(-610, -560, 1120, 900);
  mandelbrotPrint(p, print, P);
  for (const x of [-645, 545]) for (let y = -585; y < 370; y += 30) p.outline(circle(x, y, 5, 10), { w: 1.3, p: 0.7 });
  p.outline(paper, { w: 2.2, p: 0.85 });
  for (const x of [-640, 540]) {
    const clip: Pt[] = rect(x - 20, -630, 40, 50);
    p.fill(clip, C.slate, { w: 4, p: 1, passes: 1 });
    p.outline(clip, { w: 1.8, p: 0.8 });
  }
  p.text('z → z² + c', 260, -500, { size: 46, ink: 'dark' });

  // terminal desk
  table(p, 520, 470, 380, 170, C.ash);
  const crt: Pt[] = rect(430, 140, 200, 170);
  p.fill(crt, C.cream, { w: 6, p: 1, passes: 1 });
  const glass = rect(450, 160, 160, 120);
  p.fill(glass, '#13301f', { w: 6, p: 1, passes: 1, under: 0.95 });
  p.text('IBM', 530, 296, { size: 16, ink: 'dark' });
  ['Z = 0', 'REPETIR', '  Z = Z*Z + C', 'HASTA |Z| > 2'].forEach((l, i) => p.text(l, 458, 178 + i * 24, { size: 17, ink: '#7dff9a', align: 'left', font: "'Patrick Hand', monospace", weight: 400 }));
  p.outline(crt, { w: 2, p: 0.85 });

  // Benoit Mandelbrot
  person(p, {
    x: 690,
    y: 470,
    h: 450,
    facing: -1,
    skin: C.skin1,
    outfit: 'suit',
    color: C.slate,
    second: C.charcoal,
    trim: C.cobalt,
    hair: 'bald',
    hairColor: C.ash,
    glasses: true,
    hands: { l: [430, 30], r: [740, 300] },
    seed: 'mandelbrot',
  });

  // a child with a magnifying glass over a fern: self-similar at every scale
  potPlant(p, -360, 470, 90, C.leaf);
  fern(p, -360, 380, 200, 1, C.leaf, 'fernA');
  fern(p, -360, 380, 170, -1, C.grass, 'fernB');
  person(p, {
    x: -560,
    y: 480,
    h: 320,
    child: true,
    facing: 1,
    skin: C.skin4,
    outfit: 'shirt',
    color: C.coral,
    second: C.cobalt,
    hair: 'curly',
    hairColor: C.cocoa,
    mouth: 'open',
    hands: { l: [-470, 280], r: [-420, 250] },
    seed: 'kid',
  });
  p.outline(circle(-390, 240, 34, 20), { ink: 'dark', w: 6, p: 0.9 });
  p.glaze(circle(-390, 240, 30, 20), C.mist, 0.35);
  p.wax([[-410, 265], [-440, 300]], C.cocoa, { w: 10, p: 1, hand: 0 });

  // portal: the period-2 bulb of the set
  p.hole(portalShape(ID));
  p.outline(circle(P.x, P.y, P.r, 64), { ink: 'dark', w: 2.6, p: 0.9 });
}

export const mandelbrot: SceneDef = { id: ID, draw };
