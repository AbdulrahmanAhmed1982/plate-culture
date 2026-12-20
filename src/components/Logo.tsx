import { Link } from 'react-router-dom';

export function LogoMark({ className = 'logo-mark' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 64 64" aria-hidden="true">
      <rect x="1" y="1" width="62" height="62" rx="14" fill="#182532" stroke="#C8A66A" strokeOpacity=".55" />
      <rect x="8" y="8" width="48" height="48" rx="9" fill="none" stroke="#C8A66A" strokeWidth="1.2" />
      <text x="32" y="40.5" textAnchor="middle" fontFamily="Manrope, Arial, sans-serif" fontWeight="800" fontSize="21" letterSpacing="1.5" fill="#D7B77B">PC</text>
    </svg>
  );
}

export default function Logo({ label = 'PLATE CULTURE — Home' }: { label?: string }) {
  return (
    <Link to="/" className="logo" aria-label={label}>
      <LogoMark />
      <span className="logo-word" aria-hidden="true">
        <b>PLATE CULTURE</b>
        <small>YOUR NUMBER. YOUR IDENTITY.</small>
      </span>
    </Link>
  );
}
