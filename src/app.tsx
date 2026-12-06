import type { ComponentType } from 'preact';
import { useCallback, useEffect, useRef, useState } from 'preact/hooks';
import { api, getLocation } from './api';
import { perfMark, perfReport } from './perf';
import { Appts } from './screens/Appts';
import { Profile } from './screens/Profile';
import { Done } from './screens/Done';
import { Home } from './screens/Home';
import { Services } from './screens/Services';
import { clientMode, setClientMode } from './clientMode';
import { LocationPick } from './screens/Location';
import { ClientBar, type Tab } from './ui/ClientBar';
import { Pick } from './screens/Pick';
import { Summary } from './screens/Summary';
import { useToast } from './hooks';
import { langFromTelegram, setLang, t } from './i18n';
import type { Ctx, Screen } from './nav';
import { startParam, webApp } from './tg';
import type { AdminBoot } from './admin/types';
import type { Appt, Bootstrap } from './types';
import { Button, Empty, Skeleton, Toast } from './ui/components';

type State = { k: 'loading' } | { k: 'ready'; boot: Bootstrap } | { k: 'staff'; admin: AdminBoot } | { k: 'error'; code: string };
/** Remembered between opens so the admin chunk can start downloading BEFORE the bootstrap answer says the user is staff. */
const STAFF_HINT = 'lash_staff';
const staffHint = (v?: boolean): boolean => { try { if (v === undefined) return localStorage.getItem(STAFF_HINT) === '1'; v ? localStorage.setItem(STAFF_HINT, '1') : localStorage.removeItem(STAFF_HINT); } catch { /* private mode: no hint */ } return v ?? false; };

