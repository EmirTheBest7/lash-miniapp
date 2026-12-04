import { useState } from 'preact/hooks';
import { api, newOpId } from '../api';
import { t } from '../i18n';
import type { Ctx } from '../nav';
import { requestPhone } from '../tg';
import { Sheet } from './components';

/** The first-booking gate (privacy notice, then the person's own phone), shared by the one-service and several-service summaries. */
export function useGate(ctx: Ctx, retry: () => void) {
  const { boot } = ctx;
  const [gate, setGate] = useState<null | 'privacy' | 'phone'>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function agree() {
    setBusy(true);
    const r = await api('consent', { accept: true }, newOpId());
    setBusy(false);
    if (!r.ok) { ctx.toast(t('err.network')); return; }
    boot.me.privacy_accepted = true;
    if (boot.me.phone_set) { setGate(null); retry(); } else setGate('phone');
  }
  async function sharePhone() {
    setMsg(t('gate.waiting')); setBusy(true);
    if (!(await requestPhone())) { setBusy(false); setMsg(t('gate.unavailable')); return; }
    // The contact reaches the BOT (which checks it is the user's own number); poll the cheap `me` call with a backoff.
    for (const wait of [800, 1200, 1800, 2500, 3500, 5000]) {
      await new Promise((res) => setTimeout(res, wait));
      const m = await api<{ phone_set: boolean }>('me');
      if (m.ok && m.data.phone_set) { boot.me.phone_set = true; setBusy(false); setMsg(null); setGate(null); retry(); return; }
    }
    setBusy(false); setMsg(t('gate.not_received'));
  }
  const action = gate === 'privacy' ? { text: t('btn.agree'), fn: () => void agree() } : gate === 'phone' ? { text: t('btn.share_phone'), fn: () => void sharePhone() } : null;
  const sheets = (
    <>
      <Sheet open={gate === 'privacy'} onClose={() => setGate(null)} title={boot.privacy.title || t('gate.privacy_title')}>
        <div style={{ margin: '0 16px 12px', whiteSpace: 'pre-line', fontSize: '14px' }}>{boot.privacy.text}</div>
      </Sheet>
      <Sheet open={gate === 'phone'} onClose={() => setGate(null)} title={t('gate.phone_title')}>
        <div style={{ margin: '0 16px 12px' }}>{t('gate.phone_text')}</div>
        {msg && <div class="muted" style={{ margin: '0 16px 12px' }} role="status">{msg}</div>}
      </Sheet>
    </>
  );
  return { need: (needs?: { privacy: boolean; phone: boolean }) => setGate(needs?.privacy ? 'privacy' : 'phone'), action, sheets, busy };
}
