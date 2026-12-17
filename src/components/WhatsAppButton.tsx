import { whatsappLink } from '../utils/whatsapp';
import Icon from './Icon';

interface Props { text: string; label: string; className?: string }

export default function WhatsAppButton({ text, label, className = 'btn btn-wa' }: Props) {
  return (
    <a className={className} href={whatsappLink(text)} target="_blank" rel="noopener noreferrer" data-testid="wa-btn">
      <Icon name="whatsapp" />{label}
    </a>
  );
}
