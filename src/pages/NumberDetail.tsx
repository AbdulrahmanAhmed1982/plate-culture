import { useEffect, useState, type FormEvent } from 'react';
import { m } from 'framer-motion';
import { Link, useParams } from 'react-router-dom';
import { useI18n, fmt } from '../i18n';
import { useSeo, absoluteUrl } from '../hooks/useSeo';
import { WANTED, plateLabel, refOf, wantedRef } from '../data/catalog';
import { useAuth } from '../services/auth';
import { useDB } from '../services/db';
import { createReport, findListing, makeOffer, recordView, sendInquiry, statsFor, useListings } from '../services/market';
import FavButton from '../components/FavButton';
import { CompareToggle } from '../components/CompareBar';
import { SellerTag } from '../components/NumberCard';
import { isUaeMobile } from '../utils/validation';
import { analyze } from '../utils/identity';
import { useLocation, useNavigate } from 'react-router-dom';
import type { PlateNumber } from '../data/types';
import { requestsFor } from '../utils/matching';
import { submit } from '../services/submissions';
import IdentityPanel from '../components/IdentityPanel';
import ShareCard from '../components/ShareCard';
import Modal from '../components/Modal';
import MatchReasons from '../components/MatchReasons';
import { budgetText, lookingForText } from '../utils/wanted';
import { similarTo } from '../utils/filters';
import { formatDate, formatPrice, formatPriceInline } from '../utils/format';
import { enquiryMessage, whatsappConfigured, whatsappLink as whatsappLinkFor } from '../utils/whatsapp';
import { SITE } from '../config/site';
import Plate from '../components/Plate';
import StatusBadge from '../components/StatusBadge';
import NumberCard from '../components/NumberCard';
import WhatsAppButton from '../components/WhatsAppButton';
import ShareButton from '../components/ShareButton';
import Icon from '../components/Icon';
import NotFound from './NotFound';

export default function NumberDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const n = useDB((d) => findListing(d, id, user));
  return n ? <Detail n={n} /> : <NotFound variant="number" />;
}

