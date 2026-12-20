import { memo } from 'react';

/**
 * Original cinematic backdrop for the hero: an abstract night skyline over a reflective,
 * wet-asphalt floor with gold light trails. Pure vector (≈4 KB), no third-party imagery,
 * crisp on every screen. Decorative only.
 */
function rng(seed: number) { return () => { seed = (seed * 9301 + 49297) % 233280; return seed / 233280; }; }

const towers = (() => {
  const r = rng(7);
  const out: { x: number; w: number; h: number; spire?: boolean; lit: { x: number; y: number }[] }[] = [];
  let x = -20;
  while (x < 1620) {
    const w = 38 + Math.round(r() * 70);
    const centre = 1 - Math.abs((x + w / 2 - 980) / 900);
    const h = 70 + Math.round(r() * 170 * Math.max(.25, centre)) + (r() > .93 ? 160 : 0);
    const lit: { x: number; y: number }[] = [];
    for (let i = 0; i < Math.floor(h / 28); i++) if (r() > .72) lit.push({ x: x + 6 + Math.round(r() * (w - 14)), y: 560 - 14 - Math.round(r() * (h - 24)) });
    out.push({ x, w, h, lit });
    x += w + 4 + Math.round(r() * 10);
  }
  // one slender landmark-like spire (generic, not a real building)
  out.push({ x: 1040, w: 26, h: 380, spire: true, lit: [] });
  return out;
})();

function HeroScene() {
  return (
    <svg className="hero-scene" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMax slice" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="hs-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#0a101c" />
          <stop offset=".55" stopColor="#101827" />
          <stop offset=".62" stopColor="#1b2740" />
        </linearGradient>
        <radialGradient id="hs-glow" cx=".62" cy=".62" r=".5">
          <stop offset="0" stopColor="#C8A66A" stopOpacity=".28" />
          <stop offset="1" stopColor="#C8A66A" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="hs-tower" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#1a2537" />
          <stop offset="1" stopColor="#111a29" />
        </linearGradient>
        <linearGradient id="hs-floor" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#0d1421" />
          <stop offset="1" stopColor="#070b13" />
        </linearGradient>
        <linearGradient id="hs-fade" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity=".35" />
          <stop offset=".6" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
        <mask id="hs-refl-mask"><rect x="0" y="560" width="1600" height="340" fill="url(#hs-fade)" /></mask>
        <linearGradient id="hs-trail" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#D7B77B" stopOpacity="0" />
          <stop offset=".5" stopColor="#D7B77B" stopOpacity=".9" />
          <stop offset="1" stopColor="#D7B77B" stopOpacity="0" />
        </linearGradient>
        <filter id="hs-blur"><feGaussianBlur stdDeviation="3" /></filter>
      </defs>

      <rect width="1600" height="900" fill="url(#hs-sky)" />
      <rect width="1600" height="900" fill="url(#hs-glow)" />

      <g className="hs-city">
        {towers.map((t, i) => (
          <g key={i}>
            {t.spire
              ? <path d={`M${t.x} 560 L${t.x + 4} ${560 - t.h * .7} L${t.x + t.w / 2} ${560 - t.h} L${t.x + t.w - 4} ${560 - t.h * .7} L${t.x + t.w} 560 Z`} fill="url(#hs-tower)" />
              : <rect x={t.x} y={560 - t.h} width={t.w} height={t.h} fill="url(#hs-tower)" />}
            {t.lit.map((l, j) => <rect key={j} x={l.x} y={l.y} width="3" height="5" fill="#D7B77B" opacity=".55" />)}
          </g>
        ))}
      </g>
      <rect x="0" y="556" width="1600" height="6" fill="#C8A66A" opacity=".18" filter="url(#hs-blur)" />

      <rect x="0" y="560" width="1600" height="340" fill="url(#hs-floor)" />
      <g mask="url(#hs-refl-mask)" transform="translate(0 1120) scale(1 -1)" opacity=".6">
        {towers.map((t, i) => <rect key={i} x={t.x} y={560 - t.h} width={t.w} height={t.h} fill="#1a2537" />)}
      </g>

      <g className="hs-trails">
        <path d="M-50 760 Q 700 640 1650 700" stroke="url(#hs-trail)" strokeWidth="1.6" fill="none" opacity=".55" />
        <path d="M-50 820 Q 800 690 1650 760" stroke="url(#hs-trail)" strokeWidth="1" fill="none" opacity=".35" />
        <path d="M-50 870 Q 600 760 1650 840" stroke="url(#hs-trail)" strokeWidth="2" fill="none" opacity=".25" />
      </g>
    </svg>
  );
}
export default memo(HeroScene);
