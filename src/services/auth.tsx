/**
 * Accounts & sessions (free local mode).
 * - Passwords are never stored: PBKDF2-SHA256 (150k iterations, random salt) via Web Crypto.
 * - Sessions expire after 7 days. Five wrong passwords lock that email for 5 minutes.
 * - Roles: buyer · seller (owner) · dealer · admin. Guards live in components/Guard.tsx.
 *
 * IMPORTANT: in local mode all of this runs in the visitor's browser, so it protects the UI flow,
 * not data on a server. A real backend must re-check every rule server-side (docs/ARCHITECTURE.md).
 */
import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import { clean, getDB, nowIso, uid, update, useDB, type Role, type User } from './db';

const SESSION_KEY = 'pc.session.v1';
const SESSION_DAYS = 7;
const ITER = 150_000;
const fails = new Map<string, { n: number; until: number }>();

const enc = new TextEncoder();
const toHex = (b: ArrayBuffer) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');

async function hashPassword(password: string, saltHex: string): Promise<string> {
  const salt = new Uint8Array(saltHex.match(/.{2}/g)!.map((h) => parseInt(h, 16)));
  const key = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: ITER }, key, 256);
  return toHex(bits);
}
const newSalt = () => toHex(crypto.getRandomValues(new Uint8Array(16)).buffer);

export const isEmailAddr = (s: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(s);
export const strongPassword = (s: string) => s.length >= 8 && /[A-Za-z]/.test(s) && /\d/.test(s);

function readSession(): string | null {
  try {
    const s = JSON.parse(localStorage.getItem(SESSION_KEY) || 'null');
    if (!s || typeof s.uid !== 'string' || s.exp < Date.now()) return null;
    return s.uid;
  } catch { return null; }
}
function writeSession(id: string | null) {
  try {
    if (!id) localStorage.removeItem(SESSION_KEY);
    else localStorage.setItem(SESSION_KEY, JSON.stringify({ uid: id, exp: Date.now() + SESSION_DAYS * 864e5 }));
  } catch { /* ignore */ }
}

export type AuthError = 'invalid' | 'locked' | 'exists' | 'weak' | 'email' | 'name' | 'inactive' | 'crypto';

export interface RegisterInput { name: string; email: string; phone: string; password: string; role: Exclude<Role, 'admin'>; company?: string; tradeLicenceRef?: string }

interface Ctx {
  user: User | null;
  login: (email: string, password: string) => Promise<AuthError | null>;
  register: (i: RegisterInput) => Promise<AuthError | null>;
  createAdmin: (name: string, email: string, password: string) => Promise<AuthError | null>;
  logout: () => void;
  changePassword: (current: string, next: string) => Promise<AuthError | null>;
}
const AuthCtx = createContext<Ctx | null>(null);

const defaultPrefs = { newMatches: true, priceChanges: true, statusUpdates: true, inquiries: true, offers: true };

export function AuthProvider({ children }: { children: ReactNode }) {
  const [sessionId, setSessionId] = useState<string | null>(() => (typeof window === 'undefined' ? null : readSession()));
  const users = useDB((d) => d.users);
  const user = useMemo(() => {
    const u = users.find((x) => x.id === sessionId) ?? null;
    return u && u.active ? u : null;
  }, [users, sessionId]);

  const start = (id: string | null) => { writeSession(id); setSessionId(id); };

  const login = useCallback(async (emailRaw: string, password: string): Promise<AuthError | null> => {
    const email = clean(emailRaw, 120).toLowerCase();
    const f = fails.get(email);
    if (f && f.until > Date.now()) return 'locked';
    const u = getDB().users.find((x) => x.email === email);
    let ok = false;
    try { ok = !!u && (await hashPassword(password, u.salt)) === u.passHash; } catch { return 'crypto'; }
    if (!ok || !u) {
      const n = (f?.n ?? 0) + 1;
      fails.set(email, { n, until: n >= 5 ? Date.now() + 5 * 60_000 : 0 });
      return n >= 5 ? 'locked' : 'invalid';
    }
    if (!u.active) return 'inactive';
    fails.delete(email);
    start(u.id);
    return null;
  }, []);

  const create = async (name: string, emailRaw: string, phone: string, password: string, role: Role, extra?: Partial<User>) => {
    const email = clean(emailRaw, 120).toLowerCase();
    if (clean(name, 80).length < 2) return { err: 'name' as const };
    if (!isEmailAddr(email)) return { err: 'email' as const };
    if (!strongPassword(password)) return { err: 'weak' as const };
    if (getDB().users.some((x) => x.email === email)) return { err: 'exists' as const };
    const salt = newSalt();
    let passHash = '';
    try { passHash = await hashPassword(password, salt); } catch { return { err: 'crypto' as const }; }
    const u: User = {
      id: uid('u'), email, name: clean(name, 80), phone: clean(phone, 20), role, passHash, salt, active: true,
      createdAt: nowIso(), verification: 'none', prefs: { ...defaultPrefs }, ...extra,
    };
    update((d) => { d.users.push(u); });
    return { user: u };
  };

  const register = useCallback(async (i: RegisterInput): Promise<AuthError | null> => {
    const extra: Partial<User> = i.role === 'dealer'
      ? { dealer: { company: clean(i.company, 100), tradeLicenceRef: clean(i.tradeLicenceRef, 40), about: '', emirate: '' } }
      : {};
    const r = await create(i.name, i.email, i.phone, i.password, i.role, extra);
    if ('err' in r) return r.err ?? null;
    start(r.user.id);
    return null;
  }, []);

  const createAdmin = useCallback(async (name: string, email: string, password: string): Promise<AuthError | null> => {
    if (getDB().users.some((u) => u.role === 'admin')) return 'exists';
    const r = await create(name, email, '', password, 'admin', { verification: 'verified' });
    if ('err' in r) return r.err ?? null;
    start(r.user.id);
    return null;
  }, []);

  const logout = useCallback(() => start(null), []);

  const changePassword = useCallback(async (current: string, next: string): Promise<AuthError | null> => {
    const u = getDB().users.find((x) => x.id === readSession());
    if (!u) return 'invalid';
    if ((await hashPassword(current, u.salt)) !== u.passHash) return 'invalid';
    if (!strongPassword(next)) return 'weak';
    const salt = newSalt();
    const passHash = await hashPassword(next, salt);
    update((d) => { const x = d.users.find((y) => y.id === u.id); if (x) { x.salt = salt; x.passHash = passHash; } });
    return null;
  }, []);

  const value = useMemo(() => ({ user, login, register, createAdmin, logout, changePassword }), [user, login, register, createAdmin, logout, changePassword]);
  return <AuthCtx.Provider value={value}>{children}</AuthCtx.Provider>;
}

export function useAuth() {
  const c = useContext(AuthCtx);
  if (!c) throw new Error('useAuth must be used inside AuthProvider');
  return c;
}

/** Permission matrix — the single place that decides who may do what. */
export const can = {
  sell: (u: User | null) => !!u && (u.role === 'seller' || u.role === 'dealer' || u.role === 'admin'),
  bulk: (u: User | null) => !!u && (u.role === 'dealer' || u.role === 'admin'),
  admin: (u: User | null) => !!u && u.role === 'admin',
  editListing: (u: User | null, ownerId: string | null | undefined) => !!u && (u.role === 'admin' || (!!ownerId && u.id === ownerId)),
};
