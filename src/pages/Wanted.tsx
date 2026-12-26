import { useMemo, useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useI18n, fmt } from '../i18n';
import { useSeo } from '../hooks/useSeo';
import { EMIRATES, NUMBERS, WANTED, plateLabel, refOf, wantedRef } from '../data/catalog';
import type { EmirateId, WantedRequest } from '../data/types';
import { listLocalWanted } from '../services/wantedLocal';
import { listingsFor } from '../utils/matching';
import { formatPrice } from '../utils/format';
import { isPlateCode, isPlateNumber, isPositivePrice, isUaeMobile } from '../utils/validation';
import { submit } from '../services/submissions';
import WantedCard from '../components/WantedCard';
import Modal from '../components/Modal';
import FormField, { aria } from '../components/FormField';
import CodeSelect from '../components/CodeSelect';
import Icon from '../components/Icon';

const BUDGETS = [null, 10000, 25000, 50000, 100000] as const;

export default function Wanted() {
  const { t, lang } = useI18n();
  useSeo(t.meta.wanted.title, t.meta.wanted.desc);
  const [params, setParams] = useSearchParams();
  const emirate = (EMIRATES as string[]).includes(params.get('emirate') ?? '') ? (params.get('emirate') as EmirateId) : null;
  const maxB = Number(params.get('budget')) || null;
  const [offerFor, setOfferFor] = useState<WantedRequest | null>(null);
  const local = useMemo(() => listLocalWanted(), []);

  const setParam = (k: string, v: string | null) => {
    const p = new URLSearchParams(params);
    if (v == null) p.delete(k); else p.set(k, v);
    setParams(p, { replace: true });
  };

  const filtered = (list: WantedRequest[]) => list.filter((w) =>
    (!emirate || w.emirate === emirate || w.emirate === 'any') &&
    (maxB == null || (w.budgetMax ?? w.budgetMin ?? 0) <= maxB));

  const pub = filtered(WANTED);
  const mine = filtered(local);
  const total = pub.length + mine.length;

  return (
    <>
      <section className="page-hero">
        <div className="container">
          <p className="eyebrow">{t.wanted.eyebrow}</p>
          <h1>{t.wanted.title}</h1>
          <p>{t.wanted.lead}</p>
          <div className="hero-actions">
            <Link to="/wanted/new" className="btn btn-gold" data-testid="wanted-submit-cta"><Icon name="sparkle" />{t.wanted.submit}</Link>
            <Link to="/matching" className="btn btn-ghost-light"><Icon name="layers" />{t.nav.matching}</Link>
          </div>
        </div>
      </section>

      <div className="container wanted-body">
        <div className="notice" role="note" data-testid="sample-notice"><Icon name="info" /><span>{t.wanted.sampleNotice} {t.wanted.localNotice}</span></div>

        <div className="wanted-filters" role="group" aria-label={t.catalogue.filters}>
          <div className="f-group">
            <span className="label" id="wf-em">{t.wanted.emirate}</span>
            <div className="chips" role="group" aria-labelledby="wf-em">
              <button type="button" className="chip" aria-pressed={!emirate} onClick={() => setParam('emirate', null)}>{t.wanted.allEmirates}</button>
              {EMIRATES.map((e) => (
                <button key={e} type="button" className="chip" aria-pressed={emirate === e} onClick={() => setParam('emirate', emirate === e ? null : e)} data-filter="w-emirate" data-value={e}>{t.emirates[e]}</button>
              ))}
            </div>
          </div>
          <div className="f-group">
            <span className="label" id="wf-b">{t.wanted.budget}</span>
            <div className="chips" role="group" aria-labelledby="wf-b">
              {BUDGETS.map((b) => (
                <button key={String(b)} type="button" className="chip ltr" aria-pressed={maxB === b} onClick={() => setParam('budget', b == null ? null : String(b))} data-filter="w-budget" data-value={String(b)}>
                  {b == null ? t.wanted.any : `≤ ${b / 1000}K`}
                </button>
              ))}
            </div>
          </div>
          <span className="count" aria-live="polite" data-testid="wanted-count" data-count={total}>{total === 1 ? t.wanted.count1 : fmt(t.wanted.count, { n: total })}</span>
        </div>

        {mine.length > 0 && (
          <>
            <h2 className="group-title">{t.matching.localGroup}</h2>
            <div className="wanted-grid" data-testid="wanted-local">
              {mine.map((w) => <WantedCard key={w.id} w={w} matches={listingsFor(w, NUMBERS).length} />)}
            </div>
          </>
        )}

        {mine.length > 0 && pub.length > 0 && <h2 className="group-title">{t.matching.sampleGroup}</h2>}
        {pub.length > 0 ? (
          <div className="wanted-grid" data-testid="wanted-list">
            {pub.map((w) => <WantedCard key={w.id} w={w} matches={listingsFor(w, NUMBERS).length} onOffer={() => setOfferFor(w)} />)}
          </div>
        ) : mine.length === 0 && (
          <div className="empty" data-testid="wanted-empty">
            <Icon name="search" /><h2>{t.wanted.empty}</h2>
            <div className="row">
              <button type="button" className="btn btn-dark" onClick={() => setParams(new URLSearchParams(params.get('lang') ? { lang: params.get('lang')! } : {}), { replace: true })}>{t.catalogue.clear}</button>
              <Link to="/wanted/new" className="btn btn-outline">{t.wanted.submit}</Link>
            </div>
          </div>
        )}
      </div>

      <Modal open={!!offerFor} onClose={() => setOfferFor(null)} title={offerFor ? fmt(t.wanted.offerTitle, { ref: wantedRef(offerFor) }) : ''} testId="offer-dialog">
        {offerFor && <OfferForm w={offerFor} onClose={() => setOfferFor(null)} lang={lang} />}
      </Modal>
    </>
  );
}