function Detail({ n }: { n: PlateNumber }) {
  const { t, p, lang } = useI18n();
  const { user } = useAuth();
  const NUMBERS = useListings();
  const stats = useDB((d) => statsFor(d, n.id));
  const history = useDB((d) => d.listings.find((x) => x.id === n.id)?.priceHistory ?? []);
  const navTo = useNavigate();
  const loc = useLocation();
  const [offerOpen, setOfferOpen] = useState(false);
  const [inqOpen, setInqOpen] = useState(false);
  useEffect(() => { recordView(user?.id ?? null, n.id); // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [n.id]);
  useEffect(() => { if (loc.hash === '#contact') setTimeout(() => document.getElementById('contact')?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 200); }, [loc.hash]);
  const needLogin = () => navTo(`/login?next=${encodeURIComponent(`/numbers/${n.id}`)}`);
  const hidden = n.status === 'pending-review' || n.suspended;
  const label = plateLabel(n);
  const price = formatPrice(n.price, lang);
  useSeo(
    fmt(t.meta.number.title, { plate: label, emirate: t.emirates[n.emirate] }),
    fmt(t.meta.number.desc, { plate: label, emirate: t.emirates[n.emirate], category: t.categories[n.category], price: formatPriceInline(n.price, lang) }),
  );
  useEffect(() => {
    document.body.classList.add('has-mobile-bar');
    return () => document.body.classList.remove('has-mobile-bar');
  }, []);

  const similar = similarTo(n, NUMBERS, 4);
  const url = absoluteUrl(`/numbers/${n.id}`);
  const sold = n.status === 'sold';
  const msg = enquiryMessage(label);
  const [reportOpen, setReportOpen] = useState(false);
  const wantedMatches = requestsFor(n, WANTED).slice(0, 3);

  return (
    <>
      <section className="detail-hero">
        <div className="container">
          <nav aria-label={t.detail.breadcrumbs} className="crumbs">
            <Link to="/">{t.nav.home}</Link><Icon name="chevron" className="flip-rtl" />
            <Link to="/numbers">{t.nav.numbers}</Link><Icon name="chevron" className="flip-rtl" />
            <span aria-current="page" className="ltr">{refOf(n)}</span>
          </nav>
          <div className="detail-stage">
            <span className="ref-line">{refOf(n)} · {t.emirates[n.emirate].toUpperCase()}</span>
            <h1 className="visually-hidden">{label} — {t.emirates[n.emirate]}</h1>
            <m.div initial={{ opacity: 0, rotateX: -35, y: 16 }} animate={{ opacity: 1, rotateX: 0, y: 0 }} transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1] }} className="detail-plate" style={{ perspective: 800 }}>
              <Plate code={n.code} number={n.number} emirate={n.emirate} demo={SITE.demoMode && n.source !== 'member'} label={`${label} — ${t.emirates[n.emirate]}`} />
            </m.div>
            <div className="floor" aria-hidden="true" />
          </div>
        </div>
      </section>

      <div className="container detail-body">
        <div className="detail-main">
          {hidden && <div className="notice" role="note" data-testid="owner-preview"><Icon name="lock" /><span>{p.detail.owner_preview}</span></div>}
          {SITE.demoMode && n.source !== 'member' && (
            <div className="notice" role="note"><Icon name="info" /><span>{t.demo.listingNote}</span></div>
          )}
          {sold && <div className="notice neutral" role="note"><Icon name="info" /><span>{t.detail.soldNote}</span></div>}

          <section className="panel seller-panel" aria-labelledby="seller-h" data-testid="seller-panel">
            <h2 id="seller-h">{p.detail.seller}</h2>
            <div className="seller-row">
              <span className="avatar lg" aria-hidden="true">{n.source === 'member' ? (n.sellerName ?? '?').charAt(0).toUpperCase() : 'PC'}</span>
              <div>
                <b>{n.source === 'member' ? n.sellerName : p.detail.sampleSeller}</b>
                <div className="small muted">{n.source === 'member' ? (n.sellerRole === 'dealer' ? p.detail.dealer : p.detail.owner) : p.detail.sampleSellerNote}</div>
              </div>
              <SellerTag n={n} />
            </div>
          </section>

          <section className="panel trust" aria-label={t.trust.pendingVerification} data-testid="trust">
            <div className="trust-row">
              {n.verified
                ? <span className="status available" data-testid="verified-badge">{t.trust.verified}</span>
                : <span className="status pending-verif" title={t.trust.pendingVerificationHint} data-testid="pending-verification">{t.trust.pendingVerification}</span>}
              <StatusBadge status={n.status} />
              <span className="small muted"><Icon name="eye" />{fmt(t.trust.lastUpdated, { date: formatDate(n.updatedAt, lang) })}</span>
            </div>
            {!n.verified && <p className="small muted">{t.trust.pendingVerificationHint}</p>}
            {n.ownerConsent && <p className="small"><Icon name="check" />{t.trust.consent}</p>}
            <button type="button" className="btn-link" onClick={() => setReportOpen(true)} data-testid="report-btn"><Icon name="alert" />{t.trust.report}</button>
          </section>

          <section className="panel">
            <h2>{t.detail.about}</h2>
            <p className="desc">{n.description[lang]}</p>
          </section>

          <section className="panel">
            <dl className="specs" data-testid="specs">
              <div><dt>{t.detail.emirate}</dt><dd>{t.emirates[n.emirate]}</dd></div>
              <div><dt>{t.detail.category}</dt><dd><Link to={`/numbers?category=${n.category}`} className="link-arrow" style={{ color: 'inherit' }}>{t.categories[n.category]}</Link></dd></div>
              <div><dt>{t.detail.status}</dt><dd><StatusBadge status={n.status} /></dd></div>
              <div><dt>{t.detail.digits}</dt><dd className="num">{n.number.length}</dd></div>
              <div><dt>{t.detail.ref}</dt><dd><span className="ltr">{refOf(n)}</span></dd></div>
              <div><dt>{t.detail.updated}</dt><dd><time dateTime={n.updatedAt}>{formatDate(n.updatedAt, lang)}</time></dd></div>
              <div><dt>{p.detail.listed}</dt><dd><time dateTime={n.addedAt}>{formatDate(n.addedAt, lang)}</time></dd></div>
              <div><dt>{t.catalogue.code}</dt><dd className="ltr">{n.code}</dd></div>
              <div><dt>{p.detail.pattern}</dt><dd>{analyze(n.number).map((x) => t.identity.traits[x].t).join(' · ')}</dd></div>
              <div><dt>{p.account.stat.views}</dt><dd className="num" data-testid="view-count">{fmt(p.detail.views, { n: stats.views })}</dd></div>
            </dl>
          </section>

          <IdentityPanel number={n.number} label={label} />

          {wantedMatches.length > 0 && (
            <section className="panel" aria-labelledby="wm-h" data-testid="detail-wanted">
              <h2 id="wm-h">{t.wanted.title}</h2>
              <p className="small muted">{t.matching.notice}</p>
              <ul className="mini-wanted">
                {wantedMatches.map(({ w, m }) => (
                  <li key={w.id}>
                    <div><b className="ltr">{wantedRef(w)}</b> · <span className="ltr">{lookingForText(w, t)}</span> · <span className="num">{budgetText(w, t, lang)}</span></div>
                    <MatchReasons reasons={m.reasons} />
                  </li>
                ))}
              </ul>
              <Link to={`/matching?listing=${n.id}`} className="link-arrow">{t.home.matchingCta}<Icon name="arrow" /></Link>
            </section>
          )}

          <ShareCard n={n} url={url} />

          {history.length > 1 && (
            <section className="panel">
              <h2>{p.detail.priceHistory}</h2>
              <ul className="price-history">{history.map((h) => <li key={h.at}><time dateTime={h.at}>{formatDate(h.at.slice(0, 10), lang)}</time><b className="num">{formatPrice(h.price, lang)}</b></li>)}</ul>
            </section>
          )}

          <section className="notice neutral" role="note" data-testid="detail-disclaimer"><Icon name="info" /><div>{p.detail.disclaimer}</div></section>

          <section className="notice neutral" aria-labelledby="before">
            <Icon name="shield" />
            <div><strong id="before">{t.detail.noteTitle}. </strong>{t.detail.note}</div>
          </section>
        </div>

        <aside className="buy-box panel" aria-label={t.common.askingPrice}>
          <div className="top">
            <div>
              <div className="label">{t.common.askingPrice}</div>
              <div className="price num" data-testid="price">{sold ? (n.soldPriceDisclosed && n.soldPrice ? formatPrice(n.soldPrice, lang) : p.sold.priceHidden) : price}</div>
              {n.price != null && <div className="label">{n.negotiable ? t.common.negotiable : t.common.fixed}</div>}
            </div>
            <StatusBadge status={n.status} />
          </div>
          <div className="actions" id="contact">
            {!sold && !hidden && <button type="button" className="btn btn-dark btn-lg btn-block" onClick={() => setInqOpen(true)} data-testid="inquiry-btn"><Icon name="chat" />{p.detail.message}</button>}
            {!sold && !hidden && <button type="button" className="btn btn-gold btn-block" onClick={() => (user ? setOfferOpen(true) : needLogin())} data-testid="offer-btn"><Icon name="tag" />{p.detail.makeOffer}</button>}
            {!sold && <WhatsAppButton text={msg} label={t.common.enquire} className="btn btn-wa btn-block" />}
            <div className="row2">
              <FavButton id={n.id} className="btn btn-outline fav-wide" withLabel />
              <CompareToggle id={n.id} className="btn btn-outline" />
            </div>
            {!sold && (
              <a className="btn btn-outline btn-block" href={whatsappLinkFor(fmt(t.trust.availabilityMsg, { plate: label, ref: refOf(n) }))} target="_blank" rel="noopener noreferrer" data-testid="availability-btn">
                <Icon name="check" />{t.trust.askAvailability}
              </a>
            )}
            <div className="row2">
              <ShareButton title={fmt(t.detail.shareTitle, { plate: label })} url={url} className="btn btn-outline" />
              <Link to="/numbers" className="btn btn-outline">{t.nav.numbers}</Link>
            </div>
          </div>
          {!whatsappConfigured() && <p className="small">{t.common.whatsappNotConfigured}</p>}
        </aside>
      </div>

      {similar.length > 0 && (
        <section className="section white tight">
          <div className="container">
            <div className="sec-head"><h2 className="sec-title">{t.detail.similar}</h2>
              <Link to={`/numbers?category=${n.category}`} className="link-arrow">{t.common.viewAll}<Icon name="arrow" /></Link></div>
            <div className="grid-cards scroller" data-testid="similar">
              {similar.map((s) => <NumberCard key={s.id} n={s} />)}
            </div>
          </div>
        </section>
      )}

      <Modal open={offerOpen} onClose={() => setOfferOpen(false)} title={fmt(p.detail.offerTitle, { plate: label })} testId="offer-dialog">
        <OfferForm n={n} onClose={() => setOfferOpen(false)} />
      </Modal>
      <Modal open={inqOpen} onClose={() => setInqOpen(false)} title={fmt(p.detail.inqTitle, { plate: label })} testId="inquiry-dialog">
        <InquiryForm n={n} onClose={() => setInqOpen(false)} />
      </Modal>
      <Modal open={reportOpen} onClose={() => setReportOpen(false)} title={fmt(t.trust.reportTitle, { ref: refOf(n) })} testId="report-dialog">
        <ReportForm n={n} onClose={() => setReportOpen(false)} />
      </Modal>

      <div className="mobile-bar">
        <div className="p"><b className="num">{price}</b><span>{label} · {t.emirates[n.emirate]}</span></div>
        {!sold ? <WhatsAppButton text={msg} label={t.common.enquire} className="btn btn-wa" /> : <StatusBadge status={n.status} />}
      </div>
    </>
  );
}

