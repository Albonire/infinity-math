/**
 * Rasterises drawings: first a dry run to measure the layers, then, per level of
 * detail, every layer that level needs into its own canvas. Shared by the worker
 * and the main-thread fallback.
 */
import type { Pt } from '../engine/geom';
import { AnyCanvas, Ctx2D, Hot, LayerSpec, MakeCanvas, RasterPainter, Target } from '../engine/painter';
import { LINKS } from '../data/eras';
import { SCENES } from '../scenes';
import { sceneAtmos } from '../scenes/types';
import type { Atmos } from '../engine/palette';
import { LEVELS, LodPlan, planLayer } from './camera';
import { StrokePainter } from '../engine/stroke/emit';
import type { LayerMesh } from '../engine/stroke/mesh';
/** Side maps (drawing order, wind, glow) are kept small: they only steer effects. */
const AUX_MAX = 512;

export interface SceneMeta {
  index: number;
  paper: string;
  /** Light and air of the drawing. */
  atmos: Atmos;
  hole: Pt[];
  layers: LayerSpec[];
  /** Per layer, its levels of detail. */
  plans: LodPlan[][];
  /** Shapes that set puppets off when tapped. */
  hots: Hot[];
}

export interface Sizes {
  base: number;
  hi: number;
}

const metaCache = new Map<string, SceneMeta>();

function grow(spec: LayerSpec): number {
  const a = spec.anim;
  if (!a) return 0;
  let g = 0;
  if (a.move) g = Math.max(Math.abs(a.move[0]), Math.abs(a.move[1]));
  if (a.wander) g = Math.max(g, Math.abs(a.wander[0]), Math.abs(a.wander[1]));
  // a tap makes drifting things jump (up to 40 units); eyes lean toward the pointer
  if (a.move || a.wander) g += 40;
  if (a.look) g = Math.max(g, a.look.r);
  return g + 4;
}

export function sceneMeta(index: number, sizes: Sizes, makeCanvas: MakeCanvas): SceneMeta {
  const key = `${index}|${sizes.base}|${sizes.hi}`;
  const hit = metaCache.get(key);
  if (hit) return hit;
  const scene = SCENES[index];
  const dry = new RasterPainter(makeCanvas, { dry: true });
  scene.draw(dry);
  const layers = dry.layers.filter((l) => l.box && (l.count > 0 || !!l.sprite));
  const link = LINKS[index];
  const plans = layers.map((l) => {
    if (l.sprite) return [];
    // spinning layers rotate their whole box, so plan the circle around the pivot
    let box = l.box;
    if (box && l.anim?.spin) {
      const [px, py] = l.anim.pivot;
      const r = Math.max(Math.hypot(box.x0 - px, box.y0 - py), Math.hypot(box.x1 - px, box.y0 - py), Math.hypot(box.x0 - px, box.y1 - py), Math.hypot(box.x1 - px, box.y1 - py));
      box = { x0: px - r, y0: py - r, x1: px + r, y1: py + r };
    }
    return planLayer(box, l.rho, link, LEVELS, sizes, grow(l));
  });
  const { paper, atmos } = sceneAtmos(scene);
  const meta: SceneMeta = { index, paper, atmos, hole: scene.hole, layers, plans, hots: dry.hots };
  metaCache.set(key, meta);
  return meta;
}

export interface RenderedLayer {
  layer: number;
  crop: LodPlan['crop'];
  canvas: AnyCanvas;
}

export interface RenderedAux {
  layer: number;
  crop: LodPlan['crop'];
  w: number;
  h: number;
  /** RGBA: drawing order, wind, glow, 255. */
  data: Uint8ClampedArray;
}

