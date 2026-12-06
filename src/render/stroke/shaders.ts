/**
 * Shaders of the stroke engine. Every triangle carries its tool, and the fragment
 * shader draws it: crayon ribbons with grain, lanes and ragged edges; shapes coloured
 * in with hatching made on the spot; flat or grainy covers; soft radial lights.
 *
 * The paper tooth is one small periodic texture sampled at two octaves that cross-fade
 * with the zoom, so the grain stays the same size on screen at any depth.
 */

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

export const STROKE_VS = `#version 300 es
precision highp float;
layout(location=0) in vec2 a_pos;
layout(location=1) in vec2 a_uv;
layout(location=2) in vec4 a_bwlk;
layout(location=3) in vec4 a_colA;
layout(location=4) in uvec4 a_colB;
layout(location=5) in uvec4 a_m0;
layout(location=6) in uvec4 a_m1;
uniform vec3 uAff;
uniform vec2 uScreen;
uniform vec4 uAnim;
uniform vec2 uMove;
uniform float uTime;
uniform float uBoilK;
uniform float uBoil;
uniform float uUnitsPerPx;
uniform float uWind;
/** Frame and apron: a drawing seen through a portal wider than it has its frame pushed out. */
uniform vec3 uExtend;
out vec2 v_p;
out vec2 v_uv;
out vec4 v_bwlk;
flat out vec4 v_colA;
flat out vec3 v_colB;
flat out uvec4 v_m0;
flat out uvec4 v_m1;
${NOISE}
void main() {
  vec2 p = a_pos;
  // shapes that reach the frame of the drawing carry on to the apron, so a portal
  // wider than the drawing never shows bare paper at its sides
  if (uExtend.x > 0.0) {
    float e = uExtend.y - 1.5;
    if ((a_m1.x & 64u) != 0u) {
      if (p.x <= -e) p.x = -uExtend.z;
      if (p.x >= e) p.x = uExtend.z;
    }
    if ((a_m1.x & 128u) != 0u) {
      if (p.y <= -e) p.y = -uExtend.z;
      if (p.y >= e) p.y = uExtend.z;
    }
  }
  v_p = p;
  v_uv = a_uv;
  v_bwlk = a_bwlk;
  v_colA = a_colA;
  v_colB = vec3(a_colB.rgb) / 255.0;
  // p, seed, glow, tool
  v_m0 = uvec4(a_m0.x, a_m0.y, a_m0.w, a_colB.a);
  v_m1 = a_m1;
  // whatever the scene marked as swaying moves in the wind
  float w = float(a_m0.z) / 255.0 * uWind;
  vec2 q = p;
  if (w > 0.0) {
    q += w * 5.0 * vec2(
      sin(uTime * 0.55 + p.x * 0.006 + p.y * 0.003) + 0.45 * sin(uTime * 1.27 + p.x * 0.013 - p.y * 0.004) + 0.25 * n2(p * 0.004 + uTime * 0.21),
      0.3 * sin(uTime * 0.8 + p.x * 0.01) + 0.15 * n2(p * 0.005 - uTime * 0.17));
  }
  // line boil: a few held poses in turn, the way a hand-drawn loop is shot on twos
  q += vec2(n2(p * 0.045 + uBoilK * 7.13), n2(p * 0.045 + vec2(19.7, 3.1) + uBoilK * 5.77)) * uBoil * uUnitsPerPx;
  float c = cos(uAnim.z);
  float s = sin(uAnim.z);
  vec2 d = q - uAnim.xy;
  vec2 r = vec2(c * d.x - s * d.y, s * d.x + c * d.y) + uAnim.xy + uMove;
  vec2 sp = uAff.x * r + uAff.yz;
  gl_Position = vec4(sp.x / uScreen.x * 2.0 - 1.0, 1.0 - sp.y / uScreen.y * 2.0, 0.0, 1.0);
}
`;

