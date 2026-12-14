import { compilePuzzle } from '../engine/puzzle';
import { expresId, expresInput, type ExpresEntry } from '../engine/variant';
import { expresTier } from '../engine/difficulty';
import { withPrep } from '../engine/text';
import type { Puzzle } from '../engine/types';
import { INPUTS } from './puzzles';
import { variantStory } from './daily';
import casos from './expres/casos.json';

const BASE = import.meta.env.BASE_URL;

/**
 * Casos exprés: partidas de pocos minutos en un rincón de un plano, con parte del reparto, pistas directas
 * y sin suponer. Son la rampa antes de la Temporada 1. La colección va numerada (x-01…); además hay uno cada día.
 */
export const EXPRES: ExpresEntry[] = (casos as unknown as ExpresEntry[]).filter((e) => !!INPUTS[e.base]);

const compiled = new Map<string, Puzzle | null>();
/** Caso exprés listo para jugar (o null si su dato no encaja con el plano: mejor «sin caso» que romper la web). */
export function expresPuzzle(e: ExpresEntry): Puzzle | null {
  const id = expresId(e);
  if (compiled.has(id)) return compiled.get(id)!;
  const base = INPUTS[e.base];
  let p: Puzzle | null = null;
  if (base) {
    try {
      p = compilePuzzle(expresInput(base, e));
      const victim = p.cast.find((c) => c.victim)!;
      const n = p.cast.length - 1;
      p.story = variantStory(p, `Versión exprés de «${base.title}»: un rincón del plano, ${n} sospechosos y pistas directas. Han encontrado sin vida ${withPrep('a', victim)}. ¿Quién estaba a solas con ${victim.gender === 'f' ? 'ella' : 'él'}?`);
    } catch (err) {
      console.warn(`Caso exprés ${id} no válido: ${(err as Error).message}`);
      p = null;
    }
  }
  compiled.set(id, p);
  return p;
}

export const getExpres = (n: number) => EXPRES.find((e) => e.n === n);
export const nextExpres = (n: number) => EXPRES.find((e) => e.n === n + 1) ?? null;
/** «2 min», «5 min», «8 min». */
export const expresMinutes = (size: number) => `${expresTier(size).minutes} min`;
export const isExpresId = (id: string) => /^x-\d+$/.test(id);
export const isExpresDailyId = (id: string) => /^xd-\d{4}-\d{2}-\d{2}$/.test(id);
export const expresDailyId = (date: string) => `xd-${date}`;

// ------------------------------------------------------------- el exprés del día

const monthCache = new Map<string, Promise<Record<string, ExpresEntry>>>();
export function loadExpresMonth(ym: string): Promise<Record<string, ExpresEntry>> {
  if (!monthCache.has(ym)) {
    monthCache.set(ym, fetch(`${BASE}expres/${ym}.json`).then((r) => (r.ok ? r.json() : {})).catch(() => ({})));
  }
  return monthCache.get(ym)!;
}

export async function loadExpresEntry(date: string): Promise<ExpresEntry | null> {
  const month = await loadExpresMonth(date.slice(0, 7));
  return month[date] ?? null;
}

/** Carga un exprés por su id de partida («x-07» o «xd-2026-11-16»). */
export async function loadExpresById(id: string): Promise<Puzzle | null> {
  if (isExpresId(id)) {
    const e = getExpres(Number(id.slice(2)));
    return e ? expresPuzzle(e) : null;
  }
  if (isExpresDailyId(id)) {
    const e = await loadExpresEntry(id.slice(3));
    return e ? expresPuzzle(e) : null;
  }
  return null;
}
