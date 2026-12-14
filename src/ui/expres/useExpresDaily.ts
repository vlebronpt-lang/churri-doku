import { useEffect, useState } from 'react';
import type { Puzzle } from '../../engine/types';
import type { ExpresEntry } from '../../engine/variant';
import { todayIso } from '../../data/daily';
import { expresPuzzle, loadExpresEntry } from '../../data/expres';

export type ExpresDailyState =
  | { status: 'loading' }
  | { status: 'ready'; entry: ExpresEntry; p: Puzzle }
  | { status: 'future' }
  | { status: 'missing' };

/** Carga el exprés del día de una fecha (por defecto, hoy). */
export function useExpresDaily(date?: string): ExpresDailyState {
  const d = date ?? todayIso();
  const [state, setState] = useState<ExpresDailyState>({ status: 'loading' });
  useEffect(() => {
    let alive = true;
    if (d > todayIso()) { setState({ status: 'future' }); return; }
    setState({ status: 'loading' });
    loadExpresEntry(d).then((entry) => {
      if (!alive) return;
      const p = entry && expresPuzzle(entry);
      setState(entry && p ? { status: 'ready', entry, p } : { status: 'missing' });
    });
    return () => { alive = false; };
  }, [d]);
  return state;
}