function OfferForm({ w, onClose, lang }: { w: WantedRequest; onClose: () => void; lang: 'en' | 'ar' }) {
  const { t, p } = useI18n();
  const suggested = listingsFor(w, NUMBERS).map((x) => x.n);
  const others = NUMBERS.filter((n) => n.status !== 'sold' && !suggested.includes(n));
  const [mode, setMode] = useState<'listed' | 'own'>(suggested.length ? 'listed' : 'own');
  const [pick, setPick] = useState(suggested[0]?.id ?? '');
  const [em, setEm] = useState<EmirateId | ''>(w.emirate === 'any' ? '' : w.emirate);
  const [code, setCode] = useState('');
  const [num, setNum] = useState('');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [price, setPrice] = useState('');
  const [consent, setConsent] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [done, setDone] = useState('');

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    const er: Record<string, string> = {};
    if (mode === 'listed' && !pick) er.pick = t.wanted.errors.pick;
    if (mode === 'own') {
      if (!em) er.em = t.list.errors.required;
      if (!isPlateCode(code, em)) er.code = t.list.errors.plateCode;
      if (!isPlateNumber(num)) er.num = t.list.errors.plateNumber;
      if (name.trim().length < 2) er.name = t.wantedForm.errors.displayName;
      if (!isUaeMobile(phone)) er.phone = t.list.errors.mobile;
      if (price.trim() && !isPositivePrice(price)) er.price = t.list.errors.price;
    }
    if (!consent) er.consent = t.wanted.errors.consent;
    setErrors(er);
    if (Object.keys(er).length) return;
    const res = await submit('offer', {
      requestRef: wantedRef(w),
      ...(mode === 'listed' ? { listingRef: pick.toUpperCase() } : { emirate: em, plateCode: code, plateNumber: num, name: name.trim(), mobile: phone.trim(), askingPrice: price ? Number(price.replace(/,/g, '')) : null }),
      consent: true,
    }, lang);
    if (res.ok) setDone(res.id);
  }

  if (done) {
    return (
      <div className="success compact" role="status" data-testid="offer-success">
        <div className="tick"><Icon name="check" /></div>
        <p>{t.wanted.offerDone}</p>
        <div><div className="hint">{t.wanted.offerRef}</div><div className="refbox">{done}</div></div>
        <button type="button" className="btn btn-dark" onClick={onClose}>{t.trust.close}</button>
      </div>
    );
  }

  return (
    <form noValidate onSubmit={onSubmit} className="modal-form" data-testid="offer-form">
      <p className="small muted">{t.wanted.offerLead}</p>
      <div className="seg" role="radiogroup" aria-label={t.wanted.offer}>
        {(['listed', 'own'] as const).map((m) => (
          <label key={m}><input type="radio" name="offer-mode" checked={mode === m} onChange={() => setMode(m)} /><span>{m === 'listed' ? t.wanted.offerListed : t.wanted.offerOwn}</span></label>
        ))}
      </div>
      {mode === 'listed' ? (
        <FormField id="offer-pick" label={t.wanted.offerPick} error={errors.pick}>
          <select className="select" value={pick} onChange={(e) => setPick(e.target.value)} {...aria('offer-pick', errors.pick)}>
            <option value="">{t.list.placeholders.select}</option>
            {suggested.length > 0 && <optgroup label={t.wanted.offerSuggested}>{suggested.map((n) => <option key={n.id} value={n.id}>{`${plateLabel(n)} · ${t.emirates[n.emirate]} · ${formatPrice(n.price, lang)} (${refOf(n)})`}</option>)}</optgroup>}
            <optgroup label={t.wanted.offerOthers}>{others.map((n) => <option key={n.id} value={n.id}>{`${plateLabel(n)} · ${t.emirates[n.emirate]} · ${formatPrice(n.price, lang)} (${refOf(n)})`}</option>)}</optgroup>
          </select>
        </FormField>
      ) : (
        <>
          {w.emirate === 'any' && (
            <FormField id="offer-emirate" label={t.list.fields.emirate} error={errors.em}>
              <select className="select" value={em} onChange={(e) => setEm(e.target.value as EmirateId | '')} {...aria('offer-emirate', errors.em)}>
                <option value="">{t.list.placeholders.select}</option>
                {EMIRATES.map((x) => <option key={x} value={x}>{t.emirates[x]}</option>)}
              </select>
            </FormField>
          )}
          <div className="grid-plate">
            <FormField id="offer-code" label={t.list.fields.plateCode} error={errors.code} optional={t.common.optional}>
              <CodeSelect emirate={em} needsEmirate value={code} onChange={setCode} empty={p.codes.none} {...aria('offer-code', errors.code)} />
            </FormField>
            <FormField id="offer-num" label={t.list.fields.plateNumber} error={errors.num}>
              <input className="input ltr-input num" inputMode="numeric" maxLength={5} value={num} onChange={(e) => setNum(e.target.value.replace(/[^\d\u0660-\u0669]/g, ''))} {...aria('offer-num', errors.num)} />
            </FormField>
          </div>
          <div className="grid-2">
            <FormField id="offer-name" label={t.wanted.offerName} error={errors.name}>
              <input className="input" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} {...aria('offer-name', errors.name)} />
            </FormField>
            <FormField id="offer-phone" label={t.wanted.offerPhone} error={errors.phone}>
              <input className="input ltr-input" type="tel" inputMode="tel" autoComplete="tel" placeholder={t.list.placeholders.mobile} value={phone} onChange={(e) => setPhone(e.target.value)} {...aria('offer-phone', errors.phone)} />
            </FormField>
          </div>
          <FormField id="offer-price" label={t.wanted.offerPrice} error={errors.price}>
            <input className="input ltr-input num" inputMode="numeric" value={price} onChange={(e) => setPrice(e.target.value.replace(/[^\d,]/g, ''))} {...aria('offer-price', errors.price)} />
          </FormField>
        </>
      )}
      <label className="check">
        <input type="checkbox" id="offer-consent" checked={consent} onChange={(e) => setConsent(e.target.checked)} aria-invalid={errors.consent ? true : undefined} />
        <span>{t.wanted.offerConsent}</span>
      </label>
      {errors.consent && <p className="error"><Icon name="alert" />{errors.consent}</p>}
      <div className="notice neutral"><Icon name="lock" /><span>{t.list.noDocs}</span></div>
      <div className="modal-actions">
        <button type="button" className="btn btn-outline" onClick={onClose}>{t.trust.cancel}</button>
        <button type="submit" className="btn btn-gold" data-testid="offer-submit">{t.wanted.offerSubmit}</button>
      </div>
    </form>
  );
}
