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
    // a slow breeze: three quarters of the old pace
    float wt = uTime * 0.75;
    q += w * 5.0 * vec2(
      sin(wt * 0.55 + p.x * 0.006 + p.y * 0.003) + 0.45 * sin(wt * 1.27 + p.x * 0.013 - p.y * 0.004) + 0.25 * n2(p * 0.004 + wt * 0.21),
      0.3 * sin(wt * 0.8 + p.x * 0.01) + 0.15 * n2(p * 0.005 - wt * 0.17));
  }
  // line boil: a few held poses in turn, the way a hand-drawn loop is shot on twos
  q += vec2(n2(p * 0.045 + uBoilK * 7.13), n2(p * 0.045 + vec2(19.7, 3.1) + uBoilK * 5.77)) * uBoil * uUnitsPerPx;
  vec2 d = q - uAnim.xy;
  // a bend grows from nothing at the pivot to the whole turn uAnim.w units out
  float ang = uAnim.z * (uAnim.w > 0.0 ? smoothstep(0.0, uAnim.w, length(d)) : 1.0);
  float c = cos(ang);
  float s = sin(ang);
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
/** The air between the camera and this layer: colour, amount. */
uniform vec4 uHaze;
/** How far out of focus the layer is (0 sharp .. 1 soft). */
uniform float uSoft;
/** A veil dissolving from the portal outward: centre, radius (layer units), on. */
uniform vec4 uVeil;
/** What a dissolving veil turns toward before it goes: the air of the drawing behind it. */
uniform vec3 uVeilTo;
out vec4 frag;
${NOISE}

const uint FLAG_CROSS = 4u;
const uint FLAG_RADIAL = 8u;
const uint FLAG_LANES = 16u;
const uint FLAG_CORE = 32u;

const vec3 PAPER_COL = vec3(0.955, 0.922, 0.848);

float hash1(float a, float b) { return h21(vec2(a * 0.7071 + 3.17, b * 1.3137 - 11.3)); }
float n1(float x, float s) {
  float i = floor(x);
  float f = fract(x);
  f = f * f * (3.0 - 2.0 * f);
  return mix(hash1(i, s), hash1(i + 1.0, s), f) * 2.0 - 1.0;
}

/** Cellulose paper tooth (th, t0, low) sampled at two zoom-invariant octaves. */
vec3 tooth3(vec2 p, float seed) {
  float lod = log2(max(1e-6, uUnitsPerPx * uGrainPx));
  float o = floor(lod);
  float fr = smoothstep(0.0, 1.0, lod - o);
  float s0 = exp2(o) * 512.0;
  vec2 off = vec2(0.6180, 0.4142) * seed;
  vec3 c0 = texture(uTooth, p / s0 + off).rgb;
  vec3 c1 = texture(uTooth, p / (s0 * 2.0) + off * 1.7 + 0.37).rgb;
  float k = inversesqrt((1.0 - fr) * (1.0 - fr) + fr * fr);
  vec3 m = clamp(vec3(0.5) + (mix(c0, c1, fr) - 0.5) * k, 0.0, 1.0);
  float th = clamp(m.r + (m.b - 0.5) * 0.14, 0.0, 1.0);
  return vec3(th, m.r, m.g);
}

/** Wax coverage over cellulose fibers: light pressure catches ridges, heavy pressure packs into pits. */
float waxCover(float th, float low, float A, out float film) {
  float r = min(0.99, 0.03 + (1.0 - (1.0 - A) * (1.0 - A)));
  float tau = clamp((th - (1.0 - r)) / 0.24 + 0.5, 0.0, 1.0);
  float pit = 0.0;
  if (A > 0.44) {
    pit = 0.78 * clamp((A - 0.44) / 0.36, 0.0, 1.0) * clamp(low / 0.14, 0.0, 1.0);
  }
  film = tau * (1.0 - exp(-3.8 * A));
  float cov = pit + (1.0 - pit) * tau * (0.72 + 0.28 * tau);
  // out of focus, the tooth of the paper melts into an even veil of colour
  return mix(cov, 0.66 * min(1.0, A * 1.3), uSoft * 0.55);
}

vec3 waxColor(vec3 col, float t0, float film) {
  float lum = dot(col, vec3(0.299, 0.587, 0.114));
  vec3 rich = mix(vec3(lum), col, 1.08);
  vec3 packed = rich * (1.0 + (t0 - 0.5) * 0.11);
  vec3 thin = mix(col, PAPER_COL, 0.24);
  return mix(thin, packed, film);
}

