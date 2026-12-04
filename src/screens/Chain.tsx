import { useRef, useState } from 'preact/hooks';
import { api, newOpId } from '../api';
import { czk, money, whenLong } from '../format';
import { useBack } from '../hooks';
import { t } from '../i18n';
import type { Ctx } from '../nav';
import { haptic } from '../tg';
import type { BookData, ChainItem, ChainSlot } from '../types';
import { Cell, MainAction, Section } from '../ui/components';
import { useGate } from '../ui/Gate';
import { PayChoice, defaultPick, type PayPick } from '../ui/Pay';

/** Several services in one visit: the plan, one total, one confirmation. Either all of it is booked or nothing. */
export function ChainSummary({ ctx, items, slot }: { ctx: Ctx; items: ChainItem[]; slot: ChainSlot }) {
  const { boot } = ctx;
  const total = slot.items.reduce((n, i) => n + i.price, 0);
  const from = slot.items.some((i) => i.price_from);
  const offer = boot.payments && boot.payments.bank && total > 0 && !from ? { ...boot.payments, card: false } : null;     // one QR code for the visit
  const [pick, setPick] = useState<PayPick | null>(offer ? defaultPick(offer) : null);
  const [busy, setBusy] = useState(false);
  const op = useRef(newOpId());
  const retry = useRef<() => void>(() => {});
  const gate = useGate(ctx, () => retry.current());
  useBack(() => ctx.pop());

  async function submit() {
    if (busy) return;
    setBusy(true);
    const r = await api<BookData & { appointments?: NonNullable<BookData['appointment']>[] }>('chain/create', { items, start: slot.start, ...(offer && pick && pick.method !== 'cash' ? { pay: { method: pick.method, kind: pick.kind } } : {}) }, op.current);
    setBusy(false);
    if (!r.ok) { haptic.error(); ctx.toast(t(r.error.code === 'rate_limited' ? 'err.rate' : 'err.network')); return; }
    op.current = newOpId();
    const d = r.data;
    if (d.outcome === 'needs_gate') { gate.need(d.needs); return; }
    if (d.outcome === 'payment_required') { haptic.warn(); ctx.toast(t('pay.required')); return; }
    if (d.outcome !== 'ok') { haptic.warn(); ctx.toast(t('taken.title')); ctx.pop(); return; }
    haptic.success();
    if (d.my) ctx.setMy(d.my);
    const a = d.appointments![0]!;
    ctx.replace({ k: 'done', kind: d.appointments!.every((x) => x.status === 'confirmed') ? 'confirmed' : 'pending', when: { date: a.date, time: a.time }, service: d.appointments!.map((x) => x.service).join(' + '), staff: null, decideBy: a.decide_by, appt: a.id, payment: d.payment ?? null });
  }
  retry.current = () => void submit();
  const action = gate.action ?? { text: t('btn.confirm'), fn: () => void submit() };
  return (
    <div class="page" data-testid="chain">
      <h1 class="large">{t('chain.title')}</h1>
      <div class="note">{whenLong(slot.date, slot.time)}</div>
      <Section footer={t('sum.policy', { h: boot.policy.cancel_cutoff_h })}>
        {slot.items.map((i) => <Cell title={i.service} subtitle={`${i.time} – ${i.end_time}${i.staff ? ' · ' + i.staff : ''}`} after={money(i.price, i.price_from)} />)}
        <Cell title={t('chain.total')} after={<b>{from ? money(total, true) : czk(total)}</b>} />
      </Section>
      {offer && pick && <PayChoice offer={offer} due={total} value={pick} onChange={setPick} />}
      <MainAction text={action.text} onClick={action.fn} enabled={!busy && !gate.busy} busy={busy || gate.busy} />
      {gate.sheets}
    </div>
  );
}
