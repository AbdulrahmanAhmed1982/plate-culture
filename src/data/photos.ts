import type { Lang } from '../i18n';

/**
 * Photographs used on the site. All are free under the Unsplash License, optimised and stored in the
 * project (src/assets/photos) so nothing loads from a third party. Credits: docs/PHOTO-CREDITS.md.
 * If a file ever fails to load, <Photo/> removes itself and the drawn background underneath shows instead.
 */
export type PhotoName =
  | 'hero' | 'sell' | 'wanted' | 'find' | 'contact' | 'about' | 'match' | 'how' | 'auth' | 'wheel' | 'tail' | 'marina';

const files = import.meta.glob('../assets/photos/*.webp', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
const url = (name: string, w: number) => files[`../assets/photos/${name}-${w}.webp`];

interface PhotoMeta { widths: [number, ...number[]]; ratio: number; alt: Record<Lang, string> }

export const PHOTOS: Record<PhotoName, PhotoMeta> = {
  hero: { widths: [1920, 1200], ratio: 1920 / 1148, alt: { ar: 'أفق دبي وقت الغروب وخيوط ضوء السيارات على الطرق السريعة', en: 'Dubai skyline at dusk with light trails on the highways' } },
  sell: { widths: [1600, 800], ratio: 1600 / 750, alt: { ar: 'خط جانبي مضاء لسيارة سوداء في الظلام', en: 'Lit side profile of a black car in the dark' } },
  wanted: { widths: [1600, 800], ratio: 1600 / 1008, alt: { ar: 'سيارة داكنة على طريق ليلي من الأعلى', en: 'A dark car on a night road, seen from above' } },
  find: { widths: [1600, 800], ratio: 1600 / 961, alt: { ar: 'كثبان رملية تحت سماء الليل', en: 'Sand dunes under a night sky' } },
  contact: { widths: [1600, 800], ratio: 1600 / 907, alt: { ar: 'أضواء مدينة تنعكس على الماء ليلاً', en: 'City lights reflected on water at night' } },
  about: { widths: [1600, 800], ratio: 1600 / 864, alt: { ar: 'أفق أبوظبي ليلاً', en: 'Abu Dhabi skyline at night' } },
  match: { widths: [1600, 800], ratio: 1600 / 862, alt: { ar: 'صفان من السيارات في موقف تحت الأرض', en: 'Two rows of cars in an underground car park' } },
  how: { widths: [1600, 800], ratio: 1600 / 960, alt: { ar: 'تقاطع طرق في دبي عند الشروق', en: 'Highway interchange in Dubai at sunrise' } },
  auth: { widths: [1000, 600], ratio: 1000 / 1123, alt: { ar: 'ظل أفق دبي عند الغروب', en: 'Silhouette of the Dubai skyline at sunset' } },
  wheel: { widths: [1200, 640], ratio: 1200 / 675, alt: { ar: 'عجلة سيارة سوداء تتحرك ليلاً', en: 'Wheel of a black car moving at night' } },
  tail: { widths: [1000, 640], ratio: 1000 / 889, alt: { ar: 'مصباح خلفي مضاء لسيارة رياضية داكنة', en: 'Glowing tail light of a dark sports car' } },
  marina: { widths: [1200, 640], ratio: 1200 / 765, alt: { ar: 'أبراج مضاءة على الواجهة المائية ليلاً', en: 'Lit towers on the waterfront at night' } },
};

export const photoSrc = (n: PhotoName) => url(n, PHOTOS[n].widths[0]);
export const photoSrcSet = (n: PhotoName) => PHOTOS[n].widths.map((w) => `${url(n, w)} ${w}w`).join(', ');
export const HERO_MOBILE = url('hero-mobile', 828);
