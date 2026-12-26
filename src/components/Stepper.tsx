import type { ReactNode } from 'react';
import { m } from 'framer-motion';
import { useI18n, fmt } from '../i18n';
import Icon from './Icon';

interface WizardView { step: number; last: boolean; steps: readonly { key: string; title: string }[]; blocked: boolean; visibleErrors: number; back: () => void; next: () => boolean; goTo: (i: number) => void; canOpen: (i: number) => boolean }

/** Progress indicator. Completed steps can be reopened. */
export default function Stepper({ w }: { w: WizardView }) {
  const { u } = useI18n();
  const S = u.steps;
  return (
    <div className="stepper" data-testid="stepper" data-step={w.step + 1}>
      <p className="st-now"><b>{w.steps[w.step].title}</b><span className="num">{fmt(S.progress, { a: w.step + 1, b: w.steps.length })}</span></p>
      <div className="st-bar" aria-hidden="true"><i style={{ transform: `scaleX(${(w.step + 1) / w.steps.length})` }} /></div>
      <ol>
        {w.steps.map((s, i) => (
          <li key={s.key} className={i === w.step ? 'on' : i < w.step ? 'done' : ''}>
            <button type="button" onClick={() => w.goTo(i)} disabled={!w.canOpen(i)} aria-current={i === w.step ? 'step' : undefined} data-testid={`step-${s.key}`}>
              <span className="no num" aria-hidden="true">{i < w.step ? <Icon name="check" /> : i + 1}</span>{s.title}
            </button>
          </li>
        ))}
      </ol>
    </div>
  );
}

/** One step: title, fields and the message shown when something is missing. */
export function StepPanel({ w, title, children }: { w: WizardView; title: string; children: ReactNode }) {
  const { u } = useI18n();
  return (
    <m.div key={w.step} className="step-panel" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.28 }}>
      <h2 tabIndex={-1} data-step-title>{title}</h2>
      {w.blocked && <div className="err-summary" role="alert" data-testid="err-summary"><Icon name="alert" />{u.steps.fix} ({w.visibleErrors})</div>}
      {children}
    </m.div>
  );
}

/** Back / Continue / Send. The send button is the real submit button of the form. */
export function StepNav({ w, submit, busy, submitId, nextId = 'step-next' }: { w: WizardView; submit: string; busy?: boolean; submitId: string; nextId?: string }) {
  const { u } = useI18n();
  return (
    <div className="step-nav">
      {w.step > 0 && <button type="button" className="btn btn-outline" onClick={w.back} data-testid="step-back"><Icon name="arrow" className="back-ic" />{u.steps.back}</button>}
      {w.last
        ? <button key="submit" type="submit" className="btn btn-gold btn-lg" disabled={busy} data-testid={submitId}>{submit}</button>
        : <button key="next" type="button" className="btn btn-dark btn-lg" onClick={w.next} data-testid={nextId}>{u.steps.next}<Icon name="arrow" className="flip-rtl" /></button>}
    </div>
  );
}

/** Read-only summary for the last step. */
export function Review({ rows, onEdit }: { rows: { step: number; items: [label: string, value: ReactNode][] ; title: string }[]; onEdit: (step: number) => void }) {
  const { u } = useI18n();
  return (
    <div className="review" data-testid="review">
      {rows.map((r) => (
        <section key={r.step}>
          <header><h3>{r.title}</h3><button type="button" className="btn-link" onClick={() => onEdit(r.step)} aria-label={`${u.steps.edit}: ${r.title}`}><Icon name="edit" />{u.steps.edit}</button></header>
          <dl>{r.items.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v || <span className="muted">{u.steps.none}</span>}</dd></div>)}</dl>
        </section>
      ))}
    </div>
  );
}
