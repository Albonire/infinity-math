import { ERAS } from '../data/eras';
import { alejandria } from './alejandria';
import { babilonia } from './babilonia';
import { bagdad } from './bagdad';
import { cantor } from './cantor';
import { copan } from './copan';
import { descartes } from './descartes';
import { egipto } from './egipto';
import { godel } from './godel';
import { euler } from './euler';
import { hoy } from './hoy';
import { india } from './india';
import { ishango } from './ishango';
import { lovelace } from './lovelace';
import { mandelbrot } from './mandelbrot';
import { newton } from './newton';
import { noether } from './noether';
import { pisa } from './pisa';
import { siracusa } from './siracusa';
import { turing } from './turing';
import { wei } from './wei';
import { SceneDef } from './types';

const ALL: SceneDef[] = [ishango, babilonia, egipto, alejandria, siracusa, wei, india, copan, bagdad, pisa, descartes, newton, euler, lovelace, cantor, noether, godel, turing, mandelbrot, hoy];

/** Drawings in the order of the story (the same order as ERAS). */
export const SCENES: SceneDef[] = ERAS.map((e) => {
  const scene = ALL.find((s) => s.id === e.id);
  if (!scene) throw new Error(`missing drawing for ${e.id}`);
  return scene;
});
