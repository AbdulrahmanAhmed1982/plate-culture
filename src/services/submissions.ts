import { SUBMISSIONS } from '../config/site';

/**
 * Submission service. The UI only calls `submit()` and `list()`; swap the adapter
 * (localStorage → API / email service / CRM webhook) without touching any component.
 */
export type SubmissionKind = 'listing' | 'contact' | 'wanted' | 'offer' | 'report';

const PREFIX: Record<SubmissionKind, string> = { listing: 'LST', contact: 'MSG', wanted: 'REQ', offer: 'OFR', report: 'RPT' };

export interface StoredSubmission<T = Record<string, unknown>> {
  id: string;
  kind: SubmissionKind;
  createdAt: string;
  lang: string;
  data: T;
  delivery: 'local-only' | 'sent';
}

export interface SubmitResult { ok: boolean; id: string; delivery: StoredSubmission['delivery']; error?: string }

const KEY = 'pc.submissions.v1';

function readAll(): StoredSubmission[] {
  try { return JSON.parse(localStorage.getItem(KEY) || '[]'); } catch { return []; }
}
function writeAll(items: StoredSubmission[]) { localStorage.setItem(KEY, JSON.stringify(items)); }

const newId = (kind: SubmissionKind) =>
  `${PREFIX[kind]}-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;

export async function submit<T extends Record<string, unknown>>(kind: SubmissionKind, data: T, lang: string, attachments: string[] = []): Promise<SubmitResult> {
  const item: StoredSubmission<T> = {
    id: newId(kind), kind, createdAt: new Date().toISOString(), lang, data, delivery: 'local-only',
  };

  if (SUBMISSIONS.mode === 'endpoint' && SUBMISSIONS.endpoint) {
    try {
      const res = await fetch(SUBMISSIONS.endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        // Photos travel with the request but are never written to localStorage, which is far too small for them.
        body: JSON.stringify(attachments.length ? { ...item, attachments } : item),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      item.delivery = 'sent';
    } catch (e) {
      return { ok: false, id: item.id, delivery: 'local-only', error: (e as Error).message };
    }
  }

  // Always keep a local copy in the test environment so submissions can be reviewed.
  try {
    const all = readAll();
    all.unshift(item);
    writeAll(all.slice(0, 500));
  } catch (e) {
    if (item.delivery !== 'sent') return { ok: false, id: item.id, delivery: 'local-only', error: (e as Error).message };
  }
  return { ok: true, id: item.id, delivery: item.delivery };
}

export function list(kind?: SubmissionKind): StoredSubmission[] {
  const all = readAll();
  return kind ? all.filter((s) => s.kind === kind) : all;
}

export function clearAll() { localStorage.removeItem(KEY); }

export function toCsv(items: StoredSubmission[]): string {
  const keys = Array.from(new Set(items.flatMap((i) => Object.keys(i.data))));
  const head = ['id', 'kind', 'createdAt', 'lang', 'delivery', ...keys];
  const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const rows = items.map((i) => [i.id, i.kind, i.createdAt, i.lang, i.delivery, ...keys.map((k) => (i.data as Record<string, unknown>)[k])].map(esc).join(','));
  return [head.join(','), ...rows].join('\n');
}
