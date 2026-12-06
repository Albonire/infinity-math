/**
 * Reusable Hand-Drawn Storybook Scenery & Character Primitives:
 * Expressive historical people (scribes, philosophers, scholars, researchers, children),
 * palm/acacia/apple trees, clouds, classical columns, water reflections, lanterns, and stars.
 */

import {
  INK_INDIGO,
  Pt,
  StorybookCanvas,
  crayonEllipse,
  crayonLine,
  crayonPoly,
  crayonRect,
  inkEllipse,
  inkHatch,
  inkLine,
  inkPoly,
} from './brushEngine';

export interface CharacterOpts {
  x: number;
  y: number; // feet/seat baseline
  scale: number; // height in pixels (~0.14 * size)
  facing?: 1 | -1;
  skinHex?: string;
  robeHex: string;
  accentHex: string;
  hairHex?: string;
  headwear?: 'none' | 'turban' | 'tricorn' | 'laurel' | 'bun' | 'curly';
  pose?: 'standing' | 'seated' | 'pointing' | 'writing';
  inkHex?: string;
}

/**
 * Draws a charming, expressive hand-drawn storybook historical character
 * with crayon-colored garments, indigo ink contours, face, hair/headwear, and gesturing arms.
 */
export function drawStoryCharacter(sc: StorybookCanvas, opts: CharacterOpts): void {
  const {
    x,
    y,
    scale: H,
    facing = 1,
    skinHex = '#e6b892',
    robeHex,
    accentHex,
    hairHex = '#3a2a24',
    headwear = 'none',
    pose = 'standing',
    inkHex = INK_INDIGO,
  } = opts;

  const lw = Math.max(1.4, sc.size * 0.0021);
  const f = facing;
  const seated = pose === 'seated';
  const torsoBottomY = seated ? y - H * 0.14 : y - H * 0.08;
  const shoulderY = seated ? y - H * 0.6 : y - H * 0.67;
  const neckTopY = shoulderY - H * 0.06;
  const headR = H * 0.125;
  const headY = neckTopY - headR * 0.78;

  // Soft warm ground shadow under character
  crayonEllipse(sc, x, y + H * 0.018, H * 0.27, H * 0.052, '#3b3248', {
    alpha: 0.34,
    baseWashAlpha: 0.24,
    strokeWidth: Math.max(3, H * 0.04),
  });

  // Natural back arm (subtle depth, only extended in writing/pointing poses)
  const backElbowX = x + f * H * 0.13;
  const backElbowY = shoulderY + H * 0.14;
  const backHandX =
    pose === 'pointing'
      ? x + f * H * 0.28
      : pose === 'writing'
        ? x + f * H * 0.24
        : x + f * H * 0.16;
  const backHandY =
    pose === 'pointing'
      ? shoulderY - H * 0.09
      : pose === 'writing'
        ? shoulderY + H * 0.2
        : shoulderY + H * 0.25;
  crayonLine(sc, x + f * H * 0.08, shoulderY + H * 0.06, backElbowX, backElbowY, H * 0.072, robeHex, 0.9, 0.42);
  crayonLine(sc, backElbowX, backElbowY, backHandX, backHandY, H * 0.064, robeHex, 0.9, 0.42);
  inkLine(sc, x + f * H * 0.09, shoulderY + H * 0.04, backHandX, backHandY - H * 0.015, lw * 0.9, inkHex, 0.85);
  crayonEllipse(sc, backHandX, backHandY, H * 0.036, H * 0.03, skinHex, { baseWashAlpha: 0.9 });
  inkEllipse(sc, backHandX, backHandY, H * 0.036, H * 0.03, lw * 0.8, inkHex, 12);

  // Soft rounded shoulders & flowing robe / tunic silhouette
  const robePts: Pt[] = seated
    ? [
        [x - f * H * 0.14, shoulderY + H * 0.02],
        [x - f * H * 0.07, shoulderY - H * 0.015],
        [x + f * H * 0.08, shoulderY - H * 0.015],
        [x + f * H * 0.14, shoulderY + H * 0.03],
        [x + f * H * 0.23, torsoBottomY],
        [x + f * H * 0.29, y],
        [x - f * H * 0.23, y],
        [x - f * H * 0.21, torsoBottomY],
      ]
    : [
        [x - f * H * 0.14, shoulderY + H * 0.02],
        [x - f * H * 0.06, shoulderY - H * 0.015],
        [x + f * H * 0.07, shoulderY - H * 0.015],
        [x + f * H * 0.14, shoulderY + H * 0.02],
        [x + f * H * 0.21, torsoBottomY],
        [x + f * H * 0.18, y],
        [x - f * H * 0.19, y],
        [x - f * H * 0.19, torsoBottomY],
      ];

  crayonPoly(sc, robePts, robeHex, {
    angle: 1.25,
    strokeWidth: Math.max(3.5, H * 0.055),
    alpha: 0.94,
    oiliness: 0.44,
    baseWashAlpha: 0.82,
  });

  // Draped shawl / collar / sash across upper torso
  const sashPts: Pt[] = [
    [x - f * H * 0.14, shoulderY + H * 0.02],
    [x + f * H * 0.13, shoulderY + H * 0.04],
    [x + f * H * 0.09, shoulderY + H * 0.29],
    [x - f * H * 0.17, shoulderY + H * 0.23],
  ];
  crayonPoly(sc, sashPts, accentHex, {
    angle: 0.55,
    strokeWidth: Math.max(3, H * 0.045),
    alpha: 0.92,
    baseWashAlpha: 0.78,
  });

  // Indigo ballpoint outline & delicate fold hatching on garment
  inkPoly(sc, robePts, true, lw, inkHex, 0.94);
  inkPoly(sc, sashPts, false, lw * 0.88, inkHex, 0.84);
  inkHatch(sc, x - H * 0.11, shoulderY + H * 0.27, H * 0.15, H * 0.21, 5, inkHex, 0.44);

  // Shoes / sandals
  if (!seated) {
    crayonEllipse(sc, x - f * H * 0.07, y + H * 0.015, H * 0.06, H * 0.032, '#4a352a', { baseWashAlpha: 0.88 });
    crayonEllipse(sc, x + f * H * 0.09, y + H * 0.015, H * 0.065, H * 0.032, '#4a352a', { baseWashAlpha: 0.88 });
    inkEllipse(sc, x - f * H * 0.07, y + H * 0.015, H * 0.06, H * 0.032, lw * 0.85, inkHex, 12);
    inkEllipse(sc, x + f * H * 0.09, y + H * 0.015, H * 0.065, H * 0.032, lw * 0.85, inkHex, 12);
  }

  // Front gesturing arm (soft rounded sleeve curving cleanly from shoulder)
  const elbowX = x - f * H * 0.04;
  const elbowY = shoulderY + H * 0.18;
  const handX =
    pose === 'pointing'
      ? x + f * H * 0.24
      : pose === 'writing'
        ? x + f * H * 0.25
        : x + f * H * 0.14;
  const handY =
    pose === 'pointing'
      ? shoulderY + H * 0.02
      : pose === 'writing'
        ? shoulderY + H * 0.19
        : shoulderY + H * 0.17;
  crayonLine(sc, x - f * H * 0.08, shoulderY + H * 0.05, elbowX, elbowY, H * 0.082, robeHex, 0.94, 0.44);
  crayonLine(sc, elbowX, elbowY, handX, handY, H * 0.07, robeHex, 0.94, 0.44);
  inkLine(sc, x - f * H * 0.1, shoulderY + H * 0.05, elbowX - f * H * 0.025, elbowY + H * 0.03, lw * 0.92, inkHex);
  inkLine(sc, elbowX - f * H * 0.025, elbowY + H * 0.03, handX, handY + H * 0.025, lw * 0.92, inkHex);
  inkLine(sc, elbowX + f * H * 0.02, elbowY - H * 0.02, handX, handY - H * 0.025, lw * 0.82, inkHex);
  crayonEllipse(sc, handX, handY, H * 0.039, H * 0.033, skinHex, { baseWashAlpha: 0.92 });
  inkEllipse(sc, handX, handY, H * 0.039, H * 0.033, lw * 0.85, inkHex, 12);

  // Connected neck & warm collar (grounds the head organically onto the body)
  crayonRect(sc, x - H * 0.042, neckTopY - H * 0.025, H * 0.084, H * 0.075, skinHex, {
    baseWashAlpha: 0.92,
    strokeWidth: Math.max(2.5, H * 0.03),
  });
  inkLine(sc, x - H * 0.04, neckTopY - H * 0.01, x - H * 0.042, shoulderY + H * 0.02, lw * 0.8, inkHex, 0.8);
  inkLine(sc, x + H * 0.04, neckTopY - H * 0.01, x + H * 0.042, shoulderY + H * 0.02, lw * 0.8, inkHex, 0.8);

  // Head & expressive storybook face
  crayonEllipse(sc, x, headY, headR * 0.96, headR * 1.04, skinHex, {
    strokeWidth: Math.max(3, H * 0.035),
    baseWashAlpha: 0.92,
  });
  inkEllipse(sc, x, headY, headR * 0.96, headR * 1.04, lw, inkHex, 22);

  // Warm storybook cheek blush
  crayonEllipse(sc, x + f * headR * 0.42, headY + headR * 0.22, headR * 0.22, headR * 0.14, '#e07a68', {
    alpha: 0.42,
    baseWashAlpha: 0.32,
    strokeWidth: Math.max(2, H * 0.02),
  });

  // Expressive eye with crisp white glint, gentle brow, nose & warm smile
  const eyeX = x + f * headR * 0.38;
  const eyeY = headY - headR * 0.04;
  crayonEllipse(sc, eyeX, eyeY, headR * 0.13, headR * 0.14, inkHex, { baseWashAlpha: 0.98 });
  crayonEllipse(sc, eyeX + f * headR * 0.04, eyeY - headR * 0.04, headR * 0.045, headR * 0.045, '#fbf7ee', {
    baseWashAlpha: 0.98,
  });
  inkLine(sc, eyeX - f * headR * 0.18, eyeY - headR * 0.26, eyeX + f * headR * 0.16, eyeY - headR * 0.22, lw * 0.85, inkHex);
  // Warm gentle curved smile
  inkLine(sc, x + f * headR * 0.22, headY + headR * 0.36, x + f * headR * 0.44, headY + headR * 0.42, lw * 0.85, inkHex);
  inkLine(sc, x + f * headR * 0.44, headY + headR * 0.42, x + f * headR * 0.62, headY + headR * 0.34, lw * 0.85, inkHex);

  // Hair & Historical Headwear (wraps smoothly around top & back of skull)
  if (headwear === 'turban') {
    crayonEllipse(sc, x - f * headR * 0.06, headY - headR * 0.72, headR * 1.32, headR * 0.72, accentHex, {
      angle: 0.18,
      baseWashAlpha: 0.9,
    });
    inkEllipse(sc, x - f * headR * 0.06, headY - headR * 0.72, headR * 1.32, headR * 0.72, lw, inkHex, 20);
    inkLine(sc, x - headR, headY - headR * 0.75, x + headR * 0.9, headY - headR * 0.48, lw * 0.85, inkHex);
  } else if (headwear === 'tricorn') {
    crayonEllipse(sc, x - f * headR * 0.35, headY - headR * 0.22, headR * 0.76, headR * 0.74, hairHex, {
      baseWashAlpha: 0.9,
    });
    const hatPts: Pt[] = [
      [x - headR * 1.65, headY - headR * 0.45],
      [x - headR * 0.38, headY - headR * 1.42],
      [x + headR * 1.52, headY - headR * 0.48],
      [x, headY - headR * 0.65],
    ];
    crayonPoly(sc, hatPts, '#2b334d', { baseWashAlpha: 0.92 });
    inkPoly(sc, hatPts, true, lw, inkHex);
  } else if (headwear === 'laurel') {
    crayonEllipse(sc, x - f * headR * 0.28, headY - headR * 0.4, headR * 0.95, headR * 0.7, hairHex, {
      baseWashAlpha: 0.92,
    });
    crayonLine(sc, x - headR * 0.9, headY - headR * 0.4, x + headR * 0.85, headY - headR * 0.55, headR * 0.32, '#4d8a54', 0.94, 0.4);
    inkLine(sc, x - headR * 0.9, headY - headR * 0.4, x + headR * 0.85, headY - headR * 0.55, lw * 0.8, inkHex);
  } else if (headwear === 'bun') {
    crayonEllipse(sc, x - f * headR * 0.24, headY - headR * 0.46, headR * 0.96, headR * 0.68, hairHex, {
      baseWashAlpha: 0.92,
    });
    crayonEllipse(sc, x - f * headR * 1.02, headY - headR * 0.28, headR * 0.48, headR * 0.46, hairHex, {
      baseWashAlpha: 0.94,
    });
    inkEllipse(sc, x - f * headR * 1.02, headY - headR * 0.28, headR * 0.48, headR * 0.46, lw * 0.85, inkHex, 14);
    inkEllipse(sc, x - f * headR * 0.24, headY - headR * 0.46, headR * 0.96, headR * 0.68, lw * 0.8, inkHex, 16);
  } else {
    crayonEllipse(sc, x - f * headR * 0.26, headY - headR * 0.44, headR * 1.0, headR * 0.72, hairHex, {
      baseWashAlpha: 0.92,
    });
    crayonEllipse(sc, x - f * headR * 0.65, headY + headR * 0.05, headR * 0.45, headR * 0.65, hairHex, {
      baseWashAlpha: 0.9,
    });
    inkEllipse(sc, x - f * headR * 0.26, headY - headR * 0.44, headR * 1.0, headR * 0.72, lw * 0.85, inkHex, 16);
  }
}

