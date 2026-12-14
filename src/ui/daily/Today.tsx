import { useEffect, useMemo, useState } from 'react';
import { useProgressStore } from '../../state/progress';
import { solvedOnDay, streakInfo } from '../../state/streak';
import { longDate, todayIso } from '../../data/daily';
import { ExpresToday } from '../expres/ExpresToday';
import { DailyCard } from './DailyCard';

/** «5 h 12 min» hasta la medianoche local, cuando cambian los casos del día. */
function untilMidnight(now = new Date()): string {
  const next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  const min = Math.max(1, Math.ceil((next.getTime() - now.getTime()) / 60000));
  const h = Math.floor(min / 60), m = min % 60;
  return h ? `${h} h ${m ? `${m} min` : ''}`.trim() : `${m} min`;
}

/** Los dos casos de hoy (el exprés y el caso del día) con la racha: la razón para volver cada día. */
export function Today() {
  const store = useProgressStore();
  const [today, setToday] = useState(todayIso());
  const [left, setLeft] = useState(untilMidnight());
  useEffect(() => {
    const t = window.setInterval(() => { setToday(todayIso()); setLeft(untilMidnight()); }, 30000);
    return () => window.clearInterval(t);
  }, []);
  const streak = useMemo(() => streakInfo(store, today), [store, today]);
  const done = solvedOnDay(store, today);
  return (
    <section className="today" aria-labelledby="today-title">
      <div className="today__head">
        <h2 id="today-title" className="section-title">Hoy <span className="today__date">{longDate(today)}</span></h2>
        <p className={`today__streak${streak.current ? ' is-on' : ''}`}>
          <span aria-hidden="true">🔥</span>
          {streak.current
            ? <><strong>{streak.current}</strong> {streak.current === 1 ? 'día' : 'días'} de racha{done ? '' : ' · ¡que no se apague!'}</>
            : done ? 'Racha empezada' : 'Resuelve uno de los dos y empieza tu racha'}
        </p>
        <p className="today__left">{done ? 'Casos nuevos en' : 'Cambian en'} <strong>{left}</strong></p>
      </div>
      <ExpresToday key={`x-${today}`} />
      <DailyCard key={`d-${today}`} />
    </section>
  );
}