/** Legacy pressure-to-coverage wrapper backed by real cellulose waxCover. */
float grain(vec2 p, float pr, float seed, out vec3 tc, out float film) {
  tc = tooth3(p, seed);
  float A = clamp(0.14 + 0.68 * clamp(pr, 0.0, 1.35), 0.0, 0.985);
  return waxCover(tc.x, tc.z, A, film);
}

vec3 shade(vec3 c, float t) {
  return t >= 0.0 ? mix(c, vec3(1.0, 0.973, 0.918), t) : mix(c, vec3(0.114, 0.122, 0.247), -t);
}

vec4 over(vec4 dst, vec3 c, float a) {
  return vec4(c * a + dst.rgb * (1.0 - a), a + dst.a * (1.0 - a));
}

vec4 penRibbon(float s, float q, float w, float L, float seed, float pr) {
  float sc = clamp(s, 0.0, L);
  float e = L - sc;
  // Natural nib/fountain-pen swell, head set-down pooling, and gentle tail flick
  float headLen = min(L * 0.25, max(2.0, w * 2.2));
  float tailLen = min(L * 0.32, max(2.5, w * 3.4));
  float swell = 1.0 + 0.12 * sin(sc / max(6.0, w * 5.0) + seed * 1.9) + 0.06 * n1(sc / max(4.0, w * 3.0), seed + 17.0);
  float wf = 1.0;
  float af = 1.0;
  if (headLen > 0.1 && sc < headLen) {
    float u = sc / headLen;
    wf *= 1.0 + 0.12 * sin(3.14159 * min(1.0, u * 1.3));
  }
  if (tailLen > 0.1 && e < tailLen) {
    float u = clamp(e / tailLen, 0.0, 1.0);
    wf *= 0.62 + 0.38 * pow(u, 0.65);
    af *= 0.72 + 0.28 * pow(u, 0.55);
  }
  float d = abs(q);
  if (s < 0.0) d = length(vec2(s / w, q));
  else if (s > L) d = length(vec2((s - L) / w, q));
  float edge = clamp(0.95 * swell * wf, 0.55, 1.02);
  float aa = max(fwidth(d), 1e-4) * (1.0 + uSoft * 5.0);
  float line = 1.0 - smoothstep(edge - aa, edge + aa * 0.65, d);
  if (line <= 0.0) discard;

  // Subtle organic ink starvation along very long strokes
  float starve = 1.0 - 0.22 * smoothstep(0.68, 0.95, n1(sc / max(14.0, w * 11.0), seed + 24.0) * 0.5 + 0.5);
  float headPool = headLen > 0.1 ? 0.32 * (1.0 - clamp(sc / headLen, 0.0, 1.0)) : 0.0;
  float D = (0.85 + 1.15 * clamp(pr, 0.25, 1.35)) * (0.76 + 0.24 * starve + headPool) * af * line;

  vec3 tc = tooth3(v_p, seed);
  float t0 = tc.y;
  // Paper tooth catches softly on ink edges, while keeping the core crisp & legible
  float sk = (0.48 * t0 * t0 + 0.35 * pow(t0, 5.0)) * smoothstep(0.18, 0.92, d);
  float gate = clamp((D - sk) / 0.16 + 0.5, 0.0, 1.0);
  float core = (1.0 - smoothstep(0.32, 0.58, d)) * float(v_m1.z) / 255.0;
  gate = gate + core * (1.0 - gate);
  if (gate <= 0.002) discard;

  // Expressive ink density toning: deeper where pooled, slightly lifted where dry
  float de = D * gate * (1.0 + (0.5 - t0) * 0.12);
  vec3 c0 = v_colA.rgb;
  float lum = dot(c0, vec3(0.299, 0.587, 0.114));
  float keep = lum * lum;
  vec3 lightCol = mix(c0, PAPER_COL, 0.18 * (1.0 - keep));
  vec3 deepCol = c0 * mix(vec3(0.66, 0.69, 0.80), vec3(1.0), keep);
  vec3 c = de < 1.15 ? mix(lightCol, c0, clamp(de / 1.15, 0.0, 1.0)) : mix(c0, deepCol, clamp((de - 1.15) / 1.1, 0.0, 1.0));
  float a = v_colA.a * pow(clamp(de, 0.0, 1.0), 0.72) * gate;
  return vec4(c * a, a);
}

