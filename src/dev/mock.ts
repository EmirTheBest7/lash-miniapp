// DEV / E2E ONLY (excluded from the production bundle unless VITE_MOCK=1). Synthetic data: never real users, never signed initData.
// The mock follows the real API contract (see TG-PHPBot docs/miniapp.md); behaviour switches are query parameters:
//   ?mock=1&lang=cs&role=client&new=1 (new client: privacy + phone gate)&full=1 (day 3 booked out)&taken=1 (first create says slot_taken)
import { DARK, LIGHT } from '../theme';
import type { WebApp } from '../tg';
import type { Appt, BookData, Slot } from '../types';
import { adminMock, logoMock } from './mockAdmin';

export function installMockTelegram(): void {
  const q = new URLSearchParams(location.search);
  const dark = q.get('theme') === 'dark';
  const platform = q.get('platform') ?? 'ios';
  const noop = () => {};
  // fullscreen / safe-area simulation (e2e): ?safe=top,bottom  ?csafe=top,bottom  ?fsfail=1 (Telegram refuses fullscreen)  ?v=7.6 (old client)
  const pair = (k: string): { top: number; bottom: number; left: number; right: number } => { const [a = 0, b = 0] = (q.get(k) ?? '').split(',').map(Number); return { top: a || 0, bottom: b || 0, left: 0, right: 0 }; };
  const calls = { requestFullscreen: 0, expand: 0, disableVerticalSwipes: 0 };
  const handlers: Record<string, (() => void)[]> = {};
  const w = window as unknown as { __tg?: typeof calls; __tgFire?: (e: string, patch?: Record<string, unknown>) => void };
  w.__tg = calls;
  const btn = { text: '', isVisible: false, isActive: true, isProgressVisible: false, setText(v: string) { btn.text = v; return btn; }, onClick() { return btn; }, offClick() { return btn; }, show() { btn.isVisible = true; return btn; }, hide() { btn.isVisible = false; return btn; }, enable() { return btn; }, disable() { return btn; }, showProgress() { return btn; }, hideProgress() { return btn; } };
  const backs: (() => void)[] = [];
  const back = { isVisible: false, show: () => { back.isVisible = true; }, hide: () => { back.isVisible = false; }, onClick: (h: () => void) => { backs.push(h); }, offClick: (h: () => void) => { const i = backs.indexOf(h); if (i >= 0) backs.splice(i, 1); } };
  (window as unknown as { __back: () => boolean }).__back = () => { const all = [...backs]; all.forEach((h) => h()); return all.length > 0; };      // like Telegram: EVERY bound handler fires       // e2e: Telegram's header arrow
  (window as unknown as { __tgBackVisible: () => boolean }).__tgBackVisible = () => back.isVisible;
  const app = {
    initData: 'mock', initDataUnsafe: { user: { id: 1, first_name: 'Anna', language_code: q.get('lang') ?? 'en' } }, version: '8.0', platform, colorScheme: dark ? 'dark' : 'light',
    themeParams: dark ? DARK : LIGHT, isExpanded: true, viewportStableHeight: 800, ready: noop, expand: () => { calls.expand++; }, close: noop, isVersionAtLeast: (v: string) => parseFloat(q.get('v') ?? '8.0') >= parseFloat(v),
    safeAreaInset: pair('safe'), contentSafeAreaInset: pair('csafe'), isFullscreen: false,
    requestFullscreen: () => { calls.requestFullscreen++; if (q.has('fsfail')) setTimeout(() => (handlers.fullscreenFailed ?? []).forEach((h) => h()), 0); else { (app as unknown as { isFullscreen: boolean }).isFullscreen = true; setTimeout(() => (handlers.fullscreenChanged ?? []).forEach((h) => h()), 0); } },
    disableVerticalSwipes: () => { calls.disableVerticalSwipes++; },
    setHeaderColor: noop, setBackgroundColor: noop,
    onEvent: (e: string, cb: () => void) => { (handlers[e] ??= []).push(cb); }, offEvent: (e: string, cb: () => void) => { handlers[e] = (handlers[e] ?? []).filter((h) => h !== cb); },
    BackButton: back, MainButton: q.has('nativeMain') ? btn : undefined,
    HapticFeedback: { impactOccurred: noop, notificationOccurred: noop, selectionChanged: noop },
    showConfirm: (_m: string, cb: (ok: boolean) => void) => cb(true),
    requestContact: (cb?: (s: boolean) => void) => { st.phone = true; cb?.(true); },
    openLink: (u: string) => { (window as unknown as { __opened?: string[] }).__opened = [...((window as unknown as { __opened?: string[] }).__opened ?? []), u]; },
    openTelegramLink: (u: string) => { (window as unknown as { __opened?: string[] }).__opened = [...((window as unknown as { __opened?: string[] }).__opened ?? []), u]; },
  } as unknown as WebApp;
  w.__tgFire = (e, patch) => { Object.assign(app as unknown as Record<string, unknown>, patch ?? {}); (handlers[e] ?? []).forEach((h) => h()); };
  (window as unknown as { __main: typeof btn }).__main = btn;
  window.Telegram = { WebApp: app };
}

