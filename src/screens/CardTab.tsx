import { useEffect, useRef, useState } from 'preact/hooks';
import { api, newOpId } from '../api';
import { czk, dayLong, todayIso } from '../format';
import { t } from '../i18n';
import type { Ctx } from '../nav';
import { openLink } from '../tg';
import type { OpItem, OpType, OpsPage } from '../types';
import { WalletCard } from '../ui/Card';
import { Button, Cell, Chip, Section, Segmented, Sheet, Skeleton } from '../ui/components';
import { CopyCell } from '../ui/CopyCell';
import { Icon, type IconName } from '../ui/Icon';

type Filter = 'all' | 'payments' | 'vouchers' | 'refunds';
const FILTERS: Filter[] = ['all', 'payments', 'vouchers', 'refunds'];
const ICON: Record<OpType, IconName> = {
  payment: 'wallet', partial: 'wallet', paid_studio: 'check', refund: 'repeat', voucher_in: 'gift', voucher_used: 'scissors', voucher_expired: 'clock',
  gift_sent: 'gift', gift_request: 'gift', gift_received: 'gift', request: 'bag', loyalty: 'star',
};
const dmy = (iso: string): string => `${Number(iso.slice(8, 10))}.${Number(iso.slice(5, 7))}.${iso.slice(0, 4)}`;
const yesterday = (iso: string): string => new Date(Date.parse(`${iso}T12:00:00Z`) - 86400000).toISOString().slice(0, 10);

const amountText = (o: OpItem): string => (o.type === 'loyalty' && o.pct ? `−${o.pct} %` : o.amount === null || o.amount === 0 ? '' : `${o.amount > 0 ? '+' : '−'}${czk(Math.abs(o.amount))}`);
const statusText = (o: OpItem): string => (o.type === 'partial' ? t('op.s_partial_done', { paid: czk(Math.abs(o.amount ?? 0)), due: czk(o.pct ?? 0) }) : t(`op.s_${o.type}_${o.status}`));