/**
 * Draws a charming crayon-and-ink palm tree (inspired directly by dino-zoom!).
 */
export function drawPalmTree(
  sc: StorybookCanvas,
  baseX: number,
  baseY: number,
  height: number,
  lean = 0.08,
  inkHex = INK_INDIGO
): void {
  const topX = baseX + height * lean;
  const topY = baseY - height;
  const lw = Math.max(1.3, sc.size * 0.002);

  // Curved textured trunk
  crayonLine(sc, baseX, baseY, topX, topY, height * 0.095, '#9d623b', 0.92, 0.42);
  crayonLine(sc, baseX + height * 0.02, baseY, topX + height * 0.01, topY, height * 0.04, '#d99e63', 0.65, 0.3);
  inkLine(sc, baseX - height * 0.045, baseY, topX - height * 0.032, topY, lw, inkHex);
  inkLine(sc, baseX + height * 0.045, baseY, topX + height * 0.032, topY, lw, inkHex);

  // Horizontal trunk bark rings
  for (let i = 1; i < 9; i++) {
    const t = i / 9;
    const rx = baseX + (topX - baseX) * t;
    const ry = baseY + (topY - baseY) * t;
    inkLine(sc, rx - height * 0.035, ry, rx + height * 0.035, ry, lw * 0.8, inkHex, 0.72);
  }

  // Lush drooping crayon palm fronds
  const frondAngles = [-2.85, -2.35, -1.75, -1.15, -0.55, -0.05, 0.42, 2.75];
  for (let i = 0; i < frondAngles.length; i++) {
    const a = frondAngles[i];
    const len = height * (0.38 + (i % 2) * 0.1);
    const ex = topX + Math.cos(a) * len;
    const ey = topY + Math.sin(a) * len + len * 0.22;
    const frondCol = i % 2 === 0 ? '#2f7f67' : '#4a9b6c';
    crayonLine(sc, topX, topY, ex, ey, height * 0.085, frondCol, 0.9, 0.35);
    inkLine(sc, topX, topY, ex, ey, lw * 0.85, inkHex, 0.85);
  }
}

