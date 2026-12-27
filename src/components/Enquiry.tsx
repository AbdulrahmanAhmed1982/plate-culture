import { createContext, useCallback, useContext, useMemo, useState, type FormEvent, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useI18n, fmt } from '../i18n';
import type { PlateNumber } from '../data/types';
import { plateLabel, refOf } from '../data/catalog';
import { useAuth } from '../services/auth';
import { uid } from '../services/db';
import { enquiryRef, sendInquiry } from '../services/market';
import { formatPrice } from '../utils/format';
import { isUaeMobile } from '../utils/validation';
import { plateEnquiry, whatsappConfigured, whatsappLink, type EnquiryTopic } from '../utils/whatsapp';
import Modal from './Modal';
import Plate from './Plate';
import Icon from './Icon';

type Mode = 'whatsapp' | 'form';
interface Request { n: PlateNumber; mode: Mode; topics: EnquiryTopic[]; id: string }
interface Ctx { open: (n: PlateNumber, o?: { mode?: Mode; topics?: EnquiryTopic[] }) => void }
const EnquiryContext = createContext<Ctx>({ open: () => {} });
export const useEnquiry = () => useContext(EnquiryContext);

/**
 * One enquiry sheet for the whole site. WhatsApp stays the quick way to ask, but every enquiry is recorded with a
 * reference first, and the same reference is written in the WhatsApp text, so the request can be followed up.
 */
export function EnquiryProvider({ children }: { children: ReactNode }) {
  const { u } = useI18n();
  const [req, setReq] = useState<Request | null>(null);
  const open = useCallback<Ctx['open']>((n, o = {}) =>
    setReq({ n, mode: o.mode ?? 'whatsapp', topics: o.topics ?? (n.price == null ? ['availability', 'price'] : ['availability']), id: uid('q') }), []);
  const close = useCallback(() => setReq(null), []);
  const value = useMemo(() => ({ open }), [open]);
  return (
    <EnquiryContext.Provider value={value}>
      {children}
      <Modal open={!!req} onClose={close} title={req ? fmt(u.enquiry.title, { plate: plateLabel(req.n) }) : ''} testId="inquiry-dialog">
        {req && <Sheet key={req.id} req={req} onClose={close} />}
      </Modal>
    </EnquiryContext.Provider>
  );
}

function Sheet({ req, onClose }: { req: Request; onClose: () => void }) {
  const { t, u, lang } = useI18n();
  const { n } = req;
  const [mode, setMode] = useState<Mode>(req.mode);
  return (
    <div className="enq">
      <div className="enq-plate">
        <Plate code={n.code} number={n.number} emirate={n.emirate} vehicle={n.vehicle} />
        <div><b className="num">{formatPrice(n.price, lang)}</b><span className="small muted">{t.emirates[n.emirate]} · <span className="ltr">{refOf(n)}</span></span></div>
      </div>
      <div className="seg-tabs" role="tablist" aria-label={u.enquiry.ask}>
        <button type="button" role="tab" aria-selected={mode === 'whatsapp'} onClick={() => setMode('whatsapp')} data-testid="enq-tab-wa"><Icon name="whatsapp" />{u.enquiry.tabWa}</button>
        <button type="button" role="tab" aria-selected={mode === 'form'} onClick={() => setMode('form')} data-testid="enq-tab-form"><Icon name="chat" />{u.enquiry.tabForm}</button>
      </div>
      {mode === 'whatsapp' ? <WhatsAppPanel req={req} onClose={onClose} /> : <MessagePanel n={n} onClose={onClose} />}
    </div>
  );
}

const TOPICS: EnquiryTopic[] = ['availability', 'price', 'negotiable', 'transfer'];

