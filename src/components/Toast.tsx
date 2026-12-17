import { useEffect } from 'react';
import Icon from './Icon';

export default function Toast({ text, onDone }: { text: string; onDone: () => void }) {
  useEffect(() => { const id = setTimeout(onDone, 2200); return () => clearTimeout(id); }, [onDone]);
  return <div className="toast" role="status" aria-live="polite"><Icon name="check" />{text}</div>;
}