function ReportForm({ n, onClose }: { n: PlateNumber; onClose: () => void }) {
  const { t, lang } = useI18n();
  const { user } = useAuth();
  const [reason, setReason] = useState('');
  const [details, setDetails] = useState('');
  const [err, setErr] = useState('');
  const [done, setDone] = useState('');
  const reasons = Object.keys(t.trust.reportReasons) as (keyof typeof t.trust.reportReasons)[];

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!reason) { setErr(t.trust.reasonRequired); return; }
    createReport(n.id, user?.id ?? null, reason, details);
    const res = await submit('report', { listingRef: refOf(n), reason, details: details.trim() }, lang);
    if (res.ok) setDone(res.id);
  }

  if (done) {
    return (
      <div className="success compact" role="status" data-testid="report-success">
        <div className="tick"><Icon name="check" /></div>
        <p>{t.trust.reportDone}</p>
        <div><div className="hint">{t.trust.reportRef}</div><div className="refbox">{done}</div></div>
        <button type="button" className="btn btn-dark" onClick={onClose}>{t.trust.close}</button>
      </div>
    );
  }
  return (
    <form noValidate onSubmit={onSubmit} className="modal-form" data-testid="report-form">
      <p className="small muted">{t.trust.reportLead}</p>
      <fieldset className="radio-list" aria-invalid={err ? true : undefined}>
        <legend className="label">{t.trust.reportReason}</legend>
        {reasons.map((r) => (
          <label key={r} className="check"><input type="radio" name="report-reason" value={r} checked={reason === r} onChange={() => { setReason(r); setErr(''); }} /><span>{t.trust.reportReasons[r]}</span></label>
        ))}
      </fieldset>
      {err && <p className="error" role="alert"><Icon name="alert" />{err}</p>}
      <div className="field">
        <label htmlFor="report-details">{t.trust.reportDetails}</label>
        <textarea id="report-details" className="textarea" maxLength={600} value={details} onChange={(e) => setDetails(e.target.value)} />
      </div>
      <div className="modal-actions">
        <button type="button" className="btn btn-outline" onClick={onClose}>{t.trust.cancel}</button>
        <button type="submit" className="btn btn-dark" data-testid="report-submit">{t.trust.reportSubmit}</button>
      </div>
    </form>
  );
}

