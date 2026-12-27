import type { EmirateId, VehicleType } from '../data/types';
import type { PlateStyle } from '../components/Plate';
import { PLATE_TEMPLATES } from '../data/plateTemplates';
import en from '../i18n/en';
import ar from '../i18n/ar';

/**
 * Canvas rendering for downloadable images (Plate Studio + share cards).
 * Everything is drawn locally in the browser — no external service, no upload.
 */

const PALETTE: Record<PlateStyle, { bg: [string, string]; border: string; ink: string; sub: string; divider: string }> = {
  classic: { bg: ['#ffffff', '#f1f2f4'], border: '#101827', ink: '#101827', sub: '#3c4855', divider: 'rgba(16,24,39,.22)' },
  midnight: { bg: ['#1d2b39', '#101827'], border: '#C8A66A', ink: '#D7B77B', sub: 'rgba(215,183,123,.75)', divider: 'rgba(215,183,123,.35)' },
  champagne: { bg: ['#efdcb4', '#d2b27a'], border: '#101827', ink: '#101827', sub: '#3a3020', divider: 'rgba(16,24,39,.25)' },
};

/** Abu Dhabi's code block, toned for each finish. */
const BLOCK: Record<PlateStyle, { bg: string; ink: string }> = {
  classic: { bg: '#b3262e', ink: '#ffffff' },
  midnight: { bg: '#C8A66A', ink: '#101827' },
  champagne: { bg: '#101827', ink: '#D7B77B' },
};

const EN_FONT = "'Manrope', Arial, sans-serif";
const AR_FONT = "'IBM Plex Sans Arabic', Tahoma, Arial, sans-serif";

export async function ensureFonts() {
  if (!('fonts' in document)) return;
  try {
    await Promise.all([
      document.fonts.load(`800 100px ${EN_FONT}`, '0123456789ABC'),
      document.fonts.load(`700 40px ${EN_FONT}`, 'DUBAI'),
      document.fonts.load(`600 40px ${AR_FONT}`, 'دبي'),
    ]);
  } catch { /* fall back to system fonts */ }
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** Fit text into a width by shrinking the font size. */
function fitFont(ctx: CanvasRenderingContext2D, text: string, weight: number, family: string, size: number, maxW: number) {
  let s = size;
  ctx.font = `${weight} ${s}px ${family}`;
  while (ctx.measureText(text).width > maxW && s > 8) { s -= 2; ctx.font = `${weight} ${s}px ${family}`; }
  return s;
}

export interface PlateSpec { code: string; number: string; emirate: EmirateId; style?: PlateStyle; vehicle?: VehicleType }

/** Motorcycle plate: code and emirate above, digits below. Centred in the room a car plate of width `room` takes. */
function drawBikePlate(ctx: CanvasRenderingContext2D, x0: number, y0: number, room: number, p: PlateSpec) {
  const h = room / 3.1, w = h * 1.5, x = x0 + (room - w) / 2, y = y0 + (room / 4.4 - h) / 2, r = w * 0.045;
  const c = PALETTE[p.style ?? 'classic'];
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,.35)'; ctx.shadowBlur = w * 0.08; ctx.shadowOffsetY = w * 0.03;
  const g = ctx.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, c.bg[0]); g.addColorStop(1, c.bg[1]);
  roundRect(ctx, x, y, w, h, r); ctx.fillStyle = g; ctx.fill();
  ctx.restore();
  ctx.save();
  roundRect(ctx, x, y, w, h, r); ctx.lineWidth = w * 0.012; ctx.strokeStyle = c.border; ctx.stroke();
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = c.ink; ctx.direction = 'ltr';
  if (p.code) { fitFont(ctx, p.code, 800, EN_FONT, w * 0.2, w * 0.3); ctx.fillText(p.code, x + w * 0.24, y + h * 0.26); }
  const nx = p.code ? x + w * 0.68 : x + w / 2;
  ctx.direction = 'rtl'; fitFont(ctx, ar.emirates[p.emirate], 600, AR_FONT, w * 0.11, w * 0.5); ctx.fillText(ar.emirates[p.emirate], nx, y + h * 0.2);
  ctx.fillStyle = c.sub; ctx.direction = 'ltr'; const em = en.emirates[p.emirate].toUpperCase(); fitFont(ctx, em, 700, EN_FONT, w * 0.055, w * 0.5); ctx.fillText(em, nx, y + h * 0.355);
  ctx.fillStyle = c.ink; fitFont(ctx, p.number, 800, EN_FONT, w * 0.34, w * 0.88); ctx.fillText(p.number, x + w / 2, y + h * 0.7);
  ctx.restore();
}

