import { useProgressStore, wasSolved } from '../../state/progress';
import { longDate, todayIso } from '../../data/daily';
import { expresMinutes } from '../../data/expres';
import { EXPRES_LEVEL } from '../../data/labels';
import { formatTime } from '../../game/useGame';
import { navigate } from '../../router';
import { CaseCover } from '../CaseCard';
import { Icon } from '../Icon';
import { useExpresDaily } from './useExpresDaily';

/** El exprés de hoy, en una franja (página de exprés). */
export function ExpresToday() {
  const today = todayIso();
  const state = useExpresDaily(today);
  const store = useProgressStore();
  if (state.status !== 'ready') return null;
  const p = state.p;
  const prog = store[p.id];
  const solved = wasSolved(prog);
  const playing = !solved && !!prog?.board && Object.keys(prog.board.placed).length > 0;
  return (
    <section className="expres-today" style={{ ['--lvl' as string]: EXPRES_LEVEL.color }} aria-labelledby="expres-today-title">
      <button className="expres-today__photo" onClick={() => navigate('/expres/hoy')} tabIndex={-1} aria-hidden="true">
        <CaseCover p={p} />
        {solved && <span className="stamp stamp--card">Resuelto</span>}
      </button>
      <div className="expres-today__body">
        <p className="eyebrow"><Icon name="timer" size={16} /> Exprés del día · {longDate(today)}</p>
        <h2 id="expres-today-title" className="expres-today__title">{p.franchise}</h2>
        <p className="muted">{p.size}×{p.size} · {p.cast.length - 1} sospechosos · unos {expresMinutes(p.size)}. Con resolverlo mantienes la racha.</p>
      </div>
      <button className="btn btn--primary" onClick={() => navigate('/expres/hoy')}>
        <Icon name="play" size={18} /> {solved ? `Resuelto en ${formatTime(prog?.bestTime ?? prog?.time ?? 0)}` : playing ? 'Seguir' : 'Jugar'}
      </button>
    </section>
  );
}