function OfferForm({ n, onClose }: { n: PlateNumber; onClose: () => void }) {
  const { p } = useI18n();
  const { user } = useAuth();
  const [amount, setAmount] = useState('');
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const [done, setDone] = useState(false);
  if (!user) return <p>{p.detail.loginFirst}</p>;
  const own = n.ownerId === user.id;
  function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (own) { setErr(p.detail.offerOwn); return; }
    const a = Number(amount);
    if (!makeOffer(n, user!, a, msg)) { setErr(p.detail.offerInvalid); return; }
    setDone(true);
  }
  if (done) return (
    <div className="success compact" role="status" data-testid="offer-success">
      <div className="tick"><Icon name="check" /></div><p>{p.detail.offerSent}</p>
      <div className="modal-actions"><Link to="/account?tab=offers" className="btn btn-outline">{p.account.tabs.offers}</Link><button type="button" className="btn btn-dark" onClick={onClose}>{p.common.close}</button></div>
    </div>
  );
  return (
    <form noValidate onSubmit={onSubmit} className="modal-form" data-testid="offer-form">
      {n.source !== 'member' && <p className="small muted">{p.detail.offerSample}</p>}
      <div className="field">
        <label htmlFor="of-amt">{p.detail.offerAmount}</label>
        <input id="of-amt" className="input ltr-input num" inputMode="numeric" value={amount} onChange={(e) => { setAmount(e.target.value.replace(/\D/g, '').slice(0, 10)); setErr(''); }} aria-invalid={!!err || undefined} data-testid="offer-amount" />
      </div>
      <div className="field">
        <label htmlFor="of-msg">{p.detail.offerMsg}</label>
        <textarea id="of-msg" className="textarea" maxLength={500} value={msg} onChange={(e) => setMsg(e.target.value)} />
      </div>
      {err && <p className="error" role="alert"><Icon name="alert" />{err}</p>}
      <div className="modal-actions">
        <button type="button" className="btn btn-outline" onClick={onClose}>{p.common.cancel}</button>
        <button type="submit" className="btn btn-dark" data-testid="offer-submit">{p.detail.offerSend}</button>
      </div>
    </form>
  );
}

