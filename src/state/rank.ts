import { useMemo, useSyncExternalStore } from 'react';
import { load, save } from './storage';
import { useProgressStore, wasSolved, type CaseProgress } from './progress';
import { getPuzzle } from '../data/puzzles';
import { EXPRES } from '../data/expres';
import { todayIso } from '../data/daily';
import type { Level } from '../engine/types';

type Store = Record<string, CaseProgress>;

/**
 * Rango de detective: se calcula del progreso (no se guarda aparte), así que viaja con la cuenta.
 * Todo lo que se resuelve da puntos: más cuanto más difícil y con más estrellas.
 */
export const RANKS: { xp: number; title: string }[] = [
  { xp: 0, title: 'Aspirante' },
  { xp: 30, title: 'Agente en prácticas' },
  { xp: 100, title: 'Agente' },
  { xp: 250, title: 'Oficial' },
  { xp: 500, title: 'Subinspector' },
  { xp: 900, title: 'Inspector' },
  { xp: 1500, title: 'Inspector jefe' },
  { xp: 2400, title: 'Comisario' },
  { xp: 3800, title: 'Comisario principal' },
  { xp: 6000, title: 'Jefe superior' },
  { xp: 9000, title: 'Comisario general' },
  { xp: 13000, title: 'Leyenda de la comisaría' },
];

/** Nivel del caso del día según el día de la semana (igual que scripts/daily.ts). */
const WEEK_LEVEL: Record<number, Level> = { 1: 1, 2: 2, 3: 3, 4: 3, 5: 4, 6: 5, 0: 4 };
const weekdayOf = (date: string) => {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(y, m - 1, d).getDay();
};
const EXPRES_XP: Record<number, number> = { 5: 15, 6: 25, 7: 35 };
const expresSize = new Map(EXPRES.map((e) => [e.n, e.size]));

/** Puntos base de una partida según su clave de progreso (sin contar las estrellas). */
export function baseXp(id: string): number {
  if (id === 'tutorial') return 20;
  if (id.startsWith('lesson-')) return 15;
  if (id.startsWith('xd-')) return 25;
  if (id.startsWith('x-')) return EXPRES_XP[expresSize.get(Number(id.slice(2))) ?? 5] ?? 15;
  if (id.startsWith('d-')) return 30 * WEEK_LEVEL[weekdayOf(id.slice(2))];
  const p = getPuzzle(id);
  return p ? 50 * p.level : 0;
}

/** Puntos que da (o daría) una partida resuelta: las estrellas suman un 20 % cada una y resolver el del día en su día, 10 más. */
export function caseXp(id: string, c: CaseProgress | undefined): number {
  if (!wasSolved(c)) return 0;
  const base = baseXp(id);
  const stars = Math.max(1, Math.min(3, c?.stars ?? 1));
  const t = c?.firstSolvedAt ?? c?.solvedAt;
  const onDay = (id.startsWith('d-') || id.startsWith('xd-')) && !!t && todayIso(new Date(t)) === id.slice(id.indexOf('-') + 1);
  return Math.round(base * (1 + 0.2 * (stars - 1))) + (onDay ? 10 : 0);
}

export function totalXp(store: Store): number {
  let xp = 0;
  for (const [id, c] of Object.entries(store)) xp += caseXp(id, c);
  return xp;
}

export interface RankInfo {
  /** 1 = Aspirante. */
  level: number;
  title: string;
  xp: number;
  /** Puntos donde empieza este rango y donde empieza el siguiente (null en el último). */
  from: number;
  to: number | null;
  next: string | null;
  /** 0–1 dentro del rango actual. */
  pct: number;
}

export function rankFor(xp: number): RankInfo {
  let k = 0;
  while (k < RANKS.length - 1 && xp >= RANKS[k + 1].xp) k++;
  const from = RANKS[k].xp;
  const nx = RANKS[k + 1];
  return { level: k + 1, title: RANKS[k].title, xp, from, to: nx?.xp ?? null, next: nx?.title ?? null, pct: nx ? (xp - from) / (nx.xp - from) : 1 };
}

export const rankInfo = (store: Store) => rankFor(totalXp(store));

export function useRank(): RankInfo {
  const store = useProgressStore();
  return useMemo(() => rankInfo(store), [store]);
}

// ------------------------------------------------------------- ascensos: el último rango celebrado

let seen = load<number>('rank-seen', 0);
const listeners = new Set<() => void>();
export function getRankSeen() { return seen; }
export function setRankSeen(level: number) {
  if (level === seen) return;
  seen = level;
  save('rank-seen', seen);
  listeners.forEach((l) => l());
}
export function useRankSeen(): number {
  return useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l); }, () => seen, () => seen);
}
