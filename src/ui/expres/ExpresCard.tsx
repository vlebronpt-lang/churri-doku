import type { ExpresEntry } from '../../engine/variant';
import { expresId } from '../../engine/variant';
import { INPUTS } from '../../data/puzzles';
import { expresMinutes } from '../../data/expres';
import { EXPRES_LEVEL } from '../../data/labels';
import { wasSolved, type CaseProgress } from '../../state/progress';
import { formatTime } from '../../game/useGame';
import { navigate } from '../../router';

const BASE = import.meta.env.BASE_URL;
export const expresRoute = (e: ExpresEntry) => (e.date ? `/expres/${e.date}` : `/expres/${String(e.n).padStart(2, '0')}`);

/** Tarjeta pequeña de un caso exprés de la colección. */
export function ExpresCard({ e, progress, next = false }: { e: ExpresEntry; progress?: CaseProgress; next?: boolean }) {
  const base = INPUTS[e.base];
  const solved = wasSolved(progress);
  const placed = progress?.board ? Object.keys(progress.board.placed).length : 0;
  const playing = !solved && placed > 0;
  const stars = progress?.stars ?? 1;
  const num = String(e.n).padStart(2, '0');
  return (
    <button
      className={`xcard${solved ? ' is-solved' : playing ? ' is-playing' : ''}${next ? ' is-next' : ''}`}
      style={{ ['--lvl' as string]: EXPRES_LEVEL.color }}
      onClick={() => navigate(expresRoute(e))}
      aria-label={`Exprés ${e.n}: ${base.franchise}, ${e.size} por ${e.size}, unos ${expresMinutes(e.size)}${solved ? ', resuelto' : ''}`}
      data-expres={expresId(e)}
    >
      <span className="xcard__photo">
        <img src={`${BASE}img/covers/${base.art ?? base.id}.webp`} alt="" loading="lazy" width="768" height="768" />
        <span className="xcard__num">{num}</span>
        {solved && <span className="xcard__done" aria-hidden="true">✓</span>}
      </span>
      <span className="xcard__body">
        <span className="xcard__name">{base.franchise}</span>
        <span className="xcard__meta">
          {solved
            ? <><span className="xcard__stars" aria-label={`${stars} estrellas`}>{'★'.repeat(stars)}<span className="dim">{'★'.repeat(3 - stars)}</span></span> {progress?.bestTime != null ? formatTime(progress.bestTime) : ''}</>
            : playing ? <span className="xcard__playing">En curso</span>
            : <>{e.size}×{e.size} · {expresMinutes(e.size)}</>}
        </span>
      </span>
    </button>
  );
}
