/**
 * WebGL2 compositor. Layers arrive as bitmaps already drawn in crayon; here they
 * are placed, cut by the portal (a stencil), and brought to life: the line boil of
 * hand-drawn animation, plants swaying, flames flickering, and drawings that draw
 * themselves in (or rub themselves out) following the order their marks were made.
 */
import type { Pt } from '../engine/geom';
import type { Box } from '../engine/painter';
import type { Affine } from './camera';
import { TOOTH, toothField } from './stroke/renderer';

const NOISE = `
float h21(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}
float n2(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float a = h21(i);
  float b = h21(i + vec2(1.0, 0.0));
  float c = h21(i + vec2(0.0, 1.0));
  float d = h21(i + vec2(1.0, 1.0));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y) * 2.0 - 1.0;
}
`;

const LAYER_VS = `#version 300 es
precision highp float;
layout(location=0) in vec2 a_uv;
uniform vec4 uQuad;
uniform vec3 uAff;
uniform vec2 uScreen;
uniform vec4 uAnim;
uniform vec2 uMove;
out vec2 v_p;
void main() {
  vec2 p = mix(uQuad.xy, uQuad.zw, a_uv);
  v_p = p;
  float c = cos(uAnim.z);
  float s = sin(uAnim.z);
  vec2 d = p - uAnim.xy;
  vec2 q = vec2(c * d.x - s * d.y, s * d.x + c * d.y) + uAnim.xy + uMove;
  vec2 sp = uAff.x * q + uAff.yz;
  gl_Position = vec4(sp.x / uScreen.x * 2.0 - 1.0, 1.0 - sp.y / uScreen.y * 2.0, 0.0, 1.0);
}
`;

const LAYER_FS = `#version 300 es
precision highp float;
in vec2 v_p;
uniform sampler2D uTex;
uniform vec4 uCrop;
uniform sampler2D uAux;
uniform vec4 uAuxCrop;
uniform float uHasAux;
uniform float uReveal;
uniform float uFade;
uniform float uTime;
uniform float uBoilK;
uniform float uBoil;
uniform float uUnitsPerPx;
uniform float uWind;
uniform float uFlick;
uniform float uClamp;
uniform vec3 uLightDir;
out vec4 frag;
${NOISE}
vec2 auxUV(vec2 p) { return (p - uAuxCrop.xy) / (uAuxCrop.zw - uAuxCrop.xy); }

// Fast analytic zoom-invariant woven linen / cotton-paper height & gradient
vec3 canvasWeaveGrad(vec2 sc) {
  float x = sc.x * 1.45;
  float y = sc.y * 1.45;
  float sx = sin(x);
  float sy = sin(y);
  float h = 0.5 + 0.25 * sx + 0.25 * sy;
  return vec3(h, 0.36 * cos(x), 0.36 * cos(y));
}

float pigmentHeight(vec4 s) {
  if (s.a < 0.02) return 0.0;
  vec3 un = s.rgb / max(0.02, s.a);
  float luma = dot(un, vec3(0.299, 0.587, 0.114));
  float chroma = max(un.r, max(un.g, un.b)) - min(un.r, min(un.g, un.b));
  return s.a * (0.45 + chroma * 0.42 + (1.0 - abs(luma - 0.55)) * 0.18);
}

void main() {
  if (uReveal <= 0.0) discard;
  vec2 p = v_p;
  vec4 ax = uHasAux > 0.5 ? texture(uAux, auxUV(p)) : vec4(0.0);
  // line boil: the lines breathe slowly, never quite still, never jumping
  vec2 fc = gl_FragCoord.xy / 26.0;
  vec2 bo = vec2(n2(fc + uBoilK * 7.13), n2(fc + vec2(19.7, 3.1) + uBoilK * 5.77)) * uBoil * uUnitsPerPx;
  // wind on whatever the scene marked as swaying
  // same breeze as the stroke shader, at three quarters of the old pace
  float w = ax.g * uWind;
  float wt = uTime * 0.75;
  vec2 wd = w * 5.0 * vec2(
    sin(wt * 0.55 + p.x * 0.006 + p.y * 0.003) + 0.45 * sin(wt * 1.27 + p.x * 0.013 - p.y * 0.004) + 0.25 * n2(p * 0.004 + wt * 0.21),
    0.3 * sin(wt * 0.8 + p.x * 0.01) + 0.15 * n2(p * 0.005 - wt * 0.17));
  vec2 q = p - bo - wd;
  vec2 uv = (q - uCrop.xy) / (uCrop.zw - uCrop.xy);
  if (uClamp < 0.5 && (uv.x < 0.0 || uv.y < 0.0 || uv.x > 1.0 || uv.y > 1.0)) discard;
  vec4 c = texture(uTex, uv);
  if (c.a < 0.004) discard;

  float a = uFade;
  if (uReveal < 0.999) {
    if (uHasAux > 0.5) {
      float birth = texture(uAux, auxUV(q)).r + n2(q * 0.05) * 0.018 + n2(q * 0.21) * 0.008;
      a *= 1.0 - smoothstep(uReveal - 0.02, uReveal + 0.004, birth);
    } else {
      a *= uReveal;
    }
  }

  // Tactile cold-press cotton paper tooth & oil/crayon pigment thickness relief
  vec2 span = max(vec2(1.0), uCrop.zw - uCrop.xy);
  vec2 stepUv = vec2(uUnitsPerPx * 1.35) / span;
  float h0 = pigmentHeight(c);
  float hR = pigmentHeight(texture(uTex, clamp(uv + vec2(stepUv.x, 0.0), 0.0, 1.0)));
  float hD = pigmentHeight(texture(uTex, clamp(uv + vec2(0.0, stepUv.y), 0.0, 1.0)));

  // Zoom-invariant cold-press paper dimples + fine linen weave across octaves
  float lod = log2(max(0.25, uUnitsPerPx));
  float oct = floor(lod);
  float freqA = 0.95 / pow(2.0, oct);
  float fracLod = smoothstep(0.2, 0.8, fract(lod));
  vec3 wg = mix(canvasWeaveGrad(q * freqA), canvasWeaveGrad(q * (freqA * 0.5)), fracLod);
  float tooth = mix(n2(q * (freqA * 1.9)), n2(q * (freqA * 0.95)), fracLod);
  float toothDx = n2((q + vec2(1.0 / max(0.05, freqA * 1.9), 0.0)) * (freqA * 1.9)) - tooth;
  float toothDy = n2((q + vec2(0.0, 1.0 / max(0.05, freqA * 1.9))) * (freqA * 1.9)) - tooth;

  float dHx = (h0 - hR) * 1.78 - wg.y * 0.28 - toothDx * 0.24;
  float dHy = (h0 - hD) * 1.78 - wg.z * 0.28 - toothDy * 0.24;
  vec3 N = normalize(vec3(dHx, dHy, 1.0));
  vec3 L = normalize(uLightDir);
  vec3 H = normalize(L + vec3(0.0, 0.0, 1.0));

  float diffuse = clamp((dot(N, L) + 0.82) / 1.82, 0.0, 1.0);
  float paperGrain = mix(0.95, 1.05, wg.x * 0.55 + (tooth * 0.5 + 0.5) * 0.45);
  float shadeFactor = (0.75 + 0.30 * diffuse) * paperGrain;
  float waxSheen = pow(max(dot(N, H), 0.0), 22.0) * smoothstep(0.3, 0.82, h0) * 0.105;

  // Preserve premultiplied alpha cleanly while applying crayon relief & warm wax sheen
  c.rgb = c.rgb * shadeFactor + vec3(1.0, 0.965, 0.89) * (waxSheen * c.a);

  float g = ax.b;
  if (g > 0.0) c.rgb *= 1.0 + g * uFlick * (0.75 + 0.25 * n2(p * 0.03 + uTime * 1.6));
  frag = c * a;
}
`;

