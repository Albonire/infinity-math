import { Pt, circle, ellipse, rect } from '../engine/geom';
import { C, shade } from '../engine/palette';
import { Painter } from '../engine/painter';
import { TAU, rng } from '../engine/rng';
import { curtain, floor, opening, rug, table } from '../kit/build';
import { sky } from '../kit/nature';
import { cat, person } from '../kit/people';
import { candle, gear } from '../kit/props';
import { SceneDef, portalOf, portalShape } from './types';

const ID = 'lovelace';

function wallpaper(p: Painter, shape: Pt[]): void {
  p.fill(shape, C.mint, { w: 22, angle: 80, p: 0.95, len: 260 });
  const R = rng('paper');
  p.clip(shape, () => {
    for (let x = -820; x < 820; x += 90) {
      p.pen([[x, -820], [x, 200]], { ink: C.forest, w: 2, p: 0.25, dots: false });
      for (let y = -790; y < 200; y += 110) {
        const cx = x + 45;
        const cy = y + ((x / 90) % 2 ? 55 : 0);
        for (let k = 0; k < 4; k++) {
          const a = (k / 4) * TAU + 0.4;
          p.spot(cx + Math.cos(a) * 12, cy + Math.sin(a) * 12, 7, C.rose, 0.8);
        }
        p.spot(cx, cy, 5, C.marigold);
        if (R() < 0.5) p.pen([[cx, cy + 14], [cx - 8, cy + 34]], { ink: C.forest, w: 2, p: 0.5, dots: false });
      }
    }
  });
}

function londonRain(p: Painter): void {
  sky(p, [{ t: 0, color: C.slate }, { t: 0.6, color: C.ash }, { t: 1, color: C.mist }], 200);
  for (let i = 0; i < 6; i++) {
    const x = -800 + i * 140;
    p.fill(rect(x, -120 - (i % 3) * 40, 110, 400), C.stone, { w: 10, p: 0.9, passes: 1 });
    for (let k = 0; k < 6; k++) p.dot(x + 30 + (k % 2) * 50, -90 - (i % 3) * 40 + Math.floor(k / 2) * 60, 6, C.butter);
    p.wax([[x + 70, -140 - (i % 3) * 40], [x + 70, -190 - (i % 3) * 40]], C.charcoal, { w: 12, p: 1 });
  }
  const R = rng('rain');
  for (let i = 0; i < 160; i++) {
    const x = -820 + R() * 1640;
    const y = -820 + R() * 1100;
    p.pen([[x, y], [x - 6, y + 26]], { ink: 'light', w: 1.4, p: 0.55, dots: false, wobble: 0 });
  }
}

/** Babbage's difference engine fragment: columns of figure wheels in a brass frame. */
function engine(p: Painter, x: number, y: number, w: number, h: number): void {
  const base = rect(x - w / 2 - 20, y, w + 40, 40);
  p.fill(base, C.umber, { w: 8, p: 1, passes: 1 });
  p.outline(base, { w: 2, p: 0.8 });
  const cols = 3;
  for (let c = 0; c < cols; c++) {
    const cx = x - w / 2 + (w / (cols - 1)) * c;
    p.wax([[cx, y], [cx, y - h]], C.slate, { w: 10, p: 1, hand: 0 });
    for (let r = 0; r < 6; r++) {
      const cy = y - 40 - r * (h - 60) / 5;
      const wheel = ellipse(cx, cy, 44, 13, 24);
      p.fill(wheel, C.brass, { w: 4, p: 1, passes: 1 });
      p.outline(wheel, { w: 1.6, p: 0.85 });
      p.text(String((r * 3 + c * 7) % 10), cx, cy + 1, { size: 18, ink: 'dark' });
    }
  }
  for (const yy of [y - h, y - h * 0.5]) {
    const bar = rect(x - w / 2 - 30, yy - 10, w + 60, 20);
    p.fill(bar, C.brass, { w: 6, p: 1, passes: 1 });
    p.outline(bar, { w: 1.8, p: 0.8 });
  }
  for (const s of [-1, 1]) p.wax([[x + s * (w / 2 + 30), y], [x + s * (w / 2 + 30), y - h]], C.bronze, { w: 12, p: 1, hand: 0 });
}

