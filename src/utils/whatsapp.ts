import { SITE } from '../config/site';

export const enquiryMessage = (plate: string) =>
  `Hello, I am interested in plate number ${plate} listed on Plate Culture. Please share more details about its availability and asking price.`;

export type EnquiryTopic = 'availability' | 'price' | 'negotiable' | 'transfer';

/** WhatsApp text for one plate, in the visitor's language, with the questions they picked and both references. */
export function plateEnquiry(o: { lang: 'ar' | 'en'; plate: string; emirate: string; listing: string; ref: string; topics: EnquiryTopic[]; name?: string }): string {
  const Q: Record<EnquiryTopic, [string, string]> = {
    availability: ['هل اللوحة ما زالت متاحة؟', 'Is it still available?'],
    price: ['كم السعر المطلوب؟', 'What is the asking price?'],
    negotiable: ['هل السعر قابل للتفاوض؟', 'Is the price negotiable?'],
    transfer: ['ما خطوات نقل الملكية؟', 'What are the steps to transfer it?'],
  };
  const i = o.lang === 'ar' ? 0 : 1;
  const lines = o.lang === 'ar'
    ? [`السلام عليكم${o.name ? `، معك ${o.name}` : ''}.`, `مهتم باللوحة ${o.plate} (${o.emirate}) المعروضة على PLATE CULTURE.`]
    : [`Hello${o.name ? `, this is ${o.name}` : ''}.`, `I am interested in plate ${o.plate} (${o.emirate}) listed on PLATE CULTURE.`];
  return [...lines, ...o.topics.map((x) => `• ${Q[x][i]}`), '', `${o.lang === 'ar' ? 'المرجع' : 'Ref'}: ${o.listing} · ${o.ref}`].join('\n');
}

export const generalMessage = () =>
  'Hello, I would like to know more about Plate Culture.';

/** Builds a wa.me link. Without a configured number WhatsApp lets the user pick a chat. */
export function whatsappLink(text: string): string {
  const digits = SITE.whatsappNumber.replace(/\D/g, '');
  const base = digits ? `https://wa.me/${digits}` : 'https://wa.me/';
  return `${base}?text=${encodeURIComponent(text)}`;
}

export const whatsappConfigured = () => SITE.whatsappNumber.replace(/\D/g, '').length >= 8;

/** Share link that lets the visitor pick ANY chat (never the project number). */
export const whatsappShareLink = (text: string) => `https://wa.me/?text=${encodeURIComponent(text)}`;

