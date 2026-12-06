import { FinanceOverview } from './FinanceOverview';
import { useCallback, useEffect, useState } from 'preact/hooks';
import { api, newOpId } from '../api';
import { czk, dayMonth } from '../format';
import { t } from '../i18n';
import { confirmNative, haptic } from '../tg';
import { Button, Cell, Chip, Empty, Section, Segmented, Skeleton } from '../ui/components';
import type { AdminBoot, ReportData, SeriesRow } from './types';

const PRESETS = ['today', 'yesterday', 'week', 'last_week', 'month', 'last_month', 'year', 'all', 'custom'] as const;
const dmy = (iso: string): string => `${Number(iso.slice(8, 10))}.${Number(iso.slice(5, 7))}.${iso.slice(0, 4)}`;
const keyLabel = (k: string): string => (k.length === 7 ? `${Number(k.slice(5, 7))}/${k.slice(2, 4)}` : `${Number(k.slice(8, 10))}.${Number(k.slice(5, 7))}.`);
const val = (e: Event) => (e.target as HTMLInputElement).value;

/** Bars drawn by hand (no chart library): earnings solid, cash hatched, so they differ without colour. The table below holds the numbers. */
function Bars({ rows, cash }: { rows: SeriesRow[]; cash: boolean }) {
  const shown = rows.slice(-14);
  const max = Math.max(1, ...shown.map((r) => Math.max(r.earned, r.cash ?? 0)));
  const w = 320, h = 120, slot = w / Math.max(1, shown.length), bar = Math.min(18, slot / (cash ? 2.4 : 1.4));
  return (
    <div class="chart" data-testid="chart">
      <svg viewBox={`0 0 ${w} ${h + 16}`} role="img" aria-label={t('adm.rp_chart')}>
        <defs><pattern id="hatch" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="5" height="5" fill="var(--wait)" opacity=".35" /><rect width="2" height="5" fill="var(--wait)" /></pattern></defs>
        {shown.map((r, i) => {
          const x = i * slot + slot / 2, eh = (r.earned / max) * h, ch = ((r.cash ?? 0) / max) * h;
          return (
            <g>
              <rect x={cash ? x - bar : x - bar / 2} y={h - eh} width={bar} height={eh} fill="var(--info)" rx="2" />
              {cash && <rect x={x + 1} y={h - ch} width={bar} height={ch} fill="url(#hatch)" rx="2" />}
              {(shown.length <= 8 || i % 2 === 0) && <text x={x} y={h + 12} text-anchor="middle" font-size="9" fill="var(--tg-hint)">{keyLabel(r.key)}</text>}
            </g>
          );
        })}
      </svg>
      <div class="chart-key"><span><i class="k-earn" />{t('adm.rp_earned')}</span>{cash && <span><i class="k-cash" />{t('adm.rp_cash')}</span>}</div>
    </div>
  );
}

function Totals({ rows }: { rows: [string, string, string?][] }) {
  return <div class="kpis">{rows.map(([label, value, id]) => <div class="kpi" data-testid={id}><span>{label}</span><b>{value}</b></div>)}</div>;
}

/**
 * Finance (owner and administrators) or "my earnings" (a person). The server decides what each role is sent; this screen only shows it.
 * `staff` starts it on one person's detail.
 */