function InquiryForm({ n, onClose }: { n: PlateNumber; onClose: () => void }) {
  const { p } = useI18n();
  const { user } = useAuth();
  const [f, setF] = useState({ name: user?.name ?? '', phone: user?.phone ?? '', message: '' });
  const [err, setErr] = useState('');
  const [done, setDone] = useState(false);
  function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (f.name.trim().length < 2 || !isUaeMobile(f.phone) || f.message.trim().length < 3) { setErr(p.detail.inqErr); return; }
    sendInquiry(n, user, f);
    setDone(true);
  }
  if (done) return (
    <div className="success compact" role="status" data-testid="inquiry-success">
      <div className="tick"><Icon name="check" /></div><p>{p.detail.inqSent}</p>
      <button type="button" className="btn btn-dark" onClick={onClose}>{p.common.close}</button>
    </div>
  );
  return (
    <form noValidate onSubmit={onSubmit} className="modal-form" data-testid="inquiry-form">
      <div className="field"><label htmlFor="iq-name">{p.detail.inqName}</label><input id="iq-name" className="input" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} data-testid="iq-name" /></div>
      <div className="field"><label htmlFor="iq-phone">{p.detail.inqPhone}</label><input id="iq-phone" className="input ltr-input" type="tel" placeholder="05X XXX XXXX" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} data-testid="iq-phone" /></div>
      <div className="field"><label htmlFor="iq-msg">{p.detail.inqMsg}</label><textarea id="iq-msg" className="textarea" maxLength={800} value={f.message} onChange={(e) => setF({ ...f, message: e.target.value })} data-testid="iq-msg" /></div>
      {err && <p className="error" role="alert"><Icon name="alert" />{err}</p>}
      <div className="modal-actions">
        <button type="button" className="btn btn-outline" onClick={onClose}>{p.common.cancel}</button>
        <button type="submit" className="btn btn-dark" data-testid="iq-submit">{p.detail.inqSend}</button>
      </div>
    </form>
  );
}
