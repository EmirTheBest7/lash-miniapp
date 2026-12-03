import { useCallback, useEffect, useState } from 'preact/hooks';
import '../i18n/adminTexts';
import { api } from '../api';
import { perfReport } from '../perf';
import { useBack, useToast } from '../hooks';
import { t } from '../i18n';
import { hasNativeBack, haptic } from '../tg';
import { Button, Empty, Segmented, Skeleton, Switch, Toast } from '../ui/components';
import { Icon, type IconName } from '../ui/Icon';
import { useNavStyle } from './navStyle';
import { Calendar } from './Calendar';
import { ServicesTab } from './ServicesTab';
import { SettingsTab } from './SettingsTab';
import { StaffTab } from './StaffTab';
import { RequestsTab } from './RequestsTab';
import { VouchersTab } from './VouchersTab';
import type { AdminBoot, ViewAs } from './types';
import './admin.css';

type Tab = 'cal' | 'staff' | 'svc' | 'vch' | 'rq' | 'set';

/** The staff app (owner and masters). A separate lazy chunk: clients never download it. */
export function AdminApp({ onClientView, initial }: { onClientView: () => void; initial?: AdminBoot }) {
  const [boot, setBoot] = useState<AdminBoot | null>(initial ?? null);
  const [err, setErr] = useState<string | null>(null);
  const go = new URLSearchParams(location.hash.replace(/^#/, '')).get('go') ?? undefined;          // /navod buttons open the Mini App at a screen: #go=services
  const goTab: Tab = go === 'services' ? 'svc' : go === 'vouchers' ? 'vch' : go && ['wizard', 'studio', 'rules', 'preview', 'help'].includes(go) ? 'set' : 'cal';
  const [tab, setTab] = useState<Tab>(go === 'requests' ? 'rq' : goTab);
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
  useBack(tab === 'vch' && navStyle === 'bottom' ? () => setTab(vchBack) : null);          // Vouchers has no tab in the bottom layout: Telegram's back arrow leaves it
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
  const tabs: { value: Tab; label: string }[] = [
    { value: 'cal', label: t('adm.tab_calendar') }, { value: 'staff', label: t('adm.tab_staff') },
    ...(eff.can_manage ? [{ value: 'svc' as Tab, label: t('adm.tab_services') }] : []), ...(eff.vouchers_on ? [{ value: 'vch' as Tab, label: t('adm.tab_vouchers') }] : []), { value: 'rq' as Tab, label: t('adm.tab_requests') + ((rqCount ?? boot.requests_open ?? 0) > 0 ? ` (${rqCount ?? boot.requests_open})` : '') }, { value: 'set', label: t('adm.tab_settings') },
  ];
  const bottom = navStyle === 'bottom';
  useEffect(() => { document.body.classList.toggle('has-bar', bottom); return () => document.body.classList.remove('has-bar'); }, [bottom]);
  const rq = rqCount ?? boot.requests_open ?? 0;
  const bar: { value: Tab; label: string; icon: IconName; badge?: number }[] = [
    { value: 'cal', label: t('adm.tab_calendar'), icon: 'calendar' }, { value: 'rq', label: t('adm.tab_requests'), icon: 'mail', badge: rq },
    { value: 'staff', label: t('adm.tab_staff'), icon: 'team' },
    ...(eff.can_manage ? [{ value: 'svc' as Tab, label: t('adm.tab_services'), icon: 'scissors' as IconName }] : []),
    { value: 'set', label: t('adm.tab_settings'), icon: 'settings' },
  ];
  const lit = tab === 'vch' ? vchBack : tab;                       // Vouchers has no tab of its own in the bottom bar: it opens from Services, which stays lit
  return (
    <>
      <div class="mode-row"><span>{t('adm.client_mode')}</span><Switch label={t('adm.client_mode')} checked={false} onChange={() => onClientView()} /></div>
      {!bottom && <div class="adm-tabs"><Segmented options={tabs} value={tab} onChange={setTab} /></div>}
      {viewAs !== 'real' && <div class="viewas" data-testid="viewas"><span>{t(viewAs === 'admin' ? 'adm.s_viewing_admin' : 'adm.s_viewing_master')}</span><button class="link" style={{ padding: 0 }} onClick={() => { setViewAs('real'); setTab('set'); }}>{t('adm.s_viewas_exit')}</button></div>}
      {tab === 'cal' && <Calendar boot={eff} toast={toast} reloadBoot={load} />}
      {tab === 'staff' && <StaffTab boot={eff} toast={toast} reloadBoot={load} />}
      {tab === 'svc' && <ServicesTab boot={eff} toast={toast} reloadBoot={load} onVouchers={bottom && eff.vouchers_on ? () => { setVchBack('svc'); setTab('vch'); } : undefined} />}
      {tab === 'vch' && <>{bottom && !hasNativeBack() && <div class="back-row"><button onClick={() => setTab(vchBack)} aria-label={t('adm.s_back')}><Icon name="back" />{t(vchBack === 'svc' ? 'adm.tab_services' : 'adm.tab_settings')}</button></div>}<VouchersTab boot={eff} toast={toast} /></>}
      {tab === 'rq' && <RequestsTab toast={toast} onCount={setRqCount} />}
      {(tab === 'set') && <SettingsTab key={viewAs}  boot={eff} toast={toast} reloadBoot={load} onClientView={onClientView} goTab={(x) => { if (x === 'vch') setVchBack('set'); setTab(x); }} viewAs={viewAs} setViewAs={setViewAs} realOwner={realOwner} initialGo={go} />}
      {bottom && !typing && (
        <nav class="adm-bar" role="tablist" data-testid="adm-bar" style={{ gridTemplateColumns: `repeat(${bar.length}, 1fr)` }}>
          <span class="adm-lens" aria-hidden="true" style={{ width: `calc((100% - 8px) / ${bar.length})`, transform: `translateX(${Math.max(0, bar.findIndex((o) => o.value === lit)) * 100}%)` }} />
          {bar.map((o) => (
            <button role="tab" aria-selected={o.value === lit} aria-label={o.badge ? `${o.label} (${o.badge})` : o.label} onClick={() => { haptic.select(); setTab(o.value); }}>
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
