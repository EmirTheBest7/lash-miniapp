import { useEffect, useState } from 'preact/hooks';
import { api } from '../api';
import { czk, dayYear } from '../format';
import { t } from '../i18n';
import { haptic } from '../tg';
import { Cell, Section } from './components';

export interface VoucherCheck { outcome: 'ok' | 'voucher_rejected'; reason?: string; until?: string | null; price: number; loyalty_percent: number; total: number; voucher: number; to_pay: number; hint: string }
/** What goes to the server with the check and with the booking: the typed code, or "the one my gift link left". Never an id. */
export type VoucherUse = { voucher: string } | { voucher_pending: true };
export interface Applied { use: VoucherUse; res: VoucherCheck }

export const voucherError = (reason: string, until?: string | null): string =>
  t(['visit_after_expiry', 'wrong_service', 'nothing_to_cover', 'too_many', 'off'].includes(reason) ? `gv.err_${reason}` : 'gv.err_invalid', { until: until ? dayYear(until) : '' });

/** The gift voucher step of the booking summary: type a code, press Apply, see at once what it pays. Checked only on the button (guesses are rate-limited). */
export function VoucherField({ service, addons, start, pending, applied, onChange, error, setError }: {
  service: number; addons: number[]; start: number; pending: string | null; applied: Applied | null; onChange: (a: Applied | null) => void; error: string | null; setError: (e: string | null) => void;
}) {
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);

  async function check(use: VoucherUse) {
    setBusy(true); setError(null);
    const r = await api<VoucherCheck>('vouchers/check', { service, addons, start, ...use });
    setBusy(false);
    if (!r.ok) { onChange(null); setError(t(r.error.code === 'rate_limited' ? 'err.rate' : 'err.network')); return; }
    if (r.data.outcome !== 'ok') { haptic.error(); onChange(null); setError(voucherError(r.data.reason ?? '', r.data.until)); return; }
    haptic.success(); onChange({ use, res: r.data });
  }
  useEffect(() => { if (applied) void check(applied.use); }, [start]);          // another time may fall after the voucher's last day

  return (
    <Section title={t('gv.title')}>
      {applied ? (
        <Cell icon="gift" title={t('gv.applied', { hint: applied.res.hint })} subtitle={applied.res.until ? t('gv.valid', { until: dayYear(applied.res.until) }) : undefined}
          after={<span class="again">{t('gv.remove')}</span>} onClick={() => { onChange(null); setCode(''); }} />
      ) : (
        <>
          {pending && <Cell icon="gift" title={t('gv.use_mine', { hint: pending })} chevron onClick={() => void check({ voucher_pending: true })} />}
          <div class="vch-row">
            <input aria-label={t('gv.code')} placeholder="XXXX-XXXX-XXXX-XXXX" value={code} autocapitalize="characters" autocomplete="off" spellcheck={false} maxLength={40}
              onInput={(e) => { setCode((e.target as HTMLInputElement).value); setError(null); }} onKeyDown={(e) => { if (e.key === 'Enter' && code.trim()) void check({ voucher: code }); }} />
            <button class="vch-apply" disabled={busy || code.trim().length < 8} onClick={() => void check({ voucher: code })}>{busy ? '…' : t('gv.apply')}</button>
          </div>
        </>
      )}
      {error && <div class="field-err" role="alert">{error}</div>}
      {applied && (
        <>
          <Cell title={t('gv.paid')} after={`−${czk(applied.res.voucher)}`} />
          <Cell title={t('gv.to_pay')} after={<b data-testid="to-pay">{czk(applied.res.to_pay)}</b>} />
        </>
      )}
    </Section>
  );
}
