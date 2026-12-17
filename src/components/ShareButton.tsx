import { useState } from 'react';
import { useI18n } from '../i18n';
import Icon from './Icon';
import Toast from './Toast';

export default function ShareButton({ title, url, className = 'btn btn-outline' }: { title: string; url: string; className?: string }) {
  const { t } = useI18n();
  const [toast, setToast] = useState(false);

  async function onShare() {
    const nav = navigator as Navigator & { share?: (d: ShareData) => Promise<void> };
    if (nav.share && window.matchMedia('(pointer: coarse)').matches) {
      try { await nav.share({ title, url }); return; } catch { /* cancelled → fall back to copy */ }
    }
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = url; document.body.appendChild(ta); ta.select();
      try { document.execCommand('copy'); } catch { /* ignore */ }
      ta.remove();
    }
    setToast(true);
  }

  return (
    <>
      <button type="button" className={className} onClick={onShare} data-testid="share-btn"><Icon name="share" />{t.common.share}</button>
      {toast && <Toast text={t.common.copied} onDone={() => setToast(false)} />}
    </>
  );
}
