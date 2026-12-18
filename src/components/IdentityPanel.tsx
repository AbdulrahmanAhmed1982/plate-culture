import { useI18n, fmt } from '../i18n';
import { analyze } from '../utils/identity';
import Icon from './Icon';

export default function IdentityPanel({ number, label, compact }: { number: string; label: string; compact?: boolean }) {
  const { t } = useI18n();
  const traits = analyze(number);
  if (!traits.length) return null;
  return (
    <section className={`panel identity${compact ? ' compact' : ''}`} aria-labelledby="identity-h" data-testid="identity">
      <h2 id="identity-h"><Icon name="sparkle" />{t.identity.title}</h2>
      {!compact && <p className="lead">{fmt(t.identity.lead, { plate: label })}</p>}
      <ul className="traits">
        {traits.map((k) => (
          <li key={k} data-trait={k}>
            <b>{t.identity.traits[k].t}</b>
            <span>{t.identity.traits[k].d}</span>
          </li>
        ))}
      </ul>
      <p className="small muted">{t.identity.note}</p>
    </section>
  );
}