const SPRITE_VS = `#version 300 es
precision highp float;
layout(location=0) in vec2 a_uv;
/** The rectangle both poses fit in, in scene units. */
uniform vec4 uBounds;
uniform vec3 uAff;
uniform vec2 uScreen;
uniform vec4 uAnim;
uniform vec2 uMove;
/** Floor point, height of the character, breath (a share of the height). */
uniform vec4 uIdle;
/** Weight shift: a shear that grows from the feet. */
uniform float uLean;
out vec2 v_p;
void main() {
  vec2 p = mix(uBounds.xy, uBounds.zw, a_uv);
  v_p = p;
  float h = clamp((uIdle.y - p.y) / max(1.0, uIdle.z), 0.0, 1.4);
  vec2 q = p;
  // breathing: the body above the hips stretches a little with the feet held, the head rides on it
  q.y = uIdle.y - (uIdle.y - p.y) * (1.0 + uIdle.w * smoothstep(0.18, 0.78, h));
  // and the chest fills out a touch
  float chest = uIdle.w * 0.5 * exp(-pow((h - 0.6) / 0.17, 2.0));
  q.x = uIdle.x + (p.x - uIdle.x) * (1.0 + chest);
  q.x += uLean * (uIdle.y - p.y) * smoothstep(0.0, 1.0, h);
  float c = cos(uAnim.z);
  float s = sin(uAnim.z);
  vec2 d = q - uAnim.xy;
  vec2 r = vec2(c * d.x - s * d.y, s * d.x + c * d.y) + uAnim.xy + uMove;
  vec2 sp = uAff.x * r + uAff.yz;
  gl_Position = vec4(sp.x / uScreen.x * 2.0 - 1.0, 1.0 - sp.y / uScreen.y * 2.0, 0.0, 1.0);
}
`;

/**
 * An illustrated character, made to sit in the crayon drawing: edges and ink lines
 * kept crisp however much the picture is enlarged, the paper's tooth showing through
 * the lighter wax, the drawing's own colour grade, air and light. A change of pose is
 * redrawn in crayon strokes: the new pose comes in stroke by stroke over the old.
 */
