import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { useI18n } from '../i18n';
import { useSeo } from '../hooks/useSeo';
import PageHero from '../components/PageHero';
import { CATEGORIES, EMIRATES } from '../data/catalog';
import type { CategoryId, EmirateId, VehicleType } from '../data/types';
import { isEmail, isPlateCode, isPlateNumber, isPositivePrice, isUaeMobile } from '../utils/validation';
import { submit } from '../services/submissions';
import { savePhotos } from '../services/photos';
import { useWizard } from '../hooks/useWizard';
import { formatPrice } from '../utils/format';
import { toLatinDigits } from '../utils/patterns';
import FormField, { aria, CheckField, SegField } from '../components/FormField';
import Stepper, { Review, StepNav, StepPanel } from '../components/Stepper';
import PhotoUpload from '../components/PhotoUpload';
import Plate from '../components/Plate';
import VehicleField from '../components/VehicleField';
import CodeSelect from '../components/CodeSelect';
import Icon from '../components/Icon';
import { useAuth, can } from '../services/auth';

type Method = 'whatsapp' | 'call' | 'email';
interface Form {
  fullName: string; mobile: string; whatsapp: string; sameAsMobile: boolean;
  vehicle: VehicleType; plateCode: string; plateNumber: string; emirate: EmirateId | ''; category: CategoryId | '';
  price: string; onRequest: boolean; negotiable: 'yes' | 'no' | ''; details: string; contactMethod: Method | ''; email: string;
  authority: boolean; consent: boolean; terms: boolean;
}
const EMPTY: Form = {
  fullName: '', mobile: '', whatsapp: '', sameAsMobile: true, vehicle: 'car', plateCode: '', plateNumber: '', emirate: '', category: '',
  price: '', onRequest: false, negotiable: '', details: '', contactMethod: '', email: '', authority: false, consent: false, terms: false,
};
type Errors = Partial<Record<keyof Form, string>>;

