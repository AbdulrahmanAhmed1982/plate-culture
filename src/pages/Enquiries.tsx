import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useI18n, fmt } from '../i18n';
import { useSeo } from '../hooks/useSeo';
import { plateLabel } from '../data/catalog';
import { useAuth } from '../services/auth';
import { useDB } from '../services/db';
import { allListings, enquiryRef } from '../services/market';
import { list } from '../services/submissions';
import { formatDate } from '../utils/format';
import { whatsappLink } from '../utils/whatsapp';
import PageHero from '../components/PageHero';
import Plate from '../components/Plate';
import Icon from '../components/Icon';

/** Follow-up page: guests see what was sent from this device without an account, members see their own. */
export default function Enquiries() {
  const { t, p, u, lang } = useI18n();
  const M = u.mine;
  useSeo(`${M.title} | PLATE CULTURE`, M.lead, { noindex: true });
  const { user } = useAuth();
  const inquiries = useDB((d) => d.inquiries);
  const concierge = useDB((d) => d.concierge);
  const listings = useDB(allListings);
  const mine = inquiries.filter((q) => q.fromUserId === (user?.id ?? null));
  const requests = useMemo(() => [
    ...concierge.filter((c) => c.userId === (user?.id ?? null)).map((c) => ({ id: c.id.toUpperCase(), kind: c.kind === 'find' ? M.concierge : M.valuation, at: c.at })),
    // Form submissions carry no account, so they are shown to signed-out visitors of this device only.
    ...(user ? [] : list().map((s) => ({ id: s.id, kind: t.submissions[s.kind], at: s.createdAt }))),
  ].sort((a, b) => b.at.localeCompare(a.at)), [concierge, user, M, t]);

  return (
    <>
      <PageHero photo="showroom"><h1>{M.title}</h1><p>{M.lead}</p></PageHero>
      <section className="section tight">
        <div className="container enq-page">
          <p className="notice neutral"><Icon name="lock" /><span>{M.local}</span></p>
          {!mine.length && !requests.length && (
            <div className="empty" data-testid="enq-empty"><Icon name="chat" /><h2>{M.empty}</h2><p>{M.emptyLead}</p><Link to="/numbers" className="btn btn-dark">{t.common.explore}</Link></div>
          )}
          {mine.length > 0 && <h2>{M.plates}</h2>}
          <ul className="enq-list" data-testid="enq-list">
            {mine.map((q) => {
              const n = listings.find((x) => x.id === q.listingId);
              const plate = n ? plateLabel(n) : q.listingId.toUpperCase();
              return (
                <li key={q.id} data-testid="enq-item">
                  {n && <div className="lr-plate"><Plate code={n.code} number={n.number} emirate={n.emirate} /></div>}
                  <div className="enq-info">
                    <header><b className="ltr refc">{enquiryRef(q.id)}</b><span className={`pill-st st-${q.status}`}>{q.channel === 'whatsapp' && q.status === 'new' ? M.opened : p.account.inqStatus[q.status]}</span></header>
                    <p className="small muted">{M.via[q.channel ?? 'form']} · <time dateTime={q.at}>{formatDate(q.at.slice(0, 10), lang)}</time></p>
                    <p className="enq-msg">{q.message}</p>
                    <div className="row-actions">
                      <a className="btn btn-wa btn-sm" href={whatsappLink(fmt(M.followText, { ref: enquiryRef(q.id), plate }))} target="_blank" rel="noopener noreferrer"><Icon name="whatsapp" />{M.follow}</a>
                      {n && <Link to={`/numbers/${q.listingId}`} className="btn btn-outline btn-sm">{M.details}</Link>}
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
          {requests.length > 0 && (
            <>
              <h2>{M.requests}</h2>
              <ul className="row-list" data-testid="req-list">
                {requests.map((r) => <li key={r.id}><div><b>{r.kind}</b><div className="small muted"><time dateTime={r.at}>{formatDate(r.at.slice(0, 10), lang)}</time></div></div><span className="ltr refc">{r.id}</span></li>)}
              </ul>
            </>
          )}
        </div>
      </section>
    </>
  );
}