/**
 * Draws a storybook fluffy cloud colored in warm cream/peach oil pastel with delicate ink curls.
 */
export function drawStoryCloud(
  sc: StorybookCanvas,
  cx: number,
  cy: number,
  w: number,
  h: number,
  fillHex = '#fbf5e6',
  shadeHex = '#f1cfa2',
  inkHex = INK_INDIGO
): void {
  // Warm under-puff shadow without stiff flat underline
  crayonEllipse(sc, cx - w * 0.24, cy + h * 0.14, w * 0.25, h * 0.32, shadeHex, { alpha: 0.72, baseWashAlpha: 0.55 });
  crayonEllipse(sc, cx + w * 0.22, cy + h * 0.14, w * 0.24, h * 0.3, shadeHex, { alpha: 0.72, baseWashAlpha: 0.55 });
  crayonEllipse(sc, cx, cy + h * 0.18, w * 0.32, h * 0.26, shadeHex, { alpha: 0.68, baseWashAlpha: 0.5 });
  // Luminous fluffy pastel cloud puffs
  crayonEllipse(sc, cx - w * 0.22, cy + h * 0.04, w * 0.23, h * 0.32, fillHex, { baseWashAlpha: 0.88, oiliness: 0.42 });
  crayonEllipse(sc, cx + w * 0.21, cy + h * 0.06, w * 0.22, h * 0.3, fillHex, { baseWashAlpha: 0.88, oiliness: 0.42 });
  crayonEllipse(sc, cx - w * 0.02, cy - h * 0.06, w * 0.29, h * 0.42, fillHex, { baseWashAlpha: 0.92, oiliness: 0.45 });
  // Subtle airy pencil accent along upper crest
  void inkHex;
}

