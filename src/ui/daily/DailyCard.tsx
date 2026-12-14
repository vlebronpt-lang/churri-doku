import { useProgressStore, wasSolved } from '../../state/progress';
import { levelInfo } from '../../data/puzzles';
import { longDate, todayIso } from '../../data/daily';
import { formatTime } from '../../game/useGame';
import { navigate } from '../../router';
import { CaseCover } from '../CaseCard';
import { Icon } from '../Icon';
import { useDaily } from './useDaily';

/** Tarjeta del caso del día en la portada (la racha va en la cabecera de «Hoy»). */
export function DailyCard() {
  const today = todayIso();
  const state = useDaily(today);
  const store = useProgressStore();
  const p = state.status === 'ready' ? state.p : null;
  const prog = p ? store[p.id] : undefined;
  const solved = wasSolved(prog);
  const playing = !solved && !!prog?.board && Object.keys(prog.board.placed).length > 0;
  const lvl = p ? levelInfo(p.level) : null;
  if (state.status === 'missing' || state.status === 'future') return null;
  return (
    <section className="daily-card" aria-labelledby="daily-title" style={lvl ? { ['--lvl' as string]: lvl.color } : undefined}>
      <button className="daily-card__photo" onClick={() => navigate('/diario')} tabIndex={-1} aria-hidden="true">
        {p ? <CaseCover p={p} /> : <span className="cover cover--empty" />}
        {solved && <span className="stamp stamp--card">Resuelto</span>}
      </button>
      <div className="daily-card__body">
        <p className="eyebrow"><Icon name="timer" size={16} /> Caso del día · {longDate(today)}</p>
        <h2 id="daily-title" className="daily-card__title">{p ? p.title : 'Cargando el caso de hoy…'}</h2>
        {p && lvl && (
          <p className="daily-card__meta">
            <span className="lvl-chip" style={{ background: lvl.color }}>{lvl.name}</span>
            <span>{p.franchise} · {p.size}×{p.size}{p.meta?.kind === 'daily' && p.meta.mirror ? ' · plano en espejo' : ''}</span>
          </p>
        )}
        <p className="daily-card__lede">El caso largo de hoy: un plano de las temporadas con otra colocación y pistas nuevas. El lunes, el más asequible; el sábado, solo para expertos.</p>
        <div className="row gap wrap">
          <button className="btn btn--primary" onClick={() => navigate('/diario')} disabled={!p}>
            <Icon name="play" size={18} /> {solved ? `Resuelto en ${formatTime(prog?.bestTime ?? prog?.time ?? 0)}` : playing ? 'Seguir con el de hoy' : 'Jugar el caso de hoy'}
          </button>
          <button className="btn" onClick={() => navigate('/archivo')}><Icon name="list" size={18} /> Archivo</button>
        </div>
      </div>
    </section>
  );
}
