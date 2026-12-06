import { ClientStanding } from './ClientStanding';
import { OrderBlock } from '../ui/OrderBlock';
import { useEffect, useState } from 'preact/hooks';
import type { ComponentChildren } from 'preact';
import { api, newOpId } from '../api';
import { czk, dayMonth, duration, money } from '../format';
import { t } from '../i18n';
import { confirmNative, haptic, openTelegramLink } from '../tg';
import { Icon } from '../ui/Icon';
import { Avatar, Button, Cell, Chip, Section, Segmented, Sheet, Skeleton } from '../ui/components';
import { AllergyEdit } from './AllergyEdit';
import { hhmm, minutesOf } from './time';
import type { AdmAppt, AdminBoot, BookingData, MoveData } from './types';

type Fold = 'services' | 'order' | 'payments' | 'allergy' | 'commission' | 'notes';
type HealthAnswer = { mark: string; answer: { state: string; names: string[]; note: string } | null };
type PayForm = { payment: number | null; op: string; method: 'cash' | 'bank' | 'card'; amount: string; date: string; time: string; tx: string; sender: string; alloc: Record<number, string> };

function Folding({ id, title, hint, open, toggle, children }: { id: string; title: string; hint?: string; open: boolean; toggle: () => void; children: ComponentChildren }) {
  return (
    <section class="fold" data-testid={`fold-${id}`}>
      <button class="fold-head" aria-expanded={open} onClick={() => { haptic.select(); toggle(); }}>
        <span class="grow">{title}</span>{hint && <span class="fold-hint">{hint}</span>}<Icon name="chevron" class={`chev${open ? ' down' : ''}`} />
      </button>
      {open && <div class="fold-body">{children}</div>}
    </section>
  );
}

/**
 * The booking sheet: a short summary (who, when, with whom, status, what is still to pay), ONE primary action for the current state, and
 * folding sections. What a master is not given by the server (commission, notes, payer details) is simply not there.
 */