export function CardScreen({ ctx }: { ctx: Ctx }) {
  const { boot } = ctx;
  const card = boot.card;
  const [filter, setFilter] = useState<Filter>('all');
  const [items, setItems] = useState<OpItem[] | null>(null);
  const [next, setNext] = useState<number | null>(null);
  const [counts, setCounts] = useState<OpsPage['counts'] | null>(null);
  const [failed, setFailed] = useState(false);
  const [rev, setRev] = useState(0);
  const [sel, setSel] = useState<OpItem | null>(null);
  const [flow, setFlow] = useState<'self' | 'gift' | 'redeem' | null>(null);
  const [details, setDetails] = useState<typeof import('./CardDetails') | null>(null);
  const [detailsOpen, setDetailsOpen] = useState(false);
  useEffect(() => { document.body.classList.toggle('flow-open', flow !== null); return () => document.body.classList.remove('flow-open'); }, [flow]);
  useEffect(() => {
    let live = true;
    setFailed(false);
    void api<OpsPage>('card/ops', { filter, offset: 0 }).then((r) => {
      if (!live) return;
      if (!r.ok) { setFailed(true); setItems([]); return; }
      setItems(r.data.items); setNext(r.data.next); setCounts(r.data.counts);
    });
    return () => { live = false; };
  }, [filter, rev]);
  async function more() {
    if (next === null) return;
    const r = await api<OpsPage>('card/ops', { filter, offset: next });
    if (r.ok) { setItems((x) => [...(x ?? []), ...r.data.items]); setNext(r.data.next); }
  }
  function openDetails() {
    setDetailsOpen(true);
    if (!details) void import('./CardDetails').then((m) => setDetails(() => m));
  }
  const today = todayIso(boot.config.server_time, boot.config.tz);
  const groups: { date: string; rows: OpItem[] }[] = [];
  for (const o of items ?? []) { const g = groups[groups.length - 1]; if (g && g.date === o.date) g.rows.push(o); else groups.push({ date: o.date, rows: [o] }); }
  const dayLabel = (d: string): string => (d === today ? t('ops.today') : d === yesterday(today) ? t('ops.yesterday') : dayLong(d));
  const vouchersOn = !!boot.vouchers;
  const act = (icon: IconName, label: string, on: () => void, id: string) => (
    <button data-testid={`qa-${id}`} onClick={on}><span class="qa-ic"><Icon name={icon} /></span><span class="qa-lb">{label}</span></button>
  );
  return (
    <div class="page" data-testid="card-tab">
      {card && <WalletCard card={card} />}
      {card && <div class="wcard-hint"><button class="link" data-testid="card-details-link" onClick={openDetails}>{t('card.details')}</button></div>}
      <div class="qa">
        {vouchersOn && act('bag', t('qa.buy'), () => setFlow('self'), 'buy')}
        {vouchersOn && act('key', t('qa.redeem'), () => setFlow('redeem'), 'redeem')}
        {vouchersOn && act('gift', t('qa.gift'), () => setFlow('gift'), 'gift')}
        {act('calendar', t('qa.book'), () => ctx.push({ k: 'services' }), 'book')}
      </div>
      <div class="ops-chips" role="group" aria-label={t('ops.title')}>
        {FILTERS.map((f) => <Chip label={t(`ops.f_${f}`)} selected={filter === f} onClick={() => setFilter(f)} />)}
      </div>
      <div data-testid="ops">
        {items === null && <Skeleton lines={4} />}
        {failed && <div class="ops-empty">{t('err.generic')}</div>}
        {items && !failed && items.length === 0 && (
          <div class="ops-empty" data-testid="ops-empty">
            <span>{t(filter === 'all' ? 'ops.empty' : 'ops.empty_filter')}</span>
            {filter === 'all' ? <Button onClick={() => ctx.push({ k: 'services' })}>{t('home.book')}</Button> : <Button secondary onClick={() => setFilter('all')}>{t('ops.f_all')}</Button>}
          </div>
        )}
        {groups.map((g) => (
          <section>
            <div class="ops-day">{dayLabel(g.date)}</div>
            {g.rows.map((o) => (
              <button class="op" data-testid="op" data-type={o.type} data-status={o.status} onClick={() => setSel(o)}>
                <span class="op-ic"><Icon name={ICON[o.type]} /></span>
                <span class="op-main">
                  <span class="op-title">{t(`op.t_${o.type}`)}{o.title ? ` · ${o.title}` : ''}</span>
                  <span class="op-sub"><span class={`op-chip ${o.status}`}>{statusText(o)}</span></span>
                </span>
                <span class={`op-amt${(o.amount ?? 0) > 0 ? ' plus' : ''}`}>{amountText(o)}</span>
              </button>
            ))}
          </section>
        ))}
        {next !== null && <div class="cta"><Button secondary onClick={() => void more()}>{t('ops.more')}</Button></div>}
      </div>
      {counts && null}
      <OpSheet op={sel} onClose={() => setSel(null)} />
      {(flow === 'self' || flow === 'gift') && <PurchaseFlow key={flow} ctx={ctx} kind={flow} onClose={(sent) => { setFlow(null); if (sent) { setFilter('all'); setRev((x) => x + 1); } }} />}
      {flow === 'redeem' && <RedeemSheet ctx={ctx} onClose={(added) => { setFlow(null); if (added) { void ctx.reload(); setRev((x) => x + 1); } }} />}
      {details && <details.CardDetails open={detailsOpen} onClose={() => setDetailsOpen(false)} />}
    </div>
  );
}

