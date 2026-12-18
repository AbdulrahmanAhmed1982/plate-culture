import { useI18n } from '../i18n';
import type { MatchReason } from '../utils/matching';
import Icon from './Icon';

export default function MatchReasons({ reasons }: { reasons: MatchReason[] }) {
  const { t } = useI18n();
  return (
    <ul className="reasons" aria-label={t.matching.reasonsLabel} data-testid="reasons">
      {reasons.map((r) => (
        <li key={r} className={r === 'budgetNear' ? 'near' : ''} data-reason={r}><Icon name={r === 'budgetNear' ? 'info' : 'check'} />{t.matching.reasons[r]}</li>
      ))}
    </ul>
  );
}
