import { useEffect, useState } from 'preact/hooks';
import { t } from '../i18n';
import { Button, Cell, Section, Sheet, Switch } from '../ui/components';
import type { IconName } from '../ui/Icon';
import { itemLabel, LaunchList, TECHNICAL } from './LaunchBox';
import { setNavStyle, useNavStyle } from './navStyle';
import { getStart, setStart } from './startTab';
import type { Ctx } from './useSettings';

const czk = (n: number): string => `${n.toLocaleString('cs-CZ')} Kč`;

interface Row { id: string; icon: IconName; title: string; summary: string; attention?: boolean; go: () => void; count?: number }

/** Settings home: the setup progress card (while incomplete) and the category rows. Nothing else. */
export function SettingsHome({ c }: { c: Ctx }) {
  const { boot, home } = c;
  const [list, setList] = useState(false);
  const nav = useNavStyle();
  const [start, setStartState] = useState(getStart);
  useEffect(() => { if (boot.can_manage) void c.reloadHome(); }, [boot.can_manage]);
  const s = c.s;
  const att = home?.attention ?? {};

  const [q, setQ] = useState('');
  const rows: Row[] = [];
  if (boot.can_manage) {
    const mains = boot.services.filter((x) => !x.is_addon && x.active && !x.staff_only);       // a staff-only (test) service is not part of the studio's offer
    const prices = mains.map((x) => x.price).filter((p) => p > 0);
    const days = new Set(boot.staff.filter((x) => x.active).flatMap((x) => Object.keys(x.weekly))).size;
    const st = home?.studio;
    rows.push(
      { id: 'studio', icon: 'home', title: t('adm.s_studio'), attention: att.studio, go: () => c.open('studio'),
        summary: st ? [st.name || '–', st.area || t('adm.s_no_area'), st.address_set ? t('adm.s_mode_' + st.mode) : t('adm.s_no_address')].join(' · ') : '…' },
      { id: 'svc', icon: 'scissors', count: mains.length, title: t('adm.tab_services'), attention: att.services, go: () => c.goTab('svc'),
        summary: prices.length ? (Math.min(...prices) === Math.max(...prices) ? t('adm.s_sum_services_one', { n: mains.length, p: czk(prices[0] ?? 0) }) : t('adm.s_sum_services', { n: mains.length, from: czk(Math.min(...prices)), to: czk(Math.max(...prices)) })) : t('adm.s_none_services') },
      { id: 'schedule', icon: 'clock', title: t('adm.s_schedule'), attention: att.schedule, go: () => c.open('schedule'), summary: t('adm.s_sum_schedule', { days, off: home?.days_off ?? 0 }) },
      { id: 'rules', icon: 'rules', title: t('adm.s_rules'), attention: att.rules, go: () => c.open('rules'),
        summary: t('adm.s_sum_rules', { h: s.cancel_cutoff_h, rem: t(s.rem1_on || s.rem2_on ? 'adm.s_on' : 'adm.s_off') }) },
      { id: 'after', icon: 'heart', title: t('adm.s_after'), go: () => c.open('after'),
        summary: t('adm.s_sum_after', { n: s.review_links.filter((l) => l.enabled).length, nudge: t(s.fill_nudge_on ? 'adm.s_on' : 'adm.s_off') }) },
      { id: 'marketing', icon: 'mail', title: t('adm.s_marketing'), attention: att.marketing, go: () => c.open('marketing'),
        summary: s.loyalty_enabled ? t('adm.s_sum_loyalty', { n: s.loyalty_visits, p: s.loyalty_percent }) : t('adm.s_sum_no_loyalty') },
    );
    if (boot.vouchers_on) rows.push({ id: 'vch', icon: 'gift', count: home?.vouchers.n, title: t('adm.tab_vouchers'), go: () => c.goTab('vch'), summary: home && home.vouchers.n > 0 ? t('adm.s_sum_vouchers', { n: home.vouchers.n, sum: czk(home.vouchers.sum) }) : t('adm.s_none_vouchers') });
    rows.push({ id: 'pay', icon: 'database', title: t('adm.pay_title'), attention: (boot.payments_open ?? 0) > 0, go: () => c.open('payments'), summary: (boot.payments_open ?? 0) > 0 ? t('adm.pay_sum_on', { n: boot.payments_open! }) : t('adm.pay_refunds') });
    rows.push({ id: 'protect', icon: 'shield', title: t('adm.ap_title'), attention: (boot.suspicious_open ?? 0) > 0, go: () => c.open('protect'), summary: (boot.suspicious_open ?? 0) > 0 ? t('adm.ap_list', { n: boot.suspicious_open ?? 0 }) : t(boot.protect_on ? 'adm.ap_sum_on' : 'adm.ap_sum') });
    if (boot.is_owner) rows.push({ id: 'locations', icon: 'pin', count: Math.max(1, boot.locations_n ?? 0), title: t('adm.loc_title'), go: () => c.open('locations'), summary: t('adm.loc_sum') });
    rows.push({ id: 'team', icon: 'team', count: boot.staff.filter((x) => x.active).length, title: t('adm.tab_staff'), attention: att.team, go: () => c.goTab('staff'), summary: t('adm.s_sum_team', { n: boot.staff.filter((x) => x.active).length }) });
  } else {
    rows.push(
      { id: 'schedule', icon: 'clock', title: t('adm.s_schedule'), go: () => c.goTab('staff'), summary: t('adm.s_sum_schedule_own') },
      { id: 'after', icon: 'heart', title: t('adm.s_after'), go: () => c.open('after'), summary: t('adm.s_sum_preview') },
    );
  }
  rows.splice(boot.can_manage ? 0 : rows.length, 0, { id: 'orders', icon: 'list', title: t('adm.ord_title'), go: () => c.open('orders'), summary: t('adm.ord_sum') });
  rows.splice(boot.can_manage ? 1 : rows.length, 0, { id: 'reports', icon: 'database', title: t(boot.can_manage ? 'adm.rp_title' : 'adm.rp_mine'), go: () => c.open('reports'), summary: t(boot.can_manage ? 'adm.rp_sum' : 'adm.rp_sum_mine') });
  rows.push({ id: 'help', icon: 'help', title: t('adm.s_help'), go: () => c.open('help'), summary: t('adm.s_sum_help') });
  if (boot.is_owner) {
    rows.push({ id: 'system', icon: 'system', title: t('adm.s_system'), attention: att.system, go: () => c.open('system'),
      summary: home?.system ? t('adm.s_sum_system', { auto: t(home.system.automation ? 'adm.s_on' : 'adm.s_off'), backup: home.system.backup_h === null ? t('adm.s_no_backup') : t('adm.s_backup_ago', { h: home.system.backup_h }) }) : '…' });
  }

  const norm = (x: string) => x.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const needle = norm(q.trim());
  const hits = needle === '' ? rows : rows.filter((r) => norm(`${r.title} ${r.summary} ${t(`adm.kw_${r.id}`)}`).includes(needle));

  // the count and the next step are for what THIS viewer can fix (a simulated administrator view hides keys and automation, like a real administrator)
  const visible = (home?.items ?? []).filter((i) => boot.is_owner || !TECHNICAL.includes(i.id));
  const req = visible.filter((i) => i.required);
  const order = ['studio', 'contact', 'address', 'service', 'aftercare', 'hours', 'policy', 'privacy', 'staff', 'secrets', 'automation'];
  const firstOpen = req.filter((i) => !i.ok).sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id))[0];
  const SCREEN: Record<string, string> = { studio: 'name', contact: 'contacts', address: 'place', service: 'services', aftercare: 'services', hours: 'schedule', policy: 'policy', privacy: 'privacy', staff: 'team', secrets: 'system', automation: 'system' };
  const p = home ? { done: req.filter((i) => i.ok).length, total: req.length } : undefined;
  const nextItem = firstOpen ? { id: firstOpen.id, screen: SCREEN[firstOpen.id] ?? 'name' } : null;
  return (
    <>
      {boot.can_manage && p && p.done < p.total && (
        <div class="pcard" data-testid="setup-card">
          <div class="p-top"><span class="p-title">{t('adm.s_card_title')}</span><span class="p-count">{t('adm.s_card_count', { done: p.done, total: p.total })}</span></div>
          <div class="pbar" role="progressbar" aria-valuemin={0} aria-valuemax={p.total} aria-valuenow={p.done}><i style={{ width: `${Math.round((p.done / Math.max(1, p.total)) * 100)}%` }} /></div>
          {nextItem && <div class="p-next">{t('adm.s_next', { item: itemLabel(nextItem.id) })}</div>}
          <Button onClick={() => c.openWizard()}>{t('adm.s_continue')}</Button>
          <button class="link" style={{ padding: '10px 0 0' }} onClick={() => setList(true)}>{t('adm.s_full_list')}</button>
          {home?.lang_hint && <div class="p-hint">{t('adm.s_lang_hint')}</div>}
        </div>
      )}
      {boot.can_manage && p && p.done >= p.total && (
        <Section>
          <Cell title={t('adm.s_ready')} after="✅" chevron onClick={() => setList(true)} />
          {home?.lang_hint && <div class="note">{t('adm.s_lang_hint')}</div>}
        </Section>
      )}
      <label class="field"><span class="sr-only">{t('adm.s_search')}</span><input type="search" data-testid="s-search" placeholder={t('adm.s_search')} value={q} onInput={(e) => setQ((e.target as HTMLInputElement).value)} /></label>
      {hits.length === 0 && <div class="note" data-testid="s-none">{t('adm.s_search_none')}</div>}
      <Section>
        {hits.map((r) => (
          <Cell key={r.id} icon={r.icon} title={r.count !== undefined ? `${r.title} · ${r.count}` : r.title} subtitle={r.summary} chevron after={r.attention ? <span class="attn" role="img" aria-label={t('adm.s_attention')} /> : undefined} onClick={r.go} />
        ))}
      </Section>
      <Section footer={t('adm.s_nav_note')}>
        <Cell title={t('adm.s_start_title')} subtitle={t(start === 'today' ? 'adm.s_start_today' : 'adm.s_start_cal')} after={<Switch label={t('adm.s_start_title')} checked={start === 'today'} onChange={(on) => { setStart(on ? 'today' : 'cal'); setStartState(on ? 'today' : 'cal'); }} />} />
        <Cell title={t('adm.s_nav_title')} subtitle={t(nav === 'bottom' ? 'adm.s_nav_bottom' : 'adm.s_nav_top')} after={<Switch label={t('adm.s_nav_title')} checked={nav === 'bottom'} onChange={(on) => setNavStyle(on ? 'bottom' : 'top')} />} />
      </Section>
      <Sheet open={list} onClose={() => setList(false)} title={t('adm.s_full_list')}>
        {list && <LaunchList boot={boot} toast={c.toast} goTab={(x) => { setList(false); c.goTab(x); }} open={(x) => { setList(false); c.open(x); }} reloadBoot={c.reloadBoot} onChange={() => void c.reloadHome()} />}
      </Sheet>
    </>
  );
}
