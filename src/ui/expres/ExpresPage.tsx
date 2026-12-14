import { useMemo } from 'react';
import { EXPRES } from '../../data/expres';
import { expresId } from '../../engine/variant';
import { expresTier } from '../../engine/difficulty';
import { useProgressStore, wasSolved } from '../../state/progress';
import { navigate } from '../../router';
import { Icon } from '../Icon';
import { ExpresCard, expresRoute } from './ExpresCard';
import { ExpresToday } from './ExpresToday';

const TIERS: { size: number; title: string }[] = [
  { size: 5, title: 'Cortos' },
  { size: 6, title: 'Normales' },
  { size: 7, title: 'Largos' },
];

/** Página de los casos exprés: el del día y la colección, de más corto a más largo. */
export function ExpresPage() {
  const store = useProgressStore();
  const done = useMemo(() => EXPRES.filter((e) => wasSolved(store[expresId(e)])).length, [store]);
  const next = EXPRES.find((e) => !wasSolved(store[expresId(e)]));
  return (
    <div className="expres-page">
      <header className="expres-page__head">
        <p className="eyebrow">Partidas de 2 a 8 minutos</p>
        <h1 className="section-title section-title--xl">Casos exprés</h1>
        <p className="expres-page__lede">
          Un rincón del plano, pocos sospechosos y pistas directas: aquí no hace falta suponer nada. Perfectos para aprender, para un rato suelto o para calentar antes de una temporada.
        </p>
        <div className="row gap wrap">
          {next ? (
            <button className="btn btn--primary btn--lg" onClick={() => navigate(expresRoute(next))}>
              <Icon name="play" size={18} /> {done ? `Jugar el exprés ${next.n}` : 'Empezar por el primero'}
            </button>
          ) : (
            <button className="btn btn--primary btn--lg" onClick={() => navigate('/')}><Icon name="play" size={18} /> Colección completa: a por las temporadas</button>
          )}
          <span className="expres-page__count"><strong>{done}</strong>/{EXPRES.length} resueltos</span>
        </div>
      </header>
      <ExpresToday />
      {TIERS.map((t) => {
        const list = EXPRES.filter((e) => e.size === t.size);
        if (!list.length) return null;
        const solved = list.filter((e) => wasSolved(store[expresId(e)])).length;
        return (
          <section key={t.size} className="expres-tier" aria-labelledby={`tier-${t.size}`}>
            <div className="expres-tier__head">
              <h2 id={`tier-${t.size}`}><span className="expres-tier__size">{t.size}×{t.size}</span> {t.title}</h2>
              <p className="muted">{t.size - 1} sospechosos · unos {expresTier(t.size).minutes} minutos</p>
              <span className="season__count">{solved}/{list.length}</span>
            </div>
            <div className="xgrid">
              {list.map((e) => <ExpresCard key={e.n} e={e} progress={store[expresId(e)]} next={e === next} />)}
            </div>
          </section>
        );
      })}
    </div>
  );
}
