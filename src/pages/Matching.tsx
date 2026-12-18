import { useMemo } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useI18n, fmt } from '../i18n';
import { useSeo } from '../hooks/useSeo';
import { NUMBERS, WANTED, plateLabel, refOf, wantedRef } from '../data/catalog';
import { listLocalWanted } from '../services/wantedLocal';
import { listingsFor, requestsFor } from '../utils/matching';
import { budgetText, lookingForText } from '../utils/wanted';
import NumberCard from '../components/NumberCard';
import WantedCard from '../components/WantedCard';
import MatchReasons from '../components/MatchReasons';
import Icon from '../components/Icon';

export default function Matching() {
  const { t, lang } = useI18n();
  useSeo(t.meta.matching.title, t.meta.matching.desc);
  const [params, setParams] = useSearchParams();
  const local = useMemo(() => listLocalWanted(), []);
  const allRequests = useMemo(() => [...local, ...WANTED], [local]);
  const listable = NUMBERS.filter((n) => n.status !== 'sold');

  const mode: 'request' | 'listing' = params.get('listing') ? 'listing' : 'request';
  const reqId = params.get('request') ?? '';
  const lstId = params.get('listing') ?? '';
  const req = allRequests.find((w) => w.id === reqId.toLowerCase()) ?? (mode === 'request' ? allRequests[0] : undefined);
  const lst = listable.find((n) => n.id === lstId.toLowerCase()) ?? (mode === 'listing' ? listable[0] : undefined);

  const go = (k: 'request' | 'listing', v: string) => {
    const p = new URLSearchParams();
    if (params.get('lang')) p.set('lang', params.get('lang')!);
    p.set(k, v);
    setParams(p, { replace: true });
  };

  const forReq = req ? listingsFor(req, NUMBERS) : [];
  const forLst = lst ? requestsFor(lst, allRequests) : [];

  return (
    <>
      <section className="page-hero">
        <div className="container">
          <p className="eyebrow">{t.matching.eyebrow}</p>
          <h1>{t.matching.title}</h1>
          <p>{t.matching.lead}</p>
        </div>
      </section>

      <div className="container matching-body">
        <div className="notice" role="note" data-testid="matching-notice"><Icon name="info" /><span>{t.matching.notice}</span></div>

        <div className="tabs" role="tablist" aria-label={t.matching.title}>
          <button type="button" role="tab" aria-selected={mode === 'request'} className="tab" onClick={() => go('request', (req ?? allRequests[0]).id)} data-testid="tab-request">{t.matching.tabRequest}</button>
          <button type="button" role="tab" aria-selected={mode === 'listing'} className="tab" onClick={() => go('listing', (lst ?? listable[0]).id)} data-testid="tab-listing">{t.matching.tabListing}</button>
        </div>

        {mode === 'request' && req && (
          <div role="tabpanel" className="match-panel">
            <div className="match-pick">
              <label htmlFor="pick-req" className="label">{t.matching.chooseRequest}</label>
              <select id="pick-req" className="select" value={req.id} onChange={(e) => go('request', e.target.value)} data-testid="pick-request">
                {local.length > 0 && (
                  <optgroup label={t.matching.localGroup}>
                    {local.map((w) => <option key={w.id} value={w.id}>{`${wantedRef(w)} · ${lookingForText(w, t)} · ${budgetText(w, t, lang)}`}</option>)}
                  </optgroup>
                )}
                <optgroup label={t.matching.sampleGroup}>
                  {WANTED.map((w) => <option key={w.id} value={w.id}>{`${wantedRef(w)} · ${lookingForText(w, t)} · ${w.emirate === 'any' ? t.wanted.anyEmirate : t.emirates[w.emirate]} · ${budgetText(w, t, lang)}`}</option>)}
                </optgroup>
              </select>
            </div>
            <div className="match-layout">
              <div className="match-source"><WantedCard w={req} matches={forReq.length} compact /></div>
              <div>
                <p className="count" aria-live="polite" data-testid="match-count" data-count={forReq.length}>
                  {forReq.length === 0 ? t.matching.noneRequest : forReq.length === 1 ? t.wanted.match1 : fmt(t.wanted.matches, { n: forReq.length })}
                </p>
                {forReq.length > 0 ? (
                  <div className="match-list" data-testid="match-results">
                    {forReq.map(({ n, m }) => (
                      <div key={n.id} className="match-item" data-id={n.id}>
                        <NumberCard n={n} />
                        <MatchReasons reasons={m.reasons} />
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="empty small-empty">
                    <div className="row">
                      <Link to="/list-your-number" className="btn btn-dark">{t.matching.listCta}</Link>
                      <Link to="/numbers" className="btn btn-outline">{t.common.explore}</Link>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {mode === 'listing' && lst && (
          <div role="tabpanel" className="match-panel">
            <div className="match-pick">
              <label htmlFor="pick-lst" className="label">{t.matching.chooseListing}</label>
              <select id="pick-lst" className="select" value={lst.id} onChange={(e) => go('listing', e.target.value)} data-testid="pick-listing">
                {listable.map((n) => <option key={n.id} value={n.id}>{`${refOf(n)} · ${plateLabel(n)} · ${t.emirates[n.emirate]}`}</option>)}
              </select>
            </div>
            <div className="match-layout">
              <div className="match-source"><NumberCard n={lst} /></div>
              <div>
                <p className="count" aria-live="polite" data-testid="match-count" data-count={forLst.length}>
                  {forLst.length === 0 ? t.matching.noneListing : forLst.length === 1 ? t.wanted.count1 : fmt(t.wanted.count, { n: forLst.length })}
                </p>
                {forLst.length > 0 ? (
                  <div className="match-list" data-testid="match-results">
                    {forLst.map(({ w, m }) => (
                      <div key={w.id} className="match-item" data-id={w.id}>
                        <WantedCard w={w} matches={listingsFor(w, NUMBERS).length} compact />
                        <MatchReasons reasons={m.reasons} />
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="empty small-empty">
                    <div className="row"><Link to="/wanted/new" className="btn btn-dark">{t.matching.requestCta}</Link></div>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        <section className="panel how-match">
          <h2>{t.matching.howTitle}</h2>
          <ul className="ticks">{t.matching.how.map((h) => <li key={h}><Icon name="check" />{h}</li>)}</ul>
        </section>
      </div>
    </>
  );
}
