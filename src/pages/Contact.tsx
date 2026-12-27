import { useState, type FormEvent } from 'react';
import { useI18n } from '../i18n';
import { useSeo } from '../hooks/useSeo';
import PageHero from '../components/PageHero';
import { SITE } from '../config/site';
import { generalMessage, whatsappConfigured } from '../utils/whatsapp';
import { isEmail, isUaeMobile } from '../utils/validation';
import { submit } from '../services/submissions';
import WhatsAppButton from '../components/WhatsAppButton';
import { useWizard } from '../hooks/useWizard';
import FormField, { aria, CheckField } from '../components/FormField';
import Icon from '../components/Icon';
import { SocialRow } from '../components/Footer';

type Subject = 'buying' | 'listing' | 'general' | 'other';
const EMPTY = { name: '', email: '', phone: '', subject: 'general' as Subject, message: '', consent: false };

export default function Contact() {
  const { t, u, lang } = useI18n();
  useSeo(t.meta.contact.title, t.meta.contact.desc);
  const [f, setF] = useState(EMPTY);
  const [busy, setBusy] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [done, setDone] = useState<{ id: string; delivery: string } | null>(null);
  const E = t.contact.errors;

  const validate = (v: typeof EMPTY) => {
    const e: Partial<Record<keyof typeof EMPTY, string>> = {};
    if (v.name.trim().length < 2) e.name = E.name;
    if (!isEmail(v.email)) e.email = E.email;
    if (v.phone.trim() && !isUaeMobile(v.phone)) e.phone = E.phone;
    if (v.message.trim().length < 10) e.message = E.message;
    if (!v.consent) e.consent = E.consent;
    return e;
  };
  // One short step: the hook only supplies the inline validation.
  const w = useWizard<keyof typeof EMPTY>([{ key: 'contact', title: t.contact.formTitle, fields: ['name', 'email', 'phone', 'message', 'consent'] }], validate(f), (k) => f[k] === '' || f[k] === false);
  const errors = w.errors;
  const set = <K extends keyof typeof EMPTY>(k: K, val: (typeof EMPTY)[K]) => setF((x) => ({ ...x, [k]: val }));
  const tick = (k: keyof typeof EMPTY) => (w.ok(k) ? u.steps.ok : '');

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!w.finish()) return;
    setBusy(true); setSaveError('');
    const res = await submit('contact', { ...f, name: f.name.trim(), email: f.email.trim(), message: f.message.trim() }, lang);
    setBusy(false);
    if (res.ok) setDone({ id: res.id, delivery: res.delivery }); else setSaveError(t.list.errors.saveFailed);
  }

  return (
    <>
      <PageHero photo="showroom">
          <p className="eyebrow">{t.contact.eyebrow}</p>
          <h1>{t.contact.title}</h1>
          <p>{t.contact.lead}</p>
      </PageHero>
      <div className="container contact-grid">
        <div className="contact-cards">
          <div className="c-card">
            <div className="ic"><Icon name="whatsapp" /></div>
            <h2>{t.contact.whatsappTitle}</h2>
            <p>{t.contact.whatsappLead}</p>
            <WhatsAppButton text={generalMessage()} label={t.contact.whatsappCta} className="btn btn-wa" />
            {!whatsappConfigured() && <p className="hint">{t.common.whatsappNotConfigured}</p>}
          </div>
          <div className="c-card">
            <div className="ic"><Icon name="mail" /></div>
            <h2>{t.contact.emailTitle}</h2>
            <p>{t.contact.emailLead}</p>
            <a className="val" href={`mailto:${SITE.email}`}>{SITE.email}</a>
            {SITE.emailIsPlaceholder && <p className="hint">{t.contact.emailPlaceholderNote}</p>}
          </div>
          <div className="c-card">
            <h2>{t.contact.socialTitle}</h2>
            <SocialRow />
            {SITE.social.every((s) => !s.url) && <p className="hint">{t.contact.socialSoon}</p>}
          </div>
        </div>

        <div className="form-card">
          {done ? (
            <div className="success" role="status" data-testid="contact-success">
              <div className="tick"><Icon name="check" /></div>
              <h2>{t.contact.successTitle}</h2>
              <p>{done.delivery === 'sent' ? t.list.successSent : t.list.successLocal}</p>
              <div className="refbox">{done.id}</div>
              <button type="button" className="btn btn-outline" onClick={() => { setF(EMPTY); setDone(null); w.reset(); }}>{t.common.back}</button>
            </div>
          ) : (
            <form noValidate onSubmit={onSubmit} ref={w.formRef} onBlur={w.onBlur} data-testid="contact-form">
              <div className="form-section">
                <h2>{t.contact.formTitle}</h2>
                <div className="grid-2">
                  <FormField id="c-name" field="name" ok={tick('name')} label={t.contact.fields.name} error={errors.name}>
                    <input className="input" autoComplete="name" value={f.name} onChange={(e) => set('name', e.target.value)} {...aria('c-name', errors.name)} />
                  </FormField>
                  <FormField id="c-email" field="email" ok={tick('email')} label={t.contact.fields.email} error={errors.email}>
                    <input className="input ltr-input" type="email" autoComplete="email" value={f.email} onChange={(e) => set('email', e.target.value)} {...aria('c-email', errors.email)} />
                  </FormField>
                </div>
                <div className="grid-2">
                  <FormField id="c-phone" field="phone" ok={tick('phone')} label={t.contact.fields.phone} error={errors.phone}>
                    <input className="input ltr-input" type="tel" inputMode="tel" placeholder="05X XXX XXXX" value={f.phone} onChange={(e) => set('phone', e.target.value)} {...aria('c-phone', errors.phone)} />
                  </FormField>
                  <FormField id="c-subject" label={t.contact.fields.subject}>
                    <select className="select" value={f.subject} onChange={(e) => set('subject', e.target.value as Subject)} {...aria('c-subject')}>
                      {(Object.keys(t.contact.subjects) as Subject[]).map((s) => <option key={s} value={s}>{t.contact.subjects[s]}</option>)}
                    </select>
                  </FormField>
                </div>
                <FormField id="c-message" field="message" ok={tick('message')} label={t.contact.fields.message} error={errors.message}>
                  <textarea className="textarea" maxLength={2000} value={f.message} onChange={(e) => set('message', e.target.value)} {...aria('c-message', errors.message)} />
                </FormField>
                <CheckField id="c-consent" field="consent" checked={f.consent} onChange={(v) => set('consent', v)} error={errors.consent}>{t.contact.fields.consent}</CheckField>
                {saveError && <p className="error" role="alert"><Icon name="alert" />{saveError}</p>}
                <div className="submit-row"><button type="submit" className="btn btn-gold btn-lg" disabled={busy} data-testid="contact-submit">{t.contact.send}</button></div>
              </div>
            </form>
          )}
        </div>
      </div>
    </>
  );
}