vec4 ribbon() {
  float s = v_uv.x;
  float q = v_uv.y;
  float w = max(1e-3, v_bwlk.y);
  float L = v_bwlk.z;
  float seed = float(v_m0.y);
  float pr = float(v_m0.x) / 100.0;
  uint flags = v_m1.x;

  if ((flags & FLAG_CORE) != 0u) {
    return penRibbon(s, q, w, L, seed, pr);
  }

  float sc = clamp(s, 0.0, L);
  float e = L - sc;
  // Round caps past each end
  float d = abs(q);
  if (s < 0.0) d = length(vec2(s / w, q));
  else if (s > L) d = length(vec2((s - L) / w, q));

  // Ragged bitten wax edge, asymmetric on each side of the crayon tip
  float ragScale = smoothstep(0.9, 2.8, w / uUnitsPerPx);
  float rag = 0.62 * n1(sc / max(2.2, w * 0.9), seed + (q > 0.0 ? 1.7 : 6.1))
            + 0.38 * n1(sc / max(1.0, w * 0.38), seed + (q > 0.0 ? 13.3 : 21.7));
  float edge = 1.0 - 0.16 * (0.5 + 0.5 * rag) * ragScale;
  float aa = max(fwidth(d), 1e-4) * (1.0 + uSoft * 5.0);
  float cov = 1.0 - smoothstep(edge - aa, edge + aa * 0.55, d);
  if (cov <= 0.0) discard;

  // Heavy crayon set-down at start, feathered dry lift-off at tail
  float t = L > 0.0 ? clamp(sc / L, 0.0, 1.0) : 0.5;
  float setK = 1.0 + 0.14 * (1.0 - smoothstep(0.0, max(2.0, 1.8 * w), sc));
  float liftK = 1.0 - 0.20 * smoothstep(0.68, 1.0, t);
  float patchK = 1.0 + 0.10 * n1(sc / max(12.0, w * 3.5), seed + 31.0);
  float tilt = 1.0 + (hash1(seed, 9.0) - 0.5) * 0.24 * q;

  // Parallel wax crayon lanes across stroke width (missing tip grooves on wider strokes)
  float laneK = 1.0;
  float laneOn = 1.0;
  float f = 0.5 + 0.5 * q;
  if ((flags & FLAG_LANES) != 0u || w >= 3.8) {
    float nLanes = clamp(floor(w * 0.72), 3.0, 9.0);
    float lf = f * nLanes + 0.18 * n1(sc / max(10.0, w * 3.2), seed + 41.0);
    float j = floor(lf);
    float u = fract(lf);
    float hJ = hash1(seed + 53.0, j);
    float lh = 0.74 + 0.42 * hJ + 0.12 * n1(sc / max(14.0, w * 4.0), seed + 100.0 + j);
    float groove = smoothstep(0.0, 0.18, u) * smoothstep(1.0, 0.82, u);
    // Occasional missing inner wax lane (chipped crayon tip)
    if (hJ < 0.14 && j > 0.5 && j < nLanes - 1.5 && pr < 1.05) {
      laneOn = mix(0.28, 1.0, smoothstep(0.25, 0.85, abs(u - 0.5) * 2.0));
    }
    laneK = mix(0.84, lh, 0.45 + 0.55 * groove);
  }

  float A = clamp((0.12 + 0.74 * pr) * setK * liftK * patchK * tilt * laneK * (1.0 - 0.36 * d * d), 0.0, 0.985);
  vec3 tc = tooth3(v_p, seed);
  float film;
  float wc = waxCover(tc.x, tc.z, A, film);

  // Subtle pale paper-peek drag streak on wider crayons
  vec3 col = v_colA.rgb;
  if (w > 4.2 && (flags & FLAG_LANES) != 0u) {
    float wi = floor(sc / max(24.0, w * 6.0));
    float sf = 0.16 + 0.68 * hash1(seed + 82.0, wi);
    if (hash1(seed + 80.0, wi) < 0.48 && abs(f - sf) < 0.055) {
      float lum = dot(col, vec3(0.3, 0.59, 0.11));
      col = mix(col, PAPER_COL, clamp(0.14 + 0.34 * pow(1.0 - lum, 2.0), 0.0, 0.46) * 0.5);
    }
  }
  vec3 c = waxColor(col, tc.y, film);
  float a = v_colA.a * cov * wc * laneOn;
  return vec4(c * a, a);
}