function WhatsAppPanel({ req: { n, topics: first, id }, onClose }: { req: Request; onClose: () => void }) {
  const { t, u, lang } = useI18n();
  const { user } = useAuth();
  const [topics, setTopics] = useState(first);
  const [name, setName] = useState(user?.name ?? '');
  const [edited, setEdited] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const ref = enquiryRef(id);
  const auto = plateEnquiry({ lang, plate: plateLabel(n), emirate: n.vehicle === 'bike' ? `${t.emirates[n.emirate]}${lang === 'ar' ? '، ' : ', '}${u.vehicle.oneBike}` : t.emirates[n.emirate], listing: refOf(n), ref, topics, name: name.trim() });
  const text = edited ?? auto;
  // The reference must survive edits, otherwise the chat cannot be matched to the saved enquiry.
  const message = text.includes(ref) ? text : `${text.trim()}\n${ref}`;
  const href = whatsappLink(message);
  const record = () => { sendInquiry(n, user, { name: name.trim(), phone: user?.phone ?? '', message, channel: 'whatsapp' }, id); setSent(true); };
  // A price question makes no sense for a plate that shows its price, and the other way round for negotiation.
  const options = TOPICS.filter((x) => (x === 'price' ? n.price == null : x === 'negotiable' ? n.price != null : true));

  if (sent) return (
    <div className="success compact" role="status" data-testid="enq-sent">
      <div className="tick"><Icon name="whatsapp" /></div>
      <h3>{u.enquiry.openedTitle}</h3>
      <p>{u.enquiry.opened}</p>
      <div className="refbox" data-testid="enq-ref">{ref}</div>
      <div className="modal-actions">
        <a className="btn btn-outline" href={href} target="_blank" rel="noopener noreferrer">{u.enquiry.again}</a>
        <Link to="/enquiries" className="btn btn-dark" onClick={onClose} data-testid="enq-mine">{u.enquiry.mine}</Link>
      </div>
    </div>
  );
  return (
    <div className="modal-form" data-testid="enq-wa">
      <fieldset className="enq-topics">
        <legend className="label">{u.enquiry.ask}</legend>
        <div className="chips">
          {options.map((x) => (
            <button key={x} type="button" className="chip" aria-pressed={topics.includes(x)} onClick={() => { setTopics((s) => (s.includes(x) ? s.filter((y) => y !== x) : TOPICS.filter((y) => y === x || s.includes(y)))); setEdited(null); }} data-topic={x}>{u.enquiry.topics[x]}</button>
          ))}
        </div>
      </fieldset>
      <div className="field">
        <label htmlFor="enq-name"><span>{u.enquiry.name}</span><span className="opt">{t.common.optional}</span></label>
        <input id="enq-name" className="input" autoComplete="name" maxLength={60} value={name} onChange={(e) => { setName(e.target.value); setEdited(null); }} data-testid="enq-name" />
      </div>
      <div className="field">
        <label htmlFor="enq-text"><span>{u.enquiry.message}</span></label>
        <textarea id="enq-text" className="textarea enq-text" rows={7} maxLength={700} value={text} onChange={(e) => setEdited(e.target.value)} aria-describedby="enq-hint" data-testid="enq-text" />
        <p className="hint" id="enq-hint">{u.enquiry.edit}</p>
      </div>
      <a className="btn btn-wa btn-lg btn-block" href={href} target="_blank" rel="noopener noreferrer" onClick={record} data-testid="enq-send"><Icon name="whatsapp" />{u.enquiry.send}</a>
      <p className="small muted enq-note"><Icon name="file" /><span>{fmt(u.enquiry.track, { ref })}{!whatsappConfigured() && <> {t.common.whatsappNotConfigured}</>}</span></p>
    </div>
  );
}

function MessagePanel({ n, onClose }: { n: PlateNumber; onClose: () => void }) {
  const { p, u, t } = useI18n();
  const { user } = useAuth();
  const [f, setF] = useState({ name: user?.name ?? '', phone: user?.phone ?? '', message: '' });
  const [seen, setSeen] = useState<string[]>([]);
  const [done, setDone] = useState('');
  const bad = { name: f.name.trim().length < 2 ? t.contact.errors.name : '', phone: !isUaeMobile(f.phone) ? t.list.errors.mobile : '', message: f.message.trim().length < 3 ? u.auth.required : '' };
  const err = (k: keyof typeof f) => (seen.includes(k) && bad[k]) || '';
  const props = (k: keyof typeof f) => ({
    value: f[k], onChange: (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value }),
    onBlur: () => { if (f[k].trim()) setSeen((s) => [...s, k]); }, 'aria-invalid': err(k) ? true as const : undefined, 'aria-describedby': err(k) ? `iq-${k}-err` : undefined,
  });
  function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (bad.name || bad.phone || bad.message) { setSeen(['name', 'phone', 'message']); return; }
    setDone(enquiryRef(sendInquiry(n, user, { ...f, channel: 'form' }).id));
  }
  const E = ({ k }: { k: keyof typeof f }) => (err(k) ? <p className="error" id={`iq-${k}-err`} role="alert"><Icon name="alert" />{err(k)}</p> : null);
  if (done) return (
    <div className="success compact" role="status" data-testid="inquiry-success">
      <div className="tick"><Icon name="check" /></div><h3>{u.enquiry.formSent}</h3><p>{p.detail.inqSent}</p>
      <div className="refbox">{done}</div>
      <div className="modal-actions"><Link to="/enquiries" className="btn btn-outline" onClick={onClose}>{u.enquiry.mine}</Link><button type="button" className="btn btn-dark" onClick={onClose}>{p.common.close}</button></div>
    </div>
  );
  return (
    <form noValidate onSubmit={onSubmit} className="modal-form" data-testid="inquiry-form">
      <div className="field"><label htmlFor="iq-name">{p.detail.inqName}</label><input id="iq-name" className="input" autoComplete="name" {...props('name')} data-testid="iq-name" />{E({ k: 'name' })}</div>
      <div className="field"><label htmlFor="iq-phone">{p.detail.inqPhone}</label><input id="iq-phone" className="input ltr-input" type="tel" autoComplete="tel" placeholder="05X XXX XXXX" {...props('phone')} data-testid="iq-phone" />{E({ k: 'phone' })}</div>
      <div className="field"><label htmlFor="iq-msg">{p.detail.inqMsg}</label><textarea id="iq-msg" className="textarea" maxLength={800} {...props('message')} data-testid="iq-msg" />{E({ k: 'message' })}</div>
      <div className="modal-actions">
        <button type="button" className="btn btn-outline" onClick={onClose}>{p.common.cancel}</button>
        <button type="submit" className="btn btn-dark" data-testid="iq-submit">{p.detail.inqSend}</button>
      </div>
    </form>
  );
}
