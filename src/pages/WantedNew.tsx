import { useMemo, useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useI18n, fmt } from '../i18n';
import { useSeo } from '../hooks/useSeo';
import PageHero from '../components/PageHero';
import { EMIRATES, NUMBERS } from '../data/catalog';
import type { EmirateId, VehicleType, WantedRequest } from '../data/types';
import { isEmail, isPlateCode, isPositivePrice, isUaeMobile } from '../utils/validation';
import { normalisePattern, toLatinDigits } from '../utils/patterns';
import { listingsFor } from '../utils/matching';
import { submit } from '../services/submissions';
import { addLocalWanted } from '../services/wantedLocal';
import { useWizard } from '../hooks/useWizard';
import { formatPrice } from '../utils/format';
import FormField, { aria, CheckField, SegField } from '../components/FormField';
import Stepper, { Review, StepNav, StepPanel } from '../components/Stepper';
import WantedCard from '../components/WantedCard';
import VehicleField from '../components/VehicleField';
import CodeSelect from '../components/CodeSelect';
import Icon from '../components/Icon';

type Method = 'whatsapp' | 'call' | 'email';
interface Form {
  displayName: string; mobile: string; whatsapp: string; sameAsMobile: boolean; email: string;
  vehicle: VehicleType; emirate: EmirateId | 'any'; code: string; pattern: string; budgetMin: string; budgetMax: string;
  description: string; contactMethod: Method | ''; showContact: boolean; consent: boolean;
}
type Errors = Partial<Record<keyof Form, string>>;
const toNum = (s: string) => (s.trim() ? Number(s.replace(/,/g, '')) : null);

