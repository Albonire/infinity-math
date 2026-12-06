/**
 * Builds src/engine/stroke/glyphs.json: the outlines of every character the drawings
 * may letter, flattened and triangulated, so the stroke engine can draw text as
 * shapes that stay sharp at any depth. Run after changing the character set:
 *
 *   node tools/glyphs.mjs
 *
 * Fonts (all SIL Open Font License): Caveat (600 and 700) and Patrick Hand for the
 * hand lettering, Gentium Book Plus for Greek and for symbols the others lack.
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import opentype from 'opentype.js';
import earcut from 'earcut';
import polygonClipping from 'polygon-clipping';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');
const nm = (p) => path.join(root, 'node_modules', p);

const SOURCES = {
  caveat: ['caveat-latin-600-normal', 'caveat-latin-ext-600-normal'].map((f) => nm(`@fontsource/caveat/files/${f}.woff`)),
  caveatBold: ['caveat-latin-700-normal', 'caveat-latin-ext-700-normal'].map((f) => nm(`@fontsource/caveat/files/${f}.woff`)),
  patrick: ['patrick-hand-latin-400-normal', 'patrick-hand-latin-ext-400-normal'].map((f) => nm(`@fontsource/patrick-hand/files/${f}.woff`)),
  gentium: ['latin', 'latin-ext', 'greek', 'greek-ext'].map((s) => nm(`@fontsource/gentium-book-plus/files/gentium-book-plus-${s}-400-normal.woff`)),
};

// every character a drawing may letter
const CHARS = [
  ...Array.from({ length: 95 }, (_, i) => String.fromCharCode(32 + i)),
  ...'áéíóúüñÁÉÍÓÚÜÑ¿¡ çÇàèìòùâêîôûäëïöÄÖßāēīōūĀĒĪŌŪ',
  ...'·×÷−→←↑↓≈≠≤≥±∞πσΣ∫√∂′″…–°²³¹⁰⁴⁵⁶⁷⁸⁹₀₁₂₃₄₅₆₇₈₉',
  ...'αβγδεζηθικλμνξοπρςστυφχψωΑΒΓΔΕΖΗΘΙΚΛΜΝΞΟΠΡΣΤΥΦΧΨΩ',
  ...'ἀἁἂἃἄἅἐἑἔἕἠἡἤἥἰἱἴἵὀὁὄὅὐὑὔὕὠὡὤὥὰάὲέὴήὶίὸόὺύὼώᾶῆῖῦῶἘἙἈἉὈὉἨἩἸἹὙὨὩῥῤ',
].filter((c, i, a) => a.indexOf(c) === i);

function load(files) {
  return files.filter((f) => fs.existsSync(f)).map((f) => {
    const buf = fs.readFileSync(f);
    return opentype.parse(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength));
  });
}

/** Contours of a glyph as closed polylines, in ems, y down. */
function contours(font, glyph) {
  const upm = font.unitsPerEm;
  const out = [];
  let cur = null;
  let last = [0, 0];
  const push = (x, y) => cur.push([x / upm, -y / upm]);
  for (const c of glyph.path.commands) {
    if (c.type === 'M') {
      if (cur && cur.length > 2) out.push(cur);
      cur = [];
      push(c.x, c.y);
      last = [c.x, c.y];
    } else if (c.type === 'L') {
      push(c.x, c.y);
      last = [c.x, c.y];
    } else if (c.type === 'Q') {
      for (let k = 1; k <= 3; k++) {
        const t = k / 3;
        const u = 1 - t;
        push(u * u * last[0] + 2 * u * t * c.x1 + t * t * c.x, u * u * last[1] + 2 * u * t * c.y1 + t * t * c.y);
      }
      last = [c.x, c.y];
    } else if (c.type === 'C') {
      for (let k = 1; k <= 4; k++) {
        const t = k / 4;
        const u = 1 - t;
        push(
          u * u * u * last[0] + 3 * u * u * t * c.x1 + 3 * u * t * t * c.x2 + t * t * t * c.x,
          u * u * u * last[1] + 3 * u * u * t * c.y1 + 3 * u * t * t * c.y2 + t * t * t * c.y
        );
      }
      last = [c.x, c.y];
    } else if (c.type === 'Z') {
      if (cur && cur.length > 2) out.push(cur);
      cur = null;
    }
  }
  if (cur && cur.length > 2) out.push(cur);
  return out;
}

const area = (c) => c.reduce((s, p, i) => {
  const q = c[(i + 1) % c.length];
  return s + p[0] * q[1] - q[0] * p[1];
}, 0) / 2;