function OpSheet({ op, onClose }: { op: OpItem | null; onClose: () => void }) {
  const [last, setLast] = useState<OpItem | null>(null);
  useEffect(() => { if (op) setLast(op); }, [op]);
  const o = op ?? last;
  return (
    <Sheet open={!!op} onClose={onClose} title={o ? t(`op.t_${o.type}`) : undefined}>
      {o && (
        <div data-testid="op-detail">
          <div class="flow-amount-big">{amountText(o) || statusText(o)}</div>
          <Section>
            <Cell title={t('opd.status')} after={statusText(o)} />
            <Cell title={t('opd.date')} after={`${dmy(o.date)}, ${o.time}`} />
            {o.title && <Cell title={t('opd.service')} after={o.title} />}
            {o.visit && <Cell title={t('opd.visit')} after={`${dmy(o.visit.date)}, ${o.visit.time}`} />}
            {o.visit?.staff && <Cell title={t('opd.master')} after={o.visit.staff} />}
            {o.voucher && <Cell title={t('opd.voucher')} after={`•••• ${o.voucher}`} />}
            {o.gift?.to && <Cell title={t('opd.gift_to')} after={o.gift.to} />}
            {o.gift?.message && <Cell title={t('opd.gift_msg')} subtitle={o.gift.message} />}
          </Section>
          {(o.ss || o.vs) && <Section>{o.ss && <CopyCell label={t('ord.ss')} value={o.ss} testid="op-ss" />}{o.vs && <CopyCell label={t('ord.vs')} value={o.vs} testid="op-vs" />}</Section>}
          {o.timeline.length > 0 && (
            <Section title={t('opd.timeline')}>
              <div class="tl" data-testid="timeline">{o.timeline.map((s) => <div><span>{t(`opd.tl_${s.key}`)}</span><span>{dmy(s.date)}, {s.time}</span></div>)}</div>
            </Section>
          )}
          {o.gift?.link && <Button onClick={() => openLink(`https://t.me/share/url?url=${encodeURIComponent(o.gift!.link!)}&text=${encodeURIComponent(t('gift.share_text'))}`)}>{t('gift.share')}</Button>}
          <Button secondary onClick={onClose}>{t('short.done')}</Button>
        </div>
      )}
    </Sheet>
  );
}

