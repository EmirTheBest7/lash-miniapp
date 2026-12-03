import { useState } from 'preact/hooks';
import { api, newOpId } from '../api';
import { czk } from '../format';
import { t } from '../i18n';
import type { Ctx } from '../nav';
import { Button, Cell, Chip, Section, Segmented, Sheet, Switch } from './components';

interface PayInfo { test: boolean; bank: string; account: string; iban: string; vs: string; amount: number; qr: string }

/** Gift vouchers on the home screen. Using one happens in the booking itself; buying one = bank transfer (QR + variable symbol), then a note to the master. */
export function VoucherRow({ ctx }: { ctx: Ctx }) {
  const v = ctx.boot.vouchers;
  const [open, setOpen] = useState<'menu' | 'buy' | null>(null);
  const [amount, setAmount] = useState('');
  const [pay, setPay] = useState<PayInfo | null>(null);
  const [busy, setBusy] = useState(false);
  const [isGift, setGift] = useState(false);
  const [to, setTo] = useState('');
  const [wishes, setWishes] = useState('');
  const [delivery, setDelivery] = useState<'print' | 'electronic'>('print');
  if (!v) return null;
  const min = v.min ?? 100;
  const value = Math.round(Number(amount) || 0);
  const toOk = /^(@?[A-Za-z][A-Za-z0-9_]{4,31}|\d{5,15})$/.test(to.trim());
  const close = () => { setOpen(null); setPay(null); setAmount(''); setGift(false); setTo(''); setWishes(''); };
  async function keep() {
    setBusy(true);
    const r = await api<{ already: boolean }>('vouchers/pay-send', { amount: pay!.amount }, newOpId());
    setBusy(false);
    ctx.toast(t(!r.ok ? 'err.generic' : r.data.already ? 'gift.kept_already' : 'gift.kept'));
  }

  /** No bank account yet: buying is a plain request to the master. */
  async function ask() {
    close();
    const r = await api<{ sent: boolean }>('vouchers/interest', {}, newOpId());
    ctx.toast(t(!r.ok ? 'err.generic' : r.data.sent ? 'home.master_told' : 'home.master_told_again'));
  }
  async function show() {
    setBusy(true);
    const r = await api<PayInfo>('vouchers/pay', { amount: value });
    setBusy(false);
    if (!r.ok) { ctx.toast(t('err.generic')); return; }
    setPay(r.data);
  }
  async function told() {
    setBusy(true);
    const r = await api<{ sent: boolean }>('vouchers/interest', { amount: pay!.amount, ...(isGift ? { gift: { to: to.trim(), wishes: wishes.trim(), delivery } } : {}) }, newOpId());
    setBusy(false);
    close();
    ctx.toast(t(!r.ok ? 'err.generic' : r.data.sent ? 'home.master_told' : 'home.master_told_again'));
  }
  return (
    <>
      <Section><Cell icon="gift" title={t('gift.title')} subtitle={t('gift.sub')} chevron onClick={() => setOpen('menu')} /></Section>
      <Sheet open={open === 'menu'} onClose={close} title={t('gift.title')}>
        <Section footer={t('gift.use_note')}><Cell icon="calendar" title={t('gift.use')} chevron onClick={() => { close(); ctx.push({ k: 'services' }); }} /></Section>
        <Section footer={v.bank ? undefined : t('gift.ask_note')}><Cell icon="gift" title={t('gift.buy')} chevron onClick={() => (v.bank ? setOpen('buy') : void ask())} /></Section>
      </Sheet>
      <Sheet open={open === 'buy'} onClose={close} title={t('gift.buy')}>
        {!pay ? (
          <>
            <div class="vch-amounts">{[500, 1000, 1500, 2000].filter((a) => a >= min).map((a) => <Chip label={czk(a)} selected={value === a} onClick={() => setAmount(String(a))} />)}</div>
            <div class="vch-row"><input aria-label={t('gift.amount')} placeholder={t('gift.amount_min', { n: min })} inputMode="numeric" value={amount} onInput={(e) => setAmount((e.target as HTMLInputElement).value.replace(/\D/g, '').slice(0, 5))} /></div>
            <Section footer={isGift ? t('gift.present_note') : undefined}>
              <Cell icon="gift" title={t('gift.present')} after={<Switch label={t('gift.present')} checked={isGift} onChange={setGift} />} />
              {isGift && (
                <>
                  <div class="vch-row"><input aria-label={t('gift.to')} placeholder={t('gift.to')} autocapitalize="off" spellcheck={false} maxLength={33} value={to} onInput={(e) => setTo((e.target as HTMLInputElement).value)} /></div>
                  <div class="vch-row"><textarea aria-label={t('gift.wishes')} placeholder={t('gift.wishes')} rows={3} maxLength={200} value={wishes} onInput={(e) => setWishes((e.target as HTMLTextAreaElement).value)} /></div>
                  <Segmented options={[{ value: 'print', label: t('gift.print') }, { value: 'electronic', label: t('gift.electronic') }]} value={delivery} onChange={setDelivery} />
                </>
              )}
            </Section>
            <Button secondary onClick={() => void show()} disabled={busy || value < min || value > 50000 || (isGift && !toOk)}>{t('gift.show_pay')}</Button>
          </>
        ) : (
          <div data-testid="pay">
            {pay.test && <div class="pay-test" role="alert">{t('gift.test_warning')}</div>}
            <img class="pay-qr" src={pay.qr} alt={t('gift.qr_alt')} />
            <Section footer={t('gift.pay_note')}>
              <Cell title={t('gift.sum')} after={czk(pay.amount)} />
              <Cell title={t('gift.vs')} after={<b data-testid="vs">{pay.vs}</b>} />
              <Cell title={t('gift.account')} after={pay.account} />
              <Cell title="IBAN" after={pay.iban} />
              <Cell title={t('gift.bank')} after={pay.bank} />
            </Section>
            <Button secondary onClick={() => void keep()} disabled={busy}>{t('gift.keep')}</Button>
            <Button secondary onClick={() => void told()} disabled={busy}>{t('gift.paid')}</Button>
          </div>
        )}
      </Sheet>
    </>
  );
}
