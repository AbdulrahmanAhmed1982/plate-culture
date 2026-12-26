import { useState, type FormEvent } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { useI18n } from '../i18n';
import { useSeo } from '../hooks/useSeo';
import { useAuth, type AuthError } from '../services/auth';
import { useDB } from '../services/db';
import Icon from '../components/Icon';
import { LogoMark } from '../components/Logo';

const safeNext = (n: string | null) => (n && n.startsWith('/') && !n.startsWith('//') ? n : '/account');

function Shell({ title, lead, children }: { title: string; lead: string; children: React.ReactNode }) {
  const { p } = useI18n();
  return (
    <section className="auth-wrap">
      <div className="auth-card">
        <LogoMark className="auth-mark" />
        <h1>{title}</h1>
        <p className="muted">{lead}</p>
        {children}
        <p className="small muted auth-note"><Icon name="lock" />{p.auth.localNote}</p>
      </div>
    </section>
  );
}

export function Login() {
  const hasAdmin = useDB((d) => d.users.some((u) => u.role === 'admin'));
  const { p } = useI18n();
  useSeo(`${p.nav.login} | PLATE CULTURE`, p.auth.loginLead, { noindex: true });
  const { user, login } = useAuth();
  const [sp] = useSearchParams();
  const nav = useNavigate();
  const [email, setEmail] = useState('');
  const [pw, setPw] = useState('');
  const [err, setErr] = useState<AuthError | null>(null);
  const [busy, setBusy] = useState(false);
  if (user) return <Navigate to={safeNext(sp.get('next'))} replace />;
  async function onSubmit(e: FormEvent) {
    e.preventDefault(); setBusy(true);
    const r = await login(email, pw);
    setBusy(false); setErr(r);
    if (!r) nav(safeNext(sp.get('next')), { replace: true });
  }
  return (
    <Shell title={p.auth.loginTitle} lead={p.auth.loginLead}>
      <form noValidate onSubmit={onSubmit} className="auth-form" data-testid="login-form">
        <div className="field"><label htmlFor="li-email">{p.auth.email}</label><input id="li-email" type="email" className="input ltr-input" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} data-testid="li-email" /></div>
        <div className="field"><label htmlFor="li-pw">{p.auth.password}</label><input id="li-pw" type="password" className="input ltr-input" autoComplete="current-password" value={pw} onChange={(e) => setPw(e.target.value)} data-testid="li-pw" /></div>
        {err && <p className="error" role="alert" data-testid="auth-error"><Icon name="alert" />{p.auth.errors[err]}</p>}
        <button type="submit" className="btn btn-dark btn-lg btn-block" disabled={busy} data-testid="li-submit">{p.auth.submitLogin}</button>
      </form>
      <Link to={`/register${sp.get('next') ? `?next=${encodeURIComponent(sp.get('next')!)}` : ''}`} className="link-arrow">{p.auth.toRegister}<Icon name="arrow" /></Link>
      {!hasAdmin && <Link to="/admin/setup" className="link-arrow small muted" data-testid="admin-setup-link">{p.auth.adminSetupTitle}<Icon name="arrow" /></Link>}
    </Shell>
  );
}

