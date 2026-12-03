import { useState } from 'preact/hooks';
import { api, newOpId } from '../api';
import { t } from '../i18n';
import type { Ctx } from '../nav';
import { openTelegramLink } from '../tg';
import { Cell, Section, Sheet } from './components';

/** Gift vouchers on the home screen. Using one = the chat's own redeem flow; buying one = a request to the master (no online payment). */
export function VoucherRow({ ctx }: { ctx: Ctx }) {
  const v = ctx.boot.vouchers;
  const [open, setOpen] = useState(false);
  if (!v) return null;
  async function buy() {
    setOpen(false);
    const r = await api<{ sent: boolean }>('vouchers/interest', {}, newOpId());
    ctx.toast(t(!r.ok ? 'err.generic' : r.data.sent ? 'home.master_told' : 'home.master_told_again'));
  }
  return (
    <>
      <Section><Cell icon="gift" title={t('gift.title')} subtitle={t('gift.sub')} chevron onClick={() => setOpen(true)} /></Section>
      <Sheet open={open} onClose={() => setOpen(false)} title={t('gift.title')}>
        <Section footer={t('gift.use_note')}>
          {v.chat ? <Cell icon="chat" title={t('gift.use')} chevron onClick={() => openTelegramLink(v.chat!)} /> : <Cell icon="chat" title={t('gift.use')} />}
        </Section>
        <Section footer={t('gift.buy_note')}><Cell icon="gift" title={t('gift.buy')} chevron onClick={() => void buy()} /></Section>
      </Sheet>
    </>
  );
}
