import { useEffect, useState } from 'preact/hooks';
import { api } from '../api';
import { czk } from '../format';
import { t } from '../i18n';
import { Cell, Section } from '../ui/components';
import { ordersPreset } from './OrdersScreen';
import type { FinanceData } from './types';

/** The money at a glance for the owner and administrators: what waits for a decision, the last 30 days, and the latest payments and refunds with their order (SS) and client (VS) numbers. */
export function FinanceOverview({ onOpen }: { onOpen: (s: 'payments' | 'orders') => void }) {
  const [d, setD] = useState<FinanceData | null>(null);
  useEffect(() => { void api<FinanceData>('admin/finance', {}).then((r) => { if (r.ok) setD(r.data); }); }, []);
  if (!d) return null;
  const go = (status: string) => { ordersPreset.status = status; ordersPreset.q = ''; onOpen('orders'); };
  return (
    <div data-testid="finance">
      <Section title={t('adm.fin_wait')}>
        <Cell title={t('adm.fin_verify')} subtitle={d.to_verify.n ? czk(d.to_verify.sum) : undefined} after={<b data-testid="fin-verify">{d.to_verify.n}</b>} chevron onClick={() => onOpen('payments')} />
        <Cell title={t('adm.fin_return')} subtitle={d.to_return.n ? czk(d.to_return.sum) : undefined} after={<b data-testid="fin-return">{d.to_return.n}</b>} chevron onClick={() => go('refund_due')} />
        <Cell title={t('adm.fin_open')} after={<b data-testid="fin-open">{czk(d.outstanding)}</b>} chevron onClick={() => go('unpaid')} />
        <Cell title={t('adm.fin_vouchers')} after={czk(d.vouchers)} />
      </Section>
      <Section title={t('adm.fin_30')}>
        <Cell title={t('adm.fin_earned')} after={czk(d.earned)} />
        <Cell title={t('adm.fin_paid')} subtitle={t('adm.fin_n_pay', { n: d.paid.n })} after={czk(d.paid.sum)} chevron onClick={() => onOpen('payments')} />
        <Cell title={t('adm.fin_returned')} after={czk(d.returned)} />
      </Section>
      {d.payments.length > 0 && (
        <Section title={t('adm.fin_last_pay')}>
          {d.payments.map((p) => <Cell title={`${czk(p.amount)} · ${p.name}`} subtitle={`SS ${p.ss} · VS ${p.vs} · ${p.date}`} />)}
        </Section>
      )}
      {d.refunds.length > 0 && (
        <Section title={t('adm.fin_last_ref')}>
          {d.refunds.map((p) => <Cell title={`${czk(p.amount)} · ${p.name}`} subtitle={[`SS ${p.ss}`, `VS ${p.vs}`, p.account ? `${t('adm.ord_return_to')} ${p.account}` : '', p.date].filter(Boolean).join(' · ')} />)}
        </Section>
      )}
    </div>
  );
}