export function ApptCard({ open, appt: a, boot, tz, onClose, toast, reload, onMove }: {
  open: boolean; appt: AdmAppt | null; boot: AdminBoot; tz: string; onClose: () => void; toast: (s: string) => void; reload: () => Promise<void>; onMove: (a: AdmAppt) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [standing, setStanding] = useState<number | null>(null);
  const [d, setD] = useState<BookingData | null>(null);
  const [folds, setFolds] = useState<Record<Fold, boolean>>({ services: true, order: true, payments: false, allergy: false, commission: false, notes: false });
  const [full, setFull] = useState(false);
  const [form, setForm] = useState<PayForm | null>(null);
  const [note, setNote] = useState('');
  const [health, setHealth] = useState<HealthAnswer | null>(null);
  const [editHealth, setEditHealth] = useState(false);
  const loadHealth = (id: number) => api<HealthAnswer>('admin/health', { id }).then((r) => { if (r.ok) setHealth(r.data); });

  useEffect(() => { setForm(null); setNote(''); setFull(false); setFolds({ services: true, order: true, payments: !!a?.pay?.pending, allergy: false, commission: false, notes: false }); setD(null); setHealth(null); setEditHealth(false); }, [a?.id, open]);
  useEffect(() => {
    if (!open || !a) return;
    let live = true;
    void api<HealthAnswer>('admin/health', { id: a.id }).then((r) => { if (live && r.ok) setHealth(r.data); });
    return () => { live = false; };
  }, [open, a?.id]);
  useEffect(() => {
    if (!open || !a) return;
    let live = true;
    void api<BookingData>('admin/booking', { id: a.id }).then((r) => { if (live && r.ok) setD(r.data); });
    return () => { live = false; };
  }, [open, a?.id, a?.rev]);

  if (!a) return <Sheet open={false} onClose={onClose}>{null}</Sheet>;
  const cur = boot.staff.find((s) => s.id === a.staff_id);
  const who = cur?.name || t('staff.default');
  const others = boot.staff.filter((s) => s.active && s.id !== a.staff_id && !s.off.includes(a.service_id));
  const boss = boot.can_manage;
  const bal = d?.balance;
  const pay = a.pay;
  const flip = (k: Fold) => setFolds((f) => ({ ...f, [k]: !f[k] }));

  async function act(action: 'confirm' | 'complete' | 'no_show' | 'cancel') {
    if (busy || !a) return;
    if (action === 'cancel' && !(await confirmNative(t('adm.cancel_confirm', { name: a.client.name })))) return;
    setBusy(true);
    const r = await api<{ outcome: string }>('admin/appointments/status', { id: a.id, revision: a.rev, action }, newOpId());
    setBusy(false);
    if (!r.ok) { toast(t(r.error.code === 'stale_revision' ? 'err.stale' : 'err.network')); await reload(); return; }
    haptic.success(); toast(r.data.outcome === 'ok' ? t('adm.saved') : t('err.generic')); onClose(); await reload();
  }

  async function sendAddress() {
    if (busy || !a) return;
    setBusy(true);
    const r = await api<{ result: string }>('admin/appointments/send-address', { id: a.id }, newOpId());
    setBusy(false);
    if (!r.ok) { toast(t('err.network')); return; }
    const k: Record<string, string> = { queued: 'adm.adr_sent_ok', already: 'adm.adr_already_sent', not_confirmed: 'adm.adr_need_confirm', no_address: 'adm.adr_no_address', unreachable: 'adm.adr_unreachable' };
    if (r.data.result === 'queued') haptic.success(); else haptic.warn();
    toast(t(k[r.data.result] ?? 'err.generic')); await reload();
  }

  async function setPolicy(policy: 'default' | 'always' | 'never') {
    if (busy || !a || policy === a.address_policy) return;
    setBusy(true);
    const r = await api('admin/clients/address-policy', { appt: a.id, policy }, newOpId());
    setBusy(false);
    if (!r.ok) { toast(t('err.network')); return; }
    haptic.success(); toast(t('adm.saved')); await reload();
  }

  async function reassign(staffId: number) {
    if (busy || !a) return;
    setBusy(true);
    const r = await api<MoveData>('admin/appointments/move', { id: a.id, revision: a.rev, start: a.start, staff: staffId }, newOpId());
    setBusy(false);
    if (!r.ok) { toast(t(r.error.code === 'stale_revision' ? 'err.stale' : 'err.network')); await reload(); return; }
    if (r.data.outcome === 'ok') { haptic.success(); toast(t('adm.reassigned')); onClose(); } else { haptic.warn(); toast(t('adm.not_free')); }
    await reload();
  }

  /** "Payment received": for the payment that is waiting, or a new one (cash at the visit). The op id lives with the form: a double tap records once. */
  function startPay() {
    const waiting = d?.payments.find((p) => p.status === 'received' || p.status === 'reported' || p.status === 'awaiting');
    const left = d?.balance.outstanding ?? pay?.outstanding ?? 0;
    setForm({ payment: waiting?.id ?? null, op: newOpId(), method: waiting?.method ?? 'cash', amount: String(waiting?.amount ?? left), date: waiting?.date ?? boot.config.today,
      time: waiting?.time ?? hhmm(minutesOf(boot.config.server_time, tz)), tx: waiting?.bank_tx ?? '', sender: waiting?.sender ?? '', alloc: {} });
    setFolds((f) => ({ ...f, payments: true }));
  }

  async function savePay() {
    if (busy || !a || !form) return;
    const amount = Math.round(Number(form.amount));
    if (!(amount > 0)) { toast(t('adm.bk_err_amount')); return; }
    const parts = Object.entries(form.alloc).map(([id, v]) => [Number(id), Math.round(Number(v))]).filter((x) => x[1]! > 0);
    const body: Record<string, unknown> = { id: a.id, amount, date: form.date, time: form.time, bank_tx: form.tx, sender: form.sender, ...(parts.length ? { allocations: parts } : {}) };
    setBusy(true);
    const r = await api<BookingData>(form.payment ? 'admin/payments/verify' : 'admin/payments/record', form.payment ? { ...body, payment: form.payment } : { ...body, method: form.method }, form.op);
    setBusy(false);
    if (!r.ok) {
      haptic.error();
      toast(t(r.error.code === 'allocation' ? `adm.bk_err_${r.error.message}` : r.error.code === 'stale_revision' ? 'err.stale' : 'err.network'));
      setForm({ ...form, op: newOpId() });
      return;
    }
    haptic.success(); setForm(null); setD(r.data); toast(t('adm.saved')); await reload();
  }

  async function addNote() {
    if (busy || !a || !note.trim()) return;
    setBusy(true);
    const r = await api<BookingData>('admin/booking/note', { id: a.id, text: note.trim() }, newOpId());
    setBusy(false);
    if (!r.ok) { toast(t('err.network')); return; }
    haptic.success(); setNote(''); setD(r.data);
  }

  const pending = a.status === 'pending' || a.status === 'pending_deposit';
  const holds = pending || a.status === 'confirmed';
  const owes = (bal?.outstanding ?? pay?.outstanding ?? 0) > 0;
  const started = a.start <= boot.config.server_time;
  const live = holds || a.status === 'completed';
  const primary = pending ? 'confirm' : boss && live && owes ? 'paid' : a.status === 'confirmed' && started ? 'complete' : null;
  const input = (label: string, value: string, set: (v: string) => void, type: 'text' | 'date' | 'time' = 'text', mode?: 'numeric') => (
    <label class="field"><span>{label}</span>
      {type === 'text' ? <input type="text" inputMode={mode ?? 'text'} value={value} onInput={(e) => set((e.target as HTMLInputElement).value)} />
        : <input type={type} value={value} onInput={(e) => set((e.target as HTMLInputElement).value)} />}
    </label>
  );

  return (
    <Sheet open={open} onClose={onClose} title={a.client.name} full={full}>
      <div class="bk-top" data-testid="bk-summary">
        <Avatar name={who} />
        <div class="grow">
          <div><b>{dayMonth(d?.items.find((i) => i.id === a.id)?.date ?? boot.config.today)}</b> {hhmm(minutesOf(a.start, tz))}–{hhmm(minutesOf(a.end, tz))}</div>
          <div class="c-sub">{a.service} · {who}{a.auto ? ` · ${t('adm.auto')}` : ''}</div>
        </div>
      </div>
      <div class="bk-chips">
        <span class={`tag st-${pending ? 'pending' : a.status.startsWith('cancelled') ? 'cancelled' : 'confirmed'}`}>{t('st.' + a.status)}</span>
        {pay && a.price > 0 && <span class={`tag pay-${pay.state}`}>{t(`adm.bk_st_${pay.state}`)}{pay.outstanding > 0 ? ` · ${czk(pay.outstanding)}` : ''}</span>}
        {!!pay?.pending && <span class="tag pay-claimed">{t('adm.bk_claimed')}</span>}
        {!!pay?.refund && <span class="tag pay-claimed">{t('adm.bk_refund')} {czk(pay.refund)}</span>}
      </div>
      {a.health === 'has' && (
        <div class="hl-banner" role="alert" data-testid="hl-banner"><b>⚠ {t('adm.bk_health')}</b><span>{health?.answer ? [...health.answer.names, health.answer.note].filter(Boolean).join(', ') : '…'}</span></div>
      )}
      {primary && !form && (
        <Button onClick={() => (primary === 'paid' ? startPay() : void act(primary))} disabled={busy || (primary === 'paid' && !d)}>{t(primary === 'confirm' ? 'adm.confirm' : primary === 'paid' ? 'adm.bk_got' : 'adm.complete')}</Button>
      )}
      {form && (
        <div data-testid="pay-form">
          <Section title={t(form.payment ? 'adm.bk_got' : 'adm.bk_add_pay')}>
            {!form.payment && <Segmented value={form.method} onChange={(method) => setForm({ ...form, method })} options={(['cash', 'bank', 'card'] as const).map((m) => ({ value: m, label: t(`adm.bk_m_${m}`) }))} />}
            {input(t('adm.bk_amount'), form.amount, (amount) => setForm({ ...form, amount }), 'text', 'numeric')}
            {input(t('adm.bk_date'), form.date, (date) => setForm({ ...form, date }), 'date')}
            {input(t('adm.bk_time'), form.time, (time) => setForm({ ...form, time }), 'time')}
            {form.method !== 'cash' && input(t('adm.bk_tx'), form.tx, (tx) => setForm({ ...form, tx }))}
            {form.method !== 'cash' && input(t('adm.bk_sender'), form.sender, (sender) => setForm({ ...form, sender }))}
          </Section>
          {d && d.items.filter((i) => i.left > 0).length > 1 && (
            <Section title={t('adm.bk_alloc')}>
              {d.items.filter((i) => i.left > 0).map((i) => input(`${i.service} · ${czk(i.left)}`, form.alloc[i.id] ?? '', (v) => setForm({ ...form, alloc: { ...form.alloc, [i.id]: v } }), 'text', 'numeric'))}
            </Section>
          )}
          <Button onClick={() => void savePay()} disabled={busy}>{t('adm.bk_save_pay')}</Button>
          <Button secondary onClick={() => setForm(null)}>{t('short.cancel')}</Button>
        </div>
      )}
      <Section>
        {boss && live && owes && primary !== 'paid' && <Cell icon="database" title={t('adm.bk_got')} onClick={startPay} />}
        {holds && <Cell icon="calendar" title={t('adm.move')} chevron onClick={() => onMove(a)} />}
        {boss && <Cell icon="shield" title={t('adm.ap_standing')} chevron onClick={() => setStanding(a.client.id)} />}
        {a.client.username && <Cell icon="user" title={t('adm.bk_msg')} subtitle={`@${a.client.username}`} chevron onClick={() => openTelegramLink(`https://t.me/${a.client.username}`)} />}
        {a.status === 'confirmed' && primary !== 'complete' && <Cell icon="check" title={t('adm.complete')} onClick={() => void act('complete')} />}
      </Section>

      <Folding id="services" title={t('adm.bk_services')} open={folds.services} toggle={() => flip('services')}>
        <Section>
          <Cell title={a.service} subtitle={a.addons.map((x) => '+ ' + x).join(' · ') || `${duration((a.end - a.start) / 60)}${a.buffer_min ? ' + ' + t('adm.buffer', { n: a.buffer_min }) : ''}`} after={money(a.price)} />
          {d?.items.filter((i) => i.id !== a.id).map((i) => <Cell title={i.service} subtitle={`${dayMonth(i.date)} ${i.time} · ${boot.staff.find((s) => s.id === i.staff_id)?.name || t('staff.default')}`} after={money(i.price)} />)}
          {a.client.phone && <Cell title={t('adm.phone')} after={a.client.phone} onClick={() => { void navigator.clipboard?.writeText(a.client.phone!); toast(t('adm.copied')); }} />}
        </Section>
        {a.address !== 'none' && a.client.tg && (
          <Section title={t('adm.adr_title')} footer={t('adm.adr_footer')}>
            {a.status === 'confirmed' && a.address === 'held' && <Cell title={t('adm.adr_send')} chevron onClick={() => void sendAddress()} />}
            {a.address === 'sent' && <Cell title={t('adm.adr_sent')} after="✅" />}
            <Segmented value={a.address_policy} onChange={(v) => void setPolicy(v)} options={[
              { value: 'default', label: t('adm.adr_p_default') }, { value: 'always', label: t('adm.adr_p_always') }, { value: 'never', label: t('adm.adr_p_never') }]} />
          </Section>
        )}
        {holds && others.length > 0 && (
          <Section title={t('adm.assign_to')}>
            <div class="chips">{others.map((s) => <Chip label={s.name || t('staff.default')} onClick={() => void reassign(s.id)} />)}</div>
          </Section>
        )}
      </Folding>

      <Folding id="order" title={t('adm.ord_title1')} hint={d?.order ? d.order.ss : undefined} open={folds.order} toggle={() => flip('order')}>
        {!d && <Skeleton lines={2} />}
        {d?.order && <OrderBlock o={d.order} />}
        {d?.order?.payments.some((p) => p.account) && <div class="note" data-testid="ord-accounts">{t('adm.ord_return_to')}: {[...new Set(d.order.payments.map((p) => p.account).filter(Boolean))].join(', ')}</div>}
      </Folding>

      <Folding id="payments" title={t('adm.bk_payments')} hint={bal ? (bal.outstanding > 0 ? czk(bal.outstanding) : '✓') : undefined} open={folds.payments} toggle={() => flip('payments')}>
        {!d && <Skeleton lines={2} />}
        {d && (
          <Section>
            <Cell title={t('adm.bk_price')} after={czk(d.balance.price)} />
            {d.balance.voucher > 0 && <Cell title={t('adm.bk_voucher')} after={`− ${czk(d.balance.voucher)}`} />}
            <Cell title={t('adm.bk_paid')} after={czk(d.balance.paid)} />
            <Cell title={t('adm.bk_left')} after={<b data-testid="bk-left">{czk(d.balance.outstanding)}</b>} />
            {d.payments.length === 0 && <div class="note">{t('adm.bk_no_pay')}</div>}
            {d.payments.map((p) => <Cell title={`${czk(p.share)} · ${t(`adm.bk_m_${p.method}`)}`} subtitle={[t(`adm.bk_ps_${p.status}`), p.date ? `${dayMonth(p.date)} ${p.time}` : '', p.vs ? `VS ${p.vs}` : '', p.sender ?? ''].filter(Boolean).join(' · ')} />)}
          </Section>
        )}
        {boss && live && !form && <Button secondary onClick={startPay} disabled={!d || !owes}>{t('adm.bk_add_pay')}</Button>}
      </Folding>

      <Folding id="allergy" title={t('adm.bk_health')} hint={t(`adm.hl_${a.health ?? 'unknown'}`)} open={folds.allergy} toggle={() => flip('allergy')}>
        {!editHealth && (
          <Section>
            {(!health || !health.answer) && <div class="note">{t('adm.hl_unknown_note')}</div>}
            {health?.answer?.state === 'none' && <div class="note">{t('adm.hl_none')}</div>}
            {health?.answer?.names.map((n) => <Cell title={n} />)}
            {health?.answer?.note && <div class="note pre">{health.answer.note}</div>}
            {boss && health && <Cell icon="info" title={t('adm.hl_edit')} chevron onClick={() => setEditHealth(true)} />}
          </Section>
        )}
        {editHealth && <AllergyEdit appt={a.id} initial={health?.answer ?? null} toast={toast} onDone={(saved) => { setEditHealth(false); if (saved) { void loadHealth(a.id); void reload(); } }} />}
      </Folding>

      {d?.commission && (
        <Folding id="commission" title={t('adm.bk_commission')} open={folds.commission} toggle={() => flip('commission')}>
          <Section>
            <div class="note" data-testid="bk-commission">{d.commission.enabled ? t('adm.bk_comm_line', { s: czk(d.commission.studio), m: czk(d.commission.master), p: czk(d.commission.price) }) : t('adm.bk_comm_off')}</div>
            {d.commission.changes > 0 && <div class="note">{t('adm.bk_comm_changed', { n: d.commission.changes })}</div>}
          </Section>
        </Folding>
      )}

      {d?.notes && (
        <Folding id="notes" title={t('adm.bk_notes')} hint={d.notes.length ? String(d.notes.length) : undefined} open={folds.notes} toggle={() => flip('notes')}>
          <Section>
            {d.notes.map((n) => <Cell title={n.text} subtitle={`${dayMonth(n.date)} ${n.time}`} />)}
            <label class="field"><span>{t('adm.bk_note_label')}</span><input maxLength={500} value={note} onInput={(e) => setNote((e.target as HTMLInputElement).value)} /></label>
          </Section>
          <Button secondary onClick={() => void addNote()} disabled={busy || !note.trim()}>{t('adm.bk_note_add')}</Button>
        </Folding>
      )}

      <Section>
        <Cell title={t(full ? 'adm.bk_small' : 'adm.bk_full')} onClick={() => setFull(!full)} />
        {a.status === 'confirmed' && <Cell title={t('adm.no_show')} onClick={() => void act('no_show')} />}
        {holds && <Cell title={t('adm.cancel')} destructive onClick={() => void act('cancel')} />}
      </Section>
      <ClientStanding id={standing} onClose={() => setStanding(null)} toast={toast} />
    </Sheet>
  );
}
