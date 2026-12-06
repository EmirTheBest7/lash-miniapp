import { useEffect, useState } from 'preact/hooks';
import { api } from '../api';
import { czk, dayMonth } from '../format';
import { t } from '../i18n';
import type { OrderDetail } from '../types';
import { Button, Cell, Section, Sheet, Skeleton } from './components';
import { CopyCell } from './CopyCell';

const stamp = (d: string, tm: string): string => `${dayMonth(d)} ${tm}`;

/** One order in full: order number (SS) and client number (VS) to copy, the money, every payment with its state, and a timeline. Staff and the client see the same facts. */
export function OrderBlock({ o }: { o: OrderDetail }) {
  return (
    <div data-testid="order-block">
      <Section>
        <CopyCell label={t('ord.ss')} value={o.ss} testid="ord-ss" />
        {o.visit_ss && <CopyCell label={t('ord.visit_ss')} value={o.visit_ss} testid="ord-visit-ss" />}
        <CopyCell label={t('ord.vs')} value={o.vs} testid="ord-vs" />
      </Section>
      <Section>
        <Cell title={t('ord.status')} after={<span class={`op-chip ${o.status === 'paid' ? '' : 'pending'}`} data-testid="ord-status">{t(`ord.st_${o.status}`)}</span>} />
        <Cell title={t('ord.price')} after={czk(o.price)} />
        {o.voucher > 0 && <Cell title={t('ord.voucher')} after={`−${czk(o.voucher)}`} />}
        <Cell title={t('ord.paid')} after={czk(o.paid)} />
        {o.pending > 0 && <Cell title={t('ord.pending')} after={czk(o.pending)} />}
        <Cell title={t('ord.outstanding')} after={<b data-testid="ord-open">{czk(o.outstanding)}</b>} />
        {o.refund > 0 && <Cell title={t('ord.refund')} after={czk(o.refund)} />}
      </Section>
      {o.payments.length > 0 && (
        <Section title={t('ord.payments')}>
          {o.payments.map((p) => (
            <Cell title={`${czk(p.amount)} · ${t(`ord.m_${p.method}`)}`} subtitle={[t(`ord.ps_${p.state}`), stamp(p.date, p.time), p.visit_wide ? `${t('ord.visit_ss')} ${p.ss}` : ''].filter(Boolean).join(' · ')} />
          ))}
        </Section>
      )}
      {o.timeline.length > 0 && (
        <Section title={t('ord.timeline')}>
          <div class="tl" data-testid="ord-timeline">{o.timeline.map((s) => <div><span>{t(`ord.tl_${s.key}`)}{s.amount ? ` · ${czk(s.amount)}` : ''}</span><span>{stamp(s.date, s.time)}</span></div>)}</div>
        </Section>
      )}
    </div>
  );
}

/** The client's own order, from "My bookings". */
export function OrderSheet({ apptId, title, onClose }: { apptId: number | null; title?: string; onClose: () => void }) {
  const [o, setO] = useState<OrderDetail | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    setO(null); setFailed(false);
    if (apptId === null) return;
    void api<OrderDetail>('appointments/order', { id: apptId }).then((r) => { if (r.ok) setO(r.data); else setFailed(true); });
  }, [apptId]);
  return (
    <Sheet open={apptId !== null} onClose={onClose} title={title ?? t('ord.title')}>
      <div data-testid="order-sheet">
        {!o && !failed && <Skeleton lines={5} />}
        {failed && <div class="note">{t('err.generic')}</div>}
        {o && <OrderBlock o={o} />}
        <Button secondary onClick={onClose}>{t('short.done')}</Button>
      </div>
    </Sheet>
  );
}
