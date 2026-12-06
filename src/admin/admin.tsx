import { useCallback, useEffect, useState } from 'preact/hooks';
import '../i18n/adminTexts';
import { api } from '../api';
import { perfReport } from '../perf';
import { useBack, useToast } from '../hooks';
import { t } from '../i18n';
import { hasNativeBack, haptic } from '../tg';
import { Button, Empty, Segmented, Skeleton, Toast } from '../ui/components';
import { Icon, type IconName } from '../ui/Icon';
import { useNavStyle } from './navStyle';
import { Calendar } from './Calendar';
import { Today } from './Today';
import { getStart } from './startTab';
import { ServicesTab } from './ServicesTab';
import { SettingsTab } from './SettingsTab';
import { StaffTab } from './StaffTab';
import { RequestsTab } from './RequestsTab';
import { VouchersTab } from './VouchersTab';
import type { AdminBoot, TodayAppt, ViewAs } from './types';
import './admin.css';

type Tab = 'today' | 'cal' | 'staff' | 'svc' | 'vch' | 'rq' | 'set';

/** The staff app (owner and masters). A separate lazy chunk: clients never download it. */
export function AdminApp({ onClientView, onTryBooking, initial }: { onClientView: () => void; onTryBooking: () => void; initial?: AdminBoot }) {
  const [boot, setBoot] = useState<AdminBoot | null>(initial ?? null);
  const [err, setErr] = useState<string | null>(null);
  const go = new URLSearchParams(location.hash.replace(/^#/, '')).get('go') ?? undefined;          // /navod buttons open the Mini App at a screen: #go=services
  const goTab: Tab = go === 'services' ? 'svc' : go === 'vouchers' ? 'vch' : go && ['wizard', 'studio', 'rules', 'preview', 'help'].includes(go) ? 'set' : 'cal';
  const [tab, setTab] = useState<Tab>(go === 'requests' ? 'rq' : go && goTab !== 'cal' ? goTab : getStart());
  const [moveFrom, setMoveFrom] = useState<TodayAppt | null>(null);      // "Move" chosen on Today: the calendar opens in tap-to-place
  const [setGo, setSetGo] = useState(go);                                // which Settings screen to open next
  const [vchBack, setVchBack] = useState<Tab>('svc');            // where Vouchers was opened from (Services or Settings): its back arrow returns there
  const [rqCount, setRqCount] = useState<number | null>(null);
  const [toastText, toast] = useToast();
  const navStyle = useNavStyle();
  const [typing, setTyping] = useState(false);                   // the bottom bar hides while a field has focus (the on-screen keyboard would push it up over the form)
  useEffect(() => {
    const on = (e: Event) => setTyping(/^(INPUT|TEXTAREA|SELECT)$/.test((e.target as HTMLElement)?.tagName ?? ''));
    const off = () => setTyping(false);
    document.addEventListener('focusin', on); document.addEventListener('focusout', off);
    return () => { document.removeEventListener('focusin', on); document.removeEventListener('focusout', off); };
  }, []);
  useBack(tab === 'rq' ? () => setTab('today') : tab === 'vch' && navStyle === 'bottom' ? () => setTab(vchBack) : null);          // Vouchers has no tab in the bottom layout: Telegram's back arrow leaves it
  const [viewAs, setViewAs] = useState<ViewAs>('real');            // owner-only front-end simulation of the administrator / master screens (the server still enforces the real role)

  const load = useCallback(async () => {
    const r = await api<AdminBoot>('admin/bootstrap');
    if (!r.ok) { setErr(r.error.code); return; }
    setErr(null); setBoot(r.data);
    setTimeout(perfReport, 0);
  }, []);
  useEffect(() => { if (initial) setTimeout(perfReport, 0); else void load(); }, [load]);      // `initial` came with the ONE bootstrap call

  if (err) return <Empty title={t(err === 'forbidden' ? 'err.forbidden' : err.startsWith('auth_') ? 'err.auth' : 'err.network')} icon="info" action={<Button onClick={() => void load()}>{t('btn.retry')}</Button>} />;
  if (!boot) return <div class="page"><Skeleton lines={6} /></div>;
  const realOwner = !!boot.is_owner;
  const eff: AdminBoot = viewAs === 'real' ? boot : { ...boot, is_owner: false, can_manage: viewAs === 'admin', vouchers_on: viewAs === 'admin' && !!boot.vouchers_on };
  const rq = rqCount ?? boot.requests_open ?? 0;
  const tabs: { value: Tab; label: string }[] = [
    { value: 'today', label: t('adm.tab_today') + (rq > 0 ? ` (${rq})` : '') }, { value: 'cal', label: t('adm.tab_calendar') }, { value: 'staff', label: t('adm.tab_staff') },
    ...(eff.can_manage ? [{ value: 'svc' as Tab, label: t('adm.tab_services') }] : []), ...(eff.vouchers_on ? [{ value: 'vch' as Tab, label: t('adm.tab_vouchers') }] : []), { value: 'set', label: t('adm.tab_settings') },
  ];
  const bottom = navStyle === 'bottom';
  useEffect(() => { document.body.classList.toggle('has-bar', bottom); return () => document.body.classList.remove('has-bar'); }, [bottom]);
  const bar: { value: Tab; label: string; icon: IconName; badge?: number }[] = [
    { value: 'today', label: t('adm.tab_today'), icon: 'home', badge: rq }, { value: 'cal', label: t('adm.tab_calendar'), icon: 'calendar' },
    { value: 'staff', label: t('adm.tab_staff'), icon: 'team' },
    ...(eff.can_manage ? [{ value: 'svc' as Tab, label: t('adm.tab_services'), icon: 'scissors' as IconName }] : []),
    { value: 'set', label: t('adm.tab_settings'), icon: 'settings' },
  ];
  const lit = tab === 'vch' ? vchBack : tab === 'rq' ? 'today' : tab;                       // Vouchers has no tab of its own in the bottom bar: it opens from Services, which stays lit
  return (
    <>
      {!bottom && <div class="adm-tabs"><Segmented options={tabs} value={tab} onChange={setTab} /></div>}
      {viewAs !== 'real' && <div class="viewas" data-testid="viewas"><span>{t(viewAs === 'admin' ? 'adm.s_viewing_admin' : 'adm.s_viewing_master')}</span><button class="link" style={{ padding: 0 }} onClick={() => { setViewAs('real'); setTab('set'); }}>{t('adm.s_viewas_exit')}</button></div>}
      {tab === 'today' && <Today boot={eff} toast={toast} onCount={setRqCount} onCalendar={() => setTab('cal')} onRequests={() => setTab('rq')} onPayments={() => { setSetGo('payments'); setTab('set'); }} onSuspicious={() => { setSetGo('suspicious'); setTab('set'); }} onMove={(a) => { setMoveFrom(a); setTab('cal'); }} />}
      {tab === 'cal' && <Calendar boot={eff} toast={toast} reloadBoot={load} onOrders={() => { setSetGo('orders'); setTab('set'); }} startMove={moveFrom} onMoveTaken={() => setMoveFrom(null)} />}
      {tab === 'staff' && <StaffTab boot={eff} toast={toast} reloadBoot={load} />}
      {tab === 'svc' && <ServicesTab boot={eff} toast={toast} reloadBoot={load} onVouchers={bottom && eff.vouchers_on ? () => { setVchBack('svc'); setTab('vch'); } : undefined} />}
      {tab === 'vch' && <>{bottom && !hasNativeBack() && <div class="back-row"><button onClick={() => setTab(vchBack)} aria-label={t('adm.s_back')}><Icon name="back" />{t(vchBack === 'svc' ? 'adm.tab_services' : 'adm.tab_settings')}</button></div>}<VouchersTab boot={eff} toast={toast} /></>}
      {tab === 'rq' && <>{!hasNativeBack() && <div class="back-row"><button onClick={() => setTab('today')} aria-label={t('adm.s_back')}><Icon name="back" />{t('adm.tab_today')}</button></div>}<RequestsTab toast={toast} onCount={setRqCount} /></>}
      {(tab === 'set') && <SettingsTab key={viewAs}  boot={eff} toast={toast} reloadBoot={load} onClientView={onClientView} onTryBooking={onTryBooking} goTab={(x) => { if (x === 'vch') setVchBack('set'); setTab(x); }} viewAs={viewAs} setViewAs={setViewAs} realOwner={realOwner} initialGo={setGo} />}
      {bottom && !typing && (
        <nav class="adm-bar" role="tablist" data-testid="adm-bar" style={{ gridTemplateColumns: `repeat(${bar.length}, 1fr)` }}>
          <span class="adm-lens" aria-hidden="true" style={{ width: `calc((100% - 8px) / ${bar.length})`, transform: `translateX(${Math.max(0, bar.findIndex((o) => o.value === lit)) * 100}%)` }} />
          {bar.map((o) => (
            <button role="tab" aria-selected={o.value === lit} aria-label={o.badge ? `${o.label} (${o.badge})` : o.label} onClick={() => { haptic.select(); setSetGo(undefined); setTab(o.value); }}>
              <span class="ab-ic"><Icon name={o.icon} />{!!o.badge && <b class="ab-badge">{o.badge > 9 ? '9+' : o.badge}</b>}</span>
              <span class="ab-lb">{o.label}</span>
            </button>
          ))}
        </nav>
      )}
      <Toast text={toastText} />
    </>
  );
}