export function Register() {
  const { p } = useI18n();
  useSeo(`${p.nav.register} | PLATE CULTURE`, p.auth.registerLead, { noindex: true });
  const { user, register } = useAuth();
  const [sp] = useSearchParams();
  const nav = useNavigate();
  const initialRole = (['buyer', 'seller', 'dealer'] as const).find((r) => r === sp.get('role')) ?? 'buyer';
  const [f, setF] = useState({ name: '', email: '', phone: '', password: '', role: initialRole as 'buyer' | 'seller' | 'dealer', company: '', licence: '', terms: false });
  const [err, setErr] = useState<string>('');
  const [busy, setBusy] = useState(false);
  if (user) return <Navigate to={safeNext(sp.get('next'))} replace />;
  const set = (k: keyof typeof f, v: string | boolean) => setF((x) => ({ ...x, [k]: v }));
  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (f.role === 'dealer' && f.company.trim().length < 2) { setErr(p.auth.errors.company); return; }
    if (!f.terms) { setErr(p.auth.errors.terms); return; }
    setBusy(true);
    const r = await register({ name: f.name, email: f.email, phone: f.phone, password: f.password, role: f.role, company: f.company, tradeLicenceRef: f.licence });
    setBusy(false);
    if (r) { setErr(p.auth.errors[r]); return; }
    nav(safeNext(sp.get('next')), { replace: true });
  }
  return (
    <Shell title={p.auth.registerTitle} lead={p.auth.registerLead}>
      <form noValidate onSubmit={onSubmit} className="auth-form" data-testid="register-form">
        <fieldset className="role-pick">
          <legend className="label">{p.auth.role}</legend>
          {(['buyer', 'seller', 'dealer'] as const).map((r) => (
            <label key={r} className={`role-opt${f.role === r ? ' on' : ''}`}>
              <input type="radio" name="role" value={r} checked={f.role === r} onChange={() => set('role', r)} data-testid={`role-${r}`} />
              <b>{p.auth.roles[r]}</b><span>{p.auth.roleHint[r]}</span>
            </label>
          ))}
        </fieldset>
        <div className="field"><label htmlFor="rg-name">{p.auth.name}</label><input id="rg-name" className="input" autoComplete="name" value={f.name} onChange={(e) => set('name', e.target.value)} data-testid="rg-name" /></div>
        {f.role === 'dealer' && (
          <div className="grid-2">
            <div className="field"><label htmlFor="rg-co">{p.auth.company}</label><input id="rg-co" className="input" value={f.company} onChange={(e) => set('company', e.target.value)} data-testid="rg-company" /></div>
            <div className="field"><label htmlFor="rg-lic">{p.auth.licence}</label><input id="rg-lic" className="input ltr-input" value={f.licence} onChange={(e) => set('licence', e.target.value)} /></div>
          </div>
        )}
        <div className="field"><label htmlFor="rg-email">{p.auth.email}</label><input id="rg-email" type="email" className="input ltr-input" autoComplete="email" value={f.email} onChange={(e) => set('email', e.target.value)} data-testid="rg-email" /></div>
        <div className="field"><label htmlFor="rg-phone">{p.auth.phone}</label><input id="rg-phone" type="tel" className="input ltr-input" autoComplete="tel" value={f.phone} onChange={(e) => set('phone', e.target.value)} /></div>
        <div className="field"><label htmlFor="rg-pw">{p.auth.password}</label><input id="rg-pw" type="password" className="input ltr-input" autoComplete="new-password" value={f.password} onChange={(e) => set('password', e.target.value)} aria-describedby="rg-pw-h" data-testid="rg-pw" /><p className="hint" id="rg-pw-h">{p.auth.pwHint}</p></div>
        <label className="check"><input type="checkbox" checked={f.terms} onChange={(e) => set('terms', e.target.checked)} data-testid="rg-terms" /><span>{p.auth.terms} <Link to="/terms">↗</Link></span></label>
        {err && <p className="error" role="alert" data-testid="auth-error"><Icon name="alert" />{err}</p>}
        <button type="submit" className="btn btn-dark btn-lg btn-block" disabled={busy} data-testid="rg-submit">{p.auth.submitRegister}</button>
      </form>
      <Link to="/login" className="link-arrow">{p.auth.toLogin}<Icon name="arrow" /></Link>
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
        <div className="field"><label htmlFor="as-pw">{p.auth.password}</label><input id="as-pw" type="password" className="input ltr-input" autoComplete="new-password" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} data-testid="as-pw" /><p className="hint">{p.auth.pwHint}</p></div>
        {err && <p className="error" role="alert"><Icon name="alert" />{err}</p>}
        <button type="submit" className="btn btn-dark btn-lg btn-block" data-testid="as-submit">{p.auth.submitRegister}</button>
      </form>
    </Shell>
  );
}
