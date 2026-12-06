import { dayLong, dayShort, duration, money } from '../format';
import { t, tp } from '../i18n';
import { categoriesHere } from '../loc';
import { useLogo } from '../logo';
import type { Ctx } from '../nav';
import { openLink } from '../tg';
import type { Appt, Service, Studio } from '../types';
import { apptActions } from '../ui/appt';
import { PayAction } from '../ui/Pay';
import { writeMaster } from '../ui/contact';
import { Button, Cell, Section } from '../ui/components';
import { Icon, type IconName } from '../ui/Icon';
import { LogoImg } from '../ui/LogoImg';
import { VoucherRow } from '../ui/VoucherRow';

export const serviceLine = (s: Service): string => `${duration(s.duration_min)} · ${money(s.price, s.price_from)}`;

/** The client home: a new visitor gets the studio and one clear "Book"; a returning client gets their next visit first. */
export function Home({ ctx }: { ctx: Ctx }) {
  const { boot } = ctx;
  const returning = boot.my.length > 0 || (boot.visits ?? 0) > 0;
  return <div class="page">{returning ? <Returning ctx={ctx} /> : <Newcomer ctx={ctx} />}</div>;
}

const allServices = (ctx: Ctx): Service[] => categoriesHere(ctx.boot).flatMap((c) => c.services);

function StudioHead({ ctx, greeting }: { ctx: Ctx; greeting?: string }) {
  const { boot } = ctx;
  const logo = useLogo(boot.config.logo_rev);
  const s: Studio = boot.studio ?? { name: boot.config.studio_name, description: '', area: '', hours: null, links: { reviews: null, portfolio: null, instagram: null } };
  const h = s.hours;
  const links: [string | null, IconName, string][] = [[s.links.reviews, 'star', 'chip.reviews'], [s.links.portfolio, 'image', 'chip.portfolio'], [s.links.instagram, 'camera', 'chip.instagram']];
  return (
    <header class="studio">
      <div class="studio-top">
        {logo && <LogoImg logo={logo} />}
        <h1 class="large">{greeting ?? (s.name || t('home.title'))}</h1>
      </div>
      {s.description && <p class="studio-desc">{s.description}</p>}
      {s.area && <div class="studio-area"><Icon name="pin" />{s.area}</div>}
      {(h || links.some(([u]) => u)) && (
        <div class="studio-chips">
          {h && <span class="s-chip" data-testid="hours"><Icon name="clock" />{h.today ? t('chip.today', { from: h.from, to: h.to }) : t('chip.day', { day: dayShort(h.date), from: h.from, to: h.to })}</span>}
          {links.map(([url, icon, key]) => (url ? <button class="s-chip tap" onClick={() => openLink(url)}><Icon name={icon} />{t(key)}</button> : null))}
        </div>
      )}
    </header>
  );
}

/** What applies to this client, in polite words (the reason and how to resolve it). Never a flag, never a linked account. */
function Standing({ ctx }: { ctx: Ctx }) {
  const s = ctx.boot.standing ?? [];
  const line = (x: { code: string; n?: number; max?: number }): string => {
    switch (x.code) {
      case 'banned': return t('ap.s_banned');
      case 'approval_new': return t('ap.s_approval_new');
      case 'approval_set': return t('ap.s_approval_set');
      case 'deposit_set': return t('ap.s_deposit_set');
      case 'approval_strikes': return tp('ap.s_approval_strikes', x.n ?? 1, {});
      case 'deposit_strikes': return tp('ap.s_deposit_strikes', x.n ?? 1, {});
      case 'warning': return tp('ap.s_warning', x.n ?? 1, {});
      case 'max_active': return t('ap.s_max_active', { max: x.max ?? 0 });
      default: return '';
    }
  };
  // one line per cause; "approval because of strikes" already says the deposit, so the weaker lines are dropped
  const codes = s.map((x) => x.code);
  const shown = s.filter((x) => !(x.code === 'deposit_strikes' && codes.includes('approval_strikes')) && !(x.code === 'approval_new' && codes.includes('approval_strikes')) && !(x.code === 'warning' && (codes.includes('deposit_strikes') || codes.includes('approval_strikes')))).map(line).filter(Boolean);
  return shown.length ? <div class="applied-note" data-testid="standing" role="status">{shown.map((x) => <div>{x}</div>)}</div> : null;
}

function CardRow({ ctx }: { ctx: Ctx }) {
  const c = ctx.boot.card;
  return c && c.voucher_czk > 0 ? <Section><Cell icon="wallet" title={t('home.card_row', { a: money(c.voucher_czk) })} chevron onClick={() => ctx.push({ k: 'card' })} /></Section> : null;
}

function TeamCell({ ctx }: { ctx: Ctx }) {
  return ctx.boot.team ? <Cell icon="user" title={t('team.title')} chevron onClick={() => ctx.push({ k: 'team' })} /> : null;
}

