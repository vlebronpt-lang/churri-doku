import { useEffect, useRef, useState } from 'react';
import { useProgressStore } from '../state/progress';
import { checkAchievements, useEvents, type Achievement } from '../state/achievements';
import { sfx } from '../game/sfx';
import { navigate } from '../router';
import { getRankSeen, setRankSeen, useRank } from '../state/rank';

/** Aviso de ascenso, con la misma forma que un logro. */
const promotion = (title: string, first: boolean): Achievement => ({
  id: `rango-${title}`, icon: '🎖️', title: first ? `Tu rango: ${title}` : `¡Ascenso! ${title}`,
  desc: first ? 'Todo lo que resuelves suma puntos.' : 'Sigue así, detective.', test: () => true,
});

/** Vigila el progreso y avisa de los logros nuevos. */
export function AchievementToasts() {
  const store = useProgressStore();
  const [queue, setQueue] = useState<Achievement[]>([]);
  const [bulk, setBulk] = useState(0);
  const first = useRef(true);
  const events = useEvents();
  useEffect(() => {
    const fresh = checkAchievements(store);
    if (!fresh.length) return;
    if (first.current && fresh.length > 2) {
      // Al estrenar los logros, quien ya llevaba casos resueltos recibe un aviso conjunto.
      setBulk(fresh.length);
    } else {
      setQueue((q) => [...q, ...fresh]);
      sfx.badge();
    }
  }, [store, events]);
  // Ascensos: se celebra cada rango nuevo una sola vez (el de Aspirante, con el que se empieza, no).
  const rank = useRank();
  useEffect(() => {
    const seen = getRankSeen();
    if (rank.level <= seen) return;
    setRankSeen(rank.level);
    if (rank.level === 1) return;
    setQueue((q) => [...q, promotion(rank.title, seen === 0)]);
    sfx.badge();
  }, [rank.level, rank.title]);
  useEffect(() => { first.current = false; }, []);
  useEffect(() => {
    if (!queue.length && !bulk) return;
    const t = window.setTimeout(() => (bulk ? setBulk(0) : setQueue((q) => q.slice(1))), 4200);
    return () => window.clearTimeout(t);
  }, [queue, bulk]);
  const a = queue[0];
  if (!a && !bulk) return null;
  return (
    <button className="achievement-toast" role="status" onClick={() => { setQueue([]); setBulk(0); navigate('/logros'); }}>
      <span className="achievement-toast__icon" aria-hidden="true">{a ? a.icon : '🏆'}</span>
      <span className="achievement-toast__text">
        <small>{a ? (a.id.startsWith('rango-') ? 'Rango de detective' : 'Logro desbloqueado') : 'Logros desbloqueados'}</small>
        <strong>{a ? a.title : `Ya tienes ${bulk} logros`}</strong>
        {a && <span>{a.desc}</span>}
      </span>
    </button>
  );
}
