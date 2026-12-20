/** Original, abstract rear view of a grand-tourer — vector art, no third-party imagery. */
export default function CarArt({ title }: { title: string }) {
  return (
    <svg className="car" viewBox="0 0 600 340" role="img" aria-label={title}>
      <defs>
        <linearGradient id="ca-body" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#2b3b4b" />
          <stop offset=".45" stopColor="#1a2735" />
          <stop offset="1" stopColor="#0d151d" />
        </linearGradient>
        <linearGradient id="ca-glass" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#3a4c5e" />
          <stop offset="1" stopColor="#111b25" />
        </linearGradient>
        <linearGradient id="ca-light" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#C8A66A" stopOpacity=".2" />
          <stop offset=".15" stopColor="#D7B77B" />
          <stop offset=".85" stopColor="#D7B77B" />
          <stop offset="1" stopColor="#C8A66A" stopOpacity=".2" />
        </linearGradient>
        <radialGradient id="ca-shadow" cx=".5" cy=".5" r=".5">
          <stop offset="0" stopColor="#000" stopOpacity=".7" />
          <stop offset="1" stopColor="#000" stopOpacity="0" />
        </radialGradient>
        <filter id="ca-glow" x="-20%" y="-200%" width="140%" height="500%">
          <feGaussianBlur stdDeviation="6" />
        </filter>
      </defs>
      <ellipse cx="300" cy="312" rx="290" ry="22" fill="url(#ca-shadow)" />
      {/* tyres */}
      <rect x="68" y="236" width="70" height="78" rx="14" fill="#06090d" />
      <rect x="462" y="236" width="70" height="78" rx="14" fill="#06090d" />
      {/* cabin */}
      <path d="M182 128 Q 196 60 300 54 Q 404 60 418 128 Z" fill="url(#ca-glass)" stroke="#C8A66A" strokeOpacity=".35" />
      <path d="M206 118 Q 220 74 300 70 Q 380 74 394 118 Z" fill="#0f1922" opacity=".8" />
      {/* mirrors */}
      <path d="M150 140 q 8 -14 30 -12 l 2 12 z" fill="#1d2a37" />
      <path d="M450 140 q -8 -14 -30 -12 l -2 12 z" fill="#1d2a37" />
      {/* body */}
      <path d="M56 206 Q 60 152 122 138 L 184 126 Q 300 110 416 126 L 478 138 Q 540 152 544 206 L 548 262 Q 548 284 526 286 L 74 286 Q 52 284 52 262 Z" fill="url(#ca-body)" />
      <path d="M80 160 Q 300 128 520 160" fill="none" stroke="#C8A66A" strokeOpacity=".35" strokeWidth="1.2" />
      {/* light bar */}
      <rect x="96" y="170" width="408" height="10" rx="5" fill="#C8A66A" opacity=".55" filter="url(#ca-glow)" />
      <rect x="96" y="171" width="408" height="7" rx="3.5" fill="url(#ca-light)" />
      {/* plate recess (the HTML plate sits on top) */}
      <rect x="174" y="194" width="252" height="66" rx="8" fill="#0a1118" />
      {/* diffuser */}
      <path d="M136 268 L464 268 L446 294 L154 294 Z" fill="#0a1016" />
      <path d="M190 270 v20 M230 270 v22 M270 270 v22 M330 270 v22 M370 270 v22 M410 270 v20" stroke="#1f2c39" strokeWidth="2" />
      <ellipse cx="160" cy="280" rx="14" ry="7" fill="#05080b" stroke="#C8A66A" strokeOpacity=".6" />
      <ellipse cx="440" cy="280" rx="14" ry="7" fill="#05080b" stroke="#C8A66A" strokeOpacity=".6" />
      <text x="300" y="158" textAnchor="middle" fontFamily="Manrope, Arial, sans-serif" fontWeight="800" fontSize="10" letterSpacing="6" fill="#C8A66A" opacity=".8">PLATE CULTURE</text>
    </svg>
  );
}
