import { useCallback, useEffect, useRef, useState } from 'preact/hooks';
import { api } from '../api';
import { czk, dayMonth } from '../format';
import { t } from '../i18n';
import type { OrderRow } from './types';
import type { AdmAppt, BookingData } from './types';
import { Button, Chip, Section } from '../ui/components';
import { ApptCard } from './ApptCard';
import { Shell } from './Shell';
import type { Ctx } from './useSettings';

/** Set by a link from another screen (the finance page): the list opens with this status or search once. */
export const ordersPreset: { status?: string; q?: string } = {};

const STATUSES = ['paid', 'partial', 'unpaid', 'refund_due', 'refunded'] as const;

/** Orders: one row per booked service, found by order number (SS), client number (VS), name, amount or date. Tap = the booking sheet with the order in full. */
export function OrdersScreen({ c }: { c: Ctx }) {
  const [q, setQ] = useState(() => { const v = ordersPreset.q ?? ''; ordersPreset.q = ''; return v; });
  const [status, setStatus] = useState<string>(() => { const v = ordersPreset.status ?? ''; ordersPreset.status = ''; return v; });
  const [staff, setStaff] = useState(0);
  const [service, setService] = useState(0);
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [items, setItems] = useState<OrderRow[] | null>(null);
  const [next, setNext] = useState<number | null>(null);
  const [card, setCard] = useState<AdmAppt | null>(null);
  const seq = useRef(0);
  const body = (offset: number) => ({ q: q.trim(), status, ...(staff ? { staff } : {}), ...(service ? { service } : {}), ...(from ? { from } : {}), ...(to ? { to } : {}), offset });
  const load = useCallback(async () => {
    const my = ++seq.current;
    const r = await api<{ items: OrderRow[]; next: number | null }>('admin/orders', body(0));
    if (my !== seq.current) return;                       // a newer search is already running
    if (r.ok) { setItems(r.data.items); setNext(r.data.next); } else { setItems([]); c.toast(t('err.generic')); }
  }, [q, status, staff, service, from, to]);
  useEffect(() => { const h = setTimeout(() => void load(), q ? 250 : 0); return () => clearTimeout(h); }, [load]);
  async function more() {
    if (next === null) return;
    const r = await api<{ items: OrderRow[]; next: number | null }>('admin/orders', body(next));
    if (r.ok) { setItems((x) => [...(x ?? []), ...r.data.items]); setNext(r.data.next); }
  }
  async function open(id: number) {
    const r = await api<BookingData>('admin/booking', { id });
    if (r.ok) setCard(r.data.appointment); else c.toast(t('err.generic'));
  }
  const mains = c.boot.services.filter((s) => !s.is_addon);
  const many = c.boot.staff.filter((s) => s.active).length > 1;
  return (
    <Shell title={t('adm.ord_title')} onBack={() => c.open(null)}>
      <label class="field"><span>{t('adm.ord_search')}</span><input type="search" data-testid="ord-search" placeholder={t('adm.ord_search_hint')} value={q} onInput={(e) => setQ((e.target as HTMLInputElement).value)} /></label>
      <div class="ops-chips" role="group" aria-label={t('adm.ord_status')}>
        <Chip label={t('adm.ord_all')} selected={status === ''} onClick={() => setStatus('')} />
        {STATUSES.map((s) => <Chip label={t(`ord.st_${s}`)} selected={status === s} onClick={() => setStatus(s)} />)}
      </div>
      <div class="ord-filters">
        {many && <label class="field"><span>{t('adm.ord_master')}</span><select value={staff} onChange={(e) => setStaff(Number((e.target as HTMLSelectElement).value))}><option value={0}>{t('adm.ord_any')}</option>{c.boot.staff.filter((s) => s.active).map((s) => <option value={s.id} key={s.id}>{s.name}</option>)}</select></label>}
        <label class="field"><span>{t('adm.ord_service')}</span><select value={service} onChange={(e) => setService(Number((e.target as HTMLSelectElement).value))}><option value={0}>{t('adm.ord_any')}</option>{mains.map((s) => <option value={s.id} key={s.id}>{s.name}</option>)}</select></label>
        <label class="field"><span>{t('adm.ord_from')}</span><input type="date" value={from} onInput={(e) => setFrom((e.target as HTMLInputElement).value)} /></label>
        <label class="field"><span>{t('adm.ord_to')}</span><input type="date" value={to} onInput={(e) => setTo((e.target as HTMLInputElement).value)} /></label>
      </div>
      <div data-testid="orders">
        {items && items.length === 0 && <div class="note" data-testid="ord-empty">{t('adm.ord_none')}</div>}
        <Section>
          {(items ?? []).map((o) => (
            <button class="op ord-row" data-testid="ord-row" data-ss={o.ss} data-status={o.status} onClick={() => void open(o.id)}>
              <span class="op-main">
                <span class="op-title"><b>{o.ss}</b> · {o.client}</span>
                <span class="op-sub">{dayMonth(o.date)} {o.time} · {o.service}{o.staff ? ` · ${o.staff}` : ''}</span>
                <span class="op-sub"><span class={`op-chip ${o.status === 'paid' ? '' : 'pending'}`}>{t(`ord.st_${o.status}`)}</span>{o.cancelled && <span class="op-chip">{t('adm.ord_cancelled')}</span>}</span>
              </span>
              <span class="op-amt ord-amt"><span>{czk(o.price)}</span><small>{t('adm.ord_paid_open', { paid: czk(o.paid), open: czk(o.outstanding) })}</small></span>
            </button>
          ))}
        </Section>
        {next !== null && <div class="cta"><Button secondary onClick={() => void more()}>{t('ops.more')}</Button></div>}
      </div>
      <ApptCard open={card !== null} appt={card} boot={c.boot} tz={c.boot.config.tz} onClose={() => setCard(null)} toast={c.toast} reload={async () => { await load(); await c.reloadBoot(); }} onMove={() => setCard(null)} />
    </Shell>
  );
}