function Newcomer({ ctx }: { ctx: Ctx }) {
  const all = allServices(ctx);
  const ids = ctx.boot.popular ?? all.slice(0, 3).map((s) => s.id);
  const popular = ids.map((id) => all.find((s) => s.id === id)).filter((s): s is Service => !!s);
  return (
    <>
      <StudioHead ctx={ctx} />
      <Standing ctx={ctx} />
      {all.length === 0 ? (
        <div class="soft-empty" data-testid="no-services">
          <p>{t('home.empty')}</p>
          <Button onClick={() => void writeMaster(ctx)}>{t('home.ask')}</Button>
        </div>
      ) : (
        <>
          <div class="cta"><Button onClick={() => ctx.push({ k: 'services' })}>{t('home.book')}</Button></div>
          <Section title={t('home.popular')}>
            {popular.map((s) => <Cell title={s.name} subtitle={serviceLine(s)} chevron onClick={() => ctx.push({ k: 'pick', service: s.id, addons: [] })} />)}
            <Cell icon="list" title={t('home.all')} chevron onClick={() => ctx.push({ k: 'services' })} />
            <TeamCell ctx={ctx} />
          </Section>
        </>
      )}
      <VoucherRow ctx={ctx} />
      {all.length > 0 && <Section><Cell icon="chat" title={t('home.ask')} chevron onClick={() => void writeMaster(ctx)} /></Section>}
    </>
  );
}

function NextCard({ ctx, a }: { ctx: Ctx; a: Appt }) {
  const act = apptActions(ctx);
  return (
    <section class="next" data-testid="next-card">
      <div class="next-label">{t(a.status === 'confirmed' ? 'home.next' : 'home.next_pending')}</div>
      <div class="next-when">{dayLong(a.date)}, {a.time}</div>
      <div class="next-what">{a.service} · {duration(a.duration_min)}{a.price ? ` · ${money(a.price)}` : ''}{a.staff ? ` · ${a.staff}` : ''}</div>
      {a.location && <div class="next-note" data-testid="next-location"><Icon name="pin" />{a.location}</div>}
      {a.status === 'confirmed' && !a.address_visible && <div class="next-note"><Icon name="pin" />{t('adr.later')}</div>}
      {!a.can_change && <div class="next-note"><Icon name="info" />{t('appts.too_late')}</div>}
      {a.payment && a.payment.status !== 'cancelled' && <PayAction ctx={ctx} appt={a} payment={a.payment} />}
      <div class="next-acts">
        {a.can_change && <button class="act" onClick={() => act.move(a)}><Icon name="calendar" /><span>{t('act.move')}</span></button>}
        {a.address_visible && <button class="act" onClick={() => void act.directions(a)}><Icon name="pin" /><span>{t('act.directions')}</span></button>}
        {a.can_change && <button class="act danger" onClick={() => void act.cancel(a)}><Icon name="close" /><span>{t('act.cancel')}</span></button>}
      </div>
    </section>
  );
}

function Returning({ ctx }: { ctx: Ctx }) {
  const { boot } = ctx;
  const all = allServices(ctx);
  const next = boot.my[0];
  const again = boot.again ? all.find((s) => s.id === boot.again!.service_id) : undefined;
  const first = boot.me.name.trim().split(/\s+/)[0] ?? '';
  const ids = boot.popular ?? all.slice(0, 3).map((s) => s.id);
  const popular = ids.map((id) => all.find((s) => s.id === id)).filter((s): s is Service => !!s);
  const book = () => ctx.push(again ? { k: 'pick', service: again.id, addons: [], prefer: boot.again!.suggest } : { k: 'services' });
  return (
    <>
      <StudioHead ctx={ctx} greeting={t('home.hi', { name: first })} />
      <Standing ctx={ctx} />
      {next && <NextCard ctx={ctx} a={next} />}
      {again && boot.again && (
        <Section>
          <Cell icon="repeat" title={t('home.book_again', { service: again.name })} subtitle={t('home.suggested', { date: dayLong(boot.again.suggest) })} chevron onClick={book} />
        </Section>
      )}
 {all.length > 0 && <div class="cta"><Button onClick={book}>{t('home.book_more')}</Button></div>}
      <CardRow ctx={ctx} />
      {popular.length > 0 && <Section title={t('home.popular')}>{popular.map((s) => <Cell title={s.name} subtitle={serviceLine(s)} chevron onClick={() => ctx.push({ k: 'pick', service: s.id, addons: [] })} />)}</Section>}
      <Section>
        {all.length > 0 && <Cell icon="list" title={t('home.all')} chevron onClick={() => ctx.push({ k: 'services' })} />}
        <TeamCell ctx={ctx} />
        <Cell icon="chat" title={t('home.ask')} chevron onClick={() => void writeMaster(ctx)} />
      </Section>
      <VoucherRow ctx={ctx} />
    </>
  );
}