function draw(p: Painter): void {
  const P = portalOf(ID);
  void shade;

  wallpaper(p, [[-820, -820], [820, -820], [820, 200], [-820, 200]]);
  const dado = rect(-820, 80, 1640, 120);
  p.fill(dado, C.plum, { w: 12, angle: 88, p: 1 });
  p.outline(dado, { w: 2, p: 0.8 });
  floor(p, 200, 820, C.umber, { kind: 'planks', vx: -100 });
  rug(p, 0, 420, 1300, 240, [C.red, C.marigold, C.forest]);

  // rainy London window with drapes
  opening(p, -560, 40, 340, 520, { kind: 'round', frame: C.ivory, frameW: 24, panes: true, sill: true, view: () => londonRain(p) });
  curtain(p, -800, -660, -560, 120, C.red);
  curtain(p, -360, -460, -560, 120, C.red);
  // portrait frame
  const pf = rect(-150, -560, 200, 250);
  p.fill(pf, C.gold, { w: 8, p: 1, passes: 1 });
  p.fill(rect(-130, -540, 160, 210), C.slate, { w: 8, p: 1, passes: 1 });
  p.fill([[-130, -400], [-60, -460], [0, -420], [30, -440], [30, -330], [-130, -330]], C.leaf, { w: 6, p: 1, passes: 1 });
  p.spot(-20, -500, 16, C.butter);
  p.outline(pf, { w: 2, p: 0.8 });

  // the engine and its great gear
  engine(p, P.x + 10, 330, 300, 480);
  // crank
  p.wax([[P.x + 210, 120], [P.x + 270, 160]], C.slate, { w: 12, p: 1 });

  // Babbage at the crank
  person(p, {
    x: 650,
    y: 470,
    h: 460,
    facing: -1,
    skin: C.skin1,
    outfit: 'suit',
    color: C.charcoal,
    second: C.charcoal,
    trim: C.red,
    hair: 'short',
    hairColor: C.ash,
    hands: { l: [P.x + 270, 160], r: [690, 300] },
    seed: 'babbage',
  });

  // Ada at her writing table with the punched cards
  table(p, -200, 470, 460, 200, C.cocoa);
  const notes: Pt[] = [[-360, 255], [-150, 245], [-140, 290], [-355, 300]];
  p.fill(notes, C.ivory, { w: 5, p: 1, passes: 1 });
  p.outline(notes, { ink: 'sepia', w: 1.6, p: 0.8 });
  p.text('Nota G:  B₇ = −1/30', -255, 272, { size: 24, ink: 'sepia', rot: -0.04 });
  for (let i = 0; i < 5; i++) {
    const card = rect(-120 + i * 18, 236 - i * 6, 120, 44);
    p.fill(card, C.cream, { w: 4, p: 1, passes: 1 });
    for (let k = 0; k < 8; k++) p.dot(-108 + i * 18 + k * 13, 250 - i * 6 + (k % 3) * 9, 3, 'dark');
    p.outline(card, { ink: 'sepia', w: 1.3, p: 0.7 });
  }
  candle(p, -400, 260, 70);
  person(p, {
    x: -330,
    y: 470,
    h: 450,
    pose: 'sit',
    seat: 340,
    facing: 1,
    skin: C.skin1,
    outfit: 'dress',
    color: C.lapis,
    trim: C.ivory,
    hair: 'bun',
    hairColor: C.cocoa,
    necklace: C.ivory,
    hands: { l: [-240, 270], r: [-190, 250] },
    seed: 'ada',
  });
  p.wax([[-190, 250], [-160, 200]], C.ivory, { w: 4, p: 1, hand: 0 });
  cat(p, 120, 520, 80, C.ivory, -1);

  // portal: the gear's hub opens into the next drawing
  gear(p, P.x, P.y, P.r + 60, 24, C.brass, 0.1, { hub: false });
  p.hole(portalShape(ID));
  p.outline(circle(P.x, P.y, P.r, 64), { w: 3, p: 0.9 });
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    p.dot(P.x + Math.cos(a) * (P.r + 30), P.y + Math.sin(a) * (P.r + 30), 7, C.bronze);
  }
}

export const lovelace: SceneDef = { id: ID, draw };
