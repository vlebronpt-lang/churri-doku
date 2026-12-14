import { GameScreen } from '../game/GameScreen';
import { useExpresDaily } from './useExpresDaily';
import { longDate, todayIso } from '../../data/daily';
import { expresPuzzle, getExpres } from '../../data/expres';
import { navigate } from '../../router';
import { Icon } from '../Icon';

interface Props { reto?: string | null; onHelp: () => void; onSettings: () => void }

function Empty({ title, text }: { title?: string; text: string }) {
  return (
    <div className="daily-empty">
      <div className="daily-empty__card">
        {title && <h1 className="section-title">{title}</h1>}
        <p className="daily-empty__text">{text}</p>
        {title && (
          <div className="row gap wrap">
            <button className="btn btn--primary" onClick={() => navigate('/expres')}><Icon name="play" size={18} /> Casos exprés</button>
            <button className="btn" onClick={() => navigate('/')}>Portada</button>
          </div>
        )}
      </div>
    </div>
  );
}

/** Un caso exprés de la colección («#/expres/07»). */
export function ExpresCaseScreen({ n, ...rest }: Props & { n: number }) {
  const e = getExpres(n);
  const p = e ? expresPuzzle(e) : null;
  if (!p) return <Empty title="Ese exprés no existe" text="Puede que el enlace esté mal escrito." />;
  return <GameScreen key={p.id} p={p} {...rest} reto={rest.reto ?? null} />;
}

/** El exprés del día (hoy o una fecha anterior). */
export function ExpresDailyScreen({ date, ...rest }: Props & { date?: string }) {
  const state = useExpresDaily(date);
  if (state.status === 'ready') return <GameScreen key={state.p.id} p={state.p} {...rest} reto={rest.reto ?? null} />;
  const d = date ?? todayIso();
  if (state.status === 'loading') return <Empty text={`Preparando el exprés del ${longDate(d)}…`} />;
  return state.status === 'future'
    ? <Empty title="Aún es pronto" text={`El exprés del ${longDate(d)} todavía está bajo llave. Vuelve ese día.`} />
    : <Empty title="Sin exprés ese día" text={`No hay exprés del día para el ${longDate(d)}.`} />;
}