/** Draw the brand plate (same proportions as the on-screen <Plate/>). */
export function drawPlate(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, p: PlateSpec) {
  if (p.vehicle === 'bike') { drawBikePlate(ctx, x, y, w, p); return; }
  const h = w / 4.4;
  const c = PALETTE[p.style ?? 'classic'];
  const r = w * 0.025;
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,.35)'; ctx.shadowBlur = w * 0.04; ctx.shadowOffsetY = w * 0.015;
  const g = ctx.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, c.bg[0]); g.addColorStop(1, c.bg[1]);
  roundRect(ctx, x, y, w, h, r); ctx.fillStyle = g; ctx.fill();
  ctx.restore();
  ctx.save();
  roundRect(ctx, x, y, w, h, r); ctx.lineWidth = w * 0.006; ctx.strokeStyle = c.border; ctx.stroke();
  roundRect(ctx, x + w * 0.012, y + w * 0.012, w - w * 0.024, h - w * 0.024, r * 0.7); ctx.lineWidth = w * 0.0015; ctx.strokeStyle = c.divider; ctx.stroke();

  const tpl = PLATE_TEMPLATES[p.emirate];
  const style = p.style ?? 'classic';
  const railW = (w * tpl.cols.rail) / 100, codeW = (w * tpl.cols.code) / 100, nameW = (w * tpl.cols.name) / 100;
  const line = (lx: number) => { ctx.beginPath(); ctx.moveTo(lx, y + h * 0.14); ctx.lineTo(lx, y + h * 0.86); ctx.lineWidth = w * 0.0035; ctx.strokeStyle = c.divider; ctx.stroke(); };
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = c.ink;

  if (tpl.rail) {
    ctx.save(); ctx.translate(x + w * 0.012 + railW / 2, y + h / 2); ctx.rotate(-Math.PI / 2); ctx.direction = 'ltr';
    fitFont(ctx, 'UAE', 800, EN_FONT, w * 0.03, h * 0.7); ctx.fillText('UAE', 0, 0); ctx.restore();
    line(x + w * 0.012 + railW);
  }
  // Code
  const codeX = x + railW;
  if (tpl.block) {
    roundRect(ctx, codeX + w * 0.018, y + w * 0.018, codeW - w * 0.018, h - w * 0.036, r * 0.6);
    ctx.fillStyle = BLOCK[style].bg; ctx.fill();
  }
  ctx.fillStyle = tpl.block ? BLOCK[style].ink : c.ink;
  ctx.direction = 'ltr';
  fitFont(ctx, p.code || '·', 800, EN_FONT, w * (p.code.length > 1 ? 0.085 : 0.105), codeW * 0.8);
  ctx.fillText(p.code || '·', codeX + codeW / 2 + (tpl.block ? w * 0.009 : 0), y + h * 0.53);

  // Emirate name
  const names = (cx: number, ay: number, ey: number, maxW: number, size: number) => {
    ctx.fillStyle = c.ink; ctx.direction = 'rtl';
    fitFont(ctx, ar.emirates[p.emirate], 600, AR_FONT, w * size, maxW);
    ctx.fillText(ar.emirates[p.emirate], cx, ay);
    ctx.fillStyle = c.sub; ctx.direction = 'ltr';
    fitFont(ctx, en.emirates[p.emirate].toUpperCase(), 700, EN_FONT, w * size * 0.62, maxW);
    ctx.fillText(en.emirates[p.emirate].toUpperCase(), cx, ey);
  };
  let dx = codeX + codeW, dw = x + w - dx, dy = 0.53;
  if (tpl.name === 'mid') { names(dx + nameW / 2, y + h * 0.42, y + h * 0.66, nameW * 0.92, 0.042); dx += nameW; dw -= nameW; }
  else line(dx);
  if (tpl.name === 'end') { dw -= nameW; names(dx + dw + nameW / 2, y + h * 0.42, y + h * 0.66, nameW * 0.88, 0.042); line(dx + dw); }
  if (tpl.name === 'top') {
    ctx.fillStyle = c.ink; ctx.direction = 'rtl'; fitFont(ctx, ar.emirates[p.emirate], 600, AR_FONT, w * 0.032, dw * 0.4);
    ctx.fillText(ar.emirates[p.emirate], dx + dw * 0.7, y + h * 0.17);
    ctx.fillStyle = c.sub; ctx.direction = 'ltr'; fitFont(ctx, en.emirates[p.emirate].toUpperCase(), 700, EN_FONT, w * 0.022, dw * 0.45);
    ctx.fillText(en.emirates[p.emirate].toUpperCase(), dx + dw * 0.32, y + h * 0.17);
    dy = 0.61;
  }
  // Digits
  ctx.fillStyle = c.ink; ctx.direction = 'ltr';
  fitFont(ctx, p.number, 800, EN_FONT, w * (tpl.name === 'top' ? 0.155 : p.number.length >= 5 ? 0.165 : 0.18), dw * 0.9);
  ctx.fillText(p.number, dx + dw / 2, y + h * dy);
  ctx.restore();
}

