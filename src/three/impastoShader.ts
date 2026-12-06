import * as THREE from 'three';

export interface ImpastoUniforms {
  [uniform: string]: THREE.IUniform<unknown>;
  uColorMap: THREE.IUniform<THREE.Texture>;
  uDataMap: THREE.IUniform<THREE.Texture>;
  uLinenMap: THREE.IUniform<THREE.Texture>;
  uTexelSize: THREE.IUniform<number>;
  uOpacity: THREE.IUniform<number>;
  uLayerScale: THREE.IUniform<number>;
  uLightDir: THREE.IUniform<THREE.Vector3>;
}

const IMPASTO_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vWorldPos;

  void main() {
    vUv = uv;
    vec4 worldPosition = modelMatrix * vec4(position, 1.0);
    vWorldPos = worldPosition.xyz;
    gl_Position = projectionMatrix * viewMatrix * worldPosition;
  }
`;

const IMPASTO_FRAGMENT_SHADER = /* glsl */ `
  precision highp float;

  uniform sampler2D uColorMap;
  uniform sampler2D uDataMap;
  uniform sampler2D uLinenMap;
  uniform float uTexelSize;
  uniform float uOpacity;
  uniform float uLayerScale;
  uniform vec3 uLightDir;

  varying vec2 vUv;
  varying vec3 vWorldPos;

  void main() {
    vec4 dataCenter = texture2D(uDataMap, vUv);
    float pigmentH = dataCenter.r;
    float oiliness = dataCenter.g;
    float portalRaw = dataCenter.b;

    // Multi-octave linen / cold-press cotton paper weave that stays fine and crisp at any zoom depth
    float scaleLog = log2(max(0.25, uLayerScale));
    float octave0 = floor(scaleLog);
    float fracOct = fract(scaleLog);
    float tileA = 8.0 * pow(2.0, max(0.0, octave0));
    float tileB = tileA * 2.0;

    vec3 linenA = texture2D(uLinenMap, vUv * tileA).rgb;
    vec3 linenB = texture2D(uLinenMap, vUv * tileB).rgb;
    vec3 linen = mix(linenA, linenB, smoothstep(0.18, 0.82, fracOct));

    float weaveH = linen.r;
    float paperGrain = linen.g;
    float weaveAO = linen.b;

    // Clean organic hand-drawn portal aperture opening into the next nested era
    float portalEdgeNoise = (weaveH - 0.5) * 0.10 + (paperGrain - 0.5) * 0.06;
    float portalAlpha = 1.0 - smoothstep(0.36, 0.86, portalRaw + portalEdgeNoise);
    float finalAlpha = uOpacity * portalAlpha;
    if (finalAlpha < 0.015) {
      discard;
    }

    // Sample bright crayon/oil storybook illustration color (sRGB -> linear)
    vec3 albedoSrgb = texture2D(uColorMap, vUv).rgb;
    vec3 albedo = pow(max(albedoSrgb, vec3(0.0001)), vec3(2.2));

    // Authentic dry wax-crayon tooth: lets tiny specks of warm cream cotton paper show in weave valleys
    vec3 warmPaperLinear = vec3(0.91, 0.86, 0.75);
    float crayonDryness = 1.0 - oiliness;
    float valleySkip = smoothstep(0.46, 0.12, weaveH + (paperGrain - 0.5) * 0.16);
    float toothReveal = crayonDryness * valleySkip * 0.22 * smoothstep(0.18, 0.72, pigmentH);
    albedo = mix(albedo, mix(albedo, warmPaperLinear, 0.52), toothReveal);

    // Fast 2-tap forward-difference tactile impasto normal from pigment thickness + woven paper/linen tooth
    float stepUv = uTexelSize * 1.65;
    float hR = texture2D(uDataMap, vUv + vec2(stepUv, 0.0)).r;
    float hU = texture2D(uDataMap, vUv + vec2(0.0, stepUv)).r;

    float wStep = 0.0022;
    float wR = texture2D(uLinenMap, (vUv + vec2(wStep, 0.0)) * tileA).r;
    float wU = texture2D(uLinenMap, (vUv + vec2(0.0, wStep)) * tileA).r;

    // Thick oil pastel fills weave slightly while crayon preserves crisp paper grain
    float weaveStrength = mix(0.42, 0.18, clamp(pigmentH * oiliness, 0.0, 1.0));
    float impastoScale = 1.65;
    float dHx = (pigmentH - hR) * impastoScale + (weaveH - wR) * weaveStrength;
    float dHy = (pigmentH - hU) * impastoScale + (weaveH - wU) * weaveStrength;
    vec3 normal = normalize(vec3(dHx, dHy, 1.0));

    // Bright, sunlit atelier daylight (preserves vibrant joyful storybook colors without muddying)
    vec3 L = normalize(uLightDir);
    vec3 V = normalize(cameraPosition - vWorldPos);
    vec3 H = normalize(L + V);

    float wrapDiff = clamp((dot(normal, L) + 0.72) / 1.72, 0.0, 1.0);
    float microTooth = mix(0.95, 1.04, weaveAO);

    // Subtle velvety oil-pastel sheen exclusively on thicker waxy/oil crests
    float spec = pow(max(dot(normal, H), 0.0), 22.0) * oiliness * smoothstep(0.35, 0.92, pigmentH) * 0.14;

    // Gentle sunlit shading keeps colors bright, rich, and tactile
    vec3 lit = albedo * (0.42 + 0.66 * wrapDiff) * microTooth;
    lit += vec3(1.0, 0.96, 0.88) * spec;

    // Linear -> sRGB output (clean soft saturation preservation)
    vec3 srgbOut = pow(clamp(lit, 0.0, 1.0), vec3(1.0 / 2.2));
    gl_FragColor = vec4(srgbOut, finalAlpha);
  }
`;

export function createImpastoMaterial(
  colorMap: THREE.Texture,
  dataMap: THREE.Texture,
  linenMap: THREE.Texture,
  textureSize: number
): THREE.ShaderMaterial {
  const uniforms: ImpastoUniforms = {
    uColorMap: { value: colorMap },
    uDataMap: { value: dataMap },
    uLinenMap: { value: linenMap },
    uTexelSize: { value: 1 / textureSize },
    uOpacity: { value: 1 },
    uLayerScale: { value: 1 },
    uLightDir: { value: new THREE.Vector3(-0.38, 0.46, 0.88).normalize() },
  };

  return new THREE.ShaderMaterial({
    uniforms,
    vertexShader: IMPASTO_VERTEX_SHADER,
    fragmentShader: IMPASTO_FRAGMENT_SHADER,
    transparent: true,
    depthWrite: false,
    depthTest: true,
    side: THREE.FrontSide,
  });
}