export const STROKE_FS = `#version 300 es
precision highp float;
in vec2 v_p;
in vec2 v_uv;
in vec4 v_bwlk;
flat in vec4 v_colA;
flat in vec3 v_colB;
flat in uvec4 v_m0;
flat in uvec4 v_m1;
uniform sampler2D uTooth;
uniform float uUnitsPerPx;
uniform float uGrainPx;
uniform float uReveal;
uniform float uFade;
uniform float uTime;
uniform float uFlick;
uniform vec3 uLightDir;
out vec4 frag;
${NOISE}

const uint FLAG_CROSS = 4u;
const uint FLAG_RADIAL = 8u;
const uint FLAG_LANES = 16u;
const uint FLAG_CORE = 32u;

float hash1(float a, float b) { return h21(vec2(a * 0.7071 + 3.17, b * 1.3137 - 11.3)); }

/** The paper tooth, the same size on screen at any depth. */
float tooth(vec2 p, float seed) {
  float lod = log2(max(1e-6, uUnitsPerPx * uGrainPx));
  float o = floor(lod);
  float fr = smoothstep(0.0, 1.0, lod - o);
  float s0 = exp2(o) * 256.0;
  vec2 off = vec2(0.6180, 0.4142) * seed;
  float g0 = texture(uTooth, p / s0 + off).r;
  float g1 = texture(uTooth, p / (s0 * 2.0) + off * 1.7 + 0.37).r;
  // two noises blended lose contrast in the middle; give it back
  float k = inversesqrt((1.0 - fr) * (1.0 - fr) + fr * fr);
  return 0.5 + (mix(g0, g1, fr) - 0.5) * k;
}

/** How much wax the paper takes at a pressure (0..2): light pressure skips the pits. */
float grain(vec2 p, float pr, float seed) {
  float th = 0.51 - 0.2 * smoothstep(0.45, 1.0, pr);
  return clamp((tooth(p, seed) - (th - 0.075)) / 0.15, 0.0, 1.0);
}

vec3 shade(vec3 c, float t) {
  return t >= 0.0 ? mix(c, vec3(1.0, 0.973, 0.918), t) : mix(c, vec3(0.114, 0.122, 0.247), -t);
}

vec4 over(vec4 dst, vec3 c, float a) {
  return vec4(c * a + dst.rgb * (1.0 - a), a + dst.a * (1.0 - a));
}

vec4 ribbon() {
  float s = v_uv.x;
  float q = v_uv.y;
  float w = max(1e-3, v_bwlk.y);
  float L = v_bwlk.z;
  float seed = float(v_m0.y);
  float pr = float(v_m0.x) / 100.0;
  uint flags = v_m1.x;
  // round caps past each end
  float d = abs(q);
  if (s < 0.0) d = length(vec2(s / w, q));
  else if (s > L) d = length(vec2((s - L) / w, q));
  // a blunt crayon leaves a ragged edge, a little different on each side
  float rag = n2(vec2(s / w * 1.3 + seed, q > 0.0 ? 1.7 : 6.1));
  float edge = 1.0 - 0.13 * (0.5 + 0.5 * rag) * smoothstep(1.0, 3.0, w / uUnitsPerPx);
  float aa = max(fwidth(d), 1e-4);
  float cov = 1.0 - smoothstep(edge - aa, edge + aa * 0.5, d);
  if (cov <= 0.0) discard;
  // a heavy start, and the crayon lifting off at the end
  float t = L > 0.0 ? clamp(s / L, 0.0, 1.0) : 0.5;
  float press = pr * (1.06 - 0.12 * smoothstep(0.62, 1.0, t)) + 0.08 * (1.0 - smoothstep(0.0, 1.5 * w, s));
  if ((flags & FLAG_LANES) != 0u) press += 0.16 * n2(vec2(q * 2.7 + seed * 0.37, s / (w * 7.0)));
  float g = grain(v_p, press * (1.0 - 0.42 * d * d), seed);
  if ((flags & FLAG_CORE) != 0u) {
    float core = (1.0 - smoothstep(0.34, 0.5, d)) * float(v_m1.z) / 255.0;
    g = g + core * (1.0 - g);
  }
  float a = v_colA.a * cov * g;
  return vec4(v_colA.rgb * a, a);
}

/** One pass of hatching: lines across the shape, each its own colour and bend. */
vec4 hatchPass(vec4 acc, int pass, bool isCross, float seed, float base, float lw, float gap, float dl, float k, float pr, float vary, bool radial) {
  float h0 = hash1(seed, float(pass) + 0.5);
  float along;
  float across;
  if (radial) {
    vec2 d = v_p - v_uv;
    across = length(d) - float(pass) * 0.35 * lw;
    along = atan(d.y, d.x) * length(d);
  } else {
    float ang = base + (isCross ? radians(62.0 + 20.0 * h0) : radians((h0 - 0.5) * 16.0));
    vec2 dir = vec2(cos(ang), sin(ang));
    along = dot(v_p, dir);
    across = dot(v_p, vec2(-dir.y, dir.x));
  }
  float g = gap * (isCross ? 1.42 : 1.0);
  float hw = 0.5 * lw * (isCross ? 0.72 : pass == 0 ? 1.02 : 0.8);
  float pa = isCross ? 0.52 : pass == 0 ? 0.9 : 0.78;
  float pp = pr * (isCross ? 0.62 : pass == 0 ? 0.9 : 0.72);
  float cell = across / g + h0 * 7.0;
  float j0 = floor(cell);
  float aa = max(fwidth(across), 1e-4);
  float best = 0.0;
  float bj = j0;
  float bd = 1.0;
  for (int n = -1; n <= 1; n++) {
    float j = j0 + float(n);
    float hj = hash1(j + seed * 13.0, float(pass) * 7.0 + 1.0);
    float hb = hash1(j - seed * 3.0, float(pass) * 5.0 + 2.0);
    // the line wanders a little off its place, and bows
    float c = j + 0.5 + (hj - 0.5) * 0.36;
    float bend = (hb - 0.5) * lw * 0.55 * sin(along / (g * 9.0) + hj * 6.283);
    float dist = abs((cell - c) * g - bend);
    float cap = 0.0;
    if (dl > 0.0) {
      // long lines are broken into dashes, sometimes with a gap between them
      float Lc = dl * 1.25;
      float u = along + hj * Lc * 3.0;
      float m = floor(u / Lc);
      float x = u - m * Lc;
      float r = hash1(j * 1.7 + m, seed + float(pass));
      float rp = hash1(j * 1.7 + m - 1.0, seed + float(pass));
      float gapLen = r < 0.34 ? lw * (0.55 + hash1(m, j)) : 0.0;
      float startPad = rp < 0.34 ? hw : 0.0;
      cap = max(max(0.0, x - (Lc - gapLen - (gapLen > 0.0 ? hw : 0.0))), max(0.0, startPad - x));
      if (gapLen > 0.0 && x > Lc - gapLen) cap = max(cap, hw * 4.0);
    }
    float dd = length(vec2(dist, cap));
    float cv = 1.0 - smoothstep(hw - aa, hw + aa, dd);
    if (cv > best) {
      best = cv;
      bj = j;
      bd = dd / hw;
    }
  }
  if (best <= 0.0) return acc;
  // the colour of this line: dithered between the two stops, a touch lighter or darker
  float tk = k + (hash1(bj, seed + 31.0 + float(pass)) - 0.5) * 0.1;
  vec3 col = hash1(bj * 3.1, seed + 17.0 + float(pass)) < tk ? v_colB : v_colA.rgb;
  if (vary > 0.0) {
    float sg = hash1(bj * 0.37, seed * 0.11 + float(pass) * 3.0) < 0.5 ? 1.0 : -1.0;
    col = shade(col, sg * vary * (pass % 2 == 0 ? 1.2 : 0.78));
  }
  float gr = grain(v_p, pp * (1.0 - 0.45 * min(1.0, bd * bd)), seed + float(pass) * 37.0);
  return over(acc, col, pa * best * gr);
}

vec4 fillTool() {
  float base = v_uv.x;
  float lw = v_uv.y;
  float gap = v_bwlk.y;
  float dl = v_bwlk.z;
  float k = v_bwlk.w;
  uint flags = v_m1.x;
  bool radial = (flags & FLAG_RADIAL) != 0u;
  int passes = int(flags & 3u);
  bool cross = (flags & FLAG_CROSS) != 0u;
  float seed = float(v_m0.y);
  float pr = float(v_m0.x) / 100.0;
  float vary = float(v_m1.y) / 1000.0;
  float under = float(v_m1.z) / 255.0;
  if (radial) lw = gap / 0.62;
  vec4 acc = vec4(0.0);
  vec3 mixc = mix(v_colA.rgb, v_colB, k);
  bool single = distance(v_colA.rgb, v_colB) < 0.004;
  if (under > 0.0) {
    if (single && !radial) {
      acc = over(acc, v_colA.rgb, under * 0.56);
      acc = over(acc, v_colA.rgb, min(1.0, under * 0.72) * grain(v_p, 0.82, seed + 91.0));
    } else {
      acc = over(acc, mixc, under * (radial ? 1.0 : 0.82));
    }
  }
  for (int i = 0; i < 4; i++) {
    if (i >= passes + (cross ? 1 : 0)) break;
    acc = hatchPass(acc, i, cross && i == passes, seed, base, lw, gap, dl, k, pr, vary, radial);
  }
  float a = v_colA.a;
  return acc * a;
}

vec4 solid() {
  float pr = float(v_m0.x) / 100.0;
  float a = v_colA.a * (pr <= 0.0 ? 1.0 : grain(v_p, pr, float(v_m0.y)));
  return vec4(v_colA.rgb * a, a);
}

vec4 lightTool() {
  float d = length(v_p - v_uv) / max(1e-3, v_bwlk.y);
  float f;
  if (d < 0.28) f = mix(1.0, 0.68, d / 0.28);
  else if (d < 0.58) f = mix(0.68, 0.28, (d - 0.28) / 0.3);
  else if (d < 0.82) f = mix(0.28, 0.07, (d - 0.58) / 0.24);
  else f = mix(0.07, 0.0, clamp((d - 0.82) / 0.18, 0.0, 1.0));
  float a = v_colA.a * f;
  return vec4(v_colA.rgb * a, a);
}

void main() {
  if (uReveal <= 0.0) discard;
  uint tool = v_m0.w;
  vec4 c;
  if (tool == 0u || tool == 1u) c = ribbon();
  else if (tool == 2u) c = fillTool();
  else if (tool == 3u) c = solid();
  else c = lightTool();
  if (c.a < 0.002) discard;
  float a = uFade;
  if (uReveal < 0.999) {
    float birth = v_bwlk.x + n2(v_p * 0.05) * 0.018 + n2(v_p * 0.21) * 0.008;
    a *= 1.0 - smoothstep(uReveal - 0.02, uReveal + 0.004, birth);
  }
  // the pigment stands a little proud of the paper: light it, with the paper tooth
  // under it and a faint sheen of wax where it lies thick
  vec3 un = c.rgb / max(0.02, c.a);
  float luma = dot(un, vec3(0.299, 0.587, 0.114));
  float chroma = max(un.r, max(un.g, un.b)) - min(un.r, min(un.g, un.b));
  float h0 = c.a * (0.45 + chroma * 0.42 + (1.0 - abs(luma - 0.55)) * 0.18);
  float tt = tooth(v_p * 1.9, 5.0);
  float dHx = -dFdx(h0) * 2.4 - dFdx(tt) * 0.3;
  float dHy = dFdy(h0) * 2.4 + dFdy(tt) * 0.3;
  vec3 N = normalize(vec3(dHx, dHy, 1.0));
  vec3 L = normalize(uLightDir);
  vec3 H = normalize(L + vec3(0.0, 0.0, 1.0));
  float diffuse = clamp((dot(N, L) + 0.82) / 1.82, 0.0, 1.0);
  float paper = mix(0.95, 1.05, tt);
  float sheen = pow(max(dot(N, H), 0.0), 22.0) * smoothstep(0.3, 0.82, h0) * 0.105;
  c.rgb = c.rgb * ((0.75 + 0.30 * diffuse) * paper) + vec3(1.0, 0.965, 0.89) * (sheen * c.a);
  float g = float(v_m0.z) / 255.0;
  if (g > 0.0) c.rgb *= 1.0 + g * uFlick * (0.75 + 0.25 * n2(v_p * 0.03 + uTime * 1.6));
  frag = c * a;
}
`;
