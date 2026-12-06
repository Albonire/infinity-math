import { circle, Pt } from '../engine/geom';
import { Painter } from '../engine/painter';
import { ERAS } from '../data/eras';

export interface SceneDef {
  id: string;
  paper?: string;
  draw(p: Painter): void;
}

export function portalOf(id: string): { x: number; y: number; r: number } {
  const era = ERAS.find((e) => e.id === id);
  if (!era) throw new Error(`unknown era ${id}`);
  return era.portal;
}

export function portalShape(id: string, n = 64): Pt[] {
  const { x, y, r } = portalOf(id);
  return circle(x, y, r, n);
}