const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const st = { intake: false, phone: true, privacy: true, marketing: false, my: [] as Appt[], nextId: 100, takenOnce: false, lang: 'en', waitlist: [] as string[] };

export function installMockApi(): void {
  const q = new URLSearchParams(location.search);
  st.lang = q.get('lang') ?? 'en';
  if (q.has('new')) { st.phone = false; st.privacy = false; }
  st.takenOnce = q.has('taken');
  const TODAY = new Date('2026-11-16T12:00:00');
  const dayN = (n: number) => { const d = new Date(TODAY); d.setDate(d.getDate() + n); return d; };
  const strip = (from: string) => {
    const start = new Date(`${from}T12:00:00`);
    return Array.from({ length: 14 }, (_, i) => {
      const d = new Date(start); d.setDate(d.getDate() + i);
      const wd = d.getDay(), date = iso(d), idx = Math.round((d.getTime() - TODAY.getTime()) / 86400000);
      const status = wd === 0 || idx < 1 ? 'closed' : (q.has('full') && idx === 3) ? 'full' : 'free';
      return { date, status, free: status === 'free' ? 12 : 0 } as const;
    });
  };
  const slotsFor = (date: string, dur: number): Slot[] => {
    const out: Slot[] = [];
    for (let m = 10 * 60; m + dur <= 18 * 60; m += 30) {
      const time = `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
      out.push({ start: Date.parse(`${date}T${time}:00Z`) / 1000, date, time, adjacent: false });
    }
    return out;
  };
  const VA = (ink: string, accent: string) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 56 40" width="56" height="40" fill="none" stroke="${ink}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6l12 28L27 6"/><path d="M29 34L41 6l12 28"/><path d="M34.500 24h13" stroke="${accent}"/></svg>`)}`;   // synthetic test monogram, mock only
  const LOGO = VA('#1c1c1e', '#c4507a'), LOGO_DARK = VA('#f5f5f7', '#f08cab');
  const QR = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 21 21" width="200" height="200"><path d="M1 1h7v7H1zM13 1h7v7h-7zM1 13h7v7H1zM10 10h3v3h-3zM15 15h4v4h-4z"/></svg>');   // not a real code: mock only
  const SERVICES = [
    { id: 1, name: 'Lash extensions – full set', description: '', duration_min: 150, price: 1800, price_from: false },
    { id: 2, name: 'Lash fill', description: '', duration_min: 75, price: 1000, price_from: false },
    { id: 3, name: 'Lash lift', description: '', duration_min: 60, price: 0, price_from: false },
  ];
  const ADDONS = [{ id: 5, name: 'Lash tint', duration_min: 15, price: 150 }];
  const dur = (d: { service: number; addons?: number[] }) => (SERVICES.find((s) => s.id === d.service)?.duration_min ?? 60) + (d.addons ?? []).length * 15;
  const two = q.get('staff') === '2';                       // ?staff=2: a studio with two people (Jana, Eva); the default is a solo master
  const PEOPLE = [{ id: 1, name: 'Jana', bio: 'Senior lash artist', color: '#d4547a', title: 'Lash artist', photo: 'https://img.example.test/jana.png' }, { id: 2, name: 'Eva', bio: 'Lifting and tinting', color: '#3b82c4', title: '', photo: '' }];
  const profileOf = (id: number) => ({ ...PEOPLE.find((p) => p.id === id)!, description: 'Classic and volume lashes.', experience: '5 years', qualifications: 'Certified', languages: 'cs, en',
    services: SERVICES.filter((s) => id !== 2 || s.id !== 3).map((s) => ({ id: s.id, name: s.name, price: s.price, price_from: s.price_from, duration_min: s.duration_min })) });
  const apptFrom = (a: Appt) => ({ id: a.id, rev: a.rev, start: a.start, date: a.date, time: a.time, status: a.status, service: a.service, staff_id: a.staff_id, staff: a.staff, decide_by: a.decide_by });

  // ?next=1 an upcoming visit (&adr=1 its address is released)  ?returning=1 past visits  ?bare=1 no studio name / links  ?nosvc=1 no public services
  if (q.has('next')) st.my = [{ id: 7, rev: 1, service_id: 2, service: 'Lash fill', staff_id: 1, staff: null, start: Date.parse(`${iso(dayN(3))}T10:30:00Z`) / 1000, date: iso(dayN(3)), time: '10:30', duration_min: 75, status: 'confirmed', decide_by: null, can_change: true, price: 1000, address_visible: q.has('adr') }];
  const visits = q.has('returning') || (q.has('loyalty') && q.get('loyalty') !== 'new') || q.has('again') ? 3 : 0;
  const bare = q.has('bare');
  const studio = { name: bare ? '' : 'Lash Studio', description: bare ? '' : 'Lash extensions and lifting by appointment.', area: bare ? '' : 'Praha 4, Nusle', hours: bare ? null : { date: iso(TODAY), today: true, from: '10:00', to: '18:00' },
    links: bare ? { reviews: null, portfolio: null, instagram: null } : { reviews: 'https://reviews.example.test/studio', portfolio: 'https://portfolio.example.test/work', instagram: 'https://instagram.com/example_studio' } };
  let chat = 4;

  window.__MOCK_API__ = async (route, raw, asClient) => {
    ((window as unknown as { __mockCalls?: { route: string; data: unknown; asClient: boolean }[] }).__mockCalls ??= []).push({ route, data: raw, asClient });   // e2e asserts on what the app sends
    const adm = adminMock(route, raw as Record<string, never>, { two, role: q.get('role') ?? 'client', noTranslate: q.has('notranslate'), aiph: q.has('aiph'), lang: q.get('lang') ?? 'en' });
    if (adm) return adm;
    const d = raw as Record<string, never> & { service: number; addons?: number[]; date: string; from?: string; start: number; id: number; revision: number; lang: string };
    const ok = (data: unknown) => ({ ok: true as const, data });
    const err = (status: number, code: string) => ({ ok: false as const, status, error: { code } });
    switch (route) {
      case 'card/ops': { const f = (raw as { filter: string }).filter; const all = q.has('noops') ? [] : MOCK_OPS; const g = (x: typeof MOCK_OPS[number]) => f === 'all' || (f === 'payments' && ['payment', 'partial', 'paid_studio'].includes(x.type)) || (f === 'refunds' && x.type === 'refund') || (f === 'vouchers' && !['payment', 'partial', 'paid_studio', 'refund', 'loyalty'].includes(x.type)); return ok({ items: all.filter(g), next: null, counts: { all: all.length, payments: 0, vouchers: 0, refunds: 0 } }); }
      case 'appointments/order': {
        const deposit = !q.has('unpaid');
        return ok({ id: d.id, ss: '1000427', visit_ss: q.has('visit') ? '2000125' : null, vs: '9000015', service: 'Lash fill', staff: null, date: '2026-11-19', time: '10:30', price: 900, voucher: 0, paid: deposit ? 270 : 0, pending: 0,
          outstanding: deposit ? 630 : 900, refund: 0, status: deposit ? 'partial' : 'unpaid',
          payments: deposit ? [{ id: 1, ss: '1000427', method: 'bank', amount: 270, state: 'verified', date: '2026-11-16', time: '10:30', visit_wide: false }, { id: 2, ss: '1000427', method: 'bank', amount: 100, state: 'initiated', date: '2026-11-17', time: '09:00', visit_wide: false }] : [],
          timeline: [{ key: 'ordered', date: '2026-11-15', time: '09:00', amount: null }, ...(deposit ? [{ key: 'asked', date: '2026-11-15', time: '09:00', amount: 270 }, { key: 'verified', date: '2026-11-16', time: '10:30', amount: 270 }] : [])] });
      }
      case 'purchase/create': return q.has('purchase429') ? err(429, 'rate_limited') : ok({ id: 1, when: 'today' });
      case 'voucher/claim': return (raw as { code: string }).code.trim().toUpperCase().startsWith('GOOD') ? ok({ outcome: 'ok', hint: 'GOOD', amount: 500, service: null, until: '2027-01-01' }) : ok({ outcome: 'invalid' });
      case 'card/details': return ok(q.has('wallet') ? { vouchers: [{ hint: 'WXYZ', kind: 'value', amount: 800, service: null, expires: '2027-03-01' }, { hint: 'LIFT', kind: 'service', amount: 0, service: 'Lash lift', expires: '2027-01-15' }], rewards: [{ percent: 10, status: 'used', date: '2026-10-02' }], visits: [{ date: '2026-11-02', service: 'Lash fill', price: 900, discount_pct: 10, voucher: 200 }] } : { vouchers: [], rewards: [], visits: [] });
      case 'chain/slots': { const items = (d as unknown as { items: { service: number }[] }).items; const base = Date.parse(`${d.date}T10:00:00Z`) / 1000;
        return ok({ date: d.date, slots: [{ start: base, date: d.date, time: '11:00', items: items.map((it, i) => { const s = SERVICES.find((x) => x.id === it.service)!; return { service_id: s.id, service: s.name, start: base + i * 5400, time: i ? '12:30' : '11:00', end_time: i ? '13:30' : '12:15', price: s.price, price_from: false, staff: two ? 'Jana' : null }; }) }] }); }
      case 'chain/create': { const items = (d as unknown as { items: { service: number }[] }).items; return ok({ outcome: 'ok', appointments: items.map((it, i) => ({ id: 900 + i, rev: 1, start: d.start, date: '2026-11-18', time: '11:00', status: 'confirmed', service: SERVICES.find((x) => x.id === it.service)!.name, staff_id: 1, staff: null, decide_by: null })), my: st.my }); }
      case 'health': return ok({ options: [{ id: 1, name: 'Latex' }, { id: 2, name: 'Lash glue (cyanoacrylate)' }], mine: st.intake ? { state: 'has', ids: [1], note: '' } : null });
      case 'health/save': st.intake = true; return ok({ ok: true });
      case 'health/delete': st.intake = false; return ok({ ok: true });
      case 'staff/list': return ok({ staff: two ? PEOPLE : [] });
      case 'staff/profile': { const id = (d as unknown as { staff: number }).staff; return two && PEOPLE.some((p) => p.id === id) ? ok(profileOf(id)) : err(404, 'not_found'); }
      case 'bootstrap':
        if ((d as unknown as { auto?: boolean }).auto && (q.get('role') ?? 'client') !== 'client') {
          const a = adminMock('admin/bootstrap', {}, { two, role: q.get('role') ?? 'client', noTranslate: q.has('notranslate'), aiph: q.has('aiph'), lang: q.get('lang') ?? 'en' });
          return { ok: true as const, data: { me: { id: 1, role: q.get('role'), lang: q.get('lang') ?? 'en' }, admin: (a as { data: unknown }).data } };
        }
        return ok({
          me: { id: 1, name: 'Anna Nováková', username: 'anna_n', role: asClient ? 'client' : q.get('role') ?? 'client', staff: (q.get('role') ?? 'client') !== 'client', lang: st.lang, phone_set: st.phone, privacy_accepted: st.privacy },
          config: { tz: 'Europe/Prague', studio_name: 'Lash Studio', logo_rev: logoMock.rev || (q.has('logo') ? 1 : 0), currency: 'CZK', min_client_version: 1, contact_username: q.has('direct') ? 'lash_master' : null, contact_mode: q.has('direct') ? 'direct' : 'bot', server_time: Math.floor(TODAY.getTime() / 1000) },
          start_param: null, categories: q.has('nosvc') ? [] : [{ id: 1, name: 'Lashes', services: SERVICES }], addons: ADDONS, my: st.my,
          visits, popular: q.has('nosvc') ? [] : [2, 1, 3], team: two ? 2 : 0, intake_ask: true, intake_done: !q.has('intake') || st.intake, studio, payments: q.get('pay') ? { mode: q.get('pay'), bank: true, card: true, full: true, deposit: true, percent: 30, test: false } : null,
          vouchers: q.has('nogift') ? null : { chat: 'https://t.me/example_studio_bot', bank: !q.has('nobank'), min: 100, pending: q.has('gift') ? 'WXYZ' : null },
          past: visits ? [{ id: 3, service_id: 2, service: 'Lash fill', date: iso(dayN(-14)), time: '10:00', price: 1000 }] : [],
          again: q.has('again') || visits ? { service_id: 2, suggest: iso(dayN(2)) } : null,
          policy: { cancel_cutoff_h: 24, horizon_days: 60 },
          standing: q.get('standing') === 'deposit' ? [{ code: 'deposit_strikes', n: 2 }, { code: 'approval_new' }] : q.get('standing') === 'approval' ? [{ code: 'approval_strikes', n: 3 }] : q.get('standing') === 'max' ? [{ code: 'max_active', max: 4 }] : q.get('standing') === 'banned' ? [{ code: 'banned' }] : [],
          locations: q.has('loc') ? [{ id: 1, name: 'Vinohrady', area: 'Praha 2', photo: '', today: '10:00–18:00', off: [] }, { id: 2, name: 'Holešovice', area: 'Praha 7', photo: '', today: null, off: [3] }] : [],
          card: { studio: bare ? '' : 'Lash Studio', initial: bare ? '' : 'L', name: 'Anna Nováková', since: '2026-03-04', theme: (q.get('card') ?? 'plum') as 'plum', voucher_czk: q.has('wallet') ? 800 : 0, voucher_services: q.has('wallet') ? ['Lash lift'] : [],
            loyalty: q.get('loyalty') === 'ready' ? { visits: 7, percent: 10, progress: 0, ready: 10, pending: false, new: false } : q.get('loyalty') === 'card' ? { visits: 7, percent: 10, progress: 3, ready: null, pending: false, new: false } : q.get('loyalty') === 'new' ? { visits: Number(q.get('n') ?? 7), percent: 10, progress: 0, ready: null, pending: false, new: true } : q.get('loyalty') === 'left' ? { visits: Number(q.get('n') ?? 7) + 1, percent: 10, progress: 1, ready: null, pending: false, new: false } : null },
          marketing: st.marketing, loyalty: q.get('loyalty') === 'ready' ? { visits: 7, percent: 10, progress: 0, ready: 10, pending: false } : q.get('loyalty') === 'card' ? { visits: 7, percent: 10, progress: 3, ready: null, pending: false } : null,
          privacy: { title: 'Privacy notice (draft – needs review)', text: 'We keep only what is necessary: your Telegram ID, name, phone, language and booking history.\nThe master is the data controller.' },
        });
      case 'logo': return logoMock.src ? ok({ logo_rev: logoMock.rev, src: logoMock.src, src_dark: logoMock.dark }) : q.has('logo') ? ok({ logo_rev: 1, src: LOGO, src_dark: LOGO_DARK }) : ok({ logo_rev: 0, src: null });
      case 'contact': return ok({ sent: true });
      case 'appointments/address': return ok({ sent: st.my.some((x) => x.id === d.id && x.address_visible) });
      case 'vouchers/check': {                                         // synthetic: GOOD-… pays 400 Kč, LATE-… has expired for this day
        const x = d as unknown as { voucher?: string; voucher_pending?: boolean; service: number; addons?: number[] };
        const total = SERVICES.find((s) => s.id === x.service)?.price ?? 0;
        const pct = q.get('loyalty') === 'ready' ? 10 : 0, after = Math.round(total * (100 - pct) / 100);
        if (x.voucher?.startsWith('LATE')) return ok({ outcome: 'voucher_rejected', reason: 'visit_after_expiry', until: iso(dayN(1)) });
        if (!x.voucher_pending && !x.voucher?.startsWith('GOOD')) return ok({ outcome: 'voucher_rejected', reason: 'invalid' });
        const paid = Math.min(400, after);
        return ok({ outcome: 'ok', price: total, loyalty_percent: pct, total: after, voucher: paid, to_pay: after - paid, hint: 'WXYZ', until: iso(dayN(200)) });
      }
      case 'vouchers/pay': return ok({ test: true, bank: 'TEST BANKA', account: '000000-0000000000/0000', iban: 'CZ0000000000000000000000', vs: '9000015', amount: (d as unknown as { amount: number }).amount, qr: QR });
      case 'payments/details': return ok({ test: false, bank: 'Demo Bank', account: '1/0000', iban: 'CZ6508000000192000145399', vs: '9000015', ss: '1000427', amount: 300, qr: QR, status: 'awaiting', method: 'bank', kind: 'deposit' });
      case 'payments/reported': st.my = st.my.map((x) => (x.payment ? { ...x, payment: { ...x.payment, status: 'reported' as const } } : x)); return ok({ ok: true, my: st.my });
      case 'payments/invoice': return ok({ queued: true });
      case 'vouchers/pay-send': return ok({ sent: true, already: false });
      case 'vouchers/interest': return ok({ sent: true, when: 'today' });
      case 'mydata': return ok({ name: 'Anna Nováková', username: 'anna_n', phone: st.phone ? '+420 000 000 000' : null, since: '2026-10-01', appointments: visits + st.my.length, chat_messages: chat });
      case 'chat/forget': chat = 0; return ok({ ok: true });
      case 'mydata/erase': return ok({ outcome: q.has('late') ? 'too_late' : 'ok' });
      case 'marketing': st.marketing = d.on === true; return ok({ marketing: st.marketing });
      case 'language': st.lang = d.lang; return ok({ lang: d.lang });
      case 'me': return ok({ phone_set: st.phone, privacy_accepted: st.privacy });
      case 'consent': st.privacy = true; return ok({ phone_set: st.phone, privacy_accepted: true });
      case 'availability': {
        const from = d.from ?? iso(TODAY);
        const s = strip(from);
        const first = s.find((x) => x.status === 'free');
        return ok({ strip: s, first: first ? { date: first.date, slots: slotsFor(first.date, dur(d)) } : null, quote: { duration_min: dur(d), price: 1000 + (d.addons ?? []).length * 150, price_from: false, warnings: d.service === 2 ? ['fill_no_previous'] : [], will_wait: st.my.length === 0, cancel_cutoff_h: 24 }, staff: two && !d.exclude && !(d.addons ?? []).length ? PEOPLE : [] });
      }
      case 'slots': return ok({ date: d.date, slots: slotsFor(d.date, dur(d)) });
      case 'waitlist/add': st.waitlist.push(d.date); return ok({ outcome: 'ok' });
      case 'appointments/create': {
        if (!st.privacy || !st.phone) return ok({ outcome: 'needs_gate', needs: { privacy: !st.privacy, phone: !st.phone } } satisfies BookData);
        if (st.takenOnce) { st.takenOnce = false; const a = slotsFor(iso(dayN(2)), dur(d)).slice(2, 5); return ok({ outcome: 'slot_taken', alternatives: a, my: st.my } satisfies BookData); }
        const date = new Date(d.start * 1000).toISOString().slice(0, 10), time = new Date(d.start * 1000).toISOString().slice(11, 16);
        const a: Appt = { id: st.nextId++, rev: 1, service_id: d.service, service: SERVICES.find((s) => s.id === d.service)!.name, start: d.start, date, time, duration_min: dur(d), status: st.my.length ? 'confirmed' : 'pending', decide_by: '2026-11-17 09:00', can_change: true, staff_id: (d as { staff?: number }).staff ?? 1, staff: two ? PEOPLE.find((p) => p.id === ((d as { staff?: number }).staff ?? 1))!.name : null };
        const p = (d as unknown as { pay?: { method: 'bank' | 'card'; kind: 'deposit' | 'full' } }).pay;
        if (p) a.payment = { status: 'awaiting', method: p.method, kind: p.kind, amount: 300 };
        st.my = [...st.my, a];
        return ok({ outcome: 'ok', appointment: apptFrom(a), my: st.my, warnings: [], payment: a.payment ?? null } satisfies BookData);
      }
      case 'appointments/cancel': {
        const a = st.my.find((x) => x.id === d.id);
        if (!a) return err(404, 'not_found');
        if (a.rev !== d.revision) return err(409, 'stale_revision');
        st.my = st.my.filter((x) => x.id !== d.id);
        return ok({ outcome: 'ok', my: st.my });
      }
      case 'appointments/move': {
        const a = st.my.find((x) => x.id === d.id);
        if (!a) return err(404, 'not_found');
        if (a.rev !== d.revision) return err(409, 'stale_revision');
        const date = new Date(d.start * 1000).toISOString().slice(0, 10), time = new Date(d.start * 1000).toISOString().slice(11, 16);
        Object.assign(a, { start: d.start, date, time, rev: a.rev + 1 });
        return ok({ outcome: 'ok', appointment: apptFrom(a), my: st.my });
      }
      default: return err(404, 'not_found');
    }
  };
}

const OP = (id: string, type: string, status: string, date: string, amount: number | null, title: string, more: object = {}) => ({ id, type, status, date, time: '10:30', amount, title, pct: null, visit: null, vs: null, ss: null, voucher: null, timeline: [], gift: null, ...more });
const VISIT = { date: '2026-11-02', time: '12:00', service: 'Lash fill', staff: 'Anna' };
const MOCK_OPS = [
  OP('p1', 'payment', 'pending', '2026-11-16', -270, 'Lash fill', { vs: '9000015', ss: '1000118', visit: VISIT, timeline: [{ key: 'asked', date: '2026-11-16', time: '09:00' }] }),
  OP('p2', 'payment', 'done', '2026-11-16', -900, 'Lash lift', { vs: '9000015', ss: '1000427', visit: VISIT, timeline: [{ key: 'asked', date: '2026-11-15', time: '09:00' }, { key: 'verified', date: '2026-11-16', time: '10:30' }] }),
  OP('p3', 'paid_studio', 'done', '2026-11-15', -900, 'Lash fill', { visit: VISIT }),
  OP('p4', 'partial', 'done', '2026-11-15', -270, 'Lash fill', { pct: 900, visit: VISIT }),
  OP('r1', 'refund', 'pending', '2026-11-14', 900, 'Lash lift', { vs: '9000015', ss: '1000329' }),
  OP('r2', 'refund', 'done', '2026-11-13', 400, 'Lash fill'),
  OP('v1', 'voucher_in', 'done', '2026-11-12', 800, '', { voucher: 'WXYZ' }),
  OP('v2', 'voucher_used', 'done', '2026-11-12', -200, 'Lash fill', { voucher: 'WXYZ', visit: VISIT }),
  OP('v3', 'voucher_expired', 'done', '2026-11-11', -100, '', { voucher: 'OLD1' }),
  OP('g1', 'gift_sent', 'done', '2026-11-10', -1500, '', { gift: { to: 'Anna', message: 'Happy birthday', link: 'https://t.me/test_bot?start=gf_1_abcdef012345', request: 1 } }),
  OP('g2', 'gift_request', 'pending', '2026-11-09', 1000, '', { gift: { to: 'Eva', message: '', link: null, request: 2 } }),
  OP('g3', 'gift_received', 'done', '2026-11-08', 500, ''),
  OP('q1', 'request', 'declined', '2026-11-07', 300, ''),
  OP('l1', 'loyalty', 'done', '2026-11-06', null, 'Lash fill', { pct: 10 }),
];