const SPRITE_FS = `#version 300 es
precision highp float;
in vec2 v_p;
uniform sampler2D uTex;
uniform sampler2D uTooth;
uniform vec4 uQuadA;
uniform vec4 uUvA;
uniform vec4 uQuadB;
uniform vec4 uUvB;
uniform float uMix;
uniform float uReveal;
uniform float uFade;
uniform float uSoft;
uniform float uSharp;
uniform float uSeed;
uniform float uBoilK;
uniform float uBoil;
uniform float uUnitsPerPx;
uniform float uGrainPx;
uniform vec4 uHaze;
uniform vec3 uLightDir;
/** Colour grade of the drawing: tint, amount; and saturation. */
uniform vec4 uGrade;
uniform float uSat;
uniform vec3 uPaper;
out vec4 frag;
${NOISE}

vec4 pose(vec4 quad, vec4 uvr, vec2 p) {
  vec2 t = (p - quad.xy) / max(vec2(1e-3), quad.zw - quad.xy);
  if (t.x < 0.0 || t.y < 0.0 || t.x > 1.0 || t.y > 1.0) return vec4(0.0);
  vec2 uv = mix(uvr.xy, uvr.zw, t);
  float bias = uSoft * 3.5;
  vec4 c = texture(uTex, uv, bias);
  if (uSharp > 0.001) {
    // an enlarged picture goes soft: give back some of its bite
    vec2 ts = 1.0 / vec2(textureSize(uTex, 0));
    vec4 bl = 0.25 * (texture(uTex, uv + vec2(ts.x, 0.0), bias) + texture(uTex, uv - vec2(ts.x, 0.0), bias) +
                      texture(uTex, uv + vec2(0.0, ts.y), bias) + texture(uTex, uv - vec2(0.0, ts.y), bias));
    c = clamp(c + (c - bl) * uSharp, 0.0, 1.0);
    c.rgb = min(c.rgb, vec3(c.a));
  }
  return c;
}

/** Long crayon strokes laid at a slant, about w units wide: 0..1. */
float strokes(vec2 p, float seed, float w) {
  float a = 0.55 + seed * 0.8;
  float c = cos(a);
  float s = sin(a);
  vec2 r = vec2(c * p.x - s * p.y, s * p.x + c * p.y);
  float n = 0.62 * n2(vec2(r.x / 64.0, r.y / w) + seed * 13.1) + 0.38 * n2(vec2(r.x / 21.0, r.y / (w * 0.48)) + seed * 7.7);
  return 0.5 + 0.5 * n;
}

float toothAt(vec2 p) {
  float lod = log2(max(1e-6, uUnitsPerPx * uGrainPx));
  float o = floor(lod);
  float fr = smoothstep(0.0, 1.0, lod - o);
  float s0 = exp2(o) * 512.0;
  float a = texture(uTooth, p / s0 + vec2(0.31, 0.77)).r;
  float b = texture(uTooth, p / (s0 * 2.0) + vec2(0.68, 0.14)).r;
  return mix(a, b, fr);
}

void main() {
  if (uFade <= 0.004) discard;
  // the lines boil like the rest of the drawing, held poses in turn, in the character's own units
  vec2 pb = v_p + vec2(n2(v_p * 0.045 + uBoilK * 7.13), n2(v_p * 0.045 + vec2(19.7, 3.1) + uBoilK * 5.77)) * (uBoil * 0.6 * uUnitsPerPx);
  vec4 c = pose(uQuadA, uUvA, pb);
  if (uMix > 0.001) {
    vec4 cb = pose(uQuadB, uUvB, pb);
    // the new pose is drawn over the old one in broad hatching, from the head down,
    // with a little plain dissolve so no frame of it looks torn
    float hy = clamp((v_p.y - uQuadB.y) / max(1.0, uQuadB.w - uQuadB.y), 0.0, 1.0);
    float v = 0.55 * strokes(v_p, uSeed, 12.0) + 0.45 * hy;
    float m = uMix * 1.24 - 0.12;
    float k = smoothstep(v - 0.1, v + 0.04, m);
    k = mix(k, smoothstep(0.0, 1.0, uMix), 0.3);
    c = mix(c, cb, k);
  }
  if (uReveal < 0.999) {
    float v = strokes(v_p, uSeed + 0.37, 5.0);
    c *= smoothstep(v - 0.05, v + 0.015, uReveal * 1.12 - 0.06);
  }
  if (c.a < 0.004) discard;

  // the edge of the figure stays sharp at any size, and a little ragged, like wax
  float a = c.a;
  float th = 0.5 + 0.09 * n2(v_p * 0.42 + uSeed * 31.0);
  float fw = max(fwidth(a), 0.03);
  float a2 = smoothstep(th - fw, th + fw, a);
  vec3 un = c.rgb / max(a, 1e-3);

  // ink lines: dark strokes are kept dark and clean, not smeared grey
  float lum = dot(un, vec3(0.299, 0.587, 0.114));
  float fl = max(fwidth(lum), 0.02);
  float ink = 1.0 - smoothstep(0.26 - fl, 0.34 + fl, lum);
  un = mix(un, un * 0.82, ink * 0.5);

  // wax on paper: the tooth catches the lighter colour and lets the paper through
  float tt = toothAt(v_p);
  float light = smoothstep(0.42, 0.92, lum);
  un = mix(un, uPaper, (1.0 - smoothstep(0.2, 0.62, tt)) * 0.28 * light);
  un *= mix(0.955, 1.04, tt);

  // the drawing's grade, as every crayon of it has
  float L = dot(un, vec3(0.299, 0.587, 0.114));
  un = L + (un - L) * uSat;
  float LT = max(1e-3, dot(uGrade.rgb, vec3(0.299, 0.587, 0.114)));
  un += (uGrade.rgb * (L / LT) - un) * uGrade.a;

  // its light, from the side the drawing is lit from
  vec2 mid = 0.5 * (uQuadA.xy + uQuadA.zw);
  vec2 rel = (v_p - mid) / max(1.0, 0.5 * length(uQuadA.zw - uQuadA.xy));
  float lg = clamp(0.5 - 0.45 * dot(rel, normalize(uLightDir.xy + vec2(1e-4))), 0.0, 1.0);
  un *= mix(0.95, 1.035, lg);
  if (uHaze.a > 0.001) {
    float l2 = dot(un, vec3(0.299, 0.587, 0.114));
    un = mix(un, vec3(l2), uHaze.a * 0.45);
    un = mix(un, uHaze.rgb, uHaze.a);
  }
  un = clamp(un, 0.0, 1.0);
  frag = vec4(un * a2, a2) * uFade;
}
`;

const FLAT_VS = `#version 300 es
precision highp float;
layout(location=0) in vec2 a_p;
layout(location=1) in float a_t;
uniform vec3 uAff;
uniform vec2 uScreen;
out vec2 v_p;
out float v_t;
void main() {
  v_p = a_p;
  v_t = a_t;
  vec2 sp = uAff.x * a_p + uAff.yz;
  gl_Position = vec4(sp.x / uScreen.x * 2.0 - 1.0, 1.0 - sp.y / uScreen.y * 2.0, 0.0, 1.0);
}
`;

const FLAT_FS = `#version 300 es
precision highp float;
uniform vec4 uColor;
in vec2 v_p;
in float v_t;
out vec4 frag;
float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float vn(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(h(i), h(i + vec2(1.0, 0.0)), u.x), mix(h(i + vec2(0.0, 1.0)), h(i + vec2(1.0)), u.x), u.y);
}
void main() {
  // the rim of a portal is torn, not cut: it ends somewhere in a ragged band
  if (v_t > 0.0) {
    float n = 0.62 * vn(v_p / 11.0) + 0.38 * vn(v_p / 3.3 + 17.0);
    if (v_t > 0.08 + 0.72 * n) discard;
  }
  frag = uColor;
}
`;

const FILM_VS = `#version 300 es
precision highp float;
out vec2 v_uv;
void main() {
  // one triangle that covers the screen
  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  v_uv = p;
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}
`;

/**
 * 35mm animated-feature film finish (inspired by last-lantern):
 * subtle warm golden halation on bright highlights/lamps, gentle print shoulder
 * with warm-cool color harmony, soft lens vignette, and two-scale angled PCG
 * value-noise film grain (never grid-aligned) running on 24fps frames.
 */
