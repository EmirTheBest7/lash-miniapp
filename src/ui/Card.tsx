import { useEffect, useRef, useState } from 'preact/hooks';
import { czk } from '../format';
import { t, tp } from '../i18n';
import { haptic } from '../tg';
import type { CardFace } from '../types';
import './card.css';

const mmyy = (iso: string): string => `${iso.slice(5, 7)}/${iso.slice(2, 4)}`;
const reduced = (): boolean => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

/** The loyalty line, with the right word form for the number of visits. */
export function loyaltyText(l: NonNullable<CardFace['loyalty']>): string {
  if (l.ready !== null) return t('loy.ready', { p: l.ready });
  if (l.pending) return t('loy.pending');
  if (l.new) return tp('card.new', l.visits, { p: l.percent });
  return tp('card.left', Math.max(1, l.visits - l.progress), { p: l.percent });
}

/**
 * The studio's club card. It shows what the client already has (voucher balance, loyalty stamps) and holds nothing itself. Tapping flips it to the
 * stamp card. It tilts a little with the phone (DeviceOrientation) unless motion is reduced.
 */
export function WalletCard({ card }: { card: CardFace }) {
  const [flipped, setFlipped] = useState(false);
  const [tilt, setTilt] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (reduced() || typeof DeviceOrientationEvent === 'undefined') return;
    const on = (e: DeviceOrientationEvent) => {
      const g = Math.max(-25, Math.min(25, e.gamma ?? 0)), b = Math.max(-25, Math.min(25, (e.beta ?? 45) - 45));
      setTilt({ x: g / 5, y: -b / 5 });
    };
    window.addEventListener('deviceorientation', on);
    return () => window.removeEventListener('deviceorientation', on);
  }, []);
  const l = card.loyalty;
  const fresh = l ? l.new && card.voucher_czk === 0 : card.voucher_czk === 0 && card.voucher_services.length === 0;
  const goal = Math.max(1, Math.min(l?.visits ?? 0, 14));
  const filled = l ? (l.ready !== null ? goal : Math.min(l.progress, goal)) : 0;
  const style = { '--rx': `${tilt.x}deg`, '--ry': `${tilt.y}deg`, '--sx': `${(tilt.x + 5) * 60 - 80}%` } as Record<string, string>;
  const curl = (
    <svg class="wcurl" viewBox="0 0 317 200" preserveAspectRatio="none" aria-hidden="true">
      <path d="M-10 196 C 70 190 170 150 230 70 C 255 36 285 18 330 10" stroke-width="2.4" />
      <path d="M-10 214 C 90 208 200 168 262 96 C 288 66 308 52 330 46" stroke-width="1.6" opacity=".7" />
      <path d="M40 210 C 130 200 220 170 280 128 C 300 114 316 106 330 104" stroke-width="1" opacity=".45" />
    </svg>
  );
  return (
    <div class="wcard-wrap">
      <div class="wcard-tilt" ref={ref} style={style}>
        <button class={`wcard t-${card.theme}${flipped ? ' flipped' : ''}`} data-testid="mcard" aria-label={t('card.flip')} aria-pressed={flipped} onClick={() => { haptic.select(); setFlipped(!flipped); }}>
          <span class="wface front" data-testid="card-front" aria-hidden={flipped}>
            {curl}<span class="wshine" aria-hidden="true" />
            <span class="wtop">
              <span class="wbrand"><span class="wmono" aria-hidden="true">{card.initial || '·'}</span><b>{card.studio}</b></span>
              <span class="wclub">{t('card.club')}</span>
            </span>
            <span class="wmid">
              {fresh ? (
                <>
                  <span class="wwelcome" data-testid="mc-welcome">{t('card.welcome')}</span>
                  {l && <span class="wgoal" data-testid="loyalty">{loyaltyText(l)}</span>}
                </>
              ) : (
                <>
                  <small>{t('card.balance')}</small>
                  <span class="wbal" data-testid="mc-balance">{czk(card.voucher_czk)}</span>
                  {card.voucher_services.length > 0 && <span class="wgoal" data-testid="mc-service">{t('card.voucher_for', { s: card.voucher_services.join(', ') })}</span>}
                </>
              )}
            </span>
            <span class="wfoot"><b>{card.name}</b><small>{t('card.from', { d: mmyy(card.since) })}</small></span>
          </span>
          <span class="wface back" data-testid="card-back" aria-hidden={!flipped}>
            {curl}
            <span class="wtop"><span class="wbrand"><span class="wmono" aria-hidden="true">{card.initial || '·'}</span><b>{t('card.stamps')}</b></span></span>
            {l ? (
              <>
                <span class="wstamps" data-testid="stamps">{Array.from({ length: goal }, (_, i) => <i class={`wstamp${i < filled ? ' on' : ''}`} />)}</span>
                <span class="wgoal" data-testid={fresh ? undefined : 'loyalty'}>{loyaltyText(l)}</span>
              </>
            ) : <span class="wgoal">{t('card.no_loyalty')}</span>}
          </span>
        </button>
      </div>
    </div>
  );
}
