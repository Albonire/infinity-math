/** Wax crayon box. Bright, chalky storybook colours that stay readable on cream paper. */
export const C = {
  paper: '#f5f0e3',
  ivory: '#fbf5e6',
  cream: '#f3e6c4',
  butter: '#f8d877',
  lemon: '#f5e15a',
  marigold: '#f2b53a',
  tangerine: '#ec8a3a',
  coral: '#ea7a62',
  peach: '#f4b48e',
  rose: '#e98c8f',
  blush: '#f2b8b5',
  red: '#d6493a',
  brick: '#b8533b',
  rust: '#a14a2c',
  clay: '#c98b5e',
  sand: '#e8c99a',
  wheat: '#e5c46e',
  ochre: '#cf9a3c',
  umber: '#7b4b2d',
  bark: '#5e3d29',
  cocoa: '#4a2f22',
  olive: '#8f9a45',
  moss: '#6f8f3e',
  leaf: '#4f9a4a',
  grass: '#7cb45a',
  lime: '#b6d26a',
  pine: '#2f6f4e',
  forest: '#245a40',
  teal: '#3e9e95',
  aqua: '#7cc8c0',
  mint: '#a9dcc6',
  mist: '#c4dde3',
  sky: '#9cc8e4',
  cerulean: '#5aa2d6',
  blue: '#3f6fbf',
  cobalt: '#2c4fa0',
  indigo: '#2b3577',
  dusk: '#6d7fc0',
  night: '#1f2a5a',
  midnight: '#151c40',
  lilac: '#b9a6d8',
  violet: '#7f62b0',
  plum: '#6b3f72',
  stone: '#b8b0a2',
  slate: '#7f8796',
  ash: '#9aa0a8',
  charcoal: '#3b3d45',
  white: '#ffffff',
  gold: '#d9a93a',
  brass: '#c79a3c',
  bronze: '#a9773c',
  copper: '#c06a3c',
  terracotta: '#c8693f',
  lapis: '#26519c',
  saffron: '#f0a02b',
  vermilion: '#e0472b',
  skin1: '#f1c7a5',
  skin2: '#dba57d',
  skin3: '#b97a52',
  skin4: '#8c5636',
  skin5: '#5e3a26',
} as const;

export type Ink = 'line' | 'blue' | 'dark' | 'sepia' | 'light' | 'white' | 'red';

/** Crayon inks for outlines and writing (no ballpoint blues: everything is wax). */
export const INK: Record<Ink, string> = {
  /** The default outline: a warm plum-graphite crayon. */
  line: '#3a2c4c',
  blue: '#2f3f8f',
  dark: '#26203a',
  sepia: '#6b3d26',
  light: '#6c80c8',
  white: '#fffaf0',
  red: '#b8362b',
};

export function hexToRgb(hex: string): [number, number, number] {
  const h = hex.replace('#', '');
  const v = parseInt(h.length === 3 ? h.split('').map((c) => c + c).join('') : h, 16);
  return [(v >> 16) & 255, (v >> 8) & 255, v & 255];
}

function toHex(r: number, g: number, b: number): string {
  const c = (v: number) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0');
  return `#${c(r)}${c(g)}${c(b)}`;
}

export function mix(a: string, b: string, t: number): string {
  const A = hexToRgb(a);
  const B = hexToRgb(b);
  return toHex(A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, A[2] + (B[2] - A[2]) * t);
}

/** Lighter (t > 0, toward ivory) or darker (t < 0, toward deep indigo) version of a colour. */
export function shade(c: string, t: number): string {
  return t >= 0 ? mix(c, '#fff8ea', t) : mix(c, '#1d1f3f', -t);
}

/**
 * The light and air of one drawing: what keeps a scene in one key, the way a
 * painter tones the sheet and keeps to one light before laying a single colour.
 */
export interface Atmos {
  /** The air: far layers fade toward it, and the next drawing is first seen through it. */
  haze: string;
  /** Direction the light comes from, in the drawing (x right, y down). */
  light: [number, number];
  /**
   * Colour grade over every crayon of the drawing: shift toward a tint keeping each
   * colour's lightness, and keep only this share of its saturation.
   */
  grade?: { tint: string; amount: number; sat: number };
}

/** Light from the upper left, the air the colour of the paper, no grade. */
export function atmosFor(paper: string, o: Partial<Atmos> = {}): Atmos {
  const [lx, ly] = o.light ?? [-0.6, -0.8];
  const l = Math.hypot(lx, ly) || 1;
  return { haze: o.haze ?? paper, light: [lx / l, ly / l], grade: o.grade };
}

/** Relative lightness of a colour (Rec. 601 weights), 0..255. */
function luma(r: number, g: number, b: number): number {
  return 0.299 * r + 0.587 * g + 0.114 * b;
}

/** A colour (0..255 per channel) through a drawing's grade. */
export function gradeRgb(c: [number, number, number], g: Atmos['grade']): [number, number, number] {
  if (!g) return c;
  const L = luma(c[0], c[1], c[2]);
  // less saturation: toward the grey of the same lightness
  let r = L + (c[0] - L) * g.sat;
  let gg = L + (c[1] - L) * g.sat;
  let b = L + (c[2] - L) * g.sat;
  // toward the tint, at the colour's own lightness
  const T = hexToRgb(g.tint);
  const k = L / Math.max(1, luma(T[0], T[1], T[2]));
  r += (T[0] * k - r) * g.amount;
  gg += (T[1] * k - gg) * g.amount;
  b += (T[2] * k - b) * g.amount;
  const cl = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
  return [cl(r), cl(gg), cl(b)];
}

export function gradeHex(hex: string, g: Atmos['grade']): string {
  if (!g) return hex;
  const [r, gg, b] = gradeRgb(hexToRgb(hex), g);
  return toHex(r, gg, b);
}
