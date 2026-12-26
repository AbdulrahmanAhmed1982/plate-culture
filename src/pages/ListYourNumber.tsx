import { useRef, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { useI18n } from '../i18n';
import { useSeo } from '../hooks/useSeo';
import { CATEGORIES, EMIRATES } from '../data/catalog';
import type { CategoryId, EmirateId } from '../data/types';
import { isEmail, isPlateCode, isPlateNumber, isPositivePrice, isUaeMobile } from '../utils/validation';
import { submit } from '../services/submissions';
import FormField, { aria } from '../components/FormField';
import Plate from '../components/Plate';
import CodeSelect from '../components/CodeSelect';
import Icon from '../components/Icon';
import { useAuth, can } from '../services/auth';

type Method = 'whatsapp' | 'call' | 'email';
interface Form {
  fullName: string; mobile: string; whatsapp: string; sameAsMobile: boolean;
  plateCode: string; plateNumber: string; emirate: EmirateId | ''; category: CategoryId | '';
  price: string; onRequest: boolean; negotiable: 'yes' | 'no' | ''; details: string; contactMethod: Method | ''; email: string;
  authority: boolean; consent: boolean; terms: boolean;
}
const EMPTY: Form = {
  fullName: '', mobile: '', whatsapp: '', sameAsMobile: true, plateCode: '', plateNumber: '', emirate: '', category: '',
  price: '', onRequest: false, negotiable: '', details: '', contactMethod: '', email: '', authority: false, consent: false, terms: false,
};
type Errors = Partial<Record<keyof Form, string>>;

export default function ListYourNumber() {
  const { t, p, lang } = useI18n();
  const { user } = useAuth();
  useSeo(t.meta.list.title, t.meta.list.desc);
  const [f, setF] = useState<Form>(EMPTY);
  const [errors, setErrors] = useState<Errors>({});
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<{ id: string; delivery: string } | null>(null);
  const [saveError, setSaveError] = useState('');
  const summaryRef = useRef<HTMLDivElement>(null);
  const E = t.list.errors;

  function validate(v: Form): Errors {
    const e: Errors = {};
    if (v.fullName.trim().length < 3) e.fullName = E.fullName;
    if (!v.mobile.trim()) e.mobile = E.required; else if (!isUaeMobile(v.mobile)) e.mobile = E.mobile;
    if (!v.sameAsMobile) { if (!v.whatsapp.trim()) e.whatsapp = E.required; else if (!isUaeMobile(v.whatsapp)) e.whatsapp = E.mobile; }
    if (!isPlateCode(v.plateCode, v.emirate)) e.plateCode = E.plateCode;
    if (!v.plateNumber.trim()) e.plateNumber = E.required; else if (!isPlateNumber(v.plateNumber)) e.plateNumber = E.plateNumber;
    if (!v.emirate) e.emirate = E.required;
    if (!v.category) e.category = E.required;
    if (v.onRequest) { /* no price needed */ } else if (!v.price.trim()) e.price = E.required; else if (!isPositivePrice(v.price)) e.price = E.price;
    if (!v.negotiable) e.negotiable = E.required;
    if (!v.contactMethod) e.contactMethod = E.required;
    if (v.contactMethod === 'email' && !v.email.trim()) e.email = E.required;
    else if (v.email.trim() && !isEmail(v.email)) e.email = E.email;
    if (!v.authority) e.authority = E.authority;
    if (!v.consent) e.consent = E.consent;
    if (!v.terms) e.terms = E.terms;
    return e;
  }

  const set = <K extends keyof Form>(k: K, val: Form[K]) => {
    const next = { ...f, [k]: val };
    setF(next);
    if (tried) setErrors(validate(next));
  };

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setTried(true);
    const errs = validate(f);
    setErrors(errs);
    if (Object.keys(errs).length) {
      requestAnimationFrame(() => {
        summaryRef.current?.focus();
        const first = document.querySelector<HTMLElement>('[aria-invalid="true"]');
        first?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      });
      return;
    }
    setBusy(true); setSaveError('');
    const payload = {
      fullName: f.fullName.trim(), mobile: f.mobile.trim(), whatsapp: f.sameAsMobile ? f.mobile.trim() : f.whatsapp.trim(),
      plateCode: f.plateCode.trim().toUpperCase(), plateNumber: f.plateNumber.trim(), emirate: f.emirate, category: f.category,
      expectedPrice: f.onRequest ? null : Number(f.price.replace(/,/g, '')), priceOnRequest: f.onRequest, negotiable: f.negotiable === 'yes', additionalDetails: f.details.trim(),
      preferredContact: f.contactMethod, email: f.email.trim(), confirmedAuthority: f.authority, consentToContact: f.consent, consentToPublishAfterReview: f.terms, status: 'pending-review',
    };
    const res = await submit('listing', payload, lang);
    setBusy(false);
    if (!res.ok) { setSaveError(E.saveFailed); return; }
    setDone({ id: res.id, delivery: res.delivery });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  const errCount = Object.keys(errors).length;

  return (
    <>
      <section className="page-hero">
        <div className="container">
          <p className="eyebrow">{t.list.eyebrow}</p>
          <h1>{t.list.title}</h1>
          <p>{t.list.lead}</p>
        </div>
      </section>

      <section className="container sell-paths" data-testid="sell-paths">
        <div className="sell-path primary">
          <Icon name="user" />
          <h2>{lang === 'ar' ? 'بِع عبر حسابك (موصى به)' : 'Sell from your account (recommended)'}</h2>
          <p>{lang === 'ar' ? 'أنشئ حساب مالك أو تاجر مجاني: أضف لوحتك، تابع حالة المراجعة، استقبل الاستفسارات والعروض، واطلب التحقق.' : 'Create a free owner or dealer account: add your plate, follow its review status, receive enquiries and offers, and request verification.'}</p>
          {can.sell(user)
            ? <Link to="/account?tab=add" className="btn btn-gold" data-testid="sell-dashboard">{p.account.tabs.add}<Icon name="arrow" className="flip-rtl" /></Link>
            : user
              ? <p className="small muted">{lang === 'ar' ? 'حسابك الحالي حساب مشترٍ. اطلب من الإدارة تغيير نوع الحساب أو أنشئ حساب مالك.' : 'Your account is a buyer account. Ask the admin to change its type or create an owner account.'}</p>
              : <div className="row-actions"><Link to="/register?role=seller&next=%2Faccount%3Ftab%3Dadd" className="btn btn-gold" data-testid="sell-register">{p.nav.register}</Link><Link to="/login?next=%2Faccount%3Ftab%3Dadd" className="btn btn-outline">{p.nav.login}</Link></div>}
        </div>
        <div className="sell-path">
          <Icon name="chat" />
          <h2>{lang === 'ar' ? 'أو أرسل التفاصيل لفريقنا' : 'Or send the details to our team'}</h2>
          <p>{lang === 'ar' ? 'بدون حساب: املأ النموذج أدناه وسيراجعه الفريق قبل أي نشر.' : 'No account needed: fill in the form below and our team will review it before anything is published.'}</p>
          <Link to="/seller-guidelines" className="link-arrow">{p.nav.guidelines}<Icon name="arrow" /></Link>
        </div>
      </section>

      <div className="container form-layout">
        <div className="form-card">
          {done ? (
            <div className="success" data-testid="list-success" role="status">
              <div className="tick"><Icon name="check" /></div>
              <h2>{t.list.successTitle}</h2>
              <p>{done.delivery === 'sent' ? t.list.successSent : t.list.successLocal}</p>
              <span className="status pending-review" data-testid="list-pending">{t.list.pendingNote}</span>
              <div>
                <div className="hint" style={{ marginBottom: '.35rem' }}>{t.list.successRef}</div>
                <div className="refbox" data-testid="list-ref">{done.id}</div>
              </div>
              <p className="hint">{t.list.successNext}</p>
              <div className="submit-row" style={{ justifyContent: 'center' }}>
                <button type="button" className="btn btn-dark" onClick={() => { setF(EMPTY); setDone(null); setTried(false); setErrors({}); }}>{t.list.another}</button>
                <Link to="/numbers" className="btn btn-outline">{t.common.explore}</Link>
              </div>
            </div>
          ) : (
            <form noValidate onSubmit={onSubmit} data-testid="list-form">
              {tried && errCount > 0 && (
                <div className="err-summary" role="alert" tabIndex={-1} ref={summaryRef} data-testid="err-summary">
                  <Icon name="alert" />{t.list.errorsSummary} ({errCount})
                </div>
              )}

              <div className="form-section">
                <h2><span className="no">1</span>{t.list.sections.you}</h2>
                <FormField id="fullName" label={t.list.fields.fullName} error={errors.fullName}>
                  <input className="input" autoComplete="name" placeholder={t.list.placeholders.fullName} value={f.fullName} onChange={(e) => set('fullName', e.target.value)} {...aria('fullName', errors.fullName)} />
                </FormField>
                <div className="grid-2">
                  <FormField id="mobile" label={t.list.fields.mobile} error={errors.mobile} hint={t.list.hints.mobile}>
                    <input className="input ltr-input" type="tel" inputMode="tel" autoComplete="tel" placeholder={t.list.placeholders.mobile} value={f.mobile} onChange={(e) => set('mobile', e.target.value)} {...aria('mobile', errors.mobile, t.list.hints.mobile)} />
                  </FormField>
                  <div className="field">
                    <span className="label">{t.list.fields.whatsapp}</span>
                    <label className="check" style={{ minHeight: 52, alignItems: 'center' }}>
                      <input type="checkbox" checked={f.sameAsMobile} onChange={(e) => set('sameAsMobile', e.target.checked)} id="sameAsMobile" />
                      <span>{t.list.fields.sameAsMobile}</span>
                    </label>
                  </div>
                </div>
                {!f.sameAsMobile && (
                  <FormField id="whatsapp" label={t.list.fields.whatsapp} error={errors.whatsapp} hint={t.list.hints.mobile}>
                    <input className="input ltr-input" type="tel" inputMode="tel" placeholder={t.list.placeholders.mobile} value={f.whatsapp} onChange={(e) => set('whatsapp', e.target.value)} {...aria('whatsapp', errors.whatsapp, t.list.hints.mobile)} />
                  </FormField>
                )}
              </div>

              <div className="form-section">
                <h2><span className="no">2</span>{t.list.sections.plate}</h2>
                <div className="grid-2">
                  <FormField id="emirate" label={t.list.fields.emirate} error={errors.emirate}>
                    <select className="select" value={f.emirate} onChange={(e) => set('emirate', e.target.value as EmirateId)} {...aria('emirate', errors.emirate)}>
                      <option value="">{t.list.placeholders.select}</option>
                      {EMIRATES.map((em) => <option key={em} value={em}>{t.emirates[em]}</option>)}
                    </select>
                  </FormField>
                  <FormField id="category" label={t.list.fields.category} error={errors.category}>
                    <select className="select" value={f.category} onChange={(e) => set('category', e.target.value as CategoryId)} {...aria('category', errors.category)}>
                      <option value="">{t.list.placeholders.select}</option>
                      {CATEGORIES.map((c) => <option key={c} value={c}>{t.categories[c]}</option>)}
                    </select>
                  </FormField>
                </div>
                <div className="grid-plate">
                  <FormField id="plateCode" label={t.list.fields.plateCode} error={errors.plateCode} hint={t.list.hints.plateCode} optional={t.common.optional}>
                    <CodeSelect emirate={f.emirate} needsEmirate value={f.plateCode} onChange={(v) => set('plateCode', v)} empty={p.codes.none} {...aria('plateCode', errors.plateCode, t.list.hints.plateCode)} />
                  </FormField>
                  <FormField id="plateNumber" label={t.list.fields.plateNumber} error={errors.plateNumber} hint={t.list.hints.plateNumber}>
                    <input className="input ltr-input num" inputMode="numeric" maxLength={5} placeholder={t.list.placeholders.plateNumber} value={f.plateNumber} onChange={(e) => set('plateNumber', e.target.value.replace(/[^\d\u0660-\u0669]/g, ''))} {...aria('plateNumber', errors.plateNumber, t.list.hints.plateNumber)} />
                  </FormField>
                </div>
                <div className="grid-2">
                  <FormField id="price" label={t.list.fields.price} error={errors.price}>
                    <input className="input ltr-input num" inputMode="numeric" placeholder={t.list.placeholders.price} value={f.onRequest ? '' : f.price} disabled={f.onRequest} onChange={(e) => set('price', e.target.value.replace(/[^\d,]/g, ''))} {...aria('price', errors.price)} />
                    <label className="check"><input type="checkbox" checked={f.onRequest} onChange={(e) => set('onRequest', e.target.checked)} data-testid="price-on-request" /><span>{p.codes.priceOnRequest}</span></label>
                  </FormField>
                  <div className="field">
                    <span className="label" id="neg-label">{t.list.fields.negotiable}</span>
                    <div className="seg" role="radiogroup" aria-labelledby="neg-label" aria-invalid={errors.negotiable ? true : undefined}>
                      {(['yes', 'no'] as const).map((v) => (
                        <label key={v}><input type="radio" name="negotiable" value={v} checked={f.negotiable === v} onChange={() => set('negotiable', v)} /><span>{t.common[v]}</span></label>
                      ))}
                    </div>
                    {errors.negotiable && <p className="error"><Icon name="alert" />{errors.negotiable}</p>}
                  </div>
                </div>
                <FormField id="details" label={t.list.fields.details} optional={t.common.optional}>
                  <textarea className="textarea" maxLength={1000} placeholder={t.list.placeholders.details} value={f.details} onChange={(e) => set('details', e.target.value)} {...aria('details')} />
                </FormField>
              </div>

              <div className="form-section">
                <h2><span className="no">3</span>{t.list.sections.prefs}</h2>
                <div className="field">
                  <span className="label" id="cm-label">{t.list.fields.contactMethod}</span>
                  <div className="seg" role="radiogroup" aria-labelledby="cm-label">
                    {(['whatsapp', 'call', 'email'] as const).map((v) => (
                      <label key={v}><input type="radio" name="contactMethod" value={v} checked={f.contactMethod === v} onChange={() => set('contactMethod', v)} /><span>{t.list.contactMethods[v]}</span></label>
                    ))}
                  </div>
                  {errors.contactMethod && <p className="error"><Icon name="alert" />{errors.contactMethod}</p>}
                </div>
                <FormField id="email" label={t.list.email} error={errors.email} hint={t.list.emailHint} optional={f.contactMethod === 'email' ? undefined : t.common.optional}>
                  <input className="input ltr-input" type="email" autoComplete="email" value={f.email} onChange={(e) => set('email', e.target.value)} {...aria('email', errors.email, t.list.emailHint)} />
                </FormField>
              </div>

              <div className="form-section">
                <h2><span className="no">4</span>{t.list.sections.consent}</h2>
                <div className="notice"><Icon name="info" /><span>{t.list.notice}</span></div>
                <label className="check">
                  <input type="checkbox" checked={f.authority} onChange={(e) => set('authority', e.target.checked)} id="authority" aria-invalid={errors.authority ? true : undefined} />
                  <span>{t.list.fields.authority}</span>
                </label>
                {errors.authority && <p className="error"><Icon name="alert" />{errors.authority}</p>}
                <label className="check">
                  <input type="checkbox" checked={f.consent} onChange={(e) => set('consent', e.target.checked)} id="consent" aria-invalid={errors.consent ? true : undefined} />
                  <span>{t.list.fields.consent} <Link to="/privacy" style={{ textDecoration: 'underline' }}>{t.footer.privacy}</Link></span>
                </label>
                {errors.consent && <p className="error"><Icon name="alert" />{errors.consent}</p>}
                <label className="check">
                  <input type="checkbox" checked={f.terms} onChange={(e) => set('terms', e.target.checked)} id="terms" aria-invalid={errors.terms ? true : undefined} />
                  <span>{t.list.fields.terms} <Link to="/terms" style={{ textDecoration: 'underline' }}>{t.footer.terms}</Link></span>
                </label>
                {errors.terms && <p className="error"><Icon name="alert" />{errors.terms}</p>}
                {saveError && <p className="error" role="alert"><Icon name="alert" />{saveError}</p>}
                <div className="submit-row">
                  <button type="submit" className="btn btn-gold btn-lg" disabled={busy} data-testid="list-submit">{busy ? t.list.submitting : t.list.submit}</button>
                </div>
              </div>
            </form>
          )}
        </div>

        <aside className="aside-stack">
          <div className="preview-box" aria-hidden="true">
            <Plate code={f.plateCode || (f.emirate ? '' : 'A')} number={f.plateNumber || '7777'} emirate={(f.emirate || 'dubai') as EmirateId} />
            <span className="cap">{lang === 'ar' ? 'معاينة شكل الرقم' : 'Live preview'}</span>
          </div>
          <div className="notice"><Icon name="lock" /><span>{t.list.noDocs}</span></div>
          <div className="panel">
            <h2>{t.how.ownersTitle}</h2>
            <ol>{t.how.owners.map((o) => <li key={o}>{o}</li>)}</ol>
          </div>
        </aside>
      </div>
    </>
  );
}