function background(ctx: CanvasRenderingContext2D, W: number, H: number) {
  const g = ctx.createRadialGradient(W / 2, H * 0.35, 0, W / 2, H * 0.35, Math.max(W, H) * 0.8);
  g.addColorStop(0, '#22313f'); g.addColorStop(0.6, '#101827'); g.addColorStop(1, '#0b121a');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = 'rgba(200,166,106,.35)'; ctx.lineWidth = 2;
  ctx.strokeRect(28, 28, W - 56, H - 56);
}

function wordmark(ctx: CanvasRenderingContext2D, W: number, y: number, size: number) {
  ctx.save();
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.direction = 'ltr';
  ctx.fillStyle = '#D7B77B';
  ctx.font = `800 ${size}px ${EN_FONT}`;
  ctx.letterSpacing = `${size * 0.22}px`;
  ctx.fillText('PLATE CULTURE', W / 2, y);
  ctx.restore();
}

function text(ctx: CanvasRenderingContext2D, s: string, x: number, y: number, size: number, opts: { weight?: number; color?: string; rtl?: boolean; maxW?: number } = {}) {
  ctx.save();
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.direction = opts.rtl ? 'rtl' : 'ltr';
  ctx.fillStyle = opts.color ?? '#ffffff';
  const fam = opts.rtl ? AR_FONT : EN_FONT;
  if (opts.maxW) fitFont(ctx, s, opts.weight ?? 600, fam, size, opts.maxW);
  else ctx.font = `${opts.weight ?? 600} ${size}px ${fam}`;
  ctx.fillText(s, x, y);
  ctx.restore();
}

export interface CardSpec extends PlateSpec {
  lang: 'en' | 'ar';
  priceText?: string;
  statusText?: string;
  footer: string;     // e.g. url or disclaimer
  badge?: string;     // e.g. "DEMO LISTING"
  note?: string;      // small disclaimer line
}

/** 1080×1350 portrait card (good for WhatsApp / stories). */
export async function renderShareCard(spec: CardSpec): Promise<HTMLCanvasElement> {
  await ensureFonts();
  const W = 1080, H = 1350;
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const ctx = cv.getContext('2d')!;
  background(ctx, W, H);
  wordmark(ctx, W, 140, 40);
  text(ctx, 'YOUR NUMBER. YOUR IDENTITY.', W / 2, 200, 22, { weight: 700, color: 'rgba(215,183,123,.7)' });
  if (spec.badge) {
    ctx.save(); ctx.font = `800 24px ${spec.lang === 'ar' ? AR_FONT : EN_FONT}`;
    const bw = ctx.measureText(spec.badge).width + 60;
    roundRect(ctx, W / 2 - bw / 2, 270, bw, 52, 26); ctx.fillStyle = 'rgba(200,166,106,.16)'; ctx.fill();
    ctx.restore();
    text(ctx, spec.badge, W / 2, 297, 24, { weight: 800, color: '#D7B77B', rtl: spec.lang === 'ar' });
  }
  drawPlate(ctx, 90, 420, W - 180, spec);
  const rtl = spec.lang === 'ar';
  const em = rtl ? ar.emirates[spec.emirate] : en.emirates[spec.emirate];
  text(ctx, `${em} · ${(spec.code + ' ' + spec.number).trim()}`, W / 2, 760, 44, { weight: 700, rtl, maxW: W - 200 });
  if (spec.priceText) text(ctx, spec.priceText, W / 2, 860, 72, { weight: 800, color: '#D7B77B', rtl, maxW: W - 200 });
  if (spec.statusText) text(ctx, spec.statusText, W / 2, 950, 34, { weight: 600, color: 'rgba(255,255,255,.78)', rtl });
  if (spec.note) text(ctx, spec.note, W / 2, 1150, 26, { weight: 500, color: 'rgba(255,255,255,.6)', rtl, maxW: W - 160 });
  text(ctx, spec.footer, W / 2, 1230, 26, { weight: 600, color: 'rgba(215,183,123,.85)', maxW: W - 160 });
  return cv;
}

/** 1600×900 landscape image for Plate Studio. */
export async function renderStudioImage(spec: PlateSpec & { note: string; rtl: boolean }): Promise<HTMLCanvasElement> {
  await ensureFonts();
  const W = 1600, H = 900;
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const ctx = cv.getContext('2d')!;
  background(ctx, W, H);
  wordmark(ctx, W, 120, 36);
  drawPlate(ctx, 200, 270, W - 400, spec);
  text(ctx, spec.note, W / 2, 760, 28, { weight: 500, color: 'rgba(255,255,255,.65)', rtl: spec.rtl, maxW: W - 200 });
  return cv;
}

export function canvasToBlob(cv: HTMLCanvasElement): Promise<Blob> {
  return new Promise((res, rej) => cv.toBlob((b) => (b ? res(b) : rej(new Error('toBlob failed'))), 'image/png'));
}

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = filename; a.rel = 'noopener';
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}