export function App() {
  const [state, setState] = useState<State>({ k: 'loading' });
  const [stack, setStack] = useState<Screen[]>([{ k: 'home' }]);
  const [toastText, toast] = useToast();
  const started = useRef(false);
  // Staff (owner/master) open the admin app; "client mode" shows them exactly the client app. The admin code is a lazy chunk.
  const [clientView, setClientView] = useState(clientMode);
  // "Try a booking": the client screens with the staff member's own rights (unlike client view), so a staff_only test service can be booked and paid
  const [trying, setTrying] = useState(false);
  const tryRef = useRef(false);
  const [Admin, setAdmin] = useState<ComponentType<{ onClientView: () => void; onTryBooking: () => void; initial?: AdminBoot }> | null>(null);
  const [ChainMod, setChain] = useState<typeof import('./screens/Chain') | null>(null);
  const wantsChain = stack.some((s) => s.k === 'chain');
  useEffect(() => { if (wantsChain && !ChainMod) void import('./screens/Chain').then((m) => setChain(() => m)); }, [wantsChain]);
  const [HealthMod, setHealth] = useState<typeof import('./screens/Health') | null>(null);
  const wantsHealth = stack.some((s) => s.k === 'health');
  useEffect(() => { if (wantsHealth && !HealthMod) void import('./screens/Health').then((m) => setHealth(() => m)); }, [wantsHealth]);
  const skipHealth = useRef(false);                                // asked once per opening of the app at most
  const [Team, setTeam] = useState<typeof import('./screens/Team') | null>(null);
  const wantsTeam = stack.some((s) => s.k === 'team');
  useEffect(() => { if (wantsTeam && !Team) void import('./screens/Team').then((m) => setTeam(() => m)); }, [wantsTeam]);
  const [CardTab, setCardTab] = useState<typeof import('./screens/CardTab') | null>(null);
  const wantsCard = stack.some((s) => s.k === 'card');
  useEffect(() => { if (wantsCard && !CardTab) void import('./screens/CardTab').then((m) => setCardTab(() => m)); }, [wantsCard]);
  const staffRole = state.k === 'ready' && state.boot.me.role !== 'client';
  const staffNow = staffRole || state.k === 'staff';
  useEffect(() => { if (staffNow && !clientView && !Admin) void import('./admin/admin').then((m) => setAdmin(() => m.AdminApp)); }, [staffNow, clientView]);

  const load = useCallback(async (initial = false) => {
    if (initial) setState({ k: 'loading' });
    // ONE call: a staff member gets the admin data back (role included); everybody else, and staff in client view, the client data
    const r = await api<Bootstrap | { me: { role: string; lang: string }; admin: AdminBoot }>('bootstrap', clientMode() || tryRef.current ? undefined : { auto: true });
    if (!r.ok) {
      if (r.error.code === 'client_outdated') { location.reload(); return; }
      setState({ k: 'error', code: r.error.code });
      return;
    }
    if ('admin' in r.data) {
      setLang(r.data.me.lang as Parameters<typeof setLang>[0]);
      staffHint(true);
      setState({ k: 'staff', admin: r.data.admin });
      perfMark('staff-bootstrap-rendered');
      return;
    }
    if (r.data.me.role === 'client' && !r.data.me.staff) staffHint(false);
    setLang(r.data.me.lang as Parameters<typeof setLang>[0]);
    setState({ k: 'ready', boot: r.data });
    perfMark('client-bootstrap-rendered');
    if (r.data.me.role === 'client') setTimeout(perfReport, 0);
    if (new URLSearchParams(location.hash.replace(/^#/, '')).get('go') === 'card' && r.data.me.role === 'client' && !started.current) { started.current = true; setStack([{ k: 'card' }]); }
    // Deep link t.me/<bot>?startapp=svc_<id>: straight to that service (once).
    const m = /^svc_(\d{1,9})$/.exec(startParam() ?? r.data.start_param ?? '');
    if (m && !started.current) {
      started.current = true;
      const id = Number(m[1]);
      if (r.data.categories.some((c) => c.services.some((s) => s.id === id))) setStack([{ k: 'home' }, { k: 'pick', service: id, addons: [] }]);
    }
  }, []);
  useEffect(() => {
    setLang(langFromTelegram(webApp()?.initDataUnsafe.user?.language_code));
    if (staffHint() && !clientMode()) void import('./admin/admin').then((m) => setAdmin(() => m.AdminApp));      // in parallel with the bootstrap call
    void load(true);
  }, [load]);

  if (state.k === 'loading') return <div class="page"><Skeleton lines={5} /></div>;
  if (state.k === 'error') {
    const key = state.code === 'network' ? 'err.network' : state.code.startsWith('auth_') ? 'err.auth' : state.code === 'forbidden' ? 'err.forbidden' : state.code === 'rate_limited' ? 'err.rate' : 'err.generic';
    return <Empty title={t(key)} icon="info" action={state.code.startsWith('auth_') ? undefined : <Button onClick={() => void load(true)}>{t('btn.retry')}</Button>} />;
  }
  const switchMode = (on: boolean) => { setClientMode(on); setClientView(on); setStack([{ k: 'home' }]); window.scrollTo(0, 0); void load(true); };
  const toClientView = () => switchMode(true);
  const setTry = (on: boolean) => { tryRef.current = on; setTrying(on); setStack([{ k: 'home' }]); window.scrollTo(0, 0); void load(true); };
  if (state.k === 'staff') return clientView || !Admin ? <div class="page"><Skeleton lines={6} /></div> : <Admin initial={state.admin} onClientView={toClientView} onTryBooking={() => setTry(true)} />;
  const boot = state.boot;
  if (boot.me.role !== 'client' && !clientView && !trying) return Admin ? <Admin onClientView={toClientView} onTryBooking={() => setTry(true)} /> : <div class="page"><Skeleton lines={6} /></div>;
  const isTab = (s: Screen): boolean => s.k === 'home' || s.k === 'appts' || s.k === 'card' || s.k === 'profile';           // a tab is a root: it replaces the stack
  const ctx: Ctx = {
    boot,
    push: (s) => setStack((st) => {
      // before the FIRST booking: the allergy question, then on to the summary (skipping stores nothing)
      if ((s.k === 'chain' || (s.k === 'summary' && !s.move)) && boot.intake_ask === true && boot.intake_done === false && !skipHealth.current) { skipHealth.current = true; return [...st, { k: 'health', next: s }]; }
      if ((s.k === 'services' || (s.k === 'pick' && !s.move)) && (boot.locations?.length ?? 0) >= 2 && getLocation() === null) return [...st, { k: 'location', next: s }];     // where first, when there is a choice
      return isTab(s) ? [s] : [...st, s];
    }),
    pop: () => setStack((st) => (st.length > 1 ? st.slice(0, -1) : st)),
    replace: (s) => setStack((st) => (isTab(s) ? [s] : [...st.slice(0, -1), s])),
    home: () => setStack([{ k: 'home' }]),
    toast,
    // a booking or cancellation changes more than the list (the membership card, loyalty, vouchers): show the list at once, then reload
    setMy: (my: Appt[]) => { setState({ k: 'ready', boot: { ...boot, my } }); void load(false); },
    reload: () => load(false),
  };
  const staffClient = clientView && (boot.me.staff === true || boot.me.role !== 'client');
  const top = stack[stack.length - 1]!;
  return (
    <>
      {staffClient && <div class="cm-banner" data-testid="cm-banner"><span>{t('mode.banner')}</span><button onClick={() => switchMode(false)}>{t('mode.exit')}</button></div>}
      {trying && <div class="cm-banner" data-testid="try-banner"><span>{t('mode.try')}</span><button onClick={() => setTry(false)}>{t('mode.exit')}</button></div>}
      {top.k === 'home' && <Home ctx={ctx} />}
      {top.k === 'location' && <LocationPick ctx={ctx} next={top.next} />}
      {top.k === 'services' && <Services key={top.staff ?? 0} ctx={ctx} staff={top.staff} />}
      {top.k === 'health' && (HealthMod ? <HealthMod.Health ctx={ctx} next={top.next} /> : <div class="page"><Skeleton lines={4} /></div>)}
      {top.k === 'chain' && (ChainMod ? <ChainMod.ChainSummary key={top.slot.start} ctx={ctx} items={top.items} slot={top.slot} /> : <div class="page"><Skeleton lines={4} /></div>)}
      {top.k === 'team' && (Team ? <Team.TeamScreen ctx={ctx} /> : <div class="page"><Skeleton lines={4} /></div>)}
      {top.k === 'pick' && <Pick key={stack.length + ':' + top.service + (top.move?.id ?? '')} ctx={ctx} service={top.service} addons={top.addons} move={top.move} prefer={top.prefer} staff={top.staff} />}
      {top.k === 'summary' && <Summary key={top.slot.start + ':' + stack.length} ctx={ctx} service={top.service} addons={top.addons} slot={top.slot} quote={top.quote} move={top.move} staff={top.staff} />}
      {top.k === 'done' && <Done ctx={ctx} kind={top.kind} when={top.when} service={top.service} staff={top.staff} decideBy={top.decideBy} notes={top.notes} appt={top.appt} payment={top.payment} />}
      {top.k === 'appts' && <Appts ctx={ctx} />}
      {top.k === 'card' && (CardTab ? <CardTab.CardScreen ctx={ctx} /> : <div class="page"><Skeleton lines={5} /></div>)}
      {top.k === 'profile' && <Profile ctx={ctx} />}
      {isTab(top) && <ClientBar tab={top.k as Tab} onTab={(k) => { window.scrollTo(0, 0); setStack([{ k }]); }} />}
      <Toast text={toastText} />
    </>
  );
}
