import type { Lang } from '../i18n';

/**
 * Photographs used on the site. All are free under the Unsplash License, optimised and stored in the
 * project (src/assets/photos) so nothing loads from a third party. Credits: docs/PHOTO-CREDITS.md.
 * If a file ever fails to load, <Photo/> removes itself and the drawn background underneath shows instead.
 */
export type PhotoName =
  | 'hero' | 'porsche' | 'bentley' | 'showroom' | 'cabin' | 'dawn' | 'gclass' | 'rain' | 'silhouette' | 'phantom' | 'bike'
  | 'wanted' | 'match' | 'wheel' | 'tail';

const files = import.meta.glob('../assets/photos/*.webp', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
const url = (name: string, w: number) => files[`../assets/photos/${name}-${w}.webp`];

interface PhotoMeta { widths: [number, ...number[]]; ratio: number; alt: Record<Lang, string> }

export const PHOTOS: Record<PhotoName, PhotoMeta> = {
  hero: { widths: [1920, 1200], ratio: 2880 / 1921, alt: { ar: 'سيارة رياضية بيضاء أمام أبراج مرسى دبي وقت الغروب', en: 'White sports car in front of the Dubai Marina towers at sunset' } },
  porsche: { widths: [1600, 800], ratio: 2200 / 1467, alt: { ar: 'سيارة رياضية فضية تحت ضوء الاستوديو', en: 'Silver sports car under studio light' } },
  bentley: { widths: [1600, 800], ratio: 2200 / 1467, alt: { ar: 'مقدمة سيارة فاخرة وعجلتها ليلاً', en: 'Front and wheel of a luxury saloon at night' } },
  showroom: { widths: [1600, 800], ratio: 2200 / 1467, alt: { ar: 'سيارتان بيضاوان خلف زجاج صالة عرض', en: 'Two white cars behind the glass of a showroom' } },
  cabin: { widths: [1600, 800], ratio: 2200 / 1625, alt: { ar: 'مقصورة جلدية لسيارة فاخرة', en: 'Leather cabin of a luxury car' } },
  dawn: { widths: [1600, 800], ratio: 2200 / 1467, alt: { ar: 'سيارة فاخرة مكشوفة في شارع ليلي', en: 'Luxury convertible on a street at night' } },
  gclass: { widths: [1600, 800], ratio: 2200 / 1467, alt: { ar: 'مصباح أمامي دائري مضاء لسيارة دفع رباعي سوداء', en: 'Lit ring headlamp of a black off-road car' } },
  rain: { widths: [1600, 800], ratio: 2200 / 1238, alt: { ar: 'سيارة رياضية داكنة بمصابيح مضاءة تحت المطر', en: 'Dark sports car with glowing lamps in the rain' } },
  silhouette: { widths: [1600, 800], ratio: 2200 / 1238, alt: { ar: 'خط ضوء يرسم جانب سيارة في الظلام', en: 'A line of light drawing the side of a car in the dark' } },
  phantom: { widths: [1000, 600], ratio: 1600 / 1800, alt: { ar: 'ليموزين سوداء فاخرة ليلاً', en: 'Black luxury limousine at night' } },
  bike: { widths: [1600, 800], ratio: 3300 / 1250, alt: { ar: 'دراجة نارية رياضية في الظلام وسط الدخان', en: 'Sports motorcycle in the dark, surrounded by smoke' } },
  wanted: { widths: [1600, 800], ratio: 1600 / 1008, alt: { ar: 'سيارة داكنة على طريق ليلي من الأعلى', en: 'A dark car on a night road, seen from above' } },
  match: { widths: [1600, 800], ratio: 1600 / 862, alt: { ar: 'صفان من السيارات في موقف تحت الأرض', en: 'Two rows of cars in an underground car park' } },
  wheel: { widths: [1200, 640], ratio: 1200 / 675, alt: { ar: 'عجلة سيارة سوداء تتحرك ليلاً', en: 'Wheel of a black car moving at night' } },
  tail: { widths: [1000, 640], ratio: 1000 / 889, alt: { ar: 'مصباح خلفي مضاء لسيارة رياضية داكنة', en: 'Glowing tail light of a dark sports car' } },
};

export const photoSrc = (n: PhotoName) => url(n, PHOTOS[n].widths[0]);
export const photoSrcSet = (n: PhotoName) => PHOTOS[n].widths.map((w) => `${url(n, w)} ${w}w`).join(', ');
export const HERO_MOBILE = url('hero-mobile', 900);
