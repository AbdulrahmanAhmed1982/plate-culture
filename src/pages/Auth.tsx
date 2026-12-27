import { useState, type FormEvent } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { useI18n } from '../i18n';
import { useSeo } from '../hooks/useSeo';
import { useAuth, type AuthError } from '../services/auth';
import { useDB } from '../services/db';
import { useWizard } from '../hooks/useWizard';
import { isEmail, isUaeMobile } from '../utils/validation';
import Icon from '../components/Icon';
import Photo from '../components/Photo';
import MotionLayer, { MotionToggle } from '../components/motion';
import FormField, { aria, CheckField } from '../components/FormField';
import Stepper, { StepNav, StepPanel } from '../components/Stepper';
import { LogoMark } from '../components/Logo';

const safeNext = (n: string | null) => (n && n.startsWith('/') && !n.startsWith('//') ? n : '/account');

function Shell({ title, lead, children }: { title: string; lead: string; children: React.ReactNode }) {
  const { p, u } = useI18n();
  return (
    <section className="auth-split">
      <MotionToggle />
      <div className="auth-side" aria-hidden="true">
        <Photo name="phantom" sizes="(max-width: 960px) 100vw, 45vw" eager decorative /><MotionLayer scene="phantom" />
        <div><LogoMark className="auth-mark" /><p className="as-1">{u.images.side1}</p><p>{u.images.side2}</p></div>
      </div>
      <div className="auth-main">
        <div className="auth-card">
          <h1>{title}</h1>
          <p className="muted">{lead}</p>
          {children}
          <p className="small muted auth-note"><Icon name="lock" />{p.auth.localNote}</p>
        </div>
      </div>
    </section>
  );
}

/** Password box with a show/hide button and, for new passwords, a strength bar. */
function PasswordField({ id, label, value, onChange, error, isNew = false }: { id: string; label: string; value: string; onChange: (v: string) => void; error?: string; isNew?: boolean }) {
  const { p, u } = useI18n();
  const A = u.auth;
  const [show, setShow] = useState(false);
  const hint = isNew ? p.auth.pwHint : undefined;
  const kinds = [/[a-z]/, /[A-Z]/, /\d/, /[^A-Za-z\d]/].filter((r) => r.test(value)).length;
  const level = value.length < 8 ? 0 : Math.min(4, kinds + (value.length >= 12 ? 1 : 0));
  return (
    <FormField id={id} field="password" label={label} error={error} hint={hint}>
      <div className="pw-box">
        <input type={show ? 'text' : 'password'} className="input ltr-input" autoComplete={isNew ? 'new-password' : 'current-password'} value={value} onChange={(e) => onChange(e.target.value)} {...aria(id, error, hint)} data-testid={id} />
        <button type="button" onClick={() => setShow((x) => !x)} aria-pressed={show} aria-label={show ? A.hide : A.show} data-testid={`${id}-toggle`}><Icon name={show ? 'lock' : 'eye'} /></button>
      </div>
      {isNew && value && <div className={`pw-meter l${level}`} data-testid="pw-strength"><i style={{ transform: `scaleX(${Math.max(level, 0.4) / 4})` }} /><span role="status">{A.strength}: {A.levels[level]}</span></div>}
    </FormField>
  );
}

