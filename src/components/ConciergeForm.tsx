import { useState, type FormEvent } from 'react';
import { useI18n, fmt } from '../i18n';
import { EMIRATES } from '../data/catalog';
import type { EmirateId } from '../data/types';
import { useAuth } from '../services/auth';
import { createConcierge } from '../services/market';
import { isEmail, isUaeMobile } from '../utils/validation';
import { normalisePattern, toLatinDigits } from '../utils/patterns';
import { useWizard } from '../hooks/useWizard';
import CodeSelect from './CodeSelect';
import FormField, { aria, CheckField } from './FormField';
import Stepper, { StepNav, StepPanel } from './Stepper';
import Icon from './Icon';

type Key = 'emirate' | 'code' | 'pattern' | 'budgetMin' | 'budgetMax' | 'name' | 'phone' | 'email' | 'notes' | 'consent';

export default function ConciergeForm({ kind = 'find', initial, dark = false }: { kind?: 'find' | 'valuation'; initial?: { emirate?: EmirateId; code?: string; pattern?: string }; dark?: boolean }) {
  const { t, p, u } = useI18n();
  const { user } = useAuth();
  const C = p.concierge;
  const [f, setF] = useState({
    emirate: (initial?.emirate ?? 'any') as EmirateId | 'any', code: initial?.code ?? '', pattern: initial?.pattern ?? '',
    budgetMin: '', budgetMax: '', name: user?.name ?? '', phone: user?.phone ?? '', email: user?.email ?? '', notes: '', consent: false,
  });
  const [done, setDone] = useState('');
  const set = (k: Key, v: string | boolean) => setF((x) => ({ ...x, [k]: v }));

  const phoneOk = !!f.phone.trim() && isUaeMobile(f.phone);
  const emailOk = !!f.email.trim() && isEmail(f.email);
  const min = f.budgetMin ? Number(f.budgetMin) : null; const max = f.budgetMax ? Number(f.budgetMax) : null;

  const all: Partial<Record<Key, string>> = {};
  if (f.pattern.trim() && !normalisePattern(f.pattern)) all.pattern = C.errPattern;
  if (min != null && max != null && min > max) all.budgetMax = C.errBudget;
  if (f.name.trim().length < 2) all.name = C.errName;
  // One valid way to reach the person is enough, but whatever is typed must be right.
  if (f.phone.trim() ? !phoneOk : !emailOk) all.phone = f.phone.trim() ? t.list.errors.mobile : C.errContact;
  if (f.email.trim() && !emailOk) all.email = t.list.errors.email;
  if (!f.consent) all.consent = C.errConsent;

  const S = u.steps.find;
  const w = useWizard<Key>([
    { key: 'number', title: S.number, fields: ['emirate', 'code', 'pattern'] },
    { key: 'budget', title: S.budget, fields: ['budgetMin', 'budgetMax', 'notes'] },
    { key: 'you', title: S.you, fields: ['name', 'phone', 'email', 'consent'] },
  ], all, (k) => f[k] === '' || f[k] === false);
  const err = w.errors;
  const tick = (k: Key) => (w.ok(k) ? u.steps.ok : '');

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!w.last) { w.next(); return; }
    if (!w.finish()) return;
    const r = createConcierge({
      userId: user?.id ?? null, kind, name: f.name, phone: phoneOk ? f.phone : '', email: emailOk ? f.email : '',
      emirate: f.emirate, code: f.code, pattern: normalisePattern(f.pattern), budgetMin: min, budgetMax: max, notes: f.notes,
    });
    setDone(r.id.toUpperCase());
  }

  if (done) {
    return (
      <div className={`success compact${dark ? ' on-dark' : ''}`} role="status" data-testid="concierge-success">
        <div className="tick"><Icon name="check" /></div>
        <h3>{C.done}</h3>
        <p>{fmt(C.doneLead, { ref: done })}</p>
        <p className="small muted">{C.localNote}</p>
        <button type="button" className="btn btn-outline" onClick={() => { setDone(''); w.reset(); setF((x) => ({ ...x, pattern: '', notes: '', consent: false })); }}>{C.another}</button>
      </div>
    );
  }
  const digits = (v: string) => toLatinDigits(v).replace(/\D/g, '').slice(0, 10);
  return (
    <form noValidate onSubmit={onSubmit} ref={w.formRef} onBlur={w.onBlur} className={`concierge-form${dark ? ' on-dark' : ''}`} data-testid="concierge-form">
      <Stepper w={w} />
      <StepPanel w={w} title={w.steps[w.step].title}>
        {w.step === 0 && (
          <>
            <div className="grid-2">
              <FormField id="cg-em" field="emirate" label={C.emirate}>
                <select className="select" value={f.emirate} onChange={(e) => set('emirate', e.target.value)} {...aria('cg-em')}>
                  <option value="any">{p.common.any}</option>
                  {EMIRATES.map((e) => <option key={e} value={e}>{t.emirates[e]}</option>)}
                </select>
              </FormField>
              <FormField id="cg-code" field="code" label={C.code}>
                <CodeSelect emirate={f.emirate} value={f.code} onChange={(v) => set('code', v)} empty={p.common.any} {...aria('cg-code')} data-testid="cg-code" />
              </FormField>
            </div>
            <FormField id="cg-pat" field="pattern" label={C.pattern} ok={tick('pattern')} error={err.pattern} hint={t.catalogue.patternHelp} optional={t.common.optional}>
              <input className="input ltr-input" maxLength={5} placeholder={C.patternPh} value={f.pattern} onChange={(e) => set('pattern', e.target.value.toUpperCase())} {...aria('cg-pat', err.pattern, t.catalogue.patternHelp)} data-testid="cg-pattern" />
            </FormField>
          </>
        )}
        {w.step === 1 && (
          <>
            <div className="grid-2">
              <FormField id="cg-bmin" field="budgetMin" label={C.budgetMin} optional={t.common.optional}>
                <input className="input ltr-input num" inputMode="numeric" value={f.budgetMin} onChange={(e) => set('budgetMin', digits(e.target.value))} {...aria('cg-bmin')} />
              </FormField>
              <FormField id="cg-bmax" field="budgetMax" label={C.budgetMax} error={err.budgetMax} optional={t.common.optional}>
                <input className="input ltr-input num" inputMode="numeric" value={f.budgetMax} onChange={(e) => set('budgetMax', digits(e.target.value))} {...aria('cg-bmax', err.budgetMax)} />
              </FormField>
            </div>
            <FormField id="cg-notes" field="notes" label={C.notes} optional={t.common.optional}>
              <textarea className="textarea" maxLength={800} value={f.notes} onChange={(e) => set('notes', e.target.value)} {...aria('cg-notes')} />
            </FormField>
          </>
        )}
        {w.step === 2 && (
          <>
            <FormField id="cg-name" field="name" label={C.name} ok={tick('name')} error={err.name}>
              <input className="input" autoComplete="name" value={f.name} onChange={(e) => set('name', e.target.value)} {...aria('cg-name', err.name)} data-testid="cg-name" />
            </FormField>
            <div className="grid-2">
              <FormField id="cg-phone" field="phone" label={C.phone} ok={tick('phone')} error={err.phone}>
                <input className="input ltr-input" type="tel" autoComplete="tel" placeholder="05X XXX XXXX" value={f.phone} onChange={(e) => set('phone', e.target.value)} {...aria('cg-phone', err.phone)} data-testid="cg-phone" />
              </FormField>
              <FormField id="cg-email" field="email" label={C.email} ok={tick('email')} error={err.email}>
                <input className="input ltr-input" type="email" autoComplete="email" value={f.email} onChange={(e) => set('email', e.target.value)} {...aria('cg-email', err.email)} />
              </FormField>
            </div>
            <CheckField id="cg-consent" field="consent" checked={f.consent} onChange={(v) => set('consent', v)} error={err.consent} testId="cg-consent">{C.consent}</CheckField>
            <p className="small muted">{C.localNote}</p>
          </>
        )}
      </StepPanel>
      <StepNav w={w} submit={C.submit} submitId="cg-submit" nextId="cg-next" />
    </form>
  );
}
