import type { Clue, Level, PuzzleInput } from './types';

/** Mapa en espejo (izquierda ↔ derecha): mismas zonas y objetos, otra distribución. */
export function mirrorInput(input: PuzzleInput): PuzzleInput {
  const s = input.size;
  const flip = (rows: string[] | undefined) => rows?.map((row) => [...row].reverse().join(''));
  const legend = Object.fromEntries(Object.entries(input.legend).map(([k, v]) => {
    if (typeof v === 'string' || !v.facing) return [k, v];
    const facing = v.facing === 'E' ? 'W' : v.facing === 'W' ? 'E' : v.facing;
    return [k, { ...v, facing }];
  }));
  const solution = input.solution
    ? Object.fromEntries(Object.entries(input.solution).map(([id, [r, c]]) => [id, [r, s - 1 - c] as [number, number]]))
    : input.solution;
  const pins = input.pins
    ? Object.fromEntries(Object.entries(input.pins).map(([id, pin]) => [id, pin.cells ? { ...pin, cells: pin.cells.map(([r, c]) => [r, s - 1 - c] as [number, number]) } : pin]))
    : undefined;
  return { ...input, layout: flip(input.layout)!, objects: flip(input.objects)!, floors: flip(input.floors), legend, solution, pins };
}

/** Datos publicados de un caso del día (public/daily/AAAA-MM.json). */
export interface DailyEntry {
  date: string;
  base: string;
  mirror: boolean;
  level: Level;
  solution: Record<string, [number, number]>;
  clues: Record<string, Clue[]>;
  score: number;
  steps: number;
}

/** Definición completa de un caso del día a partir del caso base. */
export function dailyInput(base: PuzzleInput, e: Pick<DailyEntry, 'date' | 'mirror' | 'level' | 'solution' | 'clues'>): PuzzleInput {
  const src = e.mirror ? mirrorInput(base) : base;
  return {
    ...src,
    id: `d-${e.date}`,
    num: 0,
    level: e.level,
    solution: e.solution,
    clues: e.clues,
    cast: src.cast.map((ch) => ({ ...ch, clues: [] })),
    pins: undefined,
    wantMurderer: undefined,
    art: base.id,
    meta: { kind: 'daily', date: e.date, base: base.id, mirror: e.mirror },
  };
}

/** Recorta una ventana cuadrada del plano: las zonas que quedan fuera desaparecen. */
export function cropInput(input: PuzzleInput, r0: number, c0: number, size: number): PuzzleInput {
  const cut = (rows: string[] | undefined) => rows?.slice(r0, r0 + size).map((row) => row.slice(c0, c0 + size));
  const layout = cut(input.layout)!;
  const keys = new Set(layout.join(''));
  const rooms = Object.fromEntries(Object.entries(input.rooms).filter(([k]) => keys.has(k)));
  return { ...input, size, layout, objects: cut(input.objects)!, floors: cut(input.floors), rooms };
}

/** Datos de un caso exprés (colección: src/data/expres/casos.json; del día: public/expres/AAAA-MM.json). */
export interface ExpresEntry {
  /** Número en la colección (1…) o, en los del día, 0. */
  n: number;
  /** Fecha, solo en los del día. */
  date?: string;
  base: string;
  mirror?: boolean;
  /** Ventana del plano: fila y columna de la esquina y lado. */
  r0: number;
  c0: number;
  size: number;
  /** Quiénes juegan (con la víctima). */
  cast: string[];
  /** En coordenadas de la ventana. */
  solution: Record<string, [number, number]>;
  clues: Record<string, Clue[]>;
  score: number;
  steps: number;
}

export const expresId = (e: Pick<ExpresEntry, 'n' | 'date'>) => (e.date ? `xd-${e.date}` : `x-${String(e.n).padStart(2, '0')}`);

/** Plano y reparto de un caso exprés, sin pistas ni solución (lo que usa el generador). */
export function expresBoard(base: PuzzleInput, e: Pick<ExpresEntry, 'n' | 'date' | 'mirror' | 'r0' | 'c0' | 'size' | 'cast'>): PuzzleInput {
  const src = cropInput(e.mirror ? mirrorInput(base) : base, e.r0, e.c0, e.size);
  const cast = e.cast.map((id) => {
    const ch = src.cast.find((c) => c.id === id);
    if (!ch) throw new Error(`Exprés de ${base.id}: no existe ${id}`);
    return { ...ch, clues: [], groups: undefined };
  });
  return {
    ...src,
    id: expresId(e),
    num: e.n,
    level: 1,
    cast,
    groups: undefined,
    rules: undefined,
    clues: undefined,
    solution: undefined as never,
    pins: undefined,
    wantMurderer: undefined,
    art: base.art ?? base.id,
    meta: { kind: 'expres', base: base.id, ...(e.date ? { date: e.date } : { n: e.n }) },
  };
}

/** Definición completa de un caso exprés a partir del caso base. */
export function expresInput(base: PuzzleInput, e: ExpresEntry): PuzzleInput {
  return { ...expresBoard(base, e), solution: e.solution, clues: e.clues };
}