export function Login() {
  const hasAdmin = useDB((d) => d.users.some((u) => u.role === 'admin'));
  const { p, u, t } = useI18n();
  useSeo(`${p.nav.login} | PLATE CULTURE`, p.auth.loginLead, { noindex: true });
  const { user, login } = useAuth();
  const [sp] = useSearchParams();
  const nav = useNavigate();
  const [email, setEmail] = useState('');
  const [pw, setPw] = useState('');
  const [err, setErr] = useState<AuthError | null>(null);
  const [busy, setBusy] = useState(false);
  const w = useWizard<'email' | 'password'>([{ key: 'login', title: '', fields: ['email', 'password'] }],
    { ...(!email.trim() ? { email: u.auth.required } : !isEmail(email) ? { email: t.list.errors.email } : {}), ...(!pw ? { password: u.auth.required } : {}) },
    (k) => (k === 'email' ? !email : !pw));
  if (user) return <Navigate to={safeNext(sp.get('next'))} replace />;
  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!w.finish()) return;
    setBusy(true);
    const r = await login(email, pw);
    setBusy(false); setErr(r);
    if (!r) nav(safeNext(sp.get('next')), { replace: true });
  }
  return (
    <Shell title={p.auth.loginTitle} lead={p.auth.loginLead}>
      <form noValidate onSubmit={onSubmit} ref={w.formRef} onBlur={w.onBlur} className="auth-form" data-testid="login-form">
        <FormField id="li-email" field="email" label={p.auth.email} error={w.errors.email}><input type="email" className="input ltr-input" autoComplete="email" value={email} onChange={(e) => { setEmail(e.target.value); setErr(null); }} {...aria('li-email', w.errors.email)} data-testid="li-email" /></FormField>
        <PasswordField id="li-pw" label={p.auth.password} value={pw} onChange={(v) => { setPw(v); setErr(null); }} error={w.errors.password} />
        {err && <p className="error" role="alert" data-testid="auth-error"><Icon name="alert" />{p.auth.errors[err]}</p>}
        <button type="submit" className="btn btn-dark btn-lg btn-block" disabled={busy} data-testid="li-submit">{p.auth.submitLogin}</button>
      </form>
      <Link to={`/register${sp.get('next') ? `?next=${encodeURIComponent(sp.get('next')!)}` : ''}`} className="link-arrow">{p.auth.toRegister}<Icon name="arrow" /></Link>
      {!hasAdmin && <Link to="/admin/setup" className="link-arrow small muted" data-testid="admin-setup-link">{p.auth.adminSetupTitle}<Icon name="arrow" /></Link>}
    </Shell>
  );
}

type RegKey = 'role' | 'name' | 'company' | 'licence' | 'email' | 'phone' | 'password' | 'terms';

export function Register() {
  const { p, u, t } = useI18n();
  useSeo(`${p.nav.register} | PLATE CULTURE`, p.auth.registerLead, { noindex: true });
  const { user, register } = useAuth();
  const [sp] = useSearchParams();
  const nav = useNavigate();
  const initialRole = (['buyer', 'seller', 'dealer'] as const).find((r) => r === sp.get('role')) ?? 'buyer';
  const [f, setF] = useState({ name: '', email: '', phone: '', password: '', role: initialRole as 'buyer' | 'seller' | 'dealer', company: '', licence: '', terms: false });
  const [err, setErr] = useState<string>('');
  const [busy, setBusy] = useState(false);
  const E = p.auth.errors;
  const all: Partial<Record<RegKey, string>> = {};
  if (f.name.trim().length < 2) all.name = E.name;
  if (f.role === 'dealer' && f.company.trim().length < 2) all.company = E.company;
  if (!isEmail(f.email)) all.email = E.email;
  if (f.phone.trim() && !isUaeMobile(f.phone)) all.phone = t.list.errors.mobile;
  if (f.password.length < 8 || !/[A-Za-z]/.test(f.password) || !/\d/.test(f.password)) all.password = E.weak;
  if (!f.terms) all.terms = E.terms;
  const w = useWizard<RegKey>([
    { key: 'role', title: u.steps.auth.role, fields: ['role'] },
    { key: 'details', title: u.steps.auth.details, fields: ['name', 'company', 'email', 'phone', 'password', 'terms'] },
  ], all, (k) => f[k] === '' || f[k] === false);
  if (user) return <Navigate to={safeNext(sp.get('next'))} replace />;
  const er = w.errors;
  const set = (k: RegKey, v: string | boolean) => { setF((x) => ({ ...x, [k]: v })); setErr(''); };
  const tick = (k: RegKey) => (w.ok(k) ? u.steps.ok : '');
  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!w.last) { w.next(); return; }
    if (!w.finish()) return;
    setBusy(true);
    const r = await register({ name: f.name, email: f.email, phone: f.phone, password: f.password, role: f.role, company: f.company, tradeLicenceRef: f.licence });
    setBusy(false);
    if (r) { setErr(E[r]); return; }
    nav(safeNext(sp.get('next')), { replace: true });
  }
  return (
    <Shell title={p.auth.registerTitle} lead={p.auth.registerLead}>
      <form noValidate onSubmit={onSubmit} ref={w.formRef} onBlur={w.onBlur} className="auth-form" data-testid="register-form">
        <Stepper w={w} />
        <StepPanel w={w} title={w.steps[w.step].title}>
          {w.step === 0 ? (
            <fieldset className="role-pick">
              <legend className="label">{p.auth.role}</legend>
              {(['buyer', 'seller', 'dealer'] as const).map((r) => (
                <label key={r} className={`role-opt${f.role === r ? ' on' : ''}`}>
                  <input type="radio" name="role" value={r} checked={f.role === r} onChange={() => set('role', r)} data-testid={`role-${r}`} />
                  <Icon name={r === 'buyer' ? 'search' : r === 'seller' ? 'tag' : 'building'} />
                  <b>{p.auth.roles[r]}</b><span>{p.auth.roleHint[r]}</span>
                </label>
              ))}
            </fieldset>
          ) : (
            <>
              <FormField id="rg-name" field="name" label={p.auth.name} ok={tick('name')} error={er.name}><input className="input" autoComplete="name" value={f.name} onChange={(e) => set('name', e.target.value)} {...aria('rg-name', er.name)} data-testid="rg-name" /></FormField>
              {f.role === 'dealer' && (
                <div className="grid-2">
                  <FormField id="rg-co" field="company" label={p.auth.company} ok={tick('company')} error={er.company}><input className="input" autoComplete="organization" value={f.company} onChange={(e) => set('company', e.target.value)} {...aria('rg-co', er.company)} data-testid="rg-company" /></FormField>
                  <FormField id="rg-lic" field="licence" label={p.auth.licence} optional={t.common.optional}><input className="input ltr-input" value={f.licence} onChange={(e) => set('licence', e.target.value)} {...aria('rg-lic')} /></FormField>
                </div>
              )}
              <div className="grid-2">
                <FormField id="rg-email" field="email" label={p.auth.email} ok={tick('email')} error={er.email}><input type="email" className="input ltr-input" autoComplete="email" value={f.email} onChange={(e) => set('email', e.target.value)} {...aria('rg-email', er.email)} data-testid="rg-email" /></FormField>
                <FormField id="rg-phone" field="phone" label={p.auth.phone} ok={tick('phone')} error={er.phone}><input type="tel" className="input ltr-input" autoComplete="tel" value={f.phone} onChange={(e) => set('phone', e.target.value)} {...aria('rg-phone', er.phone)} /></FormField>
              </div>
              <PasswordField id="rg-pw" label={p.auth.password} value={f.password} onChange={(v) => set('password', v)} error={er.password} isNew />
              <CheckField id="rg-terms" field="terms" checked={f.terms} onChange={(v) => set('terms', v)} error={er.terms} testId="rg-terms">{p.auth.terms} <Link to="/terms" target="_blank" className="u">{t.footer.terms}</Link></CheckField>
              {err && <p className="error" role="alert" data-testid="auth-error"><Icon name="alert" />{err}</p>}
            </>
          )}
        </StepPanel>
        <StepNav w={w} submit={p.auth.submitRegister} busy={busy} submitId="rg-submit" />
      </form>
      <Link to={`/login${sp.get('next') ? `?next=${encodeURIComponent(sp.get('next')!)}` : ''}`} className="link-arrow">{p.auth.toLogin}<Icon name="arrow" /></Link>
    </Shell>
  );
}

