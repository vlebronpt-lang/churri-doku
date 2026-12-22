import type { CharacterDef, Puzzle } from './types';

/** Carpeta de ilustraciones de un caso: la suya o la del caso del que las toma prestadas (`art`). */
export const artId = (p: Pick<Puzzle, 'id' | 'art'>) => p.art ?? p.id;

/**
 * Ruta del retrato de un personaje dentro de `img/portraits` (sin extensión). Las secuelas reutilizan retratos de su
 * primer caso (`ch.portrait`), así que el archivo no siempre está en la carpeta del propio caso: todo el que necesite
 * la ruta (la pantalla, la descarga para jugar sin conexión) tiene que pasar por aquí.
 */
export const portraitPath = (p: Pick<Puzzle, 'id' | 'art'>, ch: Pick<CharacterDef, 'id' | 'portrait'>) => ch.portrait ?? `${artId(p)}/${ch.id}`;
