import type { Puzzle } from '../engine/types';
import { levelInfo } from './puzzles';

/** Los casos exprés no son de ninguna temporada: tienen su propio rótulo y color. */
export const EXPRES_LEVEL = { name: 'Exprés', color: '#a78bfa' };

/** Nivel del caso para rótulos y colores («Muy fácil», «Exprés»…). */
export const caseLevel = (p: Puzzle): { name: string; color: string } => (p.meta?.kind === 'expres' ? EXPRES_LEVEL : levelInfo(p.level));

/** Etiqueta corta del caso: «Nº 06», «Caso del día · 20/10», «Exprés nº 03», «Academia · Lección 3», «Tutorial». */
export function caseTag(p: Puzzle): string {
  const m = p.meta;
  if (m?.kind === 'daily') return `Caso del día · ${m.date.slice(8, 10)}/${m.date.slice(5, 7)}`;
  if (m?.kind === 'lesson') return `Academia · Lección ${m.lesson.replace(/\D/g, '')}`;
  if (m?.kind === 'tutorial') return 'Tutorial';
  if (m?.kind === 'expres') return m.date ? `Exprés del día · ${m.date.slice(8, 10)}/${m.date.slice(5, 7)}` : `Exprés nº ${String(m.n ?? p.num).padStart(2, '0')}`;
  return `Nº ${String(p.num).padStart(2, '0')}`;
}

/** Ruta (hash) donde se juega el caso. */
export function caseRoute(p: Puzzle): string {
  const m = p.meta;
  if (m?.kind === 'daily') return `/diario/${m.date}`;
  if (m?.kind === 'lesson') return `/academia/${m.lesson}`;
  if (m?.kind === 'tutorial') return '/tutorial';
  if (m?.kind === 'expres') return m.date ? `/expres/${m.date}` : `/expres/${String(m.n ?? p.num).padStart(2, '0')}`;
  return `/caso/${p.id}`;
}

export const isRegularCase = (p: Puzzle) => !p.meta;
