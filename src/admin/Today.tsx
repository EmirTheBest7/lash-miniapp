import { useCallback, useEffect, useState } from 'preact/hooks';
import { api, newOpId } from '../api';
import { czk, dayLong, dayMonth } from '../format';
import { t } from '../i18n';
import { haptic } from '../tg';
import { Button, Cell, Empty, Section, Skeleton } from '../ui/components';
import { ApptCard } from './ApptCard';
import type { AdminBoot, TodayAppt, TodayData } from './types';

/** The home screen of the studio: what happens today and what waits for you. Every row opens the booking itself. */
export function Today({ boot, toast, onCalendar, onRequests, onPayments, onMove, onCount, onSuspicious }: {
  onSuspicious?: () => void;
  boot: AdminBoot; toast: (s: string) => void; onCalendar: () => void; onRequests: () => void; onPayments: () => void; onMove: (a: TodayAppt) => void; onCount: (n: number) => void;
}) {
  const [d, setD] = useState<TodayData | null>(null);
  const [card, setCard] = useState<TodayAppt | null>(null);
  const [failed, setFailed] = useState(false);
  const load = useCallback(async () => {
    const r = await api<TodayData>('admin/today', {});
    if (!r.ok) { setFailed(true); return; }
    setFailed(false); setD(r.data); onCount(r.data.requests_open);
    setCard((c) => (c ? [...r.data.today, ...r.data.pending].find((a) => a.id === c.id) ?? null : c));
  }, []);
  useEffect(() => { void load(); }, [load]);
  if (failed) return <div class="page"><Empty title={t('err.network')} action={<Button onClick={() => void load()}>{t('btn.retry')}</Button>} /></div>;
  if (!d) return <div class="page"><Skeleton lines={6} /></div>;
  const who = (id: number) => (boot.staff.filter((s) => s.active).length > 1 ? boot.staff.find((s) => s.id === id)?.name || t('staff.default') : '');
  const mark = (a: TodayAppt) => (
    <span class="td-marks">
      {a.health === 'has' && <i class="ev-health" title={t('adm.bk_health')}>⚠</i>}
      {a.pay && a.price > 0 && <i class={`ev-pay pay-${a.pay.pending > 0 ? 'claimed' : a.pay.state}`}>{a.pay.pending > 0 ? '?' : a.pay.state === 'paid' ? '✓' : a.pay.state === 'partial' ? '½' : 'Kč'}</i>}
    </span>
  );
  const row = (a: TodayAppt, dated = false) => (
    <div class={`td-row st-${a.status.startsWith('pending') ? 'pending' : 'confirmed'}`}>
      <Cell title={`${dated ? dayMonth(a.date) + ' ' : ''}${a.time} · ${a.client.name}`} subtitle={[a.service, who(a.staff_id), t('st.' + a.status)].filter(Boolean).join(' · ')} after={mark(a)} onClick={() => setCard(a)} />
    </div>
  );
  async function confirm(a: TodayAppt) {
    const r = await api<{ outcome: string }>('admin/appointments/status', { id: a.id, revision: a.rev, action: 'confirm' }, newOpId());
    if (!r.ok) toast(t(r.error.code === 'stale_revision' ? 'err.stale' : 'err.network')); else { haptic.success(); toast(t('adm.saved')); }
    await load();
  }
  const alerts = d.today.filter((a) => a.health === 'has');
  const nextLater = d.next && !d.today.some((a) => a.id === d.next!.id) ? d.next : null;
  const kpis: [string, string, string][] = [
    ...(d.cash_today !== undefined ? [['td-cash', t('adm.td_cash'), czk(d.cash_today)] as [string, string, string]] : []),
    ...(d.mine_today && d.cash_today === undefined ? [['td-earned', t('adm.td_earned'), czk(d.mine_today.earned)] as [string, string, string], ['td-expected', t('adm.td_expected'), czk(d.mine_today.expected)] as [string, string, string]] : []),
    ['td-count', t('adm.td_visits'), String(d.today.length)],
  ];
  return (
    <div class="page" data-testid="today">
      <h1 class="large">{t('adm.td_title')}</h1>
      <div class="note">{dayLong(d.date)}</div>
      <div class="kpis">{kpis.map(([id, label, value]) => <div class="kpi" data-testid={id}><span>{label}</span><b>{value}</b></div>)}</div>
      {alerts.length > 0 && (
        <div class="hl-banner" data-testid="td-alerts"><b>⚠ {t('adm.td_alerts')}</b>{alerts.map((a) => <button class="link" onClick={() => setCard(a)}>{a.time} · {a.client.name}</button>)}</div>
      )}
      {(boot.suspicious_open ?? 0) > 0 && onSuspicious && <Section><Cell icon="shield" title={t('adm.ap_today', { n: boot.suspicious_open ?? 0 })} chevron onClick={onSuspicious} /></Section>}
      {d.pending.length > 0 && (
        <Section title={t('adm.td_pending')}>
          {d.pending.map((a) => <div>{row(a, a.date !== d.date)}<div class="td-act"><button class="vch-apply" onClick={() => void confirm(a)}>{t('adm.confirm')}</button></div></div>)}
        </Section>
      )}
      {d.verify && (d.verify.length > 0 || !!d.refunds) && (
        <Section title={t('adm.td_verify')}>
          {d.verify.map((p) => <Cell title={`${czk(p.amount)} · ${p.name}`} subtitle={t(p.status === 'reported' ? 'adm.bk_claimed' : 'adm.bk_ps_received')} chevron onClick={onPayments} />)}
          {!!d.refunds && <Cell title={t('adm.td_refunds', { n: d.refunds })} chevron onClick={onPayments} />}
        </Section>
      )}
      <Section title={t('adm.td_today')}>
        {d.today.filter((a) => !a.status.startsWith('pending')).map((a) => row(a))}
        {d.today.length === 0 && <Empty title={t('adm.td_none')} icon="calendar" action={<Button secondary onClick={onCalendar}>{t('adm.td_open_cal')}</Button>} />}
      </Section>
      {nextLater && <Section title={t('adm.td_next')}>{row(nextLater, true)}</Section>}
      <Section>
        <Cell icon="mail" title={t('adm.td_questions')} after={d.requests_open > 0 ? <b>{d.requests_open}</b> : undefined} chevron onClick={onRequests} />
      </Section>
      <ApptCard open={card !== null} appt={card} boot={boot} tz={boot.config.tz} onClose={() => setCard(null)} toast={toast} reload={load} onMove={(a) => { setCard(null); onMove({ ...card!, ...a }); }} />
    </div>
  );
}