function PurchaseFlow({ ctx, kind, onClose }: { ctx: Ctx; kind: 'self' | 'gift'; onClose: (sent: boolean) => void }) {
  const min = ctx.boot.vouchers?.min ?? 100;
  const services = ctx.boot.categories.flatMap((c) => c.services);
  const [step, setStep] = useState<'what' | 'who' | 'sum' | 'done'>('what');
  const [mode, setMode] = useState<'amount' | 'service'>('amount');
  const [amount, setAmount] = useState('');
  const [service, setService] = useState<number | null>(null);
  const [to, setTo] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const op = useRef(newOpId());
  const value = Math.round(Number(amount) || 0);
  const svc = services.find((s) => s.id === service);
  const whatOk = mode === 'amount' ? value >= min : !!svc;
  const whoOk = kind === 'self' || to.trim().length > 0;
  const what = mode === 'amount' ? czk(value) : svc?.name ?? '';
  async function send() {
    setBusy(true); setError('');
    const body: Record<string, unknown> = { kind, ...(mode === 'amount' ? { amount: value } : { service }), ...(kind === 'gift' ? { recipient: to.trim(), message: msg.trim() } : {}) };
    const r = await api<{ id: number }>('purchase/create', body, op.current);
    setBusy(false);
    if (r.ok) { setStep('done'); return; }
    setError(t(!r.ok && r.status === 429 ? 'flow.limit' : 'err.generic'));
  }
  const title = t(kind === 'gift' ? 'flow.gift_title' : 'flow.buy_title');
  return (
    <Sheet open onClose={() => onClose(step === 'done')} title={title}>
      <div data-testid="flow" data-step={step}>
        {step === 'what' && (
          <>
            <Segmented options={[{ value: 'amount', label: t('flow.amount') }, { value: 'service', label: t('flow.service') }]} value={mode} onChange={setMode} />
            {mode === 'amount' ? (
              <>
                <div class="flow-amounts">{[500, 1000, 1500, 2000].map((n) => <Chip label={czk(n)} selected={value === n} onClick={() => setAmount(String(n))} />)}</div>
                <div class="vch-row"><input aria-label={t('gift.amount')} placeholder={t('gift.amount_min', { n: min })} inputMode="numeric" value={amount} onInput={(e) => setAmount((e.target as HTMLInputElement).value.replace(/\D/g, '').slice(0, 5))} /></div>
              </>
            ) : (
              <Section>{services.map((s) => <Cell title={s.name} after={czk(s.price)} selected={service === s.id} onClick={() => setService(s.id)} />)}</Section>
            )}
            <Button disabled={!whatOk} onClick={() => setStep(kind === 'gift' ? 'who' : 'sum')}>{t('flow.next')}</Button>
          </>
        )}
        {step === 'who' && (
          <>
            <div class="vch-row"><input aria-label={t('flow.to')} placeholder={t('flow.to')} maxLength={60} value={to} onInput={(e) => setTo((e.target as HTMLInputElement).value)} /></div>
            <div class="vch-row"><input aria-label={t('flow.msg')} placeholder={t('flow.msg')} maxLength={200} value={msg} onInput={(e) => setMsg((e.target as HTMLInputElement).value)} /></div>
            <Button disabled={!whoOk} onClick={() => setStep('sum')}>{t('flow.next')}</Button>
            <Button secondary onClick={() => setStep('what')}>{t('short.back')}</Button>
          </>
        )}
        {step === 'sum' && (
          <>
            <Section>
              <Cell title={t('flow.what')} after={what} />
              {kind === 'gift' && <Cell title={t('opd.gift_to')} after={to.trim()} />}
              {kind === 'gift' && msg.trim() && <Cell title={t('opd.gift_msg')} subtitle={msg.trim()} />}
            </Section>
            <div class="note">{t('flow.note')}</div>
            {error && <div class="note" data-testid="flow-error">{error}</div>}
            <Button disabled={busy} onClick={() => void send()}>{t('flow.send')}</Button>
            <Button secondary onClick={() => setStep(kind === 'gift' ? 'who' : 'what')}>{t('short.back')}</Button>
          </>
        )}
        {step === 'done' && (
          <>
            <div class="note" data-testid="flow-done">{t(kind === 'gift' ? 'flow.done_gift' : 'flow.done_self')}</div>
            <Button onClick={() => onClose(true)}>{t('short.done')}</Button>
          </>
        )}
      </div>
    </Sheet>
  );
}

function RedeemSheet({ ctx, onClose }: { ctx: Ctx; onClose: (added: boolean) => void }) {
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function go() {
    setBusy(true); setError('');
    const r = await api<{ outcome: string }>('voucher/claim', { code: code.trim() }, newOpId());
    setBusy(false);
    if (!r.ok) { setError(t('err.generic')); return; }
    if (r.data.outcome === 'ok') { ctx.toast(t('redeem.ok')); onClose(true); return; }
    setError(t(r.data.outcome === 'too_many' ? 'redeem.too_many' : 'redeem.invalid'));
  }
  return (
    <Sheet open onClose={() => onClose(false)} title={t('qa.redeem')}>
      <div data-testid="flow" data-step="redeem">
        <div class="vch-row"><input aria-label={t('redeem.code')} placeholder={t('redeem.code')} autocapitalize="characters" spellcheck={false} maxLength={40} value={code} onInput={(e) => setCode((e.target as HTMLInputElement).value)} /></div>
        {error && <div class="note" data-testid="flow-error">{error}</div>}
        <Button disabled={busy || code.trim().length < 4} onClick={() => void go()}>{t('redeem.go')}</Button>
        <Button secondary onClick={() => onClose(false)}>{t('short.cancel')}</Button>
      </div>
    </Sheet>
  );
}