export function Reports({ boot, toast, mine, staff: fixed, onOpen }: { onOpen?: (s: 'payments' | 'orders') => void; boot: AdminBoot; toast: (s: string) => void; mine?: boolean; staff?: number }) {
  const [preset, setPreset] = useState<(typeof PRESETS)[number]>('month');
  const [from, setFrom] = useState(boot.config.today);
  const [to, setTo] = useState(boot.config.today);
  const [group, setGroup] = useState<'day' | 'week' | 'month'>('day');
  const [staff, setStaff] = useState(fixed ?? 0);
  const [service, setService] = useState(0);
  const [status, setStatus] = useState('');
  const [pay, setPay] = useState('');
  const [d, setD] = useState<ReportData | null>(null);
  const [failed, setFailed] = useState(false);
  const [out, setOut] = useState({ amount: '', date: boot.config.today, note: '' });
  const ownView = mine || !boot.can_manage;
  const active = [!fixed && staff > 0, service > 0, status !== '', pay !== ''].filter(Boolean).length;

  const load = useCallback(async () => {
    if (preset === 'custom' && from > to) return;
    setFailed(false);
    const r = await api<ReportData>('admin/reports', { preset, group, ...(preset === 'custom' ? { from, to } : {}), ...(staff ? { staff } : {}), ...(service ? { service } : {}), ...(status ? { status } : {}), ...(pay ? { pay } : {}), ...(mine ? { mine: true } : {}) });
    if (r.ok) setD(r.data); else { setD(null); setFailed(true); }
  }, [preset, from, to, group, staff, service, status, pay, mine]);
  useEffect(() => { void load(); }, [load]);

  async function addPayout() {
    const amount = Math.round(Number(out.amount));
    if (!(amount > 0) || !staff) { toast(t('adm.bk_err_amount')); return; }
    const r = await api('admin/payouts/add', { staff, amount, date: out.date, note: out.note }, newOpId());
    if (!r.ok) { haptic.error(); toast(t('err.network')); return; }
    haptic.success(); setOut({ ...out, amount: '', note: '' }); toast(t('adm.saved')); await load();
  }
  async function removePayout(id: number) {
    if (!(await confirmNative(t('adm.rp_payout_del')))) return;
    const r = await api('admin/payouts/delete', { id }, newOpId());
    if (r.ok) { haptic.success(); await load(); } else toast(t('err.network'));
  }

  const select = (label: string, value: string, set: (v: string) => void, options: [string, string][]) => (
    <label class="field"><span>{label}</span><select value={value} onChange={(e) => set(val(e))}>{options.map(([v, l]) => <option value={v}>{l}</option>)}</select></label>
  );
  const s = d?.scope === 'studio' ? d : null;
  const m = d?.scope === 'mine' ? d : null;
  return (
    <div class="page">
      <h1 class="large">{t(ownView ? 'adm.rp_mine' : 'adm.rp_title')}</h1>
      {!ownView && onOpen && <FinanceOverview onOpen={onOpen} />}
      <div class="week" data-testid="rp-presets">{PRESETS.map((p) => <Chip label={t(`adm.rp_${p}`)} selected={preset === p} onClick={() => setPreset(p)} />)}</div>
      {preset === 'custom' && (
        <Section>
          <label class="field"><span>{t('adm.from')}</span><input type="date" value={from} onInput={(e) => setFrom(val(e))} /></label>
          <label class="field"><span>{t('adm.to')}</span><input type="date" value={to} onInput={(e) => setTo(val(e))} /></label>
        </Section>
      )}
      <div class="note rp-range" data-testid="rp-range">{preset === 'all' ? t('adm.rp_all') : d ? `${dmy(d.range.from)} – ${dmy(d.range.to)}` : '…'}</div>
      <Segmented value={group} onChange={setGroup} options={(['day', 'week', 'month'] as const).map((g) => ({ value: g, label: t(`adm.rp_by_${g}`) }))} />
      {!d && !failed && <Skeleton lines={5} />}
      {failed && <Empty title={t('err.network')} action={<Button onClick={() => void load()}>{t('btn.retry')}</Button>} />}
      {s && (
        <>
          <Totals rows={[[t('adm.rp_value'), czk(s.totals.value), 'k-value'], [t('adm.rp_studio'), czk(s.totals.studio), 'k-studio'], [t('adm.rp_masters_share'), czk(s.totals.master), 'k-master'], [t('adm.rp_cash'), czk(s.totals.cash), 'k-cash'],
            [t('adm.rp_expected'), czk(s.totals.expected), 'k-expected'], [t('adm.rp_outstanding'), czk(s.totals.outstanding), 'k-out'], [t('adm.rp_refunds'), czk(s.totals.refunds)], [t('adm.rp_paid_out'), czk(s.totals.paid_out)]]} />
          <div class="note">{t('adm.rp_note', { n: s.totals.n })}</div>
        </>
      )}
      {m && (
        <>
          <Totals rows={[[t('adm.rp_your'), czk(m.totals.master), 'k-master'], [t('adm.rp_value'), czk(m.totals.value), 'k-value'], [t('adm.rp_studio'), czk(m.totals.studio), 'k-studio'], [t('adm.rp_expected'), czk(m.totals.expected), 'k-expected'], [t('adm.rp_paid_out'), czk(m.totals.paid_out)]]} />
          <div class="note">{t('adm.rp_note', { n: m.totals.n })}</div>
        </>
      )}
      <details class="rp-filters" data-testid="rp-filters" open={active > 0}>
        <summary>{t('adm.rp_filters')}{active > 0 ? ` (${active})` : ''}</summary>
      <Section>
        {!ownView && boot.staff.length > 1 && select(t('adm.staff'), String(staff), (v) => setStaff(Number(v)), [['0', t('adm.all')], ...boot.staff.map((x) => [String(x.id), x.name || t('staff.default')] as [string, string])])}
        {select(t('adm.rp_service'), String(service), (v) => setService(Number(v)), [['0', t('adm.all')], ...boot.services.filter((x) => !x.is_addon && !x.staff_only).map((x) => [String(x.id), x.name] as [string, string])])}
        {select(t('adm.rp_status'), status, setStatus, [['', t('adm.rp_st_default')], ...['completed', 'confirmed', 'pending', 'no_show', 'cancelled'].map((x) => [x, t('st.' + (x === 'cancelled' ? 'cancelled_client' : x))] as [string, string])])}
        {!ownView && select(t('adm.rp_pay'), pay, setPay, [['', t('adm.all')], ...['paid', 'partial', 'unpaid'].map((x) => [x, t(`adm.bk_st_${x}`)] as [string, string])])}
      </Section>
      </details>
      {d && d.series.length === 0 && d.items.length === 0 && <Empty title={t('adm.rp_empty')} text={t('adm.rp_empty_hint')} icon="calendar" />}
      {d && d.series.length > 0 && (
        <>
          <Bars rows={d.series} cash={!!s} />
          <Section>
            <table class="rp-table" data-testid="rp-series">
              <thead><tr><th /><th>{t('adm.rp_earned')}</th>{s && <th>{t('adm.rp_cash')}</th>}</tr></thead>
              <tbody>{d.series.map((r) => <tr><td>{keyLabel(r.key)}</td><td>{czk(r.earned)}</td>{s && <td>{czk(r.cash ?? 0)}</td>}</tr>)}</tbody>
            </table>
          </Section>
        </>
      )}
      {s && s.masters.length > 0 && (
        <Section title={t('adm.rp_per_master')}>
          {s.masters.map((x) => <Cell title={x.name} subtitle={`${t('adm.rp_n', { n: x.n })} · ${t('adm.rp_studio')} ${czk(x.studio)} · ${t('adm.rp_masters_share')} ${czk(x.master)} · ${t('adm.rp_cash')} ${czk(x.cash)}`} after={czk(x.value)} chevron onClick={() => setStaff(x.id)} />)}
          {staff > 0 && <Cell title={t('adm.rp_everyone')} onClick={() => setStaff(0)} />}
        </Section>
      )}
      {s && s.services.length > 0 && <Section title={t('adm.rp_per_service')}>{s.services.map((x) => <Cell title={x.name} subtitle={t('adm.rp_n', { n: x.n })} after={czk(x.value)} />)}</Section>}
      {s && s.clients.length > 0 && <Section title={t('adm.rp_per_client')}>{s.clients.map((x) => <Cell title={x.name} subtitle={`${t('adm.rp_n', { n: x.n })} · ${t('adm.rp_cash')} ${czk(x.cash)}`} after={czk(x.value)} />)}</Section>}
      {d && d.items.length > 0 && (
        <Section title={t('adm.rp_items')} footer={d.more ? t('adm.rp_more', { n: d.more }) : undefined}>
          {d.items.map((x) => <Cell title={`${x.client} · ${x.service}`} subtitle={`${dayMonth(x.date)} ${x.time} · ${t('st.' + x.status)} · ${czk(x.price)}${x.bp ? ` · ${x.bp / 100} % = ${czk(x.studio)}` : ''}`}
            after={<span class="rp-after"><small>{t(m ? 'adm.rp_your' : 'adm.rp_masters_share')}</small><b>{czk(x.master)}</b></span>} />)}
        </Section>
      )}
      {m && m.payouts.length > 0 && <Section title={t('adm.rp_paid_out')}>{m.payouts.map((p) => <Cell title={czk(p.amount)} subtitle={`${dayMonth(p.date)}${p.note ? ' · ' + p.note : ''}`} />)}</Section>}
      {s && (
        <Section title={t('adm.rp_paid_out')} footer={staff ? undefined : t('adm.rp_payout_pick')}>
          {s.payouts.map((p) => <Cell title={`${czk(p.amount)} · ${p.name}`} subtitle={`${dayMonth(p.date)}${p.note ? ' · ' + p.note : ''}`} after={t('adm.remove')} onClick={() => void removePayout(p.id)} />)}
          {staff > 0 && (
            <>
              <label class="field"><span>{t('adm.bk_amount')}</span><input inputMode="numeric" value={out.amount} onInput={(e) => setOut({ ...out, amount: val(e) })} /></label>
              <label class="field"><span>{t('adm.rp_payout_date')}</span><input type="date" value={out.date} onInput={(e) => setOut({ ...out, date: val(e) })} /></label>
              <label class="field"><span>{t('adm.rp_payout_note')}</span><input maxLength={200} value={out.note} onInput={(e) => setOut({ ...out, note: val(e) })} /></label>
              <Button secondary onClick={() => void addPayout()}>{t('adm.rp_payout_add')}</Button>
            </>
          )}
        </Section>
      )}
    </div>
  );
}