export default function ListYourNumber() {
  const { t, p, u, lang } = useI18n();
  const { user } = useAuth();
  useSeo(t.meta.list.title, t.meta.list.desc);
  const [f, setF] = useState<Form>(() => (new URLSearchParams(location.search).get('vehicle') === 'bike' ? { ...EMPTY, vehicle: 'bike' } : EMPTY));
  const [photos, setPhotos] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<{ id: string; delivery: string; photosKept: boolean } | null>(null);
  const [saveError, setSaveError] = useState('');
  const E = t.list.errors;

  function validate(v: Form): Errors {
    const e: Errors = {};
    if (v.fullName.trim().length < 3) e.fullName = E.fullName;
    if (!v.mobile.trim()) e.mobile = E.required; else if (!isUaeMobile(v.mobile)) e.mobile = E.mobile;
    if (!v.sameAsMobile) { if (!v.whatsapp.trim()) e.whatsapp = E.required; else if (!isUaeMobile(v.whatsapp)) e.whatsapp = E.mobile; }
    if (!isPlateCode(v.plateCode, v.emirate, v.vehicle)) e.plateCode = E.plateCode;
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

  const S = u.steps.sell;
  const w = useWizard<keyof Form>([
    { key: 'plate', title: S.plate, fields: ['emirate', 'category', 'plateCode', 'plateNumber'] },
    { key: 'price', title: S.price, fields: ['price', 'negotiable'] },
    { key: 'you', title: S.you, fields: ['fullName', 'mobile', 'whatsapp', 'contactMethod', 'email'] },
    { key: 'confirm', title: S.confirm, fields: ['authority', 'consent', 'terms'] },
  ], validate(f), (k) => f[k] === '' || f[k] === false);
  const errors = w.errors;
  const set = <K extends keyof Form>(k: K, val: Form[K]) => setF((x) => ({ ...x, [k]: val }));
  const tick = (k: keyof Form) => (w.ok(k) ? u.steps.ok : '');

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    // Enter inside a field moves to the next step; only the last step sends.
    if (!w.last) { w.next(); return; }
    if (!w.finish()) return;
    setBusy(true); setSaveError('');
    const payload = {
      fullName: f.fullName.trim(), mobile: f.mobile.trim(), whatsapp: f.sameAsMobile ? f.mobile.trim() : f.whatsapp.trim(),
      vehicle: f.vehicle, plateCode: f.plateCode.trim().toUpperCase(), plateNumber: f.plateNumber.trim(), emirate: f.emirate, category: f.category,
      expectedPrice: f.onRequest ? null : Number(f.price.replace(/,/g, '')), priceOnRequest: f.onRequest, negotiable: f.negotiable === 'yes', additionalDetails: f.details.trim(),
      preferredContact: f.contactMethod, email: f.email.trim(), photos: photos.length, confirmedAuthority: f.authority, consentToContact: f.consent, consentToPublishAfterReview: f.terms, status: 'pending-review',
    };
    const res = await submit('listing', payload, lang, photos);
    if (!res.ok) { setBusy(false); setSaveError(E.saveFailed); return; }
    const photosKept = !photos.length || res.delivery === 'sent' || await savePhotos(res.id, photos);
    setBusy(false);
    setDone({ id: res.id, delivery: res.delivery, photosKept });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  const digits = (v: string) => toLatinDigits(v).replace(/[^\d,]/g, '');

  return (
    <>
      <PageHero photo={f.vehicle === 'bike' ? 'bike' : 'bentley'}>
          <p className="eyebrow">{t.list.eyebrow}</p>
          <h1>{t.list.title}</h1>
          <p>{t.list.lead}</p>
      </PageHero>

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
              {!done.photosKept && <p className="notice" role="alert"><Icon name="alert" /><span>{u.photos.errors.save}</span></p>}
              <p className="hint">{t.list.successNext}</p>
              <div className="submit-row" style={{ justifyContent: 'center' }}>
                <button type="button" className="btn btn-dark" onClick={() => { setF(EMPTY); setPhotos([]); setDone(null); w.reset(); }}>{t.list.another}</button>
                <Link to="/enquiries" className="btn btn-outline">{u.enquiry.mine}</Link>
              </div>
            </div>
          ) : (
            <form noValidate onSubmit={onSubmit} ref={w.formRef} onBlur={w.onBlur} data-testid="list-form">
              <Stepper w={w} />
              <StepPanel w={w} title={w.steps[w.step].title}>
                {w.step === 0 && (
                  <>
                    <div className="step-preview" aria-hidden="true"><Plate vehicle={f.vehicle} code={f.plateCode || (f.emirate ? '' : f.vehicle === 'bike' ? '1' : 'A')} number={toLatinDigits(f.plateNumber) || '7777'} emirate={(f.emirate || 'dubai') as EmirateId} /></div>
                    <VehicleField value={f.vehicle} onChange={(v) => set('vehicle', v)} />
                    <div className="grid-2">
                      <FormField id="emirate" label={t.list.fields.emirate} ok={tick('emirate')} error={errors.emirate}>
                        <select className="select" value={f.emirate} onChange={(e) => set('emirate', e.target.value as EmirateId)} {...aria('emirate', errors.emirate)}>
                          <option value="">{t.list.placeholders.select}</option>
                          {EMIRATES.map((em) => <option key={em} value={em}>{t.emirates[em]}</option>)}
                        </select>
                      </FormField>
                      <FormField id="category" label={t.list.fields.category} ok={tick('category')} error={errors.category}>
                        <select className="select" value={f.category} onChange={(e) => set('category', e.target.value as CategoryId)} {...aria('category', errors.category)}>
                          <option value="">{t.list.placeholders.select}</option>
                          {CATEGORIES.map((c) => <option key={c} value={c}>{t.categories[c]}</option>)}
                        </select>
                      </FormField>
                    </div>
                    <div className="grid-plate">
                      <FormField id="plateCode" label={t.list.fields.plateCode} ok={tick('plateCode')} error={errors.plateCode} hint={t.list.hints.plateCode} optional={t.common.optional}>
                        <CodeSelect emirate={f.emirate} vehicle={f.vehicle} needsEmirate value={f.plateCode} onChange={(v) => set('plateCode', v)} empty={p.codes.none} {...aria('plateCode', errors.plateCode, t.list.hints.plateCode)} />
                      </FormField>
                      <FormField id="plateNumber" label={t.list.fields.plateNumber} ok={tick('plateNumber')} error={errors.plateNumber} hint={t.list.hints.plateNumber}>
                        <input className="input ltr-input num" inputMode="numeric" maxLength={5} placeholder={t.list.placeholders.plateNumber} value={f.plateNumber} onChange={(e) => set('plateNumber', e.target.value.replace(/[^\d\u0660-\u0669]/g, ''))} {...aria('plateNumber', errors.plateNumber, t.list.hints.plateNumber)} />
                      </FormField>
                    </div>
                  </>
                )}
                {w.step === 1 && (
                  <>
                    <div className="grid-2">
                      <FormField id="price" label={t.list.fields.price} ok={tick('price')} error={errors.price}>
                        <input className="input ltr-input num" inputMode="numeric" placeholder={t.list.placeholders.price} value={f.onRequest ? '' : f.price} disabled={f.onRequest} onChange={(e) => set('price', digits(e.target.value))} {...aria('price', errors.price)} />
                        <label className="check"><input type="checkbox" checked={f.onRequest} onChange={(e) => set('onRequest', e.target.checked)} data-testid="price-on-request" /><span>{p.codes.priceOnRequest}</span></label>
                      </FormField>
                      <SegField name="negotiable" label={t.list.fields.negotiable} value={f.negotiable} error={errors.negotiable} onChange={(v) => set('negotiable', v)}
                        options={(['yes', 'no'] as const).map((v) => [v, t.common[v]] as const)} />
                    </div>
                    <PhotoUpload id="photos" value={photos} onChange={setPhotos} />
                    <FormField id="details" label={t.list.fields.details} optional={t.common.optional}>
                      <textarea className="textarea" maxLength={1000} placeholder={t.list.placeholders.details} value={f.details} onChange={(e) => set('details', e.target.value)} {...aria('details')} />
                    </FormField>
                  </>
                )}
                {w.step === 2 && (
                  <>
                    <FormField id="fullName" label={t.list.fields.fullName} ok={tick('fullName')} error={errors.fullName}>
                      <input className="input" autoComplete="name" placeholder={t.list.placeholders.fullName} value={f.fullName} onChange={(e) => set('fullName', e.target.value)} {...aria('fullName', errors.fullName)} />
                    </FormField>
                    <div className="grid-2">
                      <FormField id="mobile" label={t.list.fields.mobile} ok={tick('mobile')} error={errors.mobile} hint={t.list.hints.mobile}>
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
                      <FormField id="whatsapp" label={t.list.fields.whatsapp} ok={tick('whatsapp')} error={errors.whatsapp} hint={t.list.hints.mobile}>
                        <input className="input ltr-input" type="tel" inputMode="tel" placeholder={t.list.placeholders.mobile} value={f.whatsapp} onChange={(e) => set('whatsapp', e.target.value)} {...aria('whatsapp', errors.whatsapp, t.list.hints.mobile)} />
                      </FormField>
                    )}
                    <SegField name="contactMethod" label={t.list.fields.contactMethod} value={f.contactMethod} error={errors.contactMethod} onChange={(v) => set('contactMethod', v)}
                      options={(['whatsapp', 'call', 'email'] as const).map((v) => [v, t.list.contactMethods[v]] as const)} />
                    <FormField id="email" label={t.list.email} ok={tick('email')} error={errors.email} hint={t.list.emailHint} optional={f.contactMethod === 'email' ? undefined : t.common.optional}>
                      <input className="input ltr-input" type="email" autoComplete="email" value={f.email} onChange={(e) => set('email', e.target.value)} {...aria('email', errors.email, t.list.emailHint)} />
                    </FormField>
                  </>
                )}
                {w.step === 3 && (
                  <>
                    <div className="step-preview" aria-hidden="true"><Plate vehicle={f.vehicle} code={f.plateCode} number={toLatinDigits(f.plateNumber)} emirate={f.emirate as EmirateId} /></div>
                    <Review onEdit={w.goTo} rows={[
                      { step: 0, title: S.plate, items: [
                        [u.vehicle.label, f.vehicle === 'bike' ? u.vehicle.oneBike : u.vehicle.oneCar],
                        [t.list.fields.emirate, f.emirate && t.emirates[f.emirate]], [t.list.fields.category, f.category && t.categories[f.category]],
                        [t.list.fields.plateCode, <span className="ltr">{f.plateCode}</span>], [t.list.fields.plateNumber, <span className="ltr num">{f.plateNumber}</span>],
                      ] },
                      { step: 1, title: S.price, items: [
                        [t.list.fields.price, f.onRequest ? p.codes.priceOnRequest : formatPrice(Number(f.price.replace(/,/g, '')), lang)], [t.list.fields.negotiable, f.negotiable && t.common[f.negotiable]],
                        [u.photos.label, photos.length ? <span className="thumbs">{photos.map((x) => <img key={x.slice(-40)} src={x} alt="" />)}</span> : ''], [t.list.fields.details, f.details.trim()],
                      ] },
                      { step: 2, title: S.you, items: [
                        [t.list.fields.fullName, f.fullName], [t.list.fields.mobile, <span className="ltr">{f.mobile}</span>], [t.list.fields.whatsapp, <span className="ltr">{f.sameAsMobile ? f.mobile : f.whatsapp}</span>],
                        [t.list.fields.contactMethod, f.contactMethod && t.list.contactMethods[f.contactMethod]], [t.list.email, f.email && <span className="ltr">{f.email}</span>],
                      ] },
                    ]} />
                    <div className="notice"><Icon name="info" /><span>{t.list.notice}</span></div>
                    <CheckField id="authority" checked={f.authority} onChange={(v) => set('authority', v)} error={errors.authority}>{t.list.fields.authority}</CheckField>
                    <CheckField id="consent" checked={f.consent} onChange={(v) => set('consent', v)} error={errors.consent}>{t.list.fields.consent} <Link to="/privacy" target="_blank" className="u">{t.footer.privacy}</Link></CheckField>
                    <CheckField id="terms" checked={f.terms} onChange={(v) => set('terms', v)} error={errors.terms}>{t.list.fields.terms} <Link to="/terms" target="_blank" className="u">{t.footer.terms}</Link></CheckField>
                    {saveError && <p className="error" role="alert"><Icon name="alert" />{saveError}</p>}
                  </>
                )}
              </StepPanel>
              <StepNav w={w} submit={busy ? t.list.submitting : t.list.submit} busy={busy} submitId="list-submit" />
            </form>
          )}
        </div>

        <aside className="aside-stack">
          <div className="preview-box" aria-hidden="true">
            <Plate vehicle={f.vehicle} code={f.plateCode || (f.emirate ? '' : f.vehicle === 'bike' ? '1' : 'A')} number={f.plateNumber || '7777'} emirate={(f.emirate || 'dubai') as EmirateId} />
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
