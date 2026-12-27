import { Fragment, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { useI18n, fmt } from '../i18n';
import { useAuth } from '../services/auth';
import { useDB, type Auction, type AuctionType, type User } from '../services/db';
import {
  adjustPoints, auctionablePlates, bidderNo, bidsOf, cancelAuction, closeNow, entriesOf, extendAuction, finishSale, formatUae, fromUaeInput, invite, phaseOf, pointsOf,
  resetSamples, revokeInvite, saveAuction, termsLocked, toUaeInput, topBid, visibleBids, type AuctionInput, type FormError,
} from '../services/auctions';
import { bidderName, plateText, TypeTag, useFlash, useNow } from '../components/AuctionBits';
import { plateLabel } from '../data/catalog';
import { SITE } from '../config/site';
import { absoluteUrl } from '../hooks/useSeo';
import { copyText } from '../utils/clipboard';
import { formatPrice } from '../utils/format';
import { toLatinDigits } from '../utils/patterns';
import FormField, { aria, CheckField, SegField } from '../components/FormField';
import Modal from '../components/Modal';
import Icon from '../components/Icon';

type Dialog = { kind: 'form'; x?: Auction; relist?: boolean } | { kind: 'invites' | 'bidders'; id: string };

export default function AuctionsAdmin() {
  const { a, t, lang } = useI18n();
  const A = a.admin;
  const { user } = useAuth();
  const now = useNow();
  const d = useDB((s) => s);
  const [dlg, setDlg] = useState<Dialog | null>(null);
  if (!user) return null;
  const order = { live: 0, upcoming: 1, draft: 2, ended: 3, cancelled: 4 };
  const rows = d.auctions.map((x) => ({ x, p: phaseOf(x, now) })).sort((m, n) => Number(n.x.outcome === 'pending') - Number(m.x.outcome === 'pending') || order[m.p] - order[n.p] || m.x.endAt.localeCompare(n.x.endAt));
  const count = (p: string) => rows.filter((r) => r.p === p).length;
  const kpi: [string, string | number][] = [[A.kpi.live, count('live')], [A.kpi.upcoming, count('upcoming')], [A.kpi.pending, rows.filter((r) => r.x.outcome === 'pending').length], [A.kpi.deposits, formatPrice(d.auctionEntries.filter((e) => e.status === 'held').reduce((s, e) => s + e.deposit, 0), lang)]];
  const shown = dlg && dlg.kind !== 'form' ? d.auctions.find((x) => x.id === dlg.id) : undefined;
  return (
    <>
      <p className="muted">{A.lead} {a.time.uae}</p>
      <dl className="au-kpis">{kpi.map(([k, v]) => <div key={k}><dt>{k}</dt><dd className="num">{v}</dd></div>)}</dl>
      <div className="admin-tools">
        <button type="button" className="btn btn-gold btn-sm" onClick={() => setDlg({ kind: 'form' })} data-testid="new-auction"><Icon name="plus" />{A.create}</button>
        {SITE.demoMode && <button type="button" className="btn btn-outline btn-sm" onClick={() => window.confirm(A.resetAsk) && resetSamples(user)} data-testid="reset-samples">{A.reset}</button>}
      </div>
      <div className="table-wrap"><table className="data-table" data-testid="admin-auctions">
        <thead><tr><th>{A.plate}</th><th>{A.dates}</th><th>{A.bids}</th><th>{A.result}</th><th>{A.type}</th></tr></thead>
        <tbody>{rows.map(({ x, p }) => {
          const seen = visibleBids(d, x, user, now);
          const n = bidsOf(d, x.id).length;
          const top = topBid(seen);
          const sealedNow = x.type === 'sealed' && p === 'live';
          const st = p === 'ended' && x.outcome ? (x.outcome === 'pending' ? A.kpi.pending : x.outcome === 'completed' ? a.result.completed : x.outcome === 'defaulted' ? a.result.defaulted : a.result.unsold) : a.phases[p];
          return (
            <Fragment key={x.id}>
              <tr data-id={x.id} data-phase={p} className="au-row">
                <td><Link to={`/auctions/${x.id}`} className="ltr strong">{plateText(x)}</Link><div className="small muted">{t.emirates[x.plate.emirate]}</div></td>
                <td className="small">{formatUae(x.startAt, lang)}<br />{formatUae(x.endAt, lang)}</td>
                <td>{sealedNow ? <>{n} · <span className="small muted">{A.hidden}</span></> : <><b className="num">{top ? formatPrice(top.amount, lang) : '—'}</b><div className="small muted">{fmt(a.card.bids, { n })}</div></>}</td>
                <td><span className={`pill-st${p === 'live' || x.outcome === 'completed' ? ' st-available' : x.outcome === 'pending' ? ' st-under-negotiation' : p === 'cancelled' || x.outcome === 'defaulted' ? ' st-rejected' : ' st-pending'}`} data-testid="au-status">{st}</span></td>
                <td><TypeTag type={x.type} /></td>
              </tr>
              <tr className="au-actions"><td colSpan={5}><div className="row-actions">
                {x.outcome === 'pending' && <><button type="button" className="btn btn-dark btn-sm" onClick={() => finishSale(user, x.id, 'completed')} data-testid="sale-done">{A.completed}</button><button type="button" className="btn-link danger" onClick={() => window.confirm(A.defaultedAsk) && finishSale(user, x.id, 'defaulted')} data-testid="sale-default">{A.defaulted}</button></>}
                {(p === 'draft' || p === 'upcoming' || p === 'live') && <button type="button" className="btn-link" onClick={() => setDlg({ kind: 'form', x })} data-testid="au-edit">{A.edit}</button>}
                {x.type === 'invite' && (p === 'draft' || p === 'upcoming' || p === 'live') && <button type="button" className="btn-link" onClick={() => setDlg({ kind: 'invites', id: x.id })} data-testid="au-invites">{A.invites} ({x.invites.length})</button>}
                {p !== 'draft' && <button type="button" className="btn-link" onClick={() => setDlg({ kind: 'bidders', id: x.id })} data-testid="au-bidders">{A.bidders} ({entriesOf(d, x.id).length})</button>}
                {p === 'live' && <><button type="button" className="btn-link" onClick={() => extendAuction(user, x.id, 24)} data-testid="au-extend">{A.extend}</button><button type="button" className="btn-link" onClick={() => window.confirm(A.closeAsk) && closeNow(user, x.id)} data-testid="au-close">{A.close}</button></>}
                {(p === 'draft' || p === 'upcoming' || p === 'live') && <button type="button" className="btn-link danger" onClick={() => { const r = window.prompt(A.cancelAsk); if (r !== null) cancelAuction(user, x.id, r); }} data-testid="au-cancel">{A.cancel}</button>}
                {(p === 'cancelled' || x.outcome === 'unsold' || x.outcome === 'defaulted') && <button type="button" className="btn-link" onClick={() => setDlg({ kind: 'form', x, relist: true })}>{A.relist}</button>}
              </div></td></tr>
            </Fragment>
          );
        })}</tbody>
      </table></div>
      <Modal open={!!dlg && (dlg.kind === 'form' || !!shown)} onClose={() => setDlg(null)} testId="auction-dialog"
        title={!dlg ? '' : dlg.kind === 'form' ? (dlg.x && !dlg.relist ? A.form.edit : A.form.new) : `${dlg.kind === 'invites' ? A.invites : A.bidders}${shown ? ` · ${plateText(shown)}` : ''}`}>
        {dlg?.kind === 'form' && <AuctionForm user={user} x={dlg.x} relist={dlg.relist} onDone={() => setDlg(null)} />}
        {dlg?.kind === 'invites' && shown && <Invites user={user} x={shown} />}
        {dlg?.kind === 'bidders' && shown && <Bidders user={user} x={shown} />}
      </Modal>
    </>
  );
}

const num = (s: string) => toLatinDigits(s).replace(/\D/g, '').slice(0, 9);

function AuctionForm({ user, x, relist, onDone }: { user: User; x?: Auction; relist?: boolean; onDone: () => void }) {
  const { a, t } = useI18n();
  const F = a.admin.form;
  const d = useDB((s) => s);
  const editing = x && !relist ? x : undefined;
  const locked = !!editing && termsLocked(d, editing.id);
  const [f, setF] = useState(() => {
    const hour = Math.ceil(Date.now() / 36e5) * 36e5;
    return {
      plateId: x?.plateId ?? '', type: (x?.type ?? 'open') as AuctionType, start: x ? String(x.startPrice) : '', inc: String(x?.increment ?? 500), reserve: x?.reserve ? String(x.reserve) : '', deposit: String(x?.depositPct ?? 20),
      opens: toUaeInput(editing?.startAt ?? new Date(hour).toISOString()), closes: toUaeInput(editing?.endAt ?? new Date(hour + 3 * 864e5).toISOString()),
      late: String(x?.extendMin ?? 2), gold: x?.goldAccess ?? false, notes: x?.notes ?? '', owner: !!editing,
    };
  });
  const [bad, setBad] = useState<FormError[]>([]);
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => { setF((s) => ({ ...s, [k]: v })); setBad([]); };
  const err = (k: FormError) => (bad.includes(k) ? a.admin.formErrors[k] : undefined);
  const plates = auctionablePlates(d, editing?.plateId);
  const save = (published: boolean) => {
    const input: AuctionInput = {
      plateId: f.plateId, type: f.type, startPrice: Number(f.start), increment: Number(f.inc), reserve: f.reserve ? Number(f.reserve) : null, depositPct: Number(f.deposit),
      startAt: fromUaeInput(f.opens), endAt: fromUaeInput(f.closes), extendMin: Number(f.late), goldAccess: f.gold, notes: f.notes, ownerAgreed: f.owner, published,
    };
    const r = saveAuction(user, input, editing?.id);
    setBad(r.errors);
    if (!r.errors.length) onDone();
  };
  const money = (k: 'start' | 'inc' | 'reserve' | 'deposit', id: FormError, label: string, hint?: string) => (
    <FormField id={`af-${k}`} label={label} error={err(id)} hint={hint}><input {...aria(`af-${k}`, err(id), hint)} className="input ltr-input num" inputMode="numeric" disabled={locked} value={f[k]} onChange={(e) => set(k, num(e.target.value))} data-testid={`af-${k}`} /></FormField>
  );
  return (
    <form className="modal-form" onSubmit={(e: FormEvent) => { e.preventDefault(); save(true); }} noValidate data-testid="auction-form">
      {locked && <p className="notice neutral"><Icon name="lock" /><span>{F.locked}</span></p>}
      <FormField id="af-plate" label={F.plate} error={err('plate')}>
        <select {...aria('af-plate', err('plate'))} className="select" disabled={locked} value={f.plateId} onChange={(e) => set('plateId', e.target.value)} data-testid="af-plate">
          <option value="">{F.pick}</option>{plates.map((n) => <option key={n.id} value={n.id}>{plateLabel(n)} · {t.emirates[n.emirate]}</option>)}
        </select>
      </FormField>
      {locked ? <TypeTag type={f.type} /> : <SegField name="af-type" label={F.type} value={f.type} options={[['open', a.types.open], ['sealed', a.types.sealed], ['invite', a.types.invite]]} onChange={(v) => set('type', v)} />}
      <div className="au-form2">
        {money('start', 'startPrice', F.start)}
        {f.type !== 'sealed' && money('inc', 'increment', F.inc)}
        {money('reserve', 'reserve', F.reserve, F.reserveHint)}
        {money('deposit', 'deposit', F.deposit)}
        <FormField id="af-opens" label={F.opens} error={err('startAt')}><input {...aria('af-opens', err('startAt'))} type="datetime-local" className="input" disabled={locked} value={f.opens} onChange={(e) => set('opens', e.target.value)} data-testid="af-opens" /></FormField>
        <FormField id="af-closes" label={F.closes} error={err('endAt')}><input {...aria('af-closes', err('endAt'))} type="datetime-local" className="input" value={f.closes} onChange={(e) => set('closes', e.target.value)} data-testid="af-closes" /></FormField>
        {f.type !== 'sealed' && <FormField id="af-late" label={F.late}><select id="af-late" className="select" disabled={locked} value={f.late} onChange={(e) => set('late', e.target.value)}><option value="0">{F.lateOff}</option>{[2, 5, 10].map((n) => <option key={n} value={n}>{fmt(F.lateMin, { n })}</option>)}</select></FormField>}
      </div>
      {f.type === 'invite' && !locked && <CheckField id="af-gold" checked={f.gold} onChange={(v) => set('gold', v)}>{F.gold}</CheckField>}
      <FormField id="af-notes" label={F.notes}><textarea id="af-notes" className="textarea" rows={2} maxLength={600} value={f.notes} onChange={(e) => set('notes', e.target.value)} /></FormField>
      {!editing && <CheckField id="af-owner" checked={f.owner} onChange={(v) => set('owner', v)} error={err('owner')} testId="af-owner">{F.owner}</CheckField>}
      {bad.includes('locked') && <p className="error">{a.admin.formErrors.locked}</p>}
      <div className="modal-actions">
        {!editing?.published && <button type="button" className="btn btn-outline" onClick={() => save(false)} data-testid="af-draft">{F.draft}</button>}
        <button type="submit" className="btn btn-gold" data-testid="af-publish">{editing?.published ? F.save : F.publish}</button>
      </div>
    </form>
  );
}

function Invites({ user, x }: { user: User; x: Auction }) {
  const { a } = useI18n();
  const I = a.admin.invite;
  const [who, setWho] = useState('');
  const [copied, flash] = useFlash();
  const members = x.invites.filter((i) => i.code);
  return (
    <>
      <p className="small muted">{I.hint}</p>
      <form className="au-inline" onSubmit={(e) => { e.preventDefault(); if (invite(user, x.id, who)) setWho(''); }}>
        <input className="input" aria-label={I.who} placeholder={I.who} value={who} onChange={(e) => setWho(e.target.value)} data-testid="invite-who" />
        <button type="submit" className="btn btn-dark" data-testid="invite-add">{I.add}</button>
      </form>
      {!members.length ? <p className="muted">{I.none}</p> : <ul className="row-list" data-testid="invite-list">{members.map((i) => (
        <li key={i.code}><div><b>{i.reusable ? I.shared : i.label}</b><div className="small"><span className="ltr" data-testid="invite-value">{i.code}</span>{!i.reusable && <> · {i.userId ? I.used : I.unused}</>}</div></div>
          <div className="row-actions">
            <button type="button" className="btn-link" onClick={async () => { if (await copyText(absoluteUrl(`/auctions/${x.id}?invite=${i.code}`))) flash(i.code); }}>{copied === i.code ? I.copied : I.copy}</button>
            <button type="button" className="btn-link danger" onClick={() => revokeInvite(user, x.id, i.code)}>{I.revoke}</button>
          </div></li>
      ))}</ul>}
    </>
  );
}

function Bidders({ user, x }: { user: User; x: Auction }) {
  const { a, lang } = useI18n();
  const A = a.admin;
  const d = useDB((s) => s);
  const seen = visibleBids(d, x, user);
  const secret = x.type === 'sealed' && phaseOf(x) !== 'ended';
  const ids = [...new Set([...entriesOf(d, x.id).map((e) => e.userId), ...bidsOf(d, x.id).map((b) => b.userId)])];
  if (!ids.length) return <p className="muted">{a.detail.noBids}</p>;
  return (
    <>
      {secret && <p className="notice neutral"><Icon name="lock" /><span>{A.sealedNote}</span></p>}
      <ul className="row-list" data-testid="bidder-list">{ids.map((id) => {
        const u = d.users.find((y) => y.id === id);
        const e = entriesOf(d, x.id).find((y) => y.userId === id);
        const best = topBid(seen.filter((b) => b.userId === id));
        return (
          <li key={id}>
            <div><b>{u?.name ?? bidderName(a, id, bidderNo(d, x.id, id))}</b>{x.winnerId === id && <em className="pill-st st-available">{a.result.winner}</em>}
              {u && <div className="small ltr muted">{u.email} {u.phone}</div>}
              {e && <div className="small">{a.mine.deposit}: <span className="num">{formatPrice(e.deposit, lang)}</span> · {a.mine.depositStatus[e.status]}</div>}
              {u && <div className="small">{A.points}: {pointsOf(d, id)} <button type="button" className="btn-link" onClick={() => adjustPoints(user, id, Number(toLatinDigits(window.prompt(A.adjustAsk) ?? '')))}>{A.adjust}</button></div>}
            </div>
            <b className="num">{secret ? (bidsOf(d, x.id).some((b) => b.userId === id) ? A.hidden : '—') : best ? formatPrice(best.amount, lang) : '—'}</b>
          </li>
        );
      })}</ul>
    </>
  );
}
