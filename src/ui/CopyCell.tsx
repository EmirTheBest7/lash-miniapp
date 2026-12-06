import { useState } from 'preact/hooks';
import { t } from '../i18n';
import { haptic } from '../tg';
import { Cell } from './components';
import { Icon } from './Icon';

/** A reference (order number, client number) that can be copied for a manual bank transfer: tap to copy, the icon turns into a tick for a moment. */
export function CopyCell({ label, value, testid }: { label: string; value: string; testid?: string }) {
  const [done, setDone] = useState(false);
  async function copy() {
    haptic.select();
    try { await navigator.clipboard.writeText(value); } catch { /* a plain browser or an old WebView: the value stays visible to be copied by hand */ }
    setDone(true); setTimeout(() => setDone(false), 1600);
  }
  return <Cell title={label} after={<span class="copyval" data-testid={testid}><b>{value}</b><Icon name={done ? 'check' : 'copy'} /><span class="sr-only" role="status">{done ? t('ord.copied') : ''}</span></span>} onClick={() => void copy()} />;
}
