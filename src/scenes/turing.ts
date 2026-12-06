import { Pt, circle, ellipse, rect, smooth } from '../engine/geom';
import { C, shade } from '../engine/palette';
import { Painter } from '../engine/painter';
import { TAU, rng } from '../engine/rng';
import { floor, house, lantern, opening, table } from '../kit/build';
import { cloud, sky, tree } from '../kit/nature';
import { person } from '../kit/people';
import { SceneDef, portalOf, portalShape } from './types';

const ID = 'turing';

function drum(p: Painter, x: number, y: number, r: number, color: string, rot: number): void {
  const d = circle(x, y, r, 28);
  p.fill(d, color, { w: 5, p: 1, passes: 1 });
  p.fill(circle(x, y, r * 0.62, 20), shade(color, 0.3), { w: 4, p: 1, passes: 1 });
  for (let i = 0; i < 26; i++) {
    const a = rot + (i / 26) * TAU;
    p.pen([[x + Math.cos(a) * r * 0.66, y + Math.sin(a) * r * 0.66], [x + Math.cos(a) * r * 0.9, y + Math.sin(a) * r * 0.9]], { ink: 'dark', w: 1.1, p: 0.5, dots: false, wobble: 0 });
  }
  p.text(String.fromCharCode(65 + Math.floor((rot * 10) % 26)), x, y, { size: r * 0.55, ink: 'dark' });
  p.outline(d, { w: 1.8, p: 0.85 });
}

function enigma(p: Painter, x: number, y: number, w: number): void {
  const box: Pt[] = [[x - w / 2, y], [x - w / 2 + 20, y - w * 0.4], [x + w / 2 - 20, y - w * 0.4], [x + w / 2, y]];
  p.fill(box, C.charcoal, { w: 6, p: 1 });
  p.outline(box, { w: 2, p: 0.85 });
  for (let r = 0; r < 3; r++) for (let k = 0; k < 9 - r; k++) {
    const kx = x - w * 0.36 + k * (w * 0.09) + r * w * 0.045;
    const ky = y - w * 0.1 - r * w * 0.09;
    p.spot(kx, ky, w * 0.025, C.ivory);
  }
  for (let k = 0; k < 3; k++) {
    const wh = rect(x - w * 0.12 + k * w * 0.1, y - w * 0.48, w * 0.06, w * 0.12);
    p.fill(wh, C.stone, { w: 3, p: 1, passes: 1 });
    p.outline(wh, { w: 1.3, p: 0.8 });
  }
}

function mansion(p: Painter): void {
  sky(p, [{ t: 0, color: C.sky }, { t: 0.6, color: C.mist }, { t: 1, color: C.ivory }], 300);
  cloud(p, -420, -380, 240, 70, { under: C.mist });
  p.fill(rect(-820, -70, 1640, 200), C.grass, { w: 14, p: 1 });
  house(p, -560, -60, 300, 220, { wall: C.brick, roof: C.slate, roofKind: 'hip', windows: 3, floors: 2, door: true, seed: 'bp' });
  
  tree(p, -330, -50, 260, { kind: 'oak', colors: [C.forest, C.leaf], seed: 'bp-tree' });
}

