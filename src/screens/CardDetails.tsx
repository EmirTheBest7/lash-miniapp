import { useEffect, useState } from 'preact/hooks';
import { api } from '../api';
import { czk } from '../format';
import { t } from '../i18n';
import type { CardData } from '../types';
import { Button, Cell, Section, Sheet, Skeleton } from '../ui/components';

const dmy = (iso: string): string => `${Number(iso.slice(8, 10))}.${Number(iso.slice(5, 7))}.${iso.slice(0, 4)}`;

/** Behind the card: each voucher (only the last four characters), the loyalty rewards and the recent visits with what was taken off. */
export function CardDetails({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [d, setD] = useState<CardData | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (!open) return;
    setFailed(false);
    void api<CardData>('card/details', {}).then((r) => { if (r.ok) setD(r.data); else setFailed(true); });
  }, [open]);
  return (
    <Sheet open={open} onClose={onClose} title={t('card.member')}>
      <div data-testid="card-details">
        {!d && !failed && <Skeleton lines={4} />}
        {failed && <div class="note">{t('err.generic')}</div>}
        {d && (
          <>
            <Section title={t('card.vouchers')}>
              {d.vouchers.length === 0 && <div class="note">{t('card.no_vouchers')}</div>}
              {d.vouchers.map((v) => <Cell title={v.kind === 'value' ? czk(v.amount) : v.service ?? ''} subtitle={`•••• ${v.hint} · ${t('card.until', { date: dmy(v.expires) })}`} />)}
            </Section>
            {d.rewards.length > 0 && (
              <Section title={t('card.rewards')}>
                {d.rewards.map((r) => <Cell title={`−${r.percent} %`} subtitle={`${dmy(r.date)} · ${t(`card.rw_${r.status}`)}`} />)}
              </Section>
            )}
            <Section title={t('card.visits')}>
              {d.visits.length === 0 && <div class="note">{t('card.nothing')}</div>}
              {d.visits.map((v) => <Cell title={v.service} subtitle={[dmy(v.date), v.discount_pct > 0 ? t('card.disc', { p: v.discount_pct }) : '', v.voucher > 0 ? t('card.vch_used', { a: czk(v.voucher) }) : ''].filter(Boolean).join(' · ')} after={czk(v.price)} />)}
            </Section>
          </>
        )}
        <Button secondary onClick={onClose}>{t('short.done')}</Button>
      </div>
    </Sheet>
  );
}
