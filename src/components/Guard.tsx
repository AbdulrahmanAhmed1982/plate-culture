import type { ReactNode } from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../services/auth';
import type { Role } from '../services/db';
import { useI18n, fmt } from '../i18n';
import Icon from './Icon';

/** Route guard: requires a session and (optionally) one of the given roles. */
export default function Guard({ roles, children }: { roles?: Role[]; children: ReactNode }) {
  const { user } = useAuth();
  const { p } = useI18n();
  const loc = useLocation();
  if (!user) return <Navigate to={`/login?next=${encodeURIComponent(loc.pathname + loc.search)}`} replace />;
  if (roles && !roles.includes(user.role)) {
    return (
      <section className="section">
        <div className="container narrow-box" data-testid="access-denied">
          <div className="empty-state">
            <Icon name="lock" />
            <h1 className="sec-title">{p.auth.denied}</h1>
            <p>{fmt(p.auth.deniedLead, { role: roles.map((r) => p.auth.roles[r]).join(' / ') })}</p>
            <Link to="/" className="btn btn-dark">{p.nav.home}</Link>
          </div>
        </div>
      </section>
    );
  }
  return <>{children}</>;
}
