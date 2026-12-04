import { useState } from 'preact/hooks';
import { czk } from '../format';
import { t, tp } from '../i18n';
import type { Ctx } from '../nav';
import { haptic } from '../tg';
import type { CardFace } from '../types';
import './card.css';

const dmy = (iso: string): string => `${Number(iso.slice(8, 10))}.${Number(iso.slice(5, 7))}.${iso.slice(0, 4)}`;

/** The loyalty line, with the right word form for the number of visits. */
export function loyaltyText(l: NonNullable<CardFace['loyalty']>): string {
  if (l.ready !== null) return t('loy.ready', { p: l.ready });
  if (l.pending) return t('loy.pending');
  if (l.new) return tp('card.new', l.visits, { p: l.percent });
  return tp('card.left', Math.max(1, l.visits - l.progress), { p: l.percent });
}

/**
 * The studio's membership card. It shows what the client already has (vouchers, the loyalty count) and holds nothing itself: no number, no
 * payment look. Tapping it opens the details (a lazy chunk).
 */
export function MemberCard({ ctx }: { ctx: Ctx }) {
  const card = ctx.boot.card;
  const [open, setOpen] = useState(false);
  const [Details, setDetails] = useState<typeof import('../screens/CardDetails') | null>(null);
  if (!card) return null;
  const l = card.loyalty;
  function show() {
    haptic.select(); setOpen(true);
    if (!Details) void import('../screens/CardDetails').then((m) => setDetails(() => m));
  }
  return (
    <>
      <div class="mcard-wrap">
        <button class={`mcard t-${card.theme}`} data-testid="mcard" onClick={show}>
          <span class="mc-shape a" aria-hidden="true" /><span class="mc-shape b" aria-hidden="true" /><span class="mc-shine" aria-hidden="true" />
          <span class="mc-top">
            <span class="mc-brand"><b>{card.studio}</b></span>
            <span class="mc-kind">{t('card.member')}</span>
          </span>
          <span class="mc-mid">
            {card.voucher_czk > 0 && <span class="mc-balance" data-testid="mc-balance"><small>{t('card.voucher')}</small><b>{czk(card.voucher_czk)}</b></span>}
            {card.voucher_services.length > 0 && <span class="mc-service" data-testid="mc-service">{t('card.voucher_for', { s: card.voucher_services.join(', ') })}</span>}
          </span>
          {l && (
            <span class="mc-loyal" data-testid="loyalty">
              <span>{loyaltyText(l)}</span>
              <span class="mc-bar" role="progressbar" aria-valuemin={0} aria-valuemax={l.visits} aria-valuenow={l.ready !== null ? l.visits : l.progress}><i style={{ width: `${Math.round((Math.min(l.ready !== null ? l.visits : l.progress, l.visits) / Math.max(1, l.visits)) * 100)}%` }} /></span>
            </span>
          )}
          <span class="mc-foot"><b>{card.name}</b><small>{t('card.since', { date: dmy(card.since) })}</small></span>
          <span class="sr-only">{t('card.open')}</span>
        </button>
      </div>
      {Details && <Details.CardDetails open={open} onClose={() => setOpen(false)} />}
    </>
  );
}