const FILM_FS = `#version 300 es
precision highp float;
in vec2 v_uv;
uniform sampler2D uScene;
uniform vec2 uSize;
uniform float uFrame;
uniform float uGrain;
uniform float uPx;
out vec4 frag;
uint pcg(uint v) {
  uint s = v * 747796405u + 2891336453u;
  uint w = ((s >> ((s >> 28u) + 4u)) ^ s) * 277803737u;
  return (w >> 22u) ^ w;
}
float rnd(ivec2 i, uint f) {
  return float(pcg(uint(i.x) ^ pcg(uint(i.y) ^ pcg(f))) >> 8u) * (1.0 / 16777216.0);
}
float vnoise(vec2 p, uint f) {
  ivec2 i = ivec2(floor(p));
  vec2 u = fract(p);
  u = u * u * (3.0 - 2.0 * u);
  return mix(
    mix(rnd(i, f), rnd(i + ivec2(1, 0), f), u.x),
    mix(rnd(i + ivec2(0, 1), f), rnd(i + ivec2(1, 1), f), u.x),
    u.y
  );
}
void main() {
  vec3 c = texture(uScene, v_uv).rgb;
  const vec3 LUM = vec3(0.299, 0.587, 0.114);
  // Subtle optical print softness (keeps ink lines crisp)
  vec2 px = uPx / uSize;
  vec3 soft = (
    texture(uScene, v_uv + px * vec2(0.75, 0.75)).rgb +
    texture(uScene, v_uv + px * vec2(-0.75, 0.75)).rgb +
    texture(uScene, v_uv + px * vec2(0.75, -0.75)).rgb +
    texture(uScene, v_uv + px * vec2(-0.75, -0.75)).rgb
  ) * 0.25;
  c = mix(c, soft, 0.08);

  // Dual-ring warm amber-gold halation: bright lamps, sun, and paper spill softly onto adjacent lines
  vec2 r = uPx * 3.8 / uSize;
  vec3 ring = vec3(0.0);
  vec3 bright = vec3(0.0);
  for (int i = 0; i < 8; i++) {
    float a = float(i) * 0.785398 + 0.39;
    vec2 d = vec2(cos(a), sin(a));
    vec3 s1 = texture(uScene, v_uv + d * r).rgb;
    vec3 s2 = texture(uScene, v_uv + d * r * 2.5).rgb;
    ring += s1 + s2;
    float b1 = smoothstep(0.68, 1.0, dot(s1, LUM));
    float b2 = smoothstep(0.68, 1.0, dot(s2, LUM));
    bright += s1 * b1 + s2 * b2;
  }
  ring /= 16.0;
  bright /= 16.0;
  float spill = max(0.0, dot(ring, LUM) - dot(c, LUM));
  c += vec3(1.0, 0.64, 0.36) * spill * 0.21;
  c += bright * vec3(1.0, 0.72, 0.42) * 0.12;

  // 35mm print tone response: gentle shoulder, rich chroma, warm-light / cool-shadow harmony
  float l = dot(c, LUM);
  c = mix(vec3(l), c, 1.055);
  c = c * 1.05 / (1.0 + 0.05 * c);
  c = c * 0.985 + vec3(0.014, 0.013, 0.015);
  // Subtle warm lift in highlights, velvety cool undertone in deepest darks
  vec3 grade = mix(vec3(0.97, 0.98, 1.03), vec3(1.02, 1.005, 0.975), smoothstep(0.18, 0.78, l));
  c *= grade;

  // Warm archival projector vignette
  vec2 q = (v_uv - 0.5) * vec2(uSize.x / uSize.y, 1.0);
  float v = smoothstep(0.44, 1.12, length(q) / max(1.0, uSize.x / uSize.y) * 1.24);
  c *= mix(vec3(1.0), vec3(0.86, 0.80, 0.74), v);

  // Static cold-press cotton-paper cellulose fibers (gives bare paper and skies tactile tooth)
  vec2 pp = gl_FragCoord.xy / max(1.0, uPx);
  float fiberA = vnoise(mat2(0.96, 0.28, -0.28, 0.96) * pp * vec2(0.08, 0.48), 11u);
  float fiberB = vnoise(mat2(0.32, -0.95, 0.95, 0.32) * pp * vec2(0.09, 0.52), 29u);
  float dimple = vnoise(pp * 0.24, 53u);
  float paperTooth = (fiberA * 0.36 + fiberB * 0.36 + dimple * 0.28) - 0.5;
  float paperWeight = smoothstep(0.18, 0.88, l);
  c += vec3(1.0, 0.94, 0.82) * paperTooth * (0.028 * paperWeight);

  // Two-scale angled PCG 35mm film grain (never grid-aligned), strongest in midtones
  if (uGrain > 0.0001) {
    uint fi = uint(uFrame);
    vec2 gp = gl_FragCoord.xy / max(1.0, uPx);
    float g = vnoise(mat2(0.891, 0.454, -0.454, 0.891) * gp / 1.85, fi)
            + vnoise(mat2(0.530, -0.848, 0.848, 0.530) * gp / 1.22, fi + 977u) - 1.0;
    c += g * (uGrain * 1.15) * (0.38 + 0.72 * (1.0 - abs(l * 2.0 - 1.0)));
  }
  frag = vec4(clamp(c, 0.0, 1.0), 1.0);
}
`;

/** How the frame is finished on its way to the screen. */
export interface Film {
  /** Frame number of the grain (24 a second). */
  frame: number;
  /** Grain strength, 0 for none. */
  grain: number;
  /** Device pixels per CSS pixel. */
  px: number;
}

export interface GLTex {
  tex: WebGLTexture;
  crop: Box;
  bytes: number;
}

export interface Shape {
  vao: WebGLVertexArrayObject;
  buf: WebGLBuffer;
  count: number;
}

export interface LayerDraw {
  tex: GLTex;
  aux: GLTex | null;
  aff: Affine;
  /** Rotation about a pivot and a translation, in layer units. */
  pivot: Pt;
  angle: number;
  move: Pt;
  reveal: number;
  fade: number;
  wind: number;
  flick: number;
  /**
   * Area to cover, in layer units, when it is larger than the texture: the edge
   * pixels are stretched out to it (a drawing seen through a portal wider than it).
   */
  extend?: Box;
}

