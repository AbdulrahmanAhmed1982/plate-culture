import type { ListingStatus } from '../data/types';
import { useI18n } from '../i18n';

export default function StatusBadge({ status }: { status: ListingStatus }) {
  const { t } = useI18n();
  return <span className={`status ${status}`} title={t.statusHint[status]}>{t.status[status]}</span>;
}