/** One pass of directional crayon hatching: overlapping wax ribbons with lanes & tooth. */
vec4 hatchPass(vec4 acc, int pass, bool isCross, float seed, float base, float lw, float gap, float dl, float k, float pr, float vary, bool radial, float skip) {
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
    // a hand does not hatch with a ruler: the lines waver and fan a little across the shape
    vec2 wq = v_p / (gap * 16.0) + seed * 0.13 + float(pass) * 3.7;
    vec2 pw = v_p + gap * 1.4 * vec2(n2(wq), n2(wq + 7.31));
    along = dot(pw, dir);
    across = dot(pw, vec2(-dir.y, dir.x));
  }
  float g = gap * (isCross ? 1.42 : 1.0);
  float hw = 0.5 * lw * (isCross ? 0.72 : pass == 0 ? 1.02 : 0.82);
  float pa = isCross ? 0.54 : pass == 0 ? 0.92 : 0.80;
  float pp = pr * (isCross ? 0.66 : pass == 0 ? 0.94 : 0.76);
  float cell = across / g + h0 * 7.0;
  float j0 = floor(cell);
  float aa = max(fwidth(across), 1e-4) * (1.0 + uSoft * 5.0);
  float best = 0.0;
  float bj = j0;
  float bd = 1.0;
  float bSign = 0.0;
  for (int n = -1; n <= 1; n++) {
    float j = j0 + float(n);
    // some lines are left out, more of them where the light falls: the paper breathes
    if (hash1(j * 2.3 + seed, float(pass) + 9.0) < skip) continue;
    float hj = hash1(j + seed * 13.0, float(pass) * 7.0 + 1.0);
    float hb = hash1(j - seed * 3.0, float(pass) * 5.0 + 2.0);
    float c = j + 0.5 + (hj - 0.5) * 0.36;
    float bend = (hb - 0.5) * lw * 0.58 * sin(along / (g * 9.0) + hj * 6.283);
    float signedDist = (cell - c) * g - bend;
    float dist = abs(signedDist);
    float cap = 0.0;
    if (dl > 0.0) {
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
      bSign = signedDist / max(hw, 1e-4);
    }
  }
  if (best <= 0.0) return acc;
  float tk = k + (hash1(bj, seed + 31.0 + float(pass)) - 0.5) * 0.1;
  vec3 col = hash1(bj * 3.1, seed + 17.0 + float(pass)) < tk ? v_colB : v_colA.rgb;
  if (vary > 0.0) {
    float sg = hash1(bj * 0.37, seed * 0.11 + float(pass) * 3.0) < 0.5 ? 1.0 : -1.0;
    col = shade(col, sg * vary * (pass % 2 == 0 ? 1.28 : 0.85));
  }
  // Subtle internal crayon lanes & pressure variation along each hatched band
  float laneMod = 0.86 + 0.24 * hash1(bj * 5.3 + floor((bSign * 0.5 + 0.5) * 3.5), seed + float(pass) * 11.0);
  float alongMod = 1.0 + 0.10 * n1(along / max(18.0, lw * 2.5), seed + bj * 0.71);
  vec3 tc;
  float film;
  float gr = grain(v_p, pp * laneMod * alongMod * (1.0 - 0.38 * min(1.0, bd * bd)), seed + float(pass) * 37.0, tc, film);
  vec3 wc = waxColor(col, tc.y, film);
  return over(acc, wc, pa * best * gr);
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
  // modelled by the drawing's light: k runs from the side facing it (0) to the far side (1)
  float lit = float(v_m1.w) / 255.0;
  float sh = lit > 0.0 ? k : 0.5;
  // organic hand-pressure mottling across broad crayon fills so large surfaces never feel flat
  float macro = n2(v_p * 0.011 + vec2(seed * 3.17, seed * 1.73));
  pr *= 1.0 + macro * 0.11;
  if (lit > 0.0) {
    pr *= mix(1.0, 0.62 + 0.78 * sh, lit);
    under *= mix(1.0, 0.72 + 0.5 * sh, lit);
  }
  if (radial) lw = gap / 0.62;
  vec4 acc = vec4(0.0);
  vec3 mixc = mix(v_colA.rgb, v_colB, k);
  bool single = distance(v_colA.rgb, v_colB) < 0.004;
  if (under > 0.0) {
    vec3 tc;
    float film;
    float gr = grain(v_p, 0.86 + macro * 0.08, seed + 91.0, tc, film);
    if (single && !radial) {
      acc = over(acc, v_colA.rgb, under * 0.42);
      acc = over(acc, waxColor(v_colA.rgb, tc.y, film), min(1.0, under * 0.78) * gr);
    } else {
      acc = over(acc, mixc, under * (radial ? 0.92 : 0.70));
      acc = over(acc, waxColor(mixc, tc.y, film), min(1.0, under * 0.42) * gr);
    }
  }
  for (int i = 0; i < 4; i++) {
    if (i >= passes + (cross ? 1 : 0)) break;
    float skip = (i == 0 ? 0.03 : 0.08) + 0.24 * lit * (1.0 - sh);
    acc = hatchPass(acc, i, cross && i == passes, seed, base, lw, gap, dl, k, pr, vary, radial, skip);
  }
  if (lit > 0.0 && !cross && !radial && passes < 3) {
    // the side away from the light gets a cross pass and cooler shadow; the lit side warms gently
    float w = lit * smoothstep(0.55, 0.95, sh);
    if (w > 0.01) acc = hatchPass(acc, passes, true, seed, base, lw, gap, dl, k, pr * w * 1.15, vary, radial, 0.06);
    acc.rgb *= mix(vec3(1.0), vec3(0.85, 0.87, 0.96), lit * smoothstep(0.45, 1.0, sh));
    acc.rgb *= mix(vec3(1.0), vec3(1.045, 1.022, 0.968), lit * smoothstep(0.42, 0.0, sh));
  }
  float a = v_colA.a;
  return acc * a;
}

