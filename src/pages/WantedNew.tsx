import { useMemo, useRef, useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useI18n, fmt } from '../i18n';
import { useSeo } from '../hooks/useSeo';
import { EMIRATES, NUMBERS } from '../data/catalog';
import type { EmirateId, WantedRequest } from '../data/types';
import { isEmail, isPlateCode, isPositivePrice, isUaeMobile } from '../utils/validation';
import { normalisePattern } from '../utils/patterns';
import { listingsFor } from '../utils/matching';
import { submit } from '../services/submissions';
import { addLocalWanted } from '../services/wantedLocal';
import FormField, { aria } from '../components/FormField';
import WantedCard from '../components/WantedCard';
import Icon from '../components/Icon';

type Method = 'whatsapp' | 'call' | 'email';
interface Form {
  displayName: string; mobile: string; whatsapp: string; sameAsMobile: boolean; email: string;
  emirate: EmirateId | 'any'; code: string; pattern: string; budgetMin: string; budgetMax: string;
  description: string; contactMethod: Method | ''; showContact: boolean; consent: boolean;
}
type Errors = Partial<Record<keyof Form, string>>;
const toNum = (s: string) => (s.trim() ? Number(s.replace(/,/g, '')) : null);

export default function WantedNew() {
  const { t, lang } = useI18n();
  useSeo(t.meta.wantedNew.title, t.meta.wantedNew.desc);
  const [params] = useSearchParams();
  const initial: Form = useMemo(() => ({
    displayName: '', mobile: '', whatsapp: '', sameAsMobile: true, email: '',
    emirate: (EMIRATES as string[]).includes(params.get('emirate') ?? '') ? (params.get('emirate') as EmirateId) : 'any',
    code: (params.get('code') ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 3),
    pattern: normalisePattern(params.get('pattern') ?? ''),
    budgetMin: '', budgetMax: '', description: '', contactMethod: '', showContact: false, consent: false,
  }), [params]);
  const [f, setF] = useState<Form>(initial);
  const [errors, setErrors] = useState<Errors>({});
  const [tried, setTried] = useState(false);
  const [done, setDone] = useState<{ id: string; delivery: string; local: WantedRequest } | null>(null);
  const [saveError, setSaveError] = useState('');
  const summaryRef = useRef<HTMLDivElement>(null);
  const E = t.list.errors;
  const W = t.wantedForm;

  function validate(v: Form): Errors {
    const e: Errors = {};
    if (v.displayName.trim().length < 2) e.displayName = W.errors.displayName;
    if (!v.mobile.trim()) e.mobile = E.required; else if (!isUaeMobile(v.mobile)) e.mobile = E.mobile;
    if (!v.sameAsMobile) { if (!v.whatsapp.trim()) e.whatsapp = E.required; else if (!isUaeMobile(v.whatsapp)) e.whatsapp = E.mobile; }
    if (!isPlateCode(v.code)) e.code = E.plateCode;
    if (v.pattern.trim() && !normalisePattern(v.pattern)) e.pattern = W.errors.pattern;
    if (v.budgetMin.trim() && !isPositivePrice(v.budgetMin)) e.budgetMin = W.errors.budget;
    if (v.budgetMax.trim() && !isPositivePrice(v.budgetMax)) e.budgetMax = W.errors.budget;
    const a = toNum(v.budgetMin), b = toNum(v.budgetMax);
    if (!e.budgetMin && !e.budgetMax && a != null && b != null && a > b) e.budgetMax = W.errors.budgetOrder;
    if (!v.contactMethod) e.contactMethod = E.required;
    if (v.contactMethod === 'email' && !v.email.trim()) e.email = E.required;
    else if (v.email.trim() && !isEmail(v.email)) e.email = E.email;
    if (!v.consent) e.consent = W.errors.consent;
    return e;
  }

  const set = <K extends keyof Form>(k: K, val: Form[K]) => {
    const next = { ...f, [k]: val };
    setF(next);
    if (tried) setErrors(validate(next));
  };

  // Live preview of the request as it would appear (and how many listings match it now)
  const previewReq: WantedRequest = {
    id: 'preview', displayName: { en: f.displayName || '—', ar: f.displayName || '—' }, emirate: f.emirate,
    code: isPlateCode(f.code) ? f.code : '', pattern: normalisePattern(f.pattern),
    budgetMin: isPositivePrice(f.budgetMin) ? toNum(f.budgetMin) : null, budgetMax: isPositivePrice(f.budgetMax) ? toNum(f.budgetMax) : null,
    description: { en: '', ar: '' }, preferredContact: 'whatsapp', createdAt: new Date().toISOString().slice(0, 10), status: 'pending-review', local: true,
  };
  const previewMatches = listingsFor(previewReq, NUMBERS).length;

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setTried(true);
    const errs = validate(f);
    setErrors(errs);
    if (Object.keys(errs).length) {
      requestAnimationFrame(() => {
        summaryRef.current?.focus();
        document.querySelector<HTMLElement>('[aria-invalid="true"]')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      });
      return;
    }
    setSaveError('');
    const whatsapp = f.sameAsMobile ? f.mobile.trim() : f.whatsapp.trim();
    const payload = {
      displayName: f.displayName.trim(), mobile: f.mobile.trim(), whatsapp, email: f.email.trim(),
      emirate: f.emirate, code: f.code.trim().toUpperCase(), pattern: normalisePattern(f.pattern),
      budgetMin: toNum(f.budgetMin), budgetMax: toNum(f.budgetMax), description: f.description.trim(),
      preferredContact: f.contactMethod, showContactPublicly: f.showContact, consent: f.consent, status: 'pending-review',
    };
    const res = await submit('wanted', payload, lang);
    if (!res.ok) { setSaveError(E.saveFailed); return; }
    const local = addLocalWanted({
      ref: res.id, displayName: payload.displayName, emirate: f.emirate, code: payload.code, pattern: payload.pattern,
      budgetMin: payload.budgetMin, budgetMax: payload.budgetMax, description: payload.description,
      preferredContact: f.contactMethod as Method, contactShown: f.showContact ? whatsapp : undefined,
    });
    setDone({ id: res.id, delivery: res.delivery, local });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  const errCount = Object.keys(errors).length;

  return (
    <>
      <section className="page-hero">
        <div className="container">
          <p className="eyebrow">{W.eyebrow}</p>
          <h1>{W.title}</h1>
          <p>{W.lead}</p>
        </div>
      </section>

      <div className="container form-layout">
        <div className="form-card">
          {done ? (
            <div className="success" data-testid="wanted-success" role="status">
              <div className="tick"><Icon name="check" /></div>
              <h2>{W.successTitle}</h2>
              <p>{done.delivery === 'sent' ? W.successSent : W.successLocal}</p>
              <span className="status pending-review">{t.status['pending-review']}</span>
              <div>
                <div className="hint" style={{ marginBottom: '.35rem' }}>{t.list.successRef}</div>
                <div className="refbox" data-testid="wanted-ref">{done.id}</div>
              </div>
              <div className="submit-row" style={{ justifyContent: 'center' }}>
                <Link to={`/matching?request=${done.local.id}`} className="btn btn-gold">{W.viewMatches}</Link>
                <Link to="/wanted" className="btn btn-dark">{W.viewBoard}</Link>
                <button type="button" className="btn btn-outline" onClick={() => { setF(initial); setDone(null); setTried(false); setErrors({}); }}>{W.another}</button>
              </div>
            </div>
          ) : (
            <form noValidate onSubmit={onSubmit} data-testid="wanted-form">
              <div className="notice" role="note"><Icon name="info" /><span>{W.notice}</span></div>
              {tried && errCount > 0 && (
                <div className="err-summary" role="alert" tabIndex={-1} ref={summaryRef} data-testid="err-summary" style={{ marginTop: '1.2rem' }}>
                  <Icon name="alert" />{t.list.errorsSummary} ({errCount})
                </div>
              )}

              <div className="form-section" style={{ marginTop: '1.6rem' }}>
                <h2><span className="no">1</span>{W.sections.number}</h2>
                <div className="grid-2">
                  <FormField id="w-emirate" label={W.fields.emirate}>
                    <select className="select" value={f.emirate} onChange={(e) => set('emirate', e.target.value as EmirateId | 'any')} {...aria('w-emirate')}>
                      <option value="any">{t.wanted.anyEmirate}</option>
                      {EMIRATES.map((em) => <option key={em} value={em}>{t.emirates[em]}</option>)}
                    </select>
                  </FormField>
                  <FormField id="w-code" label={W.fields.code} error={errors.code} optional={t.common.optional}>
                    <input className="input ltr-input" maxLength={3} autoCapitalize="characters" placeholder={W.placeholders.code} value={f.code} onChange={(e) => set('code', e.target.value.toUpperCase())} {...aria('w-code', errors.code)} />
                  </FormField>
                </div>
                <FormField id="w-pattern" label={W.fields.pattern} error={errors.pattern} hint={W.hints.pattern} optional={t.common.optional}>
                  <input className="input ltr-input num" maxLength={5} autoCapitalize="characters" placeholder={W.placeholders.pattern} value={f.pattern} onChange={(e) => set('pattern', e.target.value.toUpperCase())} {...aria('w-pattern', errors.pattern, W.hints.pattern)} />
                </FormField>
              </div>

              <div className="form-section">
                <h2><span className="no">2</span>{W.sections.budget}</h2>
                <div className="grid-2">
                  <FormField id="w-min" label={W.fields.budgetMin} error={errors.budgetMin} optional={t.common.optional}>
                    <input className="input ltr-input num" inputMode="numeric" placeholder={W.placeholders.budget} value={f.budgetMin} onChange={(e) => set('budgetMin', e.target.value.replace(/[^\d,]/g, ''))} {...aria('w-min', errors.budgetMin)} />
                  </FormField>
                  <FormField id="w-max" label={W.fields.budgetMax} error={errors.budgetMax} optional={t.common.optional}>
                    <input className="input ltr-input num" inputMode="numeric" placeholder={W.placeholders.budget} value={f.budgetMax} onChange={(e) => set('budgetMax', e.target.value.replace(/[^\d,]/g, ''))} {...aria('w-max', errors.budgetMax)} />
                  </FormField>
                </div>
                <FormField id="w-desc" label={W.fields.description} optional={t.common.optional}>
                  <textarea className="textarea" maxLength={600} placeholder={W.placeholders.description} value={f.description} onChange={(e) => set('description', e.target.value)} {...aria('w-desc')} />
                </FormField>
              </div>

              <div className="form-section">
                <h2><span className="no">3</span>{W.sections.you}</h2>
                <FormField id="w-name" label={W.fields.displayName} error={errors.displayName} hint={W.hints.displayName}>
                  <input className="input" autoComplete="nickname" placeholder={W.placeholders.displayName} value={f.displayName} onChange={(e) => set('displayName', e.target.value)} {...aria('w-name', errors.displayName, W.hints.displayName)} />
                </FormField>
                <div className="grid-2">
                  <FormField id="w-mobile" label={W.fields.mobile} error={errors.mobile} hint={W.hints.contactPrivate}>
                    <input className="input ltr-input" type="tel" inputMode="tel" autoComplete="tel" placeholder={t.list.placeholders.mobile} value={f.mobile} onChange={(e) => set('mobile', e.target.value)} {...aria('w-mobile', errors.mobile, W.hints.contactPrivate)} />
                  </FormField>
                  <div className="field">
                    <span className="label">{W.fields.whatsapp}</span>
                    <label className="check" style={{ minHeight: 52, alignItems: 'center' }}>
                      <input type="checkbox" checked={f.sameAsMobile} onChange={(e) => set('sameAsMobile', e.target.checked)} id="w-same" />
                      <span>{W.fields.sameAsMobile}</span>
                    </label>
                  </div>
                </div>
                {!f.sameAsMobile && (
                  <FormField id="w-wa" label={W.fields.whatsapp} error={errors.whatsapp}>
                    <input className="input ltr-input" type="tel" inputMode="tel" placeholder={t.list.placeholders.mobile} value={f.whatsapp} onChange={(e) => set('whatsapp', e.target.value)} {...aria('w-wa', errors.whatsapp)} />
                  </FormField>
                )}
                <div className="field">
                  <span className="label" id="w-cm-label">{W.fields.contactMethod}</span>
                  <div className="seg" role="radiogroup" aria-labelledby="w-cm-label">
                    {(['whatsapp', 'call', 'email'] as const).map((v) => (
                      <label key={v}><input type="radio" name="w-contactMethod" value={v} checked={f.contactMethod === v} onChange={() => set('contactMethod', v)} /><span>{t.list.contactMethods[v]}</span></label>
                    ))}
                  </div>
                  {errors.contactMethod && <p className="error"><Icon name="alert" />{errors.contactMethod}</p>}
                </div>
                <FormField id="w-email" label={t.list.email} error={errors.email} hint={t.list.emailHint} optional={f.contactMethod === 'email' ? undefined : t.common.optional}>
                  <input className="input ltr-input" type="email" autoComplete="email" value={f.email} onChange={(e) => set('email', e.target.value)} {...aria('w-email', errors.email, t.list.emailHint)} />
                </FormField>
              </div>

              <div className="form-section">
                <h2><span className="no">4</span>{W.sections.consent}</h2>
                <label className="check">
                  <input type="checkbox" id="w-show" checked={f.showContact} onChange={(e) => set('showContact', e.target.checked)} />
                  <span>{W.fields.showContact}</span>
                </label>
                <label className="check">
                  <input type="checkbox" id="w-consent" checked={f.consent} onChange={(e) => set('consent', e.target.checked)} aria-invalid={errors.consent ? true : undefined} />
                  <span>{W.fields.consent} <Link to="/privacy" style={{ textDecoration: 'underline' }}>{t.footer.privacy}</Link> · <Link to="/terms" style={{ textDecoration: 'underline' }}>{t.footer.terms}</Link></span>
                </label>
                {errors.consent && <p className="error"><Icon name="alert" />{errors.consent}</p>}
                {saveError && <p className="error" role="alert"><Icon name="alert" />{saveError}</p>}
                <div className="submit-row">
                  <button type="submit" className="btn btn-gold btn-lg" data-testid="wanted-form-submit">{W.submit}</button>
                </div>
              </div>
            </form>
          )}
        </div>

        <aside className="aside-stack">
          <div className="panel">
            <h2>{W.preview}</h2>
            <WantedCard w={previewReq} matches={previewMatches} compact />
            <p className="small muted" style={{ marginTop: '.75rem' }} data-testid="preview-matches">{fmt(W.previewMatches, { n: previewMatches })}</p>
          </div>
          <div className="notice"><Icon name="lock" /><span>{t.list.noDocs}</span></div>
          <div className="notice neutral"><Icon name="info" /><span>{t.wanted.shapeHelp}</span></div>
        </aside>
      </div>
    </>
  );
}
