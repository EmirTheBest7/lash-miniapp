import { useEffect, useState } from 'preact/hooks';
import { api, newOpId } from '../api';
import { czk, dayMonth } from '../format';
import { t } from '../i18n';
import { confirmNative, haptic } from '../tg';
import { Button, Cell, Section, Segmented, Switch } from '../ui/components';
import { Shell } from './Shell';
import type { PaymentsData } from './types';
import type { Ctx } from './useSettings';

/** Payments (owner and administrators): money to give back, transfers to check, and how clients may prepay. */
export function PaymentsScreen({ c }: { c: Ctx }) {
  const [d, setD] = useState<PaymentsData | null>(null);
  const [f, setF] = useState({ percent: '30', bank_name: '', bank_account: '', bank_iban: '' });
  const [busy, setBusy] = useState(false);
  const [q, setQ] = useState('');
  const take = (x: PaymentsData) => { setD(x); setF({ percent: String(x.settings.percent), bank_name: x.settings.bank_name, bank_account: x.settings.bank_account, bank_iban: x.settings.bank_iban }); };
  useEffect(() => { void api<PaymentsData>('admin/payments', {}).then((r) => { if (r.ok) take(r.data); }); }, []);
  const wrap = (kids: preact.ComponentChildren) => <Shell title={t('adm.pay_title')} onBack={() => c.open(null)}>{kids}</Shell>;
  if (!d) return wrap(null);

  async function search(text: string) {
    setQ(text);
    const r = await api<PaymentsData>('admin/payments', { q: text.trim() });
    if (r.ok) setD(r.data);
  }

  async function send(route: string, body: Record<string, unknown>) {
    if (busy) return;
    setBusy(true);
    const r = await api<PaymentsData>(route, body, newOpId());
    setBusy(false);
    if (!r.ok) { haptic.error(); c.toast(t(r.error.message === 'bank_iban' ? 'adm.pay_bad_iban' : r.error.message === 'bank_mismatch' ? 'adm.pay_mismatch' : 'err.generic')); return; }
    take(r.data); haptic.success(); void c.reloadBoot();
  }
  async function mark(id: number, action: string, question: string) {
    if (await confirmNative(question)) await send('admin/payments/mark', { id, action });
  }
  const s = d.settings;
  const group = (status: string[]) => d.list.filter((p) => status.includes(p.status));
  const row = (p: PaymentsData['list'][number], buttons: preact.ComponentChildren) => (
    <div class="pay-item" data-testid={`payment-${p.id}`}>
      <Cell title={`${czk(p.amount)} · ${p.name}`} subtitle={`${dayMonth(p.date)}, ${p.time} · ${p.service} · ${t(p.method === 'cash' ? 'adm.bk_m_cash' : p.method === 'bank' ? 'adm.pay_by_bank' : 'adm.pay_by_card')}`} />
      {p.method === 'bank' && p.vs && <div class="note pay-vs">SS {p.ss} · VS {p.vs}{p.account ? ` · ${t('adm.ord_return_to')} ${p.account}` : ''}</div>}
      {buttons}
    </div>
  );
  const act = (label: string, on: () => void) => <button class="vch-apply" disabled={busy} onClick={on}>{label}</button>;
  return wrap(
    <>
      {group(['refund_due']).length > 0 && (
        <Section title={t('adm.pay_refunds')} footer={t('adm.pay_refund_note')}>
          {group(['refund_due']).map((p) => row(p, <div class="pay-btns">
            {!p.confirmed_money && <span class="note">{t('adm.pay_unconfirmed')}</span>}
            {act(t('adm.pay_refunded'), () => void mark(p.id, 'refunded', t('adm.pay_q_refunded', { a: czk(p.amount) })))}
            {!p.confirmed_money && act(t('adm.pay_not_arrived'), () => void mark(p.id, 'not_received', t('adm.pay_q_not')))}
          </div>))}
        </Section>
      )}
      <Section><Cell icon="list" title={t('adm.ord_title')} chevron onClick={() => c.open('orders')} /></Section>
      <label class="field"><span>{t('adm.pay_search')}</span><input type="search" value={q} onInput={(e) => void search((e.target as HTMLInputElement).value)} /></label>
      <Section title={t('adm.pay_to_check')}>
        {group(['received', 'reported']).length === 0 && <div class="note">{t('adm.pay_none')}</div>}
        {group(['received', 'reported']).map((p) => row(p, <div class="pay-btns">
          <span class="note">{t(p.status === 'reported' ? 'adm.bk_ps_reported' : 'adm.bk_ps_received')}</span>
          {act(t('adm.pay_received'), () => void mark(p.id, 'received', t('adm.pay_q_received', { a: czk(p.amount) })))}
          {p.status === 'reported' && act(t('adm.pay_not_arrived'), () => void mark(p.id, 'not_received', t('adm.pay_q_not')))}
        </div>))}
      </Section>
      {group(['awaiting']).length > 0 && (
        <Section title={t('adm.pay_open')}>
          {group(['awaiting']).map((p) => row(p, <div class="pay-btns">
            <span class="note">{t('adm.pay_awaiting')}</span>
            {act(t('adm.pay_received'), () => void mark(p.id, 'received', t('adm.pay_q_received', { a: czk(p.amount) })))}
          </div>))}
        </Section>
      )}
      {group(['verified', 'refunded']).length > 0 && (
        <Section title={t('adm.pay_verified')}>{group(['verified', 'refunded']).map((p) => row(p, <div class="pay-btns"><span class="note">{t(p.status === 'verified' ? 'adm.bk_ps_verified' : 'adm.pay_st_refunded')}</span></div>))}</Section>
      )}
      {group(['cancelled']).length > 0 && (
        <Section title={t('adm.pay_cancelled')}>{group(['cancelled']).map((p) => row(p, <div class="pay-btns">{act(t('adm.pay_anyway'), () => void mark(p.id, 'received', t('adm.pay_q_received', { a: czk(p.amount) })))}</div>))}</Section>
      )}
      <Section title={t('adm.pay_check')} footer={t('adm.pay_check_note')}>
        <div class="note" data-testid="bank-check">{t(d.bank_check.startsWith('http') ? 'adm.pay_check_err' : `adm.pay_check_${d.bank_check}`, { e: d.bank_check })}</div>
      </Section>
      <Section footer={t('adm.pay_try_note')}><Cell icon="user" title={t('adm.pay_try')} chevron onClick={c.onTryBooking} /></Section>
      <Section title={t('adm.pay_mode')} footer={t('adm.pay_mode_note')}>
        <div class="pay-item"><Cell title={t('adm.pay_staff_only')} subtitle={t('adm.pay_staff_only_note')} after={<Switch label={t('adm.pay_staff_only')} checked={s.staff_only} onChange={(staff_only) => void send('admin/payments/save', { staff_only })} />} /></div>
        <Segmented value={s.mode} onChange={(mode) => void send('admin/payments/save', { mode })} options={[{ value: 'off', label: t('adm.pay_off') }, { value: 'optional', label: t('adm.pay_optional') }, { value: 'required', label: t('adm.pay_required') }]} />
        {s.mode === 'off' && <div class="note" data-testid="pay-off-warn">{t('adm.pay_off_warn')}</div>}
        <div class="pay-item"><Cell title={t('adm.pay_auto')} subtitle={t('adm.pay_auto_note')} after={<Switch label={t('adm.pay_auto')} checked={!!s.auto_verify} onChange={(auto_verify) => void send('admin/payments/save', { auto_verify })} />} /></div>
        <Cell title={t('adm.pay_full')} after={<Switch label={t('adm.pay_full')} checked={s.full} onChange={(full) => void send('admin/payments/save', { full })} />} />
        <Cell title={t('adm.pay_deposit')} after={<Switch label={t('adm.pay_deposit')} checked={s.deposit} onChange={(deposit) => void send('admin/payments/save', { deposit })} />} />
        <div class="pay-item">
          <Cell title={t('adm.pay_bank')} subtitle={d.bank_test ? t('adm.pay_bank_test') : undefined} after={<Switch label={t('adm.pay_bank')} checked={s.bank} onChange={(bank) => void send('admin/payments/save', { bank })} />} />
          <Cell title={t('adm.pay_card')} subtitle={t(`adm.pay_provider_${d.card_provider}`)} after={<Switch label={t('adm.pay_card')} checked={s.card} onChange={(card) => void send('admin/payments/save', { card })} />} />
        </div>
      </Section>
      <Section title={t('adm.pay_account')} footer={t('adm.pay_account_note')}>
        {(['percent', 'bank_name', 'bank_account', 'bank_iban'] as const).map((k) => (
          <label class="field"><span>{t(`adm.pay_f_${k}`)}</span><input value={f[k]} inputMode={k === 'percent' ? 'numeric' : 'text'} onInput={(e) => setF({ ...f, [k]: (e.target as HTMLInputElement).value })} /></label>
        ))}
      </Section>
      <Button onClick={() => void send('admin/payments/save', { percent: Math.max(1, Math.min(99, Math.round(Number(f.percent) || 30))), bank_name: f.bank_name, bank_account: f.bank_account, bank_iban: f.bank_iban })} disabled={busy}>{t('adm.save')}</Button>
    </>,
  );
}