export default function WantedNew() {
  const { t, p, u, lang } = useI18n();
  useSeo(t.meta.wantedNew.title, t.meta.wantedNew.desc);
  const [params] = useSearchParams();
  const initial: Form = useMemo(() => ({
    displayName: '', mobile: '', whatsapp: '', sameAsMobile: true, email: '', vehicle: params.get('vehicle') === 'bike' ? 'bike' : 'car',
    emirate: (EMIRATES as string[]).includes(params.get('emirate') ?? '') ? (params.get('emirate') as EmirateId) : 'any',
    code: (params.get('code') ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 3),
    pattern: normalisePattern(params.get('pattern') ?? ''),
    budgetMin: '', budgetMax: '', description: '', contactMethod: '', showContact: false, consent: false,
  }), [params]);
  const [f, setF] = useState<Form>(initial);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<{ id: string; delivery: string; local: WantedRequest } | null>(null);
  const [saveError, setSaveError] = useState('');
  const E = t.list.errors;
  const W = t.wantedForm;

  function validate(v: Form): Errors {
    const e: Errors = {};
    if (v.displayName.trim().length < 2) e.displayName = W.errors.displayName;
    if (!v.mobile.trim()) e.mobile = E.required; else if (!isUaeMobile(v.mobile)) e.mobile = E.mobile;
    if (!v.sameAsMobile) { if (!v.whatsapp.trim()) e.whatsapp = E.required; else if (!isUaeMobile(v.whatsapp)) e.whatsapp = E.mobile; }
    if (!isPlateCode(v.code, v.emirate, v.vehicle)) e.code = E.plateCode;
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

  const S = u.steps.want;
  const w = useWizard<keyof Form>([
    { key: 'number', title: S.number, fields: ['emirate', 'code', 'pattern'] },
    { key: 'budget', title: S.budget, fields: ['budgetMin', 'budgetMax'] },
    { key: 'you', title: S.you, fields: ['displayName', 'mobile', 'whatsapp', 'contactMethod', 'email'] },
    { key: 'confirm', title: S.confirm, fields: ['consent'] },
  ], validate(f), (k) => f[k] === '' || f[k] === false);
  const errors = w.errors;
  const set = <K extends keyof Form>(k: K, val: Form[K]) => setF((x) => ({ ...x, [k]: val }));
  const tick = (k: keyof Form) => (w.ok(k) ? u.steps.ok : '');
  const digits = (v: string) => toLatinDigits(v).replace(/[^\d,]/g, '');

  // Live preview of the request as it would appear (and how many listings match it now)
  const previewReq: WantedRequest = {
    id: 'preview', displayName: { en: f.displayName || '—', ar: f.displayName || '—' }, emirate: f.emirate, vehicle: f.vehicle,
    code: isPlateCode(f.code, f.emirate, f.vehicle) ? f.code : '', pattern: normalisePattern(f.pattern),
    budgetMin: isPositivePrice(f.budgetMin) ? toNum(f.budgetMin) : null, budgetMax: isPositivePrice(f.budgetMax) ? toNum(f.budgetMax) : null,
    description: { en: '', ar: '' }, preferredContact: 'whatsapp', createdAt: new Date().toISOString().slice(0, 10), status: 'pending-review', local: true,
  };
  const previewMatches = listingsFor(previewReq, NUMBERS).length;

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!w.last) { w.next(); return; }
    if (!w.finish()) return;
    setBusy(true); setSaveError('');
    const whatsapp = f.sameAsMobile ? f.mobile.trim() : f.whatsapp.trim();
    const payload = {
      displayName: f.displayName.trim(), mobile: f.mobile.trim(), whatsapp, email: f.email.trim(),
      vehicle: f.vehicle, emirate: f.emirate, code: f.code.trim().toUpperCase(), pattern: normalisePattern(f.pattern),
      budgetMin: toNum(f.budgetMin), budgetMax: toNum(f.budgetMax), description: f.description.trim(),
      preferredContact: f.contactMethod, showContactPublicly: f.showContact, consent: f.consent, status: 'pending-review',
    };
    const res = await submit('wanted', payload, lang);
    setBusy(false);
    if (!res.ok) { setSaveError(E.saveFailed); return; }
    const local = addLocalWanted({
      ref: res.id, displayName: payload.displayName, vehicle: f.vehicle, emirate: f.emirate, code: payload.code, pattern: payload.pattern,
      budgetMin: payload.budgetMin, budgetMax: payload.budgetMax, description: payload.description,
      preferredContact: f.contactMethod as Method, contactShown: f.showContact ? whatsapp : undefined,
    });
    setDone({ id: res.id, delivery: res.delivery, local });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  const budget = [f.budgetMin, f.budgetMax].map((x) => (x.trim() ? formatPrice(toNum(x), lang) : '')).filter(Boolean).join(' – ');

  return (
    <>
      <PageHero photo="wanted">
          <p className="eyebrow">{W.eyebrow}</p>
          <h1>{W.title}</h1>
          <p>{W.lead}</p>
      </PageHero>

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
                <button type="button" className="btn btn-outline" onClick={() => { setF(initial); setDone(null); w.reset(); }}>{W.another}</button>
              </div>
            </div>
          ) : (
            <form noValidate onSubmit={onSubmit} ref={w.formRef} onBlur={w.onBlur} data-testid="wanted-form">
              <Stepper w={w} />
              <StepPanel w={w} title={w.steps[w.step].title}>
                {w.step === 0 && (
                  <>
                    <VehicleField value={f.vehicle} onChange={(v) => set('vehicle', v)} />
                    <div className="grid-2">
                      <FormField id="w-emirate" field="emirate" label={W.fields.emirate}>
                        <select className="select" value={f.emirate} onChange={(e) => set('emirate', e.target.value as EmirateId | 'any')} {...aria('w-emirate')}>
                          <option value="any">{t.wanted.anyEmirate}</option>
                          {EMIRATES.map((em) => <option key={em} value={em}>{t.emirates[em]}</option>)}
                        </select>
                      </FormField>
                      <FormField id="w-code" field="code" ok={tick('code')} label={W.fields.code} error={errors.code} optional={t.common.optional}>
                        <CodeSelect emirate={f.emirate} vehicle={f.vehicle} value={f.code} onChange={(v) => set('code', v)} empty={p.common.any} {...aria('w-code', errors.code)} />
                      </FormField>
                    </div>
                    <FormField id="w-pattern" field="pattern" ok={tick('pattern')} label={W.fields.pattern} error={errors.pattern} hint={W.hints.pattern} optional={t.common.optional}>
                      <input className="input ltr-input num" maxLength={5} autoCapitalize="characters" placeholder={W.placeholders.pattern} value={f.pattern} onChange={(e) => set('pattern', e.target.value.toUpperCase())} {...aria('w-pattern', errors.pattern, W.hints.pattern)} />
                    </FormField>
                    <div className="notice" role="note"><Icon name="info" /><span>{W.notice}</span></div>
                  </>
                )}
                {w.step === 1 && (
                  <>
                    <div className="grid-2">
                      <FormField id="w-min" field="budgetMin" ok={tick('budgetMin')} label={W.fields.budgetMin} error={errors.budgetMin} optional={t.common.optional}>
                        <input className="input ltr-input num" inputMode="numeric" placeholder={W.placeholders.budget} value={f.budgetMin} onChange={(e) => set('budgetMin', digits(e.target.value))} {...aria('w-min', errors.budgetMin)} />
                      </FormField>
                      <FormField id="w-max" field="budgetMax" ok={tick('budgetMax')} label={W.fields.budgetMax} error={errors.budgetMax} optional={t.common.optional}>
                        <input className="input ltr-input num" inputMode="numeric" placeholder={W.placeholders.budget} value={f.budgetMax} onChange={(e) => set('budgetMax', digits(e.target.value))} {...aria('w-max', errors.budgetMax)} />
                      </FormField>
                    </div>
                    <FormField id="w-desc" field="description" label={W.fields.description} optional={t.common.optional}>
                      <textarea className="textarea" maxLength={600} placeholder={W.placeholders.description} value={f.description} onChange={(e) => set('description', e.target.value)} {...aria('w-desc')} />
                    </FormField>
                  </>
                )}
                {w.step === 2 && (
                  <>
                    <FormField id="w-name" field="displayName" ok={tick('displayName')} label={W.fields.displayName} error={errors.displayName} hint={W.hints.displayName}>
                      <input className="input" autoComplete="nickname" placeholder={W.placeholders.displayName} value={f.displayName} onChange={(e) => set('displayName', e.target.value)} {...aria('w-name', errors.displayName, W.hints.displayName)} />
                    </FormField>
                    <div className="grid-2">
                      <FormField id="w-mobile" field="mobile" ok={tick('mobile')} label={W.fields.mobile} error={errors.mobile} hint={W.hints.contactPrivate}>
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
                      <FormField id="w-wa" field="whatsapp" ok={tick('whatsapp')} label={W.fields.whatsapp} error={errors.whatsapp}>
                        <input className="input ltr-input" type="tel" inputMode="tel" placeholder={t.list.placeholders.mobile} value={f.whatsapp} onChange={(e) => set('whatsapp', e.target.value)} {...aria('w-wa', errors.whatsapp)} />
                      </FormField>
                    )}
                    <SegField name="w-contactMethod" field="contactMethod" label={W.fields.contactMethod} value={f.contactMethod} error={errors.contactMethod} onChange={(v) => set('contactMethod', v)}
                      options={(['whatsapp', 'call', 'email'] as const).map((v) => [v, t.list.contactMethods[v]] as const)} />
                    <FormField id="w-email" field="email" ok={tick('email')} label={t.list.email} error={errors.email} hint={t.list.emailHint} optional={f.contactMethod === 'email' ? undefined : t.common.optional}>
                      <input className="input ltr-input" type="email" autoComplete="email" value={f.email} onChange={(e) => set('email', e.target.value)} {...aria('w-email', errors.email, t.list.emailHint)} />
                    </FormField>
                  </>
                )}
                {w.step === 3 && (
                  <>
                    <Review onEdit={w.goTo} rows={[
                      { step: 0, title: S.number, items: [
                        [W.fields.emirate, f.emirate === 'any' ? t.wanted.anyEmirate : t.emirates[f.emirate]], [W.fields.code, <span className="ltr">{f.code || p.common.any}</span>], [W.fields.pattern, f.pattern && <span className="ltr">{f.pattern}</span>],
                      ] },
                      { step: 1, title: S.budget, items: [[W.sections.budget, budget], [W.fields.description, f.description.trim()]] },
                      { step: 2, title: S.you, items: [
                        [W.fields.displayName, f.displayName], [W.fields.mobile, <span className="ltr">{f.mobile}</span>], [W.fields.contactMethod, f.contactMethod && t.list.contactMethods[f.contactMethod]], [t.list.email, f.email && <span className="ltr">{f.email}</span>],
                      ] },
                    ]} />
                    <CheckField id="w-show" field="showContact" checked={f.showContact} onChange={(v) => set('showContact', v)}>{W.fields.showContact}</CheckField>
                    <CheckField id="w-consent" field="consent" checked={f.consent} onChange={(v) => set('consent', v)} error={errors.consent}>{W.fields.consent} <Link to="/privacy" target="_blank" className="u">{t.footer.privacy}</Link> · <Link to="/terms" target="_blank" className="u">{t.footer.terms}</Link></CheckField>
                    {saveError && <p className="error" role="alert"><Icon name="alert" />{saveError}</p>}
                  </>
                )}
              </StepPanel>
              <StepNav w={w} submit={W.submit} busy={busy} submitId="wanted-form-submit" />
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