function draw(p: Painter): void {
  const P = portalOf(ID);
  const R = rng(ID);

  // wooden hut interior
  const wall = rect(-820, -820, 1640, 1000);
  p.fill(wall, C.mint, { w: 22, angle: 88, p: 0.95, len: 300 });
  p.clip(wall, () => {
    for (let y = -820; y < 180; y += 50) p.pen([[-820, y], [820, y]], { ink: C.forest, w: 1.4, p: 0.3, dots: false });
  });
  floor(p, 180, 820, C.umber, { kind: 'planks', vx: 0 });
  opening(p, -560, -60, 380, 330, { kind: 'flat', frame: C.ivory, frameW: 20, panes: true, sill: true, view: () => mansion(p) });
  lantern(p, -120, -560, 28, C.charcoal, true);
  lantern(p, 420, -620, 28, C.charcoal, true);
  // poster
  const poster = rect(-210, -480, 160, 210);
  p.fill(poster, C.ivory, { w: 6, p: 1, passes: 1 });
  p.text('Careless', -130, -440, { size: 26, ink: 'red' });
  p.text('talk', -130, -405, { size: 26, ink: 'red' });
  p.text('costs', -130, -370, { size: 26, ink: 'red' });
  p.text('lives', -130, -335, { size: 26, ink: 'red' });
  p.outline(poster, { w: 1.8, p: 0.8 });

  // the Bombe: a cabinet covered in coloured drums
  const cab = rect(-20, -420, 660, 620);
  p.fill(cab, C.charcoal, { w: 12, angle: 88, p: 1 });
  p.outline(cab, { w: 2.2, p: 0.85 });
  const colors = [C.red, C.lemon, C.ivory, C.cerulean, C.leaf];
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 6; c++) {
      const x = 40 + c * 105;
      const y = -350 + r * 180;
      if (Math.hypot(x - P.x, y - P.y) < P.r + 60) continue;
      drum(p, x, y, 42, colors[(r * 3 + c) % colors.length], R() * 3);
      drum(p, x, y + 85, 42, colors[(r * 3 + c + 2) % colors.length], R() * 3);
    }
  }
  for (let k = 0; k < 6; k++) p.pen([[0, 210 + k * 6], [620, 210 + k * 6]], { ink: C.red, w: 1.6, p: 0.6, dots: false });

  // operators at the machine
  person(p, { x: 120, y: 480, h: 420, facing: 1, skin: C.skin1, outfit: 'suit', color: C.indigo, second: C.indigo, trim: C.ivory, hair: 'bun', hairColor: C.cocoa, hands: { l: [90, 120], r: [160, 60] }, seed: 'wren1' });
  person(p, { x: 600, y: 480, h: 410, facing: -1, skin: C.skin2, outfit: 'suit', color: C.indigo, second: C.indigo, trim: C.ivory, hair: 'curly', hairColor: C.umber, hands: { l: [520, 120], r: [650, 250] }, seed: 'wren2' });

  // Turing's desk: tape of zeros and ones and an Enigma
  table(p, -460, 470, 520, 190, C.umber);
  enigma(p, -620, 280, 170);
  const tape = smooth([[-450, 270], [-380, 262], [-300, 272], [-220, 265]], false, 2);
  p.wax(tape, C.ivory, { w: 34, p: 1, hand: 0 });
  p.outline(tape.map(([a, b]) => [a, b - 17] as Pt).concat(tape.slice().reverse().map(([a, b]) => [a, b + 17] as Pt)), { w: 1.5, p: 0.7 });
  const bits = '0110100111';
  for (let i = 0; i < bits.length; i++) p.text(bits[i], -440 + i * 23, 267, { size: 24, ink: 'dark' });
  p.spot(-322, 240, 8, C.red);

  // Alan Turing with a magnifying glass over the drums
  person(p, {
    x: 420,
    y: 480,
    h: 450,
    facing: -1,
    skin: C.skin1,
    outfit: 'suit',
    color: C.olive,
    second: C.umber,
    trim: C.brick,
    hair: 'short',
    hairColor: C.cocoa,
    hands: { l: [P.x + P.r * 0.6, P.y + P.r + 70], r: [470, 250] },
    seed: 'turing',
  });
  const handle: Pt[] = [[P.x + P.r * 0.55, P.y + P.r * 0.85], [P.x + P.r * 0.62, P.y + P.r + 80]];
  p.wax(handle, C.cocoa, { w: 22, p: 1, hand: 0 });
  p.outline(handle.concat([[P.x + P.r * 0.62 + 12, P.y + P.r + 80]]), { w: 1.6, p: 0.6 });

  // portal: the lens
  p.hole(portalShape(ID));
  p.wax(circle(P.x, P.y, P.r + 10, 64).concat([[P.x + P.r + 10, P.y]]), C.charcoal, { w: 20, p: 1, hand: 0 });
  p.outline(circle(P.x, P.y, P.r + 20, 64), { w: 2.4, p: 0.9 });
  p.outline(circle(P.x, P.y, P.r, 64), { w: 2.2, p: 0.9 });
  void shade;
}

export const turing: SceneDef = { id: ID, draw };