vec4 solid() {
  float pr = float(v_m0.x) / 100.0;
  if (pr <= 0.0) {
    float a = v_colA.a;
    return vec4(v_colA.rgb * a, a);
  }
  vec3 tc;
  float film;
  float gr = grain(v_p, pr, float(v_m0.y), tc, film);
  vec3 c = waxColor(v_colA.rgb, tc.y, film);
  float a = v_colA.a * gr;
  return vec4(c * a, a);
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
    if (uVeil.w > 0.5) {
      // a veil comes apart stroke by stroke, last laid first gone, but sooner in the
      // middle of the portal than at its edge, through a front frayed at a small
      // scale; just before a stroke goes it pales toward the air behind it
      float r = clamp(length(v_p - uVeil.xy) / max(1.0, uVeil.z), 0.0, 1.0);
      float nz = 0.5 + 0.5 * n2(v_p * 0.09 - 7.7);
      float v = 0.58 * birth + 0.3 * (1.0 - r * r) + 0.12 * nz;
      // stretched a little so that nothing is gone at the very start and all is gone at the end
      float rv = uReveal * 1.08 - 0.04;
      float keep = 1.0 - smoothstep(rv - 0.03, rv + 0.005, v);
      float front = smoothstep(rv - 0.1, rv, v);
      c.rgb = mix(c.rgb, uVeilTo * c.a, front * 0.35);
      a *= keep;
    } else {
      a *= 1.0 - smoothstep(uReveal - 0.02, uReveal + 0.004, birth);
    }
  }
  // Tactile wax relief & pressed paper fiber shading (kept gentler on crisp pen ink & radial lights)
  if (tool != 4u) {
    bool isPen = (tool == 0u || tool == 1u) && ((v_m1.x & FLAG_CORE) != 0u);
    vec3 un = c.rgb / max(0.02, c.a);
    float luma = dot(un, vec3(0.299, 0.587, 0.114));
    float chroma = max(un.r, max(un.g, un.b)) - min(un.r, min(un.g, un.b));
    float h0 = c.a * (0.45 + chroma * 0.42 + (1.0 - abs(luma - 0.55)) * 0.18);
    vec3 tp = tooth3(v_p * 1.15, 5.0);
    float tt = tp.x;
    float reliefK = isPen ? 0.55 : 2.1;
    float dHx = -dFdx(h0) * reliefK - dFdx(tt) * 0.34;
    float dHy = dFdy(h0) * reliefK + dFdy(tt) * 0.34;
    vec3 N = normalize(vec3(dHx, dHy, 1.0));
    vec3 L = normalize(uLightDir);
    vec3 H = normalize(L + vec3(0.0, 0.0, 1.0));
    float diffuse = clamp((dot(N, L) + 0.85) / 1.85, 0.0, 1.0);
    float paper = mix(0.955, 1.045, tt);
    float sheen = isPen ? 0.0 : pow(max(dot(N, H), 0.0), 22.0) * smoothstep(0.32, 0.84, h0) * 0.085;
    c.rgb = c.rgb * ((0.78 + 0.26 * diffuse) * paper) + vec3(1.0, 0.968, 0.895) * (sheen * c.a);
  }
  float g = float(v_m0.z) / 255.0;
  if (g > 0.0) c.rgb *= 1.0 + g * uFlick * (0.75 + 0.25 * n2(v_p * 0.03 + uTime * 1.6));
  if (uHaze.a > 0.0) {
    // aerial perspective: further is paler, flatter and nearer the colour of the air
    vec3 un = c.rgb / max(0.002, c.a);
    float l = dot(un, vec3(0.299, 0.587, 0.114));
    un = mix(un, vec3(l), uHaze.a * 0.45);
    un = mix(un, uHaze.rgb, uHaze.a);
    c.rgb = un * c.a;
  }
  frag = c * a;
}
`;
