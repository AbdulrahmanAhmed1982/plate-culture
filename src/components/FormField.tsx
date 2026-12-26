import type { ReactNode } from 'react';
import Icon from './Icon';

interface Props { id: string; label: string; error?: string; hint?: string; optional?: string; /** field name when it differs from the id (used by the step forms) */ field?: string; /** accessible text of the "valid" tick, or empty for none */ ok?: string; children: ReactNode }

export default function FormField({ id, label, error, hint, optional, field, ok, children }: Props) {
  return (
    <div className={`field${error ? ' has-error' : ''}`} data-field={field ?? id}>
      <label htmlFor={id}>
        <span>{label}{ok && !error && <Icon name="check" className="ok-tick" role="img" aria-label={ok} aria-hidden={undefined} />}</span>
        {optional && <span className="opt">{optional}</span>}
      </label>
      {children}
      {error ? <p className="error" id={`${id}-err`}><Icon name="alert" />{error}</p> : hint ? <p className="hint" id={`${id}-hint`}>{hint}</p> : null}
    </div>
  );
}

/** aria props wiring an input to its error / hint text. */
export const aria = (id: string, error?: string, hint?: string) => ({
  id, name: id,
  'aria-invalid': error ? (true as const) : undefined,
  'aria-describedby': error ? `${id}-err` : hint ? `${id}-hint` : undefined,
});

/** Consent-style checkbox with its own error line. */
export function CheckField({ id, field, checked, onChange, error, children, testId }: { id: string; field?: string; checked: boolean; onChange: (v: boolean) => void; error?: string; children: ReactNode; testId?: string }) {
  return (
    <div className="field check-field" data-field={field ?? id}>
      <label className="check">
        <input type="checkbox" id={id} checked={checked} onChange={(e) => onChange(e.target.checked)} aria-invalid={error ? true : undefined} aria-describedby={error ? `${id}-err` : undefined} data-testid={testId} />
        <span>{children}</span>
      </label>
      {error && <p className="error" id={`${id}-err`}><Icon name="alert" />{error}</p>}
    </div>
  );
}

/** Two to four options side by side. */
export function SegField<T extends string>({ name, field, label, value, options, onChange, error }: { name: string; field?: string; label: string; value: T | ''; options: readonly (readonly [T, string])[]; onChange: (v: T) => void; error?: string }) {
  return (
    <div className={`field${error ? ' has-error' : ''}`} data-field={field ?? name}>
      <span className="label" id={`${name}-l`}>{label}</span>
      <div className="seg" role="radiogroup" aria-labelledby={`${name}-l`} aria-invalid={error ? true : undefined} aria-describedby={error ? `${name}-err` : undefined}>
        {options.map(([v, text]) => <label key={v}><input type="radio" name={name} value={v} checked={value === v} onChange={() => onChange(v)} /><span>{text}</span></label>)}
      </div>
      {error && <p className="error" id={`${name}-err`}><Icon name="alert" />{error}</p>}
    </div>
  );
}