export interface SpriteDraw {
  tex: GLTex;
  /** The pose shown, and the pose being redrawn over it: where each lands, and its part of the atlas. */
  quadA: Box;
  uvA: [number, number, number, number];
  quadB: Box;
  uvB: [number, number, number, number];
  /** How far the change from pose a to pose b has been redrawn (0..1). */
  mix: number;
  /** How much of the character has been drawn in (0..1). */
  reveal: number;
  aff: Affine;
  pivot: Pt;
  angle: number;
  move: Pt;
  /** Floor point and height in scene units, breath (share of the height) and lean (shear). */
  foot: Pt;
  height: number;
  breath: number;
  lean: number;
  fade: number;
  /** Device pixels per atlas pixel: how much the picture is enlarged. */
  enlarge: number;
  haze?: [number, number, number, number];
  soft?: number;
  /** The drawing's grade: tint (0..1), amount and saturation. */
  grade?: { tint: [number, number, number]; amount: number; sat: number } | null;
  paper: [number, number, number];
  seed: number;
}

export function compile(gl: WebGL2RenderingContext, vs: string, fs: string): WebGLProgram {
  const make = (type: number, src: string) => {
    const s = gl.createShader(type)!;
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) ?? 'shader');
    return s;
  };
  const p = gl.createProgram()!;
  gl.attachShader(p, make(gl.VERTEX_SHADER, vs));
  gl.attachShader(p, make(gl.FRAGMENT_SHADER, fs));
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) ?? 'link');
  return p;
}

export function uniforms(gl: WebGL2RenderingContext, p: WebGLProgram, names: string[]): Record<string, WebGLUniformLocation | null> {
  const out: Record<string, WebGLUniformLocation | null> = {};
  for (const n of names) out[n] = gl.getUniformLocation(p, n);
  return out;
}

/**
 * Moves each corner of a polygon along its outward normal by d (inward when d < 0),
 * with the mitre held to twice d so sharp corners do not shoot out.
 */
export function offsetPoly(poly: Pt[], d: number): Pt[] {
  const n = poly.length;
  let area = 0;
  for (let i = 0; i < n; i++) {
    const [x0, y0] = poly[i];
    const [x1, y1] = poly[(i + 1) % n];
    area += x0 * y1 - x1 * y0;
  }
  const sgn = area >= 0 ? 1 : -1;
  const norm = (a: Pt, b: Pt): Pt => {
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const l = Math.hypot(dx, dy) || 1;
    return [(sgn * dy) / l, (-sgn * dx) / l];
  };
  return poly.map((p, i) => {
    const n0 = norm(poly[(i - 1 + n) % n], p);
    const n1 = norm(p, poly[(i + 1) % n]);
    let mx = n0[0] + n1[0];
    let my = n0[1] + n1[1];
    const ml = Math.hypot(mx, my);
    if (ml < 1e-6) {
      mx = n1[0];
      my = n1[1];
    } else {
      mx /= ml;
      my /= ml;
    }
    const k = Math.min(2, 1 / Math.max(0.5, mx * n1[0] + my * n1[1]));
    return [p[0] + mx * d * k, p[1] + my * d * k];
  });
}

/**
 * A portal as triangles with a ragged rim: the polygon pulled in a little, solid,
 * then a band out past the drawn outline in which the fragment shader tears the
 * edge. Each vertex is x, y, t (0 inside, 0..1 across the band).
 */
export function raggedShape(poly: Pt[]): Float32Array {
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  for (const [x, y] of poly) {
    x0 = Math.min(x0, x);
    y0 = Math.min(y0, y);
    x1 = Math.max(x1, x);
    y1 = Math.max(y1, y);
  }
  const b = Math.min(7, 0.06 * Math.min(x1 - x0, y1 - y0));
  if (!(b > 0.5)) {
    const tris = triangulate(poly);
    const out = new Float32Array((tris.length / 2) * 3);
    for (let i = 0; i < tris.length / 2; i++) out.set([tris[2 * i], tris[2 * i + 1], 0], 3 * i);
    return out;
  }
  const inner = offsetPoly(poly, -0.35 * b);
  const outer = offsetPoly(poly, b);
  let tris = triangulate(inner);
  // a tight concave corner can fold the pulled-in outline: then fill the drawn one
  // (the stencil never counts a pixel twice, so the overlap with the band is harmless)
  if (Math.abs(trisArea(tris) - Math.abs(polyArea(inner))) > 0.02 * Math.abs(polyArea(inner))) tris = triangulate(poly);
  const n = poly.length;
  const out = new Float32Array((tris.length / 2) * 3 + n * 18);
  let o = 0;
  const put = (p: Pt, t: number) => {
    out[o++] = p[0];
    out[o++] = p[1];
    out[o++] = t;
  };
  for (let i = 0; i < tris.length; i += 2) put([tris[i], tris[i + 1]], 0);
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    put(inner[i], 0);
    put(outer[i], 1);
    put(outer[j], 1);
    put(inner[i], 0);
    put(outer[j], 1);
    put(inner[j], 0);
  }
  return out;
}

function polyArea(poly: Pt[]): number {
  let a = 0;
  for (let i = 0; i < poly.length; i++) {
    const [x0, y0] = poly[i];
    const [x1, y1] = poly[(i + 1) % poly.length];
    a += x0 * y1 - x1 * y0;
  }
  return a / 2;
}

function trisArea(t: number[]): number {
  let a = 0;
  for (let i = 0; i + 5 < t.length; i += 6) a += Math.abs((t[i + 2] - t[i]) * (t[i + 5] - t[i + 1]) - (t[i + 4] - t[i]) * (t[i + 3] - t[i + 1])) / 2;
  return a;
}

/** Ear-clipping triangulation of a simple polygon (portals can be concave). */
export function triangulate(poly: Pt[]): number[] {
  const pts = poly.slice();
  // drop a repeated closing point
  if (pts.length > 1 && pts[0][0] === pts[pts.length - 1][0] && pts[0][1] === pts[pts.length - 1][1]) pts.pop();
  let area = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    area += a[0] * b[1] - b[0] * a[1];
  }
  const idx = pts.map((_, i) => i);
  if (area < 0) idx.reverse();
  const out: number[] = [];
  const cross = (o: Pt, a: Pt, b: Pt) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const inside = (p: Pt, a: Pt, b: Pt, c: Pt) => cross(a, b, p) >= 0 && cross(b, c, p) >= 0 && cross(c, a, p) >= 0;
  let guard = 0;
  while (idx.length > 3 && guard++ < 10000) {
    let cut = false;
    for (let i = 0; i < idx.length; i++) {
      const ia = idx[(i + idx.length - 1) % idx.length];
      const ib = idx[i];
      const ic = idx[(i + 1) % idx.length];
      const a = pts[ia];
      const b = pts[ib];
      const c = pts[ic];
      if (cross(a, b, c) <= 1e-9) continue;
      let ok = true;
      for (const j of idx) {
        if (j === ia || j === ib || j === ic) continue;
        if (inside(pts[j], a, b, c)) {
          ok = false;
          break;
        }
      }
      if (!ok) continue;
      out.push(a[0], a[1], b[0], b[1], c[0], c[1]);
      idx.splice(i, 1);
      cut = true;
      break;
    }
    if (!cut) break;
  }
  if (idx.length === 3) {
    for (const j of idx) out.push(pts[j][0], pts[j][1]);
  }
  return out;
}

