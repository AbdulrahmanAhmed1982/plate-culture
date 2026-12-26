import { useState, type FormEvent } from 'react';
import { useI18n, fmt } from '../i18n';
import { EMIRATES } from '../data/catalog';
import type { EmirateId } from '../data/types';
import { useAuth } from '../services/auth';
import { createConcierge } from '../services/market';
import { isEmail, isUaeMobile } from '../utils/validation';
import { normalisePattern, toLatinDigits } from '../utils/patterns';
import CodeSelect from './CodeSelect';
import Icon from './Icon';

type Err = Partial<Record<'name' | 'contact' | 'pattern' | 'consent' | 'budget', string>>;

export default function ConciergeForm({ kind = 'find', initial, dark = false }: { kind?: 'find' | 'valuation'; initial?: { emirate?: EmirateId; code?: string; pattern?: string }; dark?: boolean }) {
  const { t, p } = useI18n();
  const { user } = useAuth();
  const C = p.concierge;
  const [f, setF] = useState({
    emirate: (initial?.emirate ?? 'any') as EmirateId | 'any', code: initial?.code ?? '', pattern: initial?.pattern ?? '',
    budgetMin: '', budgetMax: '', name: user?.name ?? '', phone: user?.phone ?? '', email: user?.email ?? '', notes: '', consent: false,
  });
  const [err, setErr] = useState<Err>({});
  const [done, setDone] = useState('');
  const set = (k: keyof typeof f, v: string | boolean) => setF((x) => ({ ...x, [k]: v }));

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    const er: Err = {};
    if (f.name.trim().length < 2) er.name = C.errName;
    const phoneOk = f.phone.trim() && isUaeMobile(f.phone);
    const emailOk = f.email.trim() && isEmail(f.email);
    if (!phoneOk && !emailOk) er.contact = C.errContact;
    if (f.pattern.trim() && !normalisePattern(f.pattern)) er.pattern = C.errPattern;
    const min = f.budgetMin ? Number(f.budgetMin) : null; const max = f.budgetMax ? Number(f.budgetMax) : null;
    if (min != null && max != null && min > max) er.budget = C.errBudget;
    if (!f.consent) er.consent = C.errConsent;
    setErr(er);
    if (Object.keys(er).length) return;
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
        <button type="button" className="btn btn-outline" onClick={() => { setDone(''); setF((x) => ({ ...x, pattern: '', notes: '', consent: false })); }}>{C.another}</button>
      </div>
    );
  }
  const digits = (v: string) => toLatinDigits(v).replace(/\D/g, '').slice(0, 10);
  return (
    <form noValidate onSubmit={onSubmit} className={`concierge-form${dark ? ' on-dark' : ''}`} data-testid="concierge-form">
      <div className="grid-3">
        <div className="field">
          <label htmlFor="cg-em">{C.emirate}</label>
          <select id="cg-em" className="select" value={f.emirate} onChange={(e) => set('emirate', e.target.value)}>
            <option value="any">{p.common.any}</option>
            {EMIRATES.map((e) => <option key={e} value={e}>{t.emirates[e]}</option>)}
          </select>
        </div>
        <div className="field">
          <label htmlFor="cg-code">{C.code}</label>
          <CodeSelect id="cg-code" emirate={f.emirate} value={f.code} onChange={(v) => set('code', v)} empty={p.common.any} data-testid="cg-code" />
        </div>
        <div className="field">
          <label htmlFor="cg-pat">{C.pattern}</label>
          <input id="cg-pat" className="input ltr-input" maxLength={5} placeholder={C.patternPh} value={f.pattern} onChange={(e) => set('pattern', e.target.value.toUpperCase())} aria-invalid={!!err.pattern || undefined} data-testid="cg-pattern" />
          {err.pattern && <p className="error"><Icon name="alert" />{err.pattern}</p>}
        </div>
      </div>
      <div className="grid-2">
        <div className="field">
          <label htmlFor="cg-bmin">{C.budgetMin}</label>
          <input id="cg-bmin" className="input ltr-input num" inputMode="numeric" value={f.budgetMin} onChange={(e) => set('budgetMin', digits(e.target.value))} />
        </div>
        <div className="field">
          <label htmlFor="cg-bmax">{C.budgetMax}</label>
          <input id="cg-bmax" className="input ltr-input num" inputMode="numeric" value={f.budgetMax} onChange={(e) => set('budgetMax', digits(e.target.value))} aria-invalid={!!err.budget || undefined} />
          {err.budget && <p className="error"><Icon name="alert" />{err.budget}</p>}
        </div>
      </div>
      <div className="grid-3">
        <div className="field">
          <label htmlFor="cg-name">{C.name}</label>
          <input id="cg-name" className="input" autoComplete="name" value={f.name} onChange={(e) => set('name', e.target.value)} aria-invalid={!!err.name || undefined} data-testid="cg-name" />
          {err.name && <p className="error"><Icon name="alert" />{err.name}</p>}
        </div>
        <div className="field">
          <label htmlFor="cg-phone">{C.phone}</label>
          <input id="cg-phone" className="input ltr-input" type="tel" autoComplete="tel" placeholder="05X XXX XXXX" value={f.phone} onChange={(e) => set('phone', e.target.value)} aria-invalid={!!err.contact || undefined} data-testid="cg-phone" />
        </div>
        <div className="field">
          <label htmlFor="cg-email">{C.email}</label>
          <input id="cg-email" className="input ltr-input" type="email" autoComplete="email" value={f.email} onChange={(e) => set('email', e.target.value)} aria-invalid={!!err.contact || undefined} />
        </div>
      </div>
      {err.contact && <p className="error"><Icon name="alert" />{err.contact}</p>}
      <div className="field">
        <label htmlFor="cg-notes">{C.notes}</label>
        <textarea id="cg-notes" className="textarea" maxLength={800} value={f.notes} onChange={(e) => set('notes', e.target.value)} />
      </div>
      <label className="check"><input type="checkbox" checked={f.consent} onChange={(e) => set('consent', e.target.checked)} data-testid="cg-consent" /><span>{C.consent}</span></label>
      {err.consent && <p className="error"><Icon name="alert" />{err.consent}</p>}
      <div className="submit-row">
        <button type="submit" className="btn btn-gold btn-lg" data-testid="cg-submit">{C.submit}</button>
        <span className="small muted">{C.localNote}</span>
      </div>
    </form>
  );
}