export function AdminSetup() {
  const { p } = useI18n();
  useSeo(`${p.auth.adminSetupTitle} | PLATE CULTURE`, p.auth.adminSetupLead, { noindex: true });
  const { createAdmin } = useAuth();
  const hasAdmin = useDB((d) => d.users.some((u) => u.role === 'admin'));
  const nav = useNavigate();
  const [f, setF] = useState({ name: '', email: '', password: '' });
  const [err, setErr] = useState('');
  if (hasAdmin) {
    return <Shell title={p.auth.adminSetupTitle} lead={p.auth.adminExists}><Link to="/login?next=/admin" className="btn btn-dark btn-block">{p.nav.login}</Link></Shell>;
  }
  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    const r = await createAdmin(f.name, f.email, f.password);
    if (r) { setErr(p.auth.errors[r]); return; }
    nav('/admin', { replace: true });
  }
  return (
    <Shell title={p.auth.adminSetupTitle} lead={p.auth.adminSetupLead}>
      <form noValidate onSubmit={onSubmit} className="auth-form" data-testid="admin-setup-form">
        <div className="field"><label htmlFor="as-name">{p.auth.name}</label><input id="as-name" className="input" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} data-testid="as-name" /></div>
        <div className="field"><label htmlFor="as-email">{p.auth.email}</label><input id="as-email" type="email" className="input ltr-input" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} data-testid="as-email" /></div>
        <PasswordField id="as-pw" label={p.auth.password} value={f.password} onChange={(v) => setF({ ...f, password: v })} isNew />
        {err && <p className="error" role="alert"><Icon name="alert" />{err}</p>}
        <button type="submit" className="btn btn-dark btn-lg btn-block" data-testid="as-submit">{p.auth.submitRegister}</button>
      </form>
    </Shell>
  );
}