export class GLCompositor {
  readonly gl: WebGL2RenderingContext;
  private layerProg: WebGLProgram;
  private spriteProg: WebGLProgram;
  private flatProg: WebGLProgram;
  private filmProg: WebGLProgram;
  private filmU: Record<string, WebGLUniformLocation | null>;
  /** The frame is drawn off screen (multisampled when asked), then finished on its way out. */
  private samples = 0;
  private drawFb: WebGLFramebuffer | null = null;
  private colorRb: WebGLRenderbuffer | null = null;
  private stencilRb: WebGLRenderbuffer | null = null;
  private resolveFb: WebGLFramebuffer | null = null;
  private resolveTex: WebGLTexture | null = null;
  private fbW = 0;
  private fbH = 0;
  private emptyVao: WebGLVertexArrayObject;
  private lu: Record<string, WebGLUniformLocation | null>;
  private su: Record<string, WebGLUniformLocation | null>;
  private fu: Record<string, WebGLUniformLocation | null>;
  private quad: WebGLVertexArrayObject;
  private grid: { vao: WebGLVertexArrayObject; count: number };
  /** Paper tooth for sprites: the stroke engine's when there is one, else made here on first use. */
  tooth: WebGLTexture | null = null;
  /** Device pixels per texel of paper tooth. */
  grainPx = 1.25;
  /** Pose of the line boil, shared with the stroke engine. */
  spriteBoilK = 0;
  W = 1;
  H = 1;
  time = 0;
  boilK = 0;
  boil = 1;
  lightDir: [number, number, number] = [-0.36, -0.42, 0.83];
  bytes = 0;

  constructor(canvas: HTMLCanvasElement, o: { antialias?: boolean } = {}) {
    const gl = canvas.getContext('webgl2', { antialias: false, stencil: true, alpha: false, depth: false, premultipliedAlpha: true, powerPreference: 'high-performance' });
    if (!gl) throw new Error('no webgl2');
    this.gl = gl;
    this.layerProg = compile(gl, LAYER_VS, LAYER_FS);
    this.spriteProg = compile(gl, SPRITE_VS, SPRITE_FS);
    this.flatProg = compile(gl, FLAT_VS, FLAT_FS);
    this.lu = uniforms(gl, this.layerProg, ['uCrop', 'uAff', 'uScreen', 'uAnim', 'uMove', 'uTex', 'uAux', 'uAuxCrop', 'uHasAux', 'uReveal', 'uFade', 'uTime', 'uBoilK', 'uBoil', 'uUnitsPerPx', 'uWind', 'uFlick', 'uQuad', 'uClamp', 'uLightDir']);
    this.su = uniforms(gl, this.spriteProg, ['uBounds', 'uAff', 'uScreen', 'uAnim', 'uMove', 'uIdle', 'uLean', 'uTex', 'uTooth', 'uQuadA', 'uUvA', 'uQuadB', 'uUvB', 'uMix', 'uReveal', 'uFade', 'uSoft', 'uSharp', 'uSeed', 'uBoilK', 'uBoil', 'uUnitsPerPx', 'uGrainPx', 'uHaze', 'uLightDir', 'uGrade', 'uSat', 'uPaper']);
    this.grid = spriteGrid(gl);
    this.fu = uniforms(gl, this.flatProg, ['uAff', 'uScreen', 'uColor']);
    this.filmProg = compile(gl, FILM_VS, FILM_FS);
    this.filmU = uniforms(gl, this.filmProg, ['uScene', 'uSize', 'uFrame', 'uGrain', 'uPx']);
    this.emptyVao = gl.createVertexArray()!;
    this.samples = o.antialias ? Math.min(4, gl.getParameter(gl.MAX_SAMPLES) as number) : 0;
    const vao = gl.createVertexArray()!;
    gl.bindVertexArray(vao);
    const buf = gl.createBuffer()!;
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindVertexArray(null);
    this.quad = vao;
  }

  texture(src: TexImageSource, crop: Box): GLTex {
    const gl = this.gl;
    const tex = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    const w = (src as { width: number }).width;
    const h = (src as { height: number }).height;
    const bytes = Math.round(w * h * 4 * 1.34);
    this.bytes += bytes;
    return { tex, crop, bytes };
  }