/** Ramer-Douglas-Peucker simplification of a closed contour, tolerance in ems. */
function simplify(c, eps) {
  if (c.length < 8) return c;
  const keep = new Uint8Array(c.length);
  // a closed contour starts and ends at the same place: split it at its far side
  let m = 0;
  let md = -1;
  for (let i = 1; i < c.length; i++) {
    const d = Math.hypot(c[i][0] - c[0][0], c[i][1] - c[0][1]);
    if (d > md) {
      md = d;
      m = i;
    }
  }
  keep[0] = keep[m] = keep[c.length - 1] = 1;
  const stack = [[0, m], [m, c.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop();
    const [ax, ay] = c[a];
    const [bx, by] = c[b];
    const dx = bx - ax;
    const dy = by - ay;
    const L = Math.hypot(dx, dy) || 1e-9;
    let best = -1;
    let far = 0;
    for (let i = a + 1; i < b; i++) {
      const d = Math.abs((c[i][0] - ax) * dy - (c[i][1] - ay) * dx) / L;
      if (d > far) {
        far = d;
        best = i;
      }
    }
    if (far > eps && best > 0) {
      keep[best] = 1;
      stack.push([a, best], [best, b]);
    }
  }
  return c.filter((_, i) => keep[i]);
}

/**
 * Triangulates a glyph. Fonts fill by winding: contours turning the same way as the
 * largest one add ink (they may overlap, as in × or μ), the others cut holes.
 */
function triangulate(raw) {
  const cs = raw.map((c) => simplify(c, 0.0035)).filter((c) => c.length > 2 && Math.abs(area(c)) > 1e-7);
  const verts = [];
  const tris = [];
  if (!cs.length) return { verts, tris };
  const big = cs.reduce((a, c) => (Math.abs(area(c)) > Math.abs(area(a)) ? c : a));
  const sign = Math.sign(area(big));
  const ring = (c) => {
    const r = c.map((p) => [p[0], p[1]]);
    r.push([c[0][0], c[0][1]]);
    return [r];
  };
  const ink = cs.filter((c) => Math.sign(area(c)) === sign).map(ring);
  const cut = cs.filter((c) => Math.sign(area(c)) !== sign).map(ring);
  let shape = polygonClipping.union(...ink);
  if (cut.length) shape = polygonClipping.difference(shape, ...cut);
  for (const poly of shape) {
    const flat = [];
    const holeIdx = [];
    poly.forEach((r, ri) => {
      if (ri > 0) holeIdx.push(flat.length / 2);
      for (const p of r.slice(0, -1)) flat.push(p[0], p[1]);
    });
    const base = verts.length / 2;
    for (const k of earcut(flat, holeIdx.length ? holeIdx : undefined)) tris.push(base + k);
    for (const v of flat) verts.push(Math.round(v * 500));
  }
  return { verts, tris };
}

/** Characters the hand-lettering fonts cover; everything else comes from Gentium. */
const LATIN = new Set(CHARS.filter((c) => c.charCodeAt(0) < 0x0370 && !'·×÷−±'.includes(c)));
// coordinates are stored as integers in 1/500 em
const out = { unit: 500, fonts: {} };
const missing = [];
for (const [name, files] of Object.entries(SOURCES)) {
  const fonts = load(files);
  if (!fonts.length) throw new Error(`no font files for ${name}`);
  const glyphs = {};
  for (const ch of CHARS) {
    if (name === 'gentium' && LATIN.has(ch)) continue;
    if (name !== 'gentium' && !LATIN.has(ch)) continue;
    const font = fonts.find((f) => f.charToGlyphIndex(ch) > 0);
    if (!font) continue;
    const g = font.charToGlyph(ch);
    const adv = Math.round(((g.advanceWidth ?? 0) / font.unitsPerEm) * 500);
    glyphs[ch] = { adv, ...(ch === ' ' ? { verts: [], tris: [] } : triangulate(contours(font, g))) };
  }
  const f0 = fonts[0];
  out.fonts[name] = { ascender: f0.ascender / f0.unitsPerEm, descender: f0.descender / f0.unitsPerEm, glyphs };
}
for (const ch of CHARS) if (!Object.values(out.fonts).some((f) => f.glyphs[ch])) missing.push(ch);
// lettering fonts fall back to Gentium for the few Latin marks they lack
for (const ch of LATIN) if (!out.fonts.caveat.glyphs[ch] && out.fonts.gentium) missing.push(`(${ch} not in Caveat)`);
fs.writeFileSync(path.join(root, 'src/engine/stroke/glyphs.json'), JSON.stringify(out));
console.log('glyphs written', Object.fromEntries(Object.entries(out.fonts).map(([k, f]) => [k, Object.keys(f.glyphs).length])), 'missing:', missing.join(''));
