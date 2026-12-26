import { useCallback, useRef, useState, type FocusEvent } from 'react';

export interface WizardStep<K extends string> { key: string; title: string; fields: readonly K[] }

/**
 * State for a form split into steps. The page keeps the values and one validate() function; this hook decides
 * which errors are visible (only fields the person has left or tried to submit) and which step is open.
 */
export function useWizard<K extends string>(steps: readonly WizardStep<K>[], all: Partial<Record<K, string>>, isEmpty: (k: K) => boolean) {
  const [step, setStep] = useState(0);
  const [seen, setSeen] = useState<ReadonlySet<K>>(new Set());
  const [blocked, setBlocked] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);

  const errors = Object.fromEntries(Object.entries(all).filter(([k]) => seen.has(k as K))) as Partial<Record<K, string>>;
  const stepOk = (i: number) => steps[i].fields.every((k) => !all[k]);
  const visibleErrors = steps[step].fields.filter((k) => errors[k]).length;

  const reveal = (keys: readonly K[]) => setSeen((s) => new Set([...s, ...keys]));

  const focusFirstError = () => requestAnimationFrame(() => {
    const el = formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]');
    const target = el?.matches('input,select,textarea') ? el : el?.querySelector<HTMLElement>('input,select,textarea') ?? el;
    target?.focus({ preventScroll: true });
    target?.scrollIntoView({ block: 'center' });
  });

  const open = (i: number) => {
    setBlocked(false); setStep(i);
    requestAnimationFrame(() => {
      const f = formRef.current; if (!f) return;
      f.querySelector<HTMLElement>('[data-step-title]')?.focus({ preventScroll: true });
      if (f.getBoundingClientRect().top < 80) f.scrollIntoView({ block: 'start' });
    });
  };

  /** Move on if this step is valid, otherwise show what is missing. */
  const next = () => {
    if (!stepOk(step)) { reveal(steps[step].fields); setBlocked(true); focusFirstError(); return false; }
    open(Math.min(step + 1, steps.length - 1)); return true;
  };
  const back = () => open(Math.max(step - 1, 0));
  /** Jump from the progress bar: back at any time, forward only over completed steps. */
  const canOpen = (i: number) => i <= step || steps.slice(0, i).every((_, j) => stepOk(j));
  const goTo = (i: number) => { if (canOpen(i)) open(i); };

  /** Final check. Opens the first step that still has a problem. */
  const finish = () => {
    reveal(steps.flatMap((s) => s.fields));
    const bad = steps.findIndex((_, i) => !stepOk(i));
    if (bad < 0) return true;
    setStep(bad); setBlocked(true); focusFirstError();
    return false;
  };

  /** Check a field as soon as the person leaves it (never complains about fields left empty). */
  const onBlur = (e: FocusEvent<HTMLElement>) => {
    const k = (e.target as HTMLElement).closest<HTMLElement>('[data-field]')?.dataset.field as K | undefined;
    // Leaving through a button: the button validates. Showing the message now would move it from under the pointer.
    if (!k || isEmpty(k) || (e.relatedTarget as HTMLElement | null)?.closest('button')) return;
    setTimeout(() => reveal([k]), 120);
  };

  const reset = useCallback(() => { setStep(0); setSeen(new Set()); setBlocked(false); }, []);
  const ok = (k: K) => seen.has(k) && !all[k] && !isEmpty(k);

  return { step, last: step === steps.length - 1, steps, errors, visibleErrors, blocked: blocked && visibleErrors > 0, next, back, goTo, canOpen, finish, onBlur, reset, ok, formRef };
}