  auxTexture(data: Uint8ClampedArray, w: number, h: number, crop: Box): GLTex {
    const gl = this.gl;
    const tex = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(data.buffer, data.byteOffset, data.byteLength));
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    const bytes = w * h * 4;
    this.bytes += bytes;
    return { tex, crop, bytes };
  }

  free(t: GLTex): void {
    this.gl.deleteTexture(t.tex);
    this.bytes -= t.bytes;
  }

  shape(poly: Pt[]): Shape {
    const gl = this.gl;
    const data = raggedShape(poly);
    const vao = gl.createVertexArray()!;
    gl.bindVertexArray(vao);
    const buf = gl.createBuffer()!;
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 12, 0);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 1, gl.FLOAT, false, 12, 8);
    gl.bindVertexArray(null);
    return { vao, buf, count: data.length / 3 };
  }

  freeShape(s: Shape): void {
    this.gl.deleteVertexArray(s.vao);
    this.gl.deleteBuffer(s.buf);
  }

  /** (Re)makes the off-screen frame at the canvas size. */
  private targets(w: number, h: number): void {
    if (w === this.fbW && h === this.fbH && this.drawFb) return;
    const gl = this.gl;
    this.dropTargets();
    this.fbW = w;
    this.fbH = h;
    const tex = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, w, h);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    this.resolveTex = tex;
    const st = gl.createRenderbuffer()!;
    gl.bindRenderbuffer(gl.RENDERBUFFER, st);
    if (this.samples) gl.renderbufferStorageMultisample(gl.RENDERBUFFER, this.samples, gl.DEPTH24_STENCIL8, w, h);
    else gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH24_STENCIL8, w, h);
    this.stencilRb = st;
    if (this.samples) {
      const rb = gl.createRenderbuffer()!;
      gl.bindRenderbuffer(gl.RENDERBUFFER, rb);
      gl.renderbufferStorageMultisample(gl.RENDERBUFFER, this.samples, gl.RGBA8, w, h);
      this.colorRb = rb;
      this.drawFb = gl.createFramebuffer()!;
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.drawFb);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, rb);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_STENCIL_ATTACHMENT, gl.RENDERBUFFER, st);
      this.resolveFb = gl.createFramebuffer()!;
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.resolveFb);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    } else {
      this.drawFb = gl.createFramebuffer()!;
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.drawFb);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_STENCIL_ATTACHMENT, gl.RENDERBUFFER, st);
    }
    const ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    if (!ok) {
      // draw straight to the screen, without the film
      this.dropTargets();
      this.fbW = w;
      this.fbH = h;
    }
    const per = this.samples || 1;
    this.targetBytes = w * h * 4 * (1 + per * 2);
  }

  private targetBytes = 0;

  private dropTargets(): void {
    const gl = this.gl;
    if (this.drawFb) gl.deleteFramebuffer(this.drawFb);
    if (this.resolveFb) gl.deleteFramebuffer(this.resolveFb);
    if (this.colorRb) gl.deleteRenderbuffer(this.colorRb);
    if (this.stencilRb) gl.deleteRenderbuffer(this.stencilRb);
    if (this.resolveTex) gl.deleteTexture(this.resolveTex);
    this.drawFb = this.resolveFb = null;
    this.colorRb = this.stencilRb = null;
    this.resolveTex = null;
    this.fbW = this.fbH = 0;
  }

  begin(w: number, h: number, paper: [number, number, number], film = true): void {
    const gl = this.gl;
    this.W = w;
    this.H = h;
    if (film) this.targets(w, h);
    this.filmOn = film && !!this.drawFb;
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.filmOn ? this.drawFb : null);
    gl.viewport(0, 0, w, h);
    gl.clearColor(paper[0], paper[1], paper[2], 1);
    gl.clearStencil(0);
    gl.stencilMask(0xff);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.STENCIL_BUFFER_BIT);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.enable(gl.STENCIL_TEST);
    gl.stencilOp(gl.KEEP, gl.KEEP, gl.KEEP);
    gl.stencilFunc(gl.LEQUAL, 0, 0xff);
  }

  private filmOn = false;

  /** Finishes the frame: resolves it and runs it through the film onto the screen. */
  end(film: Film): void {
    if (!this.filmOn) return;
    const gl = this.gl;
    const w = this.W;
    const h = this.H;
    if (this.samples && this.resolveFb) {
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, this.drawFb);
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, this.resolveFb);
      gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.NEAREST);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, w, h);
    gl.disable(gl.STENCIL_TEST);
    gl.disable(gl.BLEND);
    gl.useProgram(this.filmProg);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.resolveTex);
    gl.uniform1i(this.filmU.uScene, 0);
    gl.uniform2f(this.filmU.uSize, w, h);
    gl.uniform1f(this.filmU.uFrame, film.frame % 4096);
    gl.uniform1f(this.filmU.uGrain, film.grain);
    gl.uniform1f(this.filmU.uPx, Math.max(1, film.px));
    gl.bindVertexArray(this.emptyVao);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindVertexArray(null);
  }

  /** Bytes held by the off-screen frame. */
  get frameBytes(): number {
    return this.filmOn ? this.targetBytes : 0;
  }

  /** Draws where the stencil is at least n (that level and every portal inside it). */
  level(n: number): void {
    this.gl.stencilFunc(this.gl.LEQUAL, n, 0xff);
  }

  /** Draws only where the stencil is exactly n (outside the portal of that level). */
  only(n: number): void {
    this.gl.stencilFunc(this.gl.EQUAL, n, 0xff);
  }

  /** Opens a portal: raises the stencil inside the shape at level n. */
  cut(s: Shape, aff: Affine, n: number): void {
    const gl = this.gl;
    gl.colorMask(false, false, false, false);
    gl.stencilFunc(gl.EQUAL, n, 0xff);
    gl.stencilOp(gl.KEEP, gl.KEEP, gl.INCR);
    this.flat(s, aff, [0, 0, 0, 0]);
    gl.stencilOp(gl.KEEP, gl.KEEP, gl.KEEP);
    gl.colorMask(true, true, true, true);
    gl.stencilFunc(gl.LEQUAL, n + 1, 0xff);
  }

  /** Fills a shape with a flat colour (the paper of the drawing behind a portal). */
  fill(s: Shape, aff: Affine, rgb: [number, number, number]): void {
    this.flat(s, aff, [rgb[0], rgb[1], rgb[2], 1]);
  }

  private flat(s: Shape, aff: Affine, color: [number, number, number, number]): void {
    const gl = this.gl;
    gl.useProgram(this.flatProg);
    gl.uniform3f(this.fu.uAff, aff.s, aff.tx, aff.ty);
    gl.uniform2f(this.fu.uScreen, this.W, this.H);
    gl.uniform4f(this.fu.uColor, color[0], color[1], color[2], color[3]);
    gl.bindVertexArray(s.vao);
    gl.drawArrays(gl.TRIANGLES, 0, s.count);
    gl.bindVertexArray(null);
  }

  layer(d: LayerDraw): void {
    const gl = this.gl;
    const u = this.lu;
    gl.useProgram(this.layerProg);
    const c = d.tex.crop;
    const e = d.extend ?? c;
    gl.uniform4f(u.uCrop, c.x0, c.y0, c.x1, c.y1);
    gl.uniform4f(u.uQuad, e.x0, e.y0, e.x1, e.y1);
    gl.uniform1f(u.uClamp, d.extend ? 1 : 0);
    gl.uniform3f(u.uAff, d.aff.s, d.aff.tx, d.aff.ty);
    gl.uniform2f(u.uScreen, this.W, this.H);
    gl.uniform4f(u.uAnim, d.pivot[0], d.pivot[1], d.angle, 0);
    gl.uniform2f(u.uMove, d.move[0], d.move[1]);
    gl.uniform1f(u.uReveal, d.reveal);
    gl.uniform1f(u.uFade, d.fade);
    gl.uniform1f(u.uTime, this.time);
    gl.uniform1f(u.uBoilK, this.boilK);
    gl.uniform1f(u.uBoil, this.boil);
    gl.uniform1f(u.uUnitsPerPx, 1 / d.aff.s);
    gl.uniform1f(u.uWind, d.wind);
    gl.uniform1f(u.uFlick, d.flick);
    gl.uniform3f(u.uLightDir, this.lightDir[0], this.lightDir[1], this.lightDir[2]);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, d.tex.tex);
    gl.uniform1i(u.uTex, 0);
    gl.activeTexture(gl.TEXTURE1);
    if (d.aux) {
      gl.bindTexture(gl.TEXTURE_2D, d.aux.tex);
      gl.uniform4f(u.uAuxCrop, d.aux.crop.x0, d.aux.crop.y0, d.aux.crop.x1, d.aux.crop.y1);
      gl.uniform1f(u.uHasAux, 1);
    } else {
      gl.bindTexture(gl.TEXTURE_2D, null);
      gl.uniform4f(u.uAuxCrop, 0, 0, 1, 1);
      gl.uniform1f(u.uHasAux, 0);
    }
    gl.uniform1i(u.uAux, 1);
    gl.bindVertexArray(this.quad);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.bindVertexArray(null);
  }

  sprite(d: SpriteDraw): void {
    const gl = this.gl;
    const u = this.su;
    if (!this.tooth) this.tooth = makeToothTexture(gl);
    gl.useProgram(this.spriteProg);
    const a = d.quadA;
    const b = d.mix > 0.001 ? d.quadB : d.quadA;
    gl.uniform4f(u.uBounds, Math.min(a.x0, b.x0), Math.min(a.y0, b.y0), Math.max(a.x1, b.x1), Math.max(a.y1, b.y1));
    gl.uniform4f(u.uQuadA, a.x0, a.y0, a.x1, a.y1);
    gl.uniform4f(u.uUvA, d.uvA[0], d.uvA[1], d.uvA[2], d.uvA[3]);
    gl.uniform4f(u.uQuadB, d.quadB.x0, d.quadB.y0, d.quadB.x1, d.quadB.y1);
    gl.uniform4f(u.uUvB, d.uvB[0], d.uvB[1], d.uvB[2], d.uvB[3]);
    gl.uniform1f(u.uMix, d.mix);
    gl.uniform1f(u.uReveal, d.reveal);
    gl.uniform3f(u.uAff, d.aff.s, d.aff.tx, d.aff.ty);
    gl.uniform2f(u.uScreen, this.W, this.H);
    gl.uniform4f(u.uAnim, d.pivot[0], d.pivot[1], d.angle, 0);
    gl.uniform2f(u.uMove, d.move[0], d.move[1]);
    gl.uniform4f(u.uIdle, d.foot[0], d.foot[1], d.height, d.breath);
    gl.uniform1f(u.uLean, d.lean);
    gl.uniform1f(u.uFade, d.fade);
    const soft = d.soft ?? 0;
    gl.uniform1f(u.uSoft, soft);
    gl.uniform1f(u.uSharp, Math.min(0.9, Math.max(0, (d.enlarge - 1.1) * 0.45)) * (1 - soft));
    gl.uniform1f(u.uSeed, d.seed);
    gl.uniform1f(u.uBoilK, this.spriteBoilK);
    gl.uniform1f(u.uBoil, this.boil);
    gl.uniform1f(u.uUnitsPerPx, 1 / d.aff.s);
    gl.uniform1f(u.uGrainPx, this.grainPx);
    const hz = d.haze;
    gl.uniform4f(u.uHaze, hz ? hz[0] : 0, hz ? hz[1] : 0, hz ? hz[2] : 0, hz ? hz[3] : 0);
    gl.uniform3f(u.uLightDir, this.lightDir[0], this.lightDir[1], this.lightDir[2]);
    const g = d.grade;
    gl.uniform4f(u.uGrade, g ? g.tint[0] : 1, g ? g.tint[1] : 1, g ? g.tint[2] : 1, g ? g.amount : 0);
    gl.uniform1f(u.uSat, g ? g.sat : 1);
    gl.uniform3f(u.uPaper, d.paper[0], d.paper[1], d.paper[2]);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, d.tex.tex);
    gl.uniform1i(u.uTex, 0);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, this.tooth);
    gl.uniform1i(u.uTooth, 1);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindVertexArray(this.grid.vao);
    gl.drawArrays(gl.TRIANGLES, 0, this.grid.count);
    gl.bindVertexArray(null);
  }

}

/** A grid of small triangles over the unit square, so a sprite can bend as it breathes. */
function spriteGrid(gl: WebGL2RenderingContext, nx = 6, ny = 24): { vao: WebGLVertexArrayObject; count: number } {
  const v: number[] = [];
  for (let j = 0; j < ny; j++) {
    for (let i = 0; i < nx; i++) {
      const x0 = i / nx;
      const x1 = (i + 1) / nx;
      const y0 = j / ny;
      const y1 = (j + 1) / ny;
      v.push(x0, y0, x1, y0, x0, y1, x1, y0, x1, y1, x0, y1);
    }
  }
  const vao = gl.createVertexArray()!;
  gl.bindVertexArray(vao);
  const buf = gl.createBuffer()!;
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.bindVertexArray(null);
  return { vao, count: v.length / 2 };
}

/** The paper tooth of the stroke engine, for when the raster engine draws sprites alone. */
function makeToothTexture(gl: WebGL2RenderingContext): WebGLTexture {
  const tex = gl.createTexture()!;
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, TOOTH, TOOTH, 0, gl.RGBA, gl.UNSIGNED_BYTE, toothField());
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
  return tex;
}
