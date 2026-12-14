import type { CaseProgress } from './progress';
import { wasSolved } from './progress';
import { streakInfo, solvedOnDay } from './streak';
import { rankInfo } from './rank';
import { LEVELS, PUZZLES } from '../data/puzzles';
import { EXPRES } from '../data/expres';
import { LESSONS } from '../data/academy';
import { todayIso } from '../data/daily';
import { expresId } from '../engine/variant';

type Store = Record<string, CaseProgress>;

/** Un objetivo cercano: lo siguiente que merece la pena hacer, con a dónde lleva. */
export interface Goal {
  id: string;
  icon: string;
  text: string;
  /** Detalle corto: «faltan 2», «120 puntos»… */
  note?: string;
  route: string;
  /** 0–1 si tiene barra de progreso. */
  pct?: number;
}

const pad = (n: number) => String(n).padStart(2, '0');
const inPlay = (c?: CaseProgress) => !!c && !c.solved && !!c.board && Object.keys(c.board.placed).length > 0;

/** Partida a medias más reciente (de cualquier tipo), con su ruta. */
export function resumeTarget(store: Store): { id: string; route: string; label: string } | null {
  const open = Object.entries(store).filter(([, c]) => inPlay(c)).sort((a, b) => (b[1].at ?? 0) - (a[1].at ?? 0));
  for (const [id] of open) {
    if (id.startsWith('xd-')) { if (id.slice(3) === todayIso()) return { id, route: '/expres/hoy', label: 'el exprés de hoy' }; continue; }
    if (id.startsWith('x-')) { const e = EXPRES.find((x) => expresId(x) === id); if (e) return { id, route: `/expres/${pad(e.n)}`, label: `el exprés ${e.n}` }; continue; }
    if (id.startsWith('d-')) { if (id.slice(2) === todayIso()) return { id, route: '/diario', label: 'el caso de hoy' }; continue; }
    if (id.startsWith('lesson-')) { const l = LESSONS.find((x) => `lesson-${x.id}` === id); if (l) return { id, route: `/academia/${l.id}`, label: `la lección ${l.id.replace(/\D/g, '')}` }; continue; }
    const p = PUZZLES.find((x) => x.id === id);
    if (p) return { id, route: `/caso/${p.id}`, label: `el caso ${p.num}` };
  }
  return null;
}

/**
 * Qué jugar ahora: lo que está a medias; si no, el tutorial para quien llega de nuevas; después los exprés
 * (la rampa) y, cuando ya se han resuelto unos cuantos, el siguiente caso de las temporadas.
 */
export function nextUp(store: Store, tutorialDone: boolean): { route: string; label: string; kind: 'resume' | 'tutorial' | 'expres' | 'case' } {
  const resume = resumeTarget(store);
  if (resume) return { route: resume.route, label: `Continuar ${resume.label}`, kind: 'resume' };
  const solvedAny = Object.values(store).some(wasSolved);
  if (!tutorialDone && !solvedAny) return { route: '/tutorial', label: 'Jugar mi primer caso', kind: 'tutorial' };
  const nextX = EXPRES.find((e) => !wasSolved(store[expresId(e)]));
  const xDone = EXPRES.filter((e) => wasSolved(store[expresId(e)])).length;
  const nextCase = PUZZLES.find((p) => !wasSolved(store[p.id]));
  const seasonStarted = PUZZLES.some((p) => wasSolved(store[p.id]));
  if (nextX && (!seasonStarted && xDone < 8)) return { route: `/expres/${pad(nextX.n)}`, label: xDone ? `Jugar el exprés ${nextX.n}` : 'Jugar un caso exprés', kind: 'expres' };
  if (nextCase) return { route: `/caso/${nextCase.id}`, label: `Jugar el caso ${nextCase.num}`, kind: 'case' };
  if (nextX) return { route: `/expres/${pad(nextX.n)}`, label: `Jugar el exprés ${nextX.n}`, kind: 'expres' };
  return { route: '/hoy', label: 'Jugar los casos de hoy', kind: 'case' };
}

/** Objetivos cercanos, del más urgente al menos (como mucho `max`). */
export function goals(store: Store, max = 3): Goal[] {
  const out: Goal[] = [];
  const today = todayIso();
  const streak = streakInfo(store, today);
  if (!solvedOnDay(store, today)) {
    out.push(streak.current > 0
      ? { id: 'racha', icon: '🔥', text: `Mantén tu racha de ${streak.current} ${streak.current === 1 ? 'día' : 'días'}`, note: 'con el exprés de hoy basta', route: '/expres/hoy' }
      : { id: 'hoy', icon: '☕', text: 'Resuelve el exprés de hoy', note: 'y empieza una racha', route: '/expres/hoy' });
  } else if (!wasSolved(store[`d-${today}`])) {
    out.push({ id: 'doblete', icon: '🎯', text: 'Haz doblete: el caso del día', note: 'ya tienes el exprés', route: '/diario' });
  }
  const rank = rankInfo(store);
  if (rank.to != null) out.push({ id: 'rango', icon: '🎖️', text: `Asciende a ${rank.next}`, note: `te faltan ${rank.to - rank.xp} puntos`, route: '/logros', pct: rank.pct });
  for (const l of LEVELS) {
    const list = PUZZLES.filter((p) => p.level === l.level);
    const done = list.filter((p) => wasSolved(store[p.id])).length;
    if (done > 0 && done < list.length) {
      const next = list.find((p) => !wasSolved(store[p.id]))!;
      out.push({ id: `temporada-${l.level}`, icon: '📁', text: `Completa la ${l.season}`, note: `${done}/${list.length}`, route: `/caso/${next.id}`, pct: done / list.length });
      break;
    }
  }
  const xDone = EXPRES.filter((e) => wasSolved(store[expresId(e)])).length;
  if (xDone > 0 && xDone < EXPRES.length) {
    const next = EXPRES.find((e) => !wasSolved(store[expresId(e)]))!;
    out.push({ id: 'expres', icon: '⚡', text: 'Sigue con los exprés', note: `${xDone}/${EXPRES.length}`, route: `/expres/${pad(next.n)}`, pct: xDone / EXPRES.length });
  }
  const lDone = LESSONS.filter((l) => wasSolved(store[`lesson-${l.id}`])).length;
  if (lDone < LESSONS.length) {
    const next = LESSONS.find((l) => !wasSolved(store[`lesson-${l.id}`]))!;
    out.push({ id: 'academia', icon: '🎓', text: lDone ? 'Sigue en la academia' : 'Aprende un truco en la academia', note: `${lDone}/${LESSONS.length} lecciones`, route: `/academia/${next.id}`, pct: lDone / LESSONS.length });
  }
  return out.slice(0, max);
}
