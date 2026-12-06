import type { Pt } from '../engine/geom';
import { Painter } from '../engine/painter';
import { Atmos, atmosFor } from '../engine/palette';
import { ERAS } from '../data/eras';
import { DIAG } from '../render/camera';

export interface SceneDef {
  id: string;
  /** Colour of the sheet: toned paper sets the key of the whole drawing. */
  paper?: string;
  /** Light, air and colour grade of the drawing (defaults: light from the upper left, air of the paper). */
  atmos?: Partial<Atmos>;
  /** The portal, in scene units: the next drawing shows through it. */
  hole: Pt[];
  draw(p: Painter): void;
}

/** A drawing's paper and atmosphere, with the defaults filled in. */
export function sceneAtmos(s: SceneDef): { paper: string; atmos: Atmos } {
  const paper = s.paper ?? '#f5f0e3';
  return { paper, atmos: atmosFor(paper, s.atmos) };
}

/** Portal centre and zoom ratio of a drawing. */
export function portalOf(id: string): { x: number; y: number; k: number } {
  const era = ERAS.find((e) => e.id === id);
  if (!era) throw new Error(`unknown era ${id}`);
  return { x: era.portal.x, y: era.portal.y, k: era.ratio };
}

/**
 * Radius the portal must keep clear around its centre: at the end of a step the
 * screen's half diagonal, DIAG / k units of this drawing, has to be all portal.
 */
export function clearRadius(k: number): number {
  return (DIAG / k) * 1.03;
}
