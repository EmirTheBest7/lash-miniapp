import { useEffect, useState } from 'preact/hooks';
import { api, newOpId } from '../api';
import { czk } from '../format';
import { t } from '../i18n';
import type { Ctx } from '../nav';
import type { Appt, PayOffer, PayRow } from '../types';
import { Button, Cell, Section, Segmented, Sheet } from './components';
import { CopyCell } from './CopyCell';

export interface PayInfo { test: boolean; bank: string; account: string; iban: string; vs: string; ss?: string; amount: number; qr: string }
export interface PayPick { method: 'cash' | 'bank' | 'card'; kind: 'deposit' | 'full' }

export const defaultPick = (o: PayOffer): PayPick => ({ method: o.mode === 'required' ? (o.bank ? 'bank' : 'card') : 'cash', kind: o.deposit ? 'deposit' : 'full' });
export const payAmount = (o: PayOffer, due: number, kind: 'deposit' | 'full'): number => (kind === 'full' ? due : Math.max(1, Math.floor((due * o.percent + 50) / 100)));

/** How to pay this booking: cash at the visit (unless prepayment is required), a bank transfer or a card; a deposit or the whole price. */
export function PayChoice({ offer, due, value, onChange }: { offer: PayOffer; due: number; value: PayPick; onChange: (p: PayPick) => void }) {
  const methods = ([['cash', offer.mode !== 'required', 'clock'], ['bank', offer.bank, 'database'], ['card', offer.card, 'shield']] as const).filter((m) => m[1]);
  return (
    <>
      <Section title={t('pay.title')} footer={offer.mode === 'required' ? t('pay.required') : undefined}>
        {methods.map(([m, , icon]) => <Cell icon={icon} title={t(`pay.${m}`)} selected={value.method === m} after={value.method === m ? '✓' : undefined} onClick={() => onChange({ ...value, method: m })} />)}
      </Section>
      {value.method !== 'cash' && (
        <>
          {offer.deposit && offer.full && <Segmented value={value.kind} onChange={(kind) => onChange({ ...value, kind })} options={[{ value: 'deposit', label: t('pay.deposit', { p: offer.percent }) }, { value: 'full', label: t('pay.full') }]} />}
          <Section footer={t('pay.refund_note')}><Cell title={t('pay.now')} after={<b data-testid="pay-now">{czk(payAmount(offer, due, value.kind))}</b>} /></Section>
        </>
      )}
    </>
  );
}

/** The account, variable symbol and QR code of a transfer, with whatever buttons the caller adds. */
export function BankDetails({ pay }: { pay: PayInfo }) {
  return (
    <div data-testid="pay">
      {pay.test && <div class="pay-test" role="alert">{t('gift.test_warning')}</div>}
      <img class="pay-qr" src={pay.qr} alt={t('gift.qr_alt')} />
      <Section footer={t('pay.keep_vs')}>
        <Cell title={t('gift.sum')} after={czk(pay.amount)} />
        {pay.ss && <CopyCell label={t('ord.ss')} value={pay.ss} testid="ss" />}
        <CopyCell label={t('ord.vs')} value={pay.vs} testid="vs" />
        <Cell title={t('gift.account')} after={pay.account} />
        <Cell title="IBAN" after={pay.iban} />
        <Cell title={t('gift.bank')} after={pay.bank} />
      </Section>
    </div>
  );
}

/** What is still open about a booking's prepayment: its state, and the one thing the client can do about it. */
export function PayAction({ ctx, appt, payment }: { ctx: Ctx; appt: Pick<Appt, 'id'>; payment: PayRow }) {
  const [open, setOpen] = useState(false);
  const [info, setInfo] = useState<PayInfo | null>(null);
  useEffect(() => { if (open) void api<PayInfo>('payments/details', { id: appt.id }).then((r) => { if (r.ok) setInfo(r.data); else { setOpen(false); ctx.toast(t('err.generic')); } }); }, [open]);
  async function sent() {
    const r = await api<{ my: Appt[] }>('payments/reported', { id: appt.id }, newOpId());
    setOpen(false);
    ctx.toast(t(r.ok ? 'pay.reported_ok' : 'err.generic'));
    if (r.ok) ctx.setMy(r.data.my);
  }
  async function invoice() {
    const r = await api('payments/invoice', { id: appt.id }, newOpId());
    ctx.toast(t(r.ok ? 'pay.invoice_sent' : 'err.generic'));
  }
  const label = t(`pay.s_${payment.status}`, { amount: czk(payment.amount) });
  return (
    <>
    <div class="pay-line" data-testid="pay-line">
      <span>{label}</span>
      {payment.status === 'awaiting' && <button class="vch-apply" onClick={() => (payment.method === 'bank' ? setOpen(true) : void invoice())}>{t(payment.method === 'bank' ? 'pay.pay' : 'pay.resend')}</button>}
    </div>
    <Sheet open={open} onClose={() => setOpen(false)} title={t('pay.pay')}>
      {info && <><BankDetails pay={info} /><Button secondary onClick={() => void sent()}>{t('gift.paid')}</Button></>}
    </Sheet>
    </>
  );
}
