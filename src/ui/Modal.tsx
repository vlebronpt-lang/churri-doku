import { useEffect, useRef, type ReactNode } from 'react';
import { Icon } from './Icon';

export function Modal({ title, onClose, children, wide = false, className = '', labelledBy }: {
  title?: ReactNode;
  onClose?: () => void;
  children: ReactNode;
  wide?: boolean;
  className?: string;
  labelledBy?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  // `onClose` suele ser una función nueva en cada pintado (y una partida se repinta cada segundo, con el reloj):
  // el foco se toma solo al abrir. Si se tomara en cada pintado, se le quitaría a lo que se esté escribiendo
  // y en el móvil se cerraría el teclado (pasaba en «¿Qué te confunde?»).
  const close = useRef(onClose);
  useEffect(() => { close.current = onClose; }, [onClose]);
  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    ref.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && close.current) {
        e.stopPropagation();
        close.current();
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => {
      window.removeEventListener('keydown', onKey, true);
      prev?.focus?.();
    };
  }, []);
  return (
    <div className="modal-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose?.(); }}>
      <div ref={ref} className={`modal${wide ? ' modal--wide' : ''} ${className}`} role="dialog" aria-modal="true" aria-labelledby={labelledBy} tabIndex={-1}>
        {(title || onClose) && (
          <div className="modal__head">
            {title ? <h2 className="modal__title" id={labelledBy}>{title}</h2> : <span />}
            {onClose && (
              <button className="icon-btn" onClick={onClose} aria-label="Cerrar">
                <Icon name="close" />
              </button>
            )}
          </div>
        )}
        <div className="modal__body">{children}</div>
      </div>
    </div>
  );
}
