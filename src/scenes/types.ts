import type { Pt } from '../engine/geom';
import { Painter } from '../engine/painter';
import { ERAS } from '../data/eras';
import { DIAG } from '../render/camera';

export interface SceneDef {
  id: string;
  paper?: string;
  /** The portal, in scene units: the next drawing shows through it. */
  hole: Pt[];
  draw(p: Painter): void;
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
