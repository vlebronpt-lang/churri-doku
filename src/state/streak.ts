import type { CaseProgress } from './progress';
import { addDays, todayIso } from '../data/daily';

type Store = Record<string, CaseProgress>;

const onItsDay = (c: CaseProgress | undefined, date: string) => {
  const t = c?.firstSolvedAt ?? (c?.solved ? c.solvedAt : undefined);
  return !!t && todayIso(new Date(t)) === date;
};

/** ¿Se resolvió ese día alguno de sus dos casos (el caso del día o el exprés del día)? Con uno basta para la racha. */
export function solvedOnDay(store: Store, date: string): boolean {
  return onItsDay(store[`d-${date}`], date) || onItsDay(store[`xd-${date}`], date);
}

export interface StreakInfo {
  /** Días seguidos resolviendo el caso del día o el exprés del día (sigue viva hasta que acabe hoy). */
  current: number;
  best: number;
  /** Días con alguno de sus casos resuelto (en su día o más tarde). */
  solved: number;
  /** Días con alguno de sus casos resuelto en su propio día. */
  onDay: number;
  todayDone: boolean;
}

export function streakInfo(store: Store, today = todayIso()): StreakInfo {
  const dailyDates = [...new Set(Object.keys(store).filter((k) => k.startsWith('d-') || k.startsWith('xd-')).map((k) => k.slice(k.indexOf('-') + 1)))].sort();
  const onDayDates = dailyDates.filter((d) => solvedOnDay(store, d));
  const todayDone = solvedOnDay(store, today);
  let current = 0;
  for (let d = todayDone ? today : addDays(today, -1); solvedOnDay(store, d); d = addDays(d, -1)) current++;
  let best = 0, run = 0, prev = '';
  for (const d of onDayDates) {
    run = prev && addDays(prev, 1) === d ? run + 1 : 1;
    best = Math.max(best, run);
    prev = d;
  }
  const done = (c?: CaseProgress) => !!c && (c.solved || c.bestTime != null);
  const solved = dailyDates.filter((d) => done(store[`d-${d}`]) || done(store[`xd-${d}`])).length;
  return { current, best: Math.max(best, current), solved, onDay: onDayDates.length, todayDone };
}
