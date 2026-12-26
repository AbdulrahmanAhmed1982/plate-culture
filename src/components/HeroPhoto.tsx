import { useState } from 'react';
import MotionLayer from './motion';
import { HERO_MOBILE, photoSrc, photoSrcSet } from '../data/photos';

/** Opening photograph with its own crop for phones. The drawn scene behind it shows while it loads, or if it never does. */
export default function HeroPhoto() {
  const [state, setState] = useState<'wait' | 'on' | 'failed'>('wait');
  if (state === 'failed') return null;
  return (
    <div className={`hero-photo ${state}`}>
    <picture>
      <source media="(max-width: 640px)" srcSet={HERO_MOBILE} />
      <img src={photoSrc('hero')} srcSet={photoSrcSet('hero')} sizes="100vw" alt="" decoding="async" {...{ fetchpriority: 'high' }}
        ref={(el) => { if (el?.complete && el.naturalWidth) setState('on'); }} onLoad={() => setState('on')} onError={() => setState('failed')} />
    </picture>
    <MotionLayer scene="hero" mobileScene="heroMobile" />
    </div>
  );
}
