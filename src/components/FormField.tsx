import type { ReactNode } from 'react';
import Icon from './Icon';

interface Props { id: string; label: string; error?: string; hint?: string; optional?: string; children: ReactNode }

export default function FormField({ id, label, error, hint, optional, children }: Props) {
  return (
    <div className="field">
      <label htmlFor={id}>{label}{optional && <span className="opt">{optional}</span>}</label>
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
