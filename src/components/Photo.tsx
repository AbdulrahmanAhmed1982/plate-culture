import { useState } from 'react';
import { useI18n } from '../i18n';
import { PHOTOS, photoSrc, photoSrcSet, type PhotoName } from '../data/photos';

/** Local, licensed photograph (docs/PHOTO-CREDITS.md). Reserves its space, loads lazily and removes itself if it fails. */
export default function Photo({ name, sizes = '100vw', className = '', eager = false, decorative = false }: { name: PhotoName; sizes?: string; className?: string; eager?: boolean; decorative?: boolean }) {
  const { lang } = useI18n();
  const [failed, setFailed] = useState(false);
  if (failed) return null;
  const { widths, ratio, alt } = PHOTOS[name];
  return (
    <img className={`photo ${className}`.trim()} src={photoSrc(name)} srcSet={photoSrcSet(name)} sizes={sizes} width={widths[0]} height={Math.round(widths[0] / ratio)}
      alt={decorative ? '' : alt[lang]} loading={eager ? 'eager' : 'lazy'} decoding="async" onError={() => setFailed(true)} />
  );
}
