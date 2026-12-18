import { useEffect, useRef, type ReactNode } from 'react';
import { useI18n } from '../i18n';
import Icon from './Icon';

/** Accessible modal built on the native <dialog> element (focus trap + Esc for free). */
export default function Modal({ open, onClose, title, children, testId }: { open: boolean; onClose: () => void; title: string; children: ReactNode; testId?: string }) {
  const ref = useRef<HTMLDialogElement>(null);
  const { t } = useI18n();
  useEffect(() => {
    const d = ref.current; if (!d) return;
    if (open && !d.open) { d.showModal(); document.body.style.overflow = 'hidden'; }
    if (!open && d.open) d.close();
    return () => { document.body.style.overflow = ''; };
  }, [open]);
  return (
    <dialog ref={ref} className="modal" aria-labelledby="modal-title" onClose={onClose} data-testid={testId}
      onClick={(e) => { if (e.target === ref.current) onClose(); }}>
      {open && (
        <div className="modal-body">
          <div className="modal-head">
            <h2 id="modal-title">{title}</h2>
            <button type="button" className="x" onClick={onClose} aria-label={t.trust.close}><Icon name="close" /></button>
          </div>
          {children}
        </div>
      )}
    </dialog>
  );
}