/**
 * Draws a sunlit classical Greek marble column with flutes and Ionic capital.
 */
export function drawMarbleColumn(
  sc: StorybookCanvas,
  x: number,
  yTop: number,
  yBottom: number,
  w: number,
  inkHex = INK_INDIGO
): void {
  const lw = Math.max(1.4, sc.size * 0.0022);
  crayonRect(sc, x - w * 0.5, yTop, w, yBottom - yTop, '#f2e7d2', {
    angle: Math.PI * 0.5,
    baseWashAlpha: 0.86,
    accentHex: '#dfceb0',
  });
  // Shadow side
  crayonRect(sc, x + w * 0.12, yTop, w * 0.38, yBottom - yTop, '#cbb89c', {
    angle: Math.PI * 0.5,
    alpha: 0.6,
    baseWashAlpha: 0.45,
  });
  inkLine(sc, x - w * 0.5, yTop, x - w * 0.5, yBottom, lw, inkHex);
  inkLine(sc, x + w * 0.5, yTop, x + w * 0.5, yBottom, lw, inkHex);
  // Fluting lines
  for (let f = -1; f <= 1; f++) {
    inkLine(sc, x + f * w * 0.22, yTop + w * 0.4, x + f * w * 0.22, yBottom - w * 0.25, lw * 0.65, inkHex, 0.5);
  }
  // Ionic capital scrolls
  crayonRect(sc, x - w * 0.72, yTop - w * 0.34, w * 1.44, w * 0.38, '#ebd9ba', { baseWashAlpha: 0.9 });
  inkPoly(
    sc,
    [
      [x - w * 0.72, yTop - w * 0.34],
      [x + w * 0.72, yTop - w * 0.34],
      [x + w * 0.72, yTop + w * 0.04],
      [x - w * 0.72, yTop + w * 0.04],
    ],
    true,
    lw,
    inkHex
  );
  inkEllipse(sc, x - w * 0.64, yTop + w * 0.02, w * 0.22, w * 0.22, lw * 0.9, inkHex, 14);
  inkEllipse(sc, x + w * 0.64, yTop + w * 0.02, w * 0.22, w * 0.22, lw * 0.9, inkHex, 14);
}

/**
 * Draws sparkling storybook stars across night skies (like slow-light!).
 */
export function drawStarfield(
  sc: StorybookCanvas,
  yTop: number,
  yBottom: number,
  count: number,
  starHex = '#fdf5df'
): void {
  const { size, colorCtx, rand } = sc;
  colorCtx.save();
  for (let i = 0; i < count; i++) {
    const x = rand() * size;
    const y = yTop + rand() * (yBottom - yTop);
    const r = size * (0.0014 + rand() * 0.0026);
    colorCtx.fillStyle = starHex;
    colorCtx.beginPath();
    colorCtx.arc(x, y, r, 0, Math.PI * 2);
    colorCtx.fill();
    if (i % 7 === 0) {
      // Twinkling four-point storybook sparkle cross
      const arm = r * 4.2;
      colorCtx.strokeStyle = starHex;
      colorCtx.lineWidth = Math.max(1, size * 0.0014);
      colorCtx.beginPath();
      colorCtx.moveTo(x - arm, y);
      colorCtx.lineTo(x + arm, y);
      colorCtx.moveTo(x, y - arm);
      colorCtx.lineTo(x, y + arm);
      colorCtx.stroke();
    }
  }
  colorCtx.restore();
}
