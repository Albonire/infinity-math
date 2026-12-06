import { Pt, circle, ellipse, rect, smooth } from '../engine/geom';
import { C, shade } from '../engine/palette';
import { Painter } from '../engine/painter';
import { TAU, rng } from '../engine/rng';
import { archShape, lantern, opening, rug, shelf, stool, table } from '../kit/build';
import { disc, stars, water } from '../kit/nature';
import { person } from '../kit/people';
import { astrolabe, balance, book } from '../kit/props';
import { SceneDef, portalOf, portalShape } from './types';

const ID = 'bagdad';

function tiles(p: Painter, shape: Pt[], a: string, b: string, step = 60): void {
  p.fill(shape, a, { w: 14, p: 1, angle: 10 });
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  for (const [x, y] of shape) {
    x0 = Math.min(x0, x);
    y0 = Math.min(y0, y);
    x1 = Math.max(x1, x);
    y1 = Math.max(y1, y);
  }
  p.clip(shape, () => {
    for (let y = y0; y < y1 + step; y += step) {
      for (let x = x0; x < x1 + step; x += step) {
        const star: Pt[] = [];
        for (let k = 0; k < 16; k++) {
          const ang = (k / 16) * TAU;
          const rr = k % 2 === 0 ? step * 0.42 : step * 0.24;
          star.push([x + Math.cos(ang) * rr, y + Math.sin(ang) * rr]);
        }
        p.fill(star, b, { w: 4, p: 1, passes: 1, under: 0.8 });
        p.outline(star, { w: 1.2, p: 0.55 });
      }
    }
  });
}

function nightView(p: Painter, shape: Pt[]): void {
  void shape;
  p.bands(rect(-820, -620, 1640, 700), [{ t: 0, color: C.midnight }, { t: 0.6, color: C.night }, { t: 1, color: C.indigo }], { w: 18, angle: 5, axis: 90 });
  stars(p, { x0: -820, y0: -620, x1: 820, y1: -200 }, 60, 'bag-stars');
  disc(p, 440, -400, 50, C.butter, C.wheat, { craters: true });
  water(p, rect(-820, -120, 1640, 200), [{ t: 0, color: C.indigo }, { t: 1, color: C.night }], { region: { x0: -800, x1: 800, y0: -110, y1: 60 }, ripples: 30, glints: C.butter, seed: 'tigris' });
  // city on the far bank: domes and a minaret
  for (let i = 0; i < 10; i++) {
    const x = -760 + i * 170;
    p.fill(rect(x, -200, 110, 80), C.dusk, { w: 8, p: 0.9, passes: 1 });
    p.fill(ellipse(x + 55, -200, 40, 34, 20).filter(([, y]) => y <= -200), C.dusk, { w: 6, p: 0.9, passes: 1 });
    p.dot(x + 30, -165, 5, C.butter);
  }
  p.fill(rect(120, -360, 34, 240), C.dusk, { w: 6, p: 0.9, passes: 1 });
}

function draw(p: Painter): void {
  const P = portalOf(ID);
  const R = rng(ID);

  // back wall in deep turquoise tiles
  tiles(p, rect(-820, -820, 1640, 980), C.cobalt, C.teal, 80);
  // three great horseshoe arches opening onto the Tigris at night
  for (const x of [-480, 20, 520]) {
    opening(p, x, 120, 380, 560, { kind: 'horseshoe', frame: C.ivory, frameW: 34, view: (s) => nightView(p, s) });
    // ablaq: alternating voussoirs
    const arcPts = archShape(x, 120, 440, 620, 'horseshoe');
    for (let i = 3; i < arcPts.length - 3; i += 2) p.spot(arcPts[i][0], arcPts[i][1], 14, i % 4 === 1 ? C.terracotta : C.ivory);
  }
  // calligraphic band
  const band = rect(-820, -640, 1640, 60);
  p.fill(band, C.ivory, { w: 8, p: 1, passes: 1 });
  p.text('Casa de la Sabiduría', 0, -610, { size: 34, ink: 'blue' });
  p.text('al-jabr wa-l-muqābala', -480, -610, { size: 30, ink: 'blue' });
  p.text('al-jabr wa-l-muqābala', 480, -610, { size: 30, ink: 'blue' });
  p.outline(band, { w: 2, p: 0.8 });

  // floor and rug
  const fl = rect(-820, 120, 1640, 700);
  p.fill(fl, C.sand, { w: 18, angle: 4, p: 1 });
  rug(p, 0, 400, 1100, 220, [C.vermilion, C.lapis, C.marigold]);
  for (const x of [-620, -200, 200, 620]) lantern(p, x, -470, 26, C.brass);

  // fountain
  const basin = ellipse(0, 560, 220, 60, 40);
  p.fill(basin, C.ivory, { w: 10, p: 1 });
  p.fill(ellipse(0, 550, 180, 40, 40), C.aqua, { w: 8, p: 1 });
  p.outline(basin, { w: 2, p: 0.8 });
  p.wax([[0, 550], [0, 470]], C.mist, { w: 8, p: 0.9 });

  // shelves of books
  shelf(p, -700, 120, 220, 360, 4, 'books', 'bag-shelf');

  // astronomer holding the great astrolabe: the way through
  person(p, {
    x: -430,
    y: 460,
    h: 440,
    facing: 1,
    skin: C.skin3,
    outfit: 'robe',
    color: C.plum,
    trim: C.marigold,
    belt: C.marigold,
    hat: 'turban',
    hatColor: C.ivory,
    beard: 'full',
    beardColor: C.cocoa,
    hands: { l: [P.x - P.r - 20, P.y + 60], r: [P.x - 40, P.y - P.r - 70] },
    seed: 'astronomer',
  });

  // Al-Khwarizmi at his desk with the balance: completing and balancing
  table(p, 330, 460, 420, 190, C.umber, C.lapis);
  book(p, 260, 240, 220, 120, { cover: C.brick, left: ['x² + 10x', '= 39'], right: ['x = 3'], size: 28 });
  balance(p, 470, 270, 160, 0.0, 'x² + 10x', '39');
  stool(p, 620, 470, 120, 150, C.umber);
  person(p, {
    x: 640,
    y: 470,
    h: 430,
    pose: 'sit',
    seat: 320,
    facing: -1,
    skin: C.skin3,
    outfit: 'robe',
    color: C.ivory,
    trim: C.teal,
    hat: 'turban',
    hatColor: C.teal,
    beard: 'full',
    beardColor: C.charcoal,
    hands: { l: [300, 225], r: [420, 260] },
    seed: 'khwarizmi',
  });
  p.wax([[300, 225], [260, 180]], C.bark, { w: 5, p: 1, hand: 0 });

  // portal: the astrolabe's face
  astrolabe(p, P.x, P.y, P.r, { hollow: true });
  p.hole(portalShape(ID));
  p.outline(circle(P.x, P.y, P.r, 64), { ink: C.bronze, w: 3, p: 1 });
  void shade;
  void smooth;
  void R;
}

export const bagdad: SceneDef = { id: ID, draw };