/** Draws every layer that has the given level of detail. Level 0 also returns the side maps. */
export function renderLevel(meta: SceneMeta, lod: number, makeCanvas: MakeCanvas): { layers: RenderedLayer[]; aux: RenderedAux[] } {
  const scene = SCENES[meta.index];
  const counts = new Map(meta.layers.map((l) => [l.name, l.count]));
  const byName = new Map<string, { li: number; plan: LodPlan }>();
  meta.layers.forEach((l, li) => {
    if (l.sprite) return;
    const plan = meta.plans[li].find((p) => p.lod === lod);
    if (plan) byName.set(l.name, { li, plan });
  });
  const made: Array<{ li: number; plan: LodPlan; canvas: AnyCanvas; birth?: AnyCanvas; fx?: AnyCanvas; aw: number; ah: number }> = [];
  const targetOf = (spec: LayerSpec): Target | null => {
    const hit = byName.get(spec.name);
    if (!hit) return null;
    const { plan } = hit;
    const canvas = makeCanvas(plan.w, plan.h);
    const ctx = canvas.getContext('2d', { alpha: true }) as Ctx2D;
    const cw = plan.crop.x1 - plan.crop.x0;
    const ch = plan.crop.y1 - plan.crop.y0;
    const px = plan.w / cw;
    ctx.setTransform(px, 0, 0, plan.h / ch, -plan.crop.x0 * px, (-plan.crop.y0 * plan.h) / ch);
    ctx.imageSmoothingEnabled = true;
    const t: Target = { ctx, view: plan.crop, px };
    const rec: (typeof made)[number] = { li: hit.li, plan, canvas, aw: 0, ah: 0 };
    if (lod === 0) {
      const as = Math.min(1, AUX_MAX / Math.max(plan.w, plan.h));
      const aw = Math.max(2, Math.round(plan.w * as));
      const ah = Math.max(2, Math.round(plan.h * as));
      const birth = makeCanvas(aw, ah);
      const fx = makeCanvas(aw, ah);
      const apx = aw / cw;
      for (const c of [birth, fx]) {
        const x = c.getContext('2d', { alpha: true, willReadFrequently: true }) as Ctx2D;
        x.setTransform(apx, 0, 0, ah / ch, -plan.crop.x0 * apx, (-plan.crop.y0 * ah) / ch);
      }
      t.birth = birth.getContext('2d') as Ctx2D;
      t.fx = fx.getContext('2d') as Ctx2D;
      t.auxPx = apx;
      Object.assign(rec, { birth, fx, aw, ah });
    }
    made.push(rec);
    return t;
  };
  const painter = new RasterPainter(makeCanvas, { targetOf, counts });
  scene.draw(painter);

  made.sort((a, b) => a.li - b.li);
  const layers: RenderedLayer[] = made.map((m) => ({ layer: m.li, crop: m.plan.crop, canvas: m.canvas }));
  const aux: RenderedAux[] = [];
  for (const m of made) {
    if (!m.birth || !m.fx) continue;
    const b = (m.birth.getContext('2d') as Ctx2D).getImageData(0, 0, m.aw, m.ah).data;
    const x = (m.fx.getContext('2d') as Ctx2D).getImageData(0, 0, m.aw, m.ah).data;
    const out = new Uint8ClampedArray(m.aw * m.ah * 4);
    for (let i = 0; i < out.length; i += 4) {
      out[i] = b[i];
      out[i + 1] = x[i];
      out[i + 2] = x[i + 1];
      out[i + 3] = 255;
    }
    aux.push({ layer: m.li, crop: m.plan.crop, w: m.aw, h: m.ah, data: out });
  }
  return { layers, aux };
}

/**
 * Builds a drawing for the stroke engine: every layer as triangles, in one go (the
 * GPU draws them sharp at any depth, so there are no levels of detail).
 */
export function strokeScene(index: number): { meta: SceneMeta; meshes: Array<{ layer: number; mesh: LayerMesh }> } {
  const scene = SCENES[index];
  const { paper, atmos } = sceneAtmos(scene);
  const p = new StrokePainter({ atmos });
  scene.draw(p);
  const out = p.finish();
  const meta: SceneMeta = { index, paper, atmos, hole: scene.hole, layers: out.layers.map((l) => l.spec), plans: out.layers.map(() => []), hots: out.hots };
  return { meta, meshes: out.layers.map((l, i) => ({ layer: i, mesh: l.mesh })) };
}
