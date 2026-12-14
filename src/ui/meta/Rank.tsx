import { useMemo } from 'react';
import { useProgressStore } from '../../state/progress';
import { rankFor, RANKS, useRank } from '../../state/rank';
import { goals } from '../../state/goals';
import { navigate } from '../../router';
import { Icon } from '../Icon';

const fmt = (n: number) => n.toLocaleString('es-ES');

/** Placa con el rango y la barra hasta el siguiente. */
export function RankStrip({ compact = false }: { compact?: boolean }) {
  const r = useRank();
  return (
    <div className={`rank-strip${compact ? ' rank-strip--compact' : ''}`} aria-label={`Rango: ${r.title}, ${r.xp} puntos`}>
      <span className="rank-strip__badge" aria-hidden="true"><span>🎖️</span><b>{r.level}</b></span>
      <div className="rank-strip__body">
        <p className="rank-strip__title">{r.title}</p>
        <div className="rank-strip__bar" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(r.pct * 100)}><span style={{ width: `${Math.max(3, r.pct * 100)}%` }} /></div>
        <p className="rank-strip__note">
          <strong>{fmt(r.xp)}</strong> puntos{r.to != null ? <> · faltan {fmt(r.to - r.xp)} para <strong>{r.next}</strong></> : ' · rango máximo'}
        </p>
      </div>
    </div>
  );
}

/** Lo siguiente que merece la pena hacer (objetivos cercanos). */
export function Goals({ max = 3 }: { max?: number }) {
  const store = useProgressStore();
  const list = useMemo(() => goals(store, max), [store, max]);
  if (!list.length) return null;
  return (
    <ul className="goals" aria-label="Siguientes objetivos">
      {list.map((g) => (
        <li key={g.id}>
          <button className="goal" onClick={() => navigate(g.route)}>
            <span className="goal__icon" aria-hidden="true">{g.icon}</span>
            <span className="goal__text">
              <strong>{g.text}</strong>
              {g.note && <small>{g.note}</small>}
              {g.pct != null && <span className="goal__bar"><span style={{ width: `${Math.max(4, g.pct * 100)}%` }} /></span>}
            </span>
            <Icon name="next" size={16} />
          </button>
        </li>
      ))}
    </ul>
  );
}

/** Escalafón completo, para la página de logros. */
export function RankLadder() {
  const r = useRank();
  return (
    <ol className="ladder">
      {RANKS.map((x, k) => {
        const state = k + 1 < r.level ? 'done' : k + 1 === r.level ? 'now' : 'todo';
        return (
          <li key={x.title} className={`ladder__step is-${state}`}>
            <span className="ladder__n">{k + 1}</span>
            <span className="ladder__title">{x.title}</span>
            <span className="ladder__xp">{fmt(x.xp)}</span>
          </li>
        );
      })}
    </ol>
  );
}

/** Lo que ha dado una partida y cómo deja el rango (al cerrar un caso). */
export function XpGain({ gained, before }: { gained: number; before: number }) {
  const r = useRank();
  const prev = rankFor(before);
  const up = r.level > prev.level;
  return (
    <div className={`xp-gain${up ? ' is-up' : ''}`}>
      <span className="xp-gain__plus">{gained > 0 ? `+${fmt(gained)}` : fmt(r.xp)}<small>{gained > 0 ? ' puntos' : ' puntos en total'}</small></span>
      <div className="xp-gain__rank">
        <p><span aria-hidden="true">🎖️</span> {up ? <>¡Ascenso! Ahora eres <strong>{r.title}</strong></> : <strong>{r.title}</strong>}</p>
        <div className="rank-strip__bar"><span style={{ width: `${Math.max(3, r.pct * 100)}%` }} /></div>
        {r.to != null && <small>Faltan {fmt(r.to - r.xp)} para {r.next}</small>}
      </div>
    </div>
  );
}
