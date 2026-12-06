// DEV / E2E ONLY: a stateful mock of the admin API (synthetic people, never real data). Follows TG-PHPBot docs/miniapp.md.
import { addDays, isoWeekday, minutesOf, parseHm, toUtc } from '../admin/time';
import type { AllergenRow, ProfileData, Balance, BookingData, BookingPayment, PaymentsData, AiState, AdmAppt, AdminBoot, CalData, RequestRow, ReviewLink, StaffRow, StudioInfo, SvcRow, VoucherRow, VoucherSettings } from '../admin/types';

const TZ = 'Europe/Prague';
const NOW = toUtc('2026-11-16', 12 * 60, TZ);
const week = (): Record<string, [string, string][]> => ({ '1': [['10:00', '18:00']], '2': [['10:00', '18:00']], '3': [['10:00', '18:00']], '4': [['10:00', '18:00']], '5': [['10:00', '18:00']], '6': [['10:00', '14:00']] });
type Ev = { ok: true; data: unknown } | { ok: false; status: number; error: { code: string } };

export interface AdminMockEnv { two: boolean; role: string; noTranslate?: boolean; lang?: string; aiph?: boolean }
const state = {
  staff: [] as StaffRow[], services: [] as SvcRow[], categories: [] as { id: number; name: string }[], appts: [] as AdmAppt[], blocks: [] as { id: number; staff_id: number; start: number; end: number; reason: string }[],
  overrides: [] as { staff_id: number; date: string; closed: boolean; intervals: [string, string][]; note: string }[],
  settings: { slot_step_min: 30, min_notice_h: 12, horizon_days: 60, cancel_cutoff_h: 24, buffer_may_exceed_close: true, loyalty_enabled: false, loyalty_visits: 7, loyalty_percent: 10,
    review_links: [] as ReviewLink[], automation_on: false, autocomplete_on: false, autocomplete_h: 3, fill_nudge_on: true, google_review_url: '', review_delay_h: 3, review_gap_days: 180, waitlist_min_notice_h: 2, rem1_on: true, rem1_h: 26, rem1_auto: true, rem1_warn: false, rem2_on: true, rem2_h: 3, rem_unanswered_on: true, rem_unanswered_h: 12, agenda_on: true, agenda_time: '20:00', agenda_empty: false,
    waitlist_on: true, waitlist_offer_h: 2, backup_on: true, backup_time: '03:30', backup_key: false, backup_last: 0, ad_min_days: 7 }, loyaltyPending: [{ id: 1, client: 'Anna Nováková', percent: 10 }] as { id: number; client: string; percent: number }[], nextId: 500, inited: false,
  clients: [{ id: 1, name: 'Eva Kovářová', phone: '+420777000111', username: 'eva_k', tg: true }, { id: 2, name: 'Tereza Malá', phone: '+420777000222', username: null, tg: true }, { id: 3, name: 'Bára Svobodová', phone: null, username: null, tg: false }],
};

function init(env: AdminMockEnv): void {
  if (state.inited) return;
  state.inited = true;
  state.staff = [{ id: 1, name: 'Jana', bio: 'Senior lash artist', color: '#d4547a', active: true, linked: true, tg_id: null, mine: true, admin: false, off: [], weekly: week(), future: 0 }];
  if (env.two) state.staff.push({ id: 2, name: 'Eva', bio: 'Lifting and tinting', color: '#3b82c4', active: true, linked: false, tg_id: null, mine: false, admin: false, off: [4], weekly: { ...week(), '6': [] }, future: 0 });
  state.services = [
    { id: 1, name: 'Lash extensions – full set', is_addon: false, duration_min: 150, buffer_min: 15, price: 1800, price_from: false, active: true, names: { cs: '', en: 'Lash extensions – full set', ru: '', uk: '' }, category_id: 1 },
    { id: 2, name: 'Lash fill', is_addon: false, duration_min: 75, buffer_min: 15, price: 1000, price_from: false, active: true, names: { cs: '', en: 'Lash fill', ru: '', uk: '' }, category_id: 1 },
    { id: 3, name: 'Lash lift', is_addon: false, duration_min: 60, buffer_min: 10, price: 0, price_from: false, active: true, names: { cs: '', en: 'Lash lift', ru: '', uk: '' }, category_id: 1 },
    { id: 4, name: 'Lash tint', is_addon: true, duration_min: 15, buffer_min: 0, price: 150, price_from: false, active: true, names: { cs: '', en: 'Lash tint', ru: '', uk: '' }, category_id: null },
  ];
  state.categories = [{ id: 1, name: 'Lashes' }];
  const mk = (id: number, staff: number, from: string, svc: number, client: number, status: AdmAppt['status']): AdmAppt => {
    const s = state.services.find((x) => x.id === svc)!, c = state.clients.find((x) => x.id === client)!;
    const start = toUtc('2026-11-16', parseHm(from), TZ);
    return { id, rev: 1, staff_id: staff, status, start, end: start + s.duration_min * 60, buffer_min: s.buffer_min, service_id: svc, service: s.name, addons: [], price: s.price, auto: false, by: 'client', address: 'held', address_policy: 'default', client: c };
  };
  state.appts = [mk(11, 1, '11:00', 2, 1, 'confirmed'), mk(12, 1, '14:00', 1, 2, 'pending')];
  if (env.two) state.appts.push(mk(13, 2, '13:00', 2, 3, 'confirmed'));
}

const iv = (staff: number, date: string): [number, number][] => {
  const o = state.overrides.find((x) => x.staff_id === staff && x.date === date);
  const raw = o ? (o.closed ? [] : o.intervals) : (state.staff.find((s) => s.id === staff)?.weekly[String(isoWeekday(date))] ?? []);
  return raw.map(([a, b]) => [toUtc(date, parseHm(a), TZ), toUtc(date, parseHm(b), TZ)]);
};
const busy = (staff: number, a: number, b: number, skip = 0) => state.appts.some((x) => x.id !== skip && x.staff_id === staff && ['pending', 'pending_deposit', 'confirmed'].includes(x.status) && x.start < b && a < x.end + x.buffer_min * 60);

// booking money in the mock: payments and notes per appointment (appointment 11 has a claimed bank transfer, 13 is paid)
const money: Record<number, BookingPayment[]> = { 11: [{ id: 901, method: 'bank', amount: 300, share: 300, status: 'reported', date: null, time: null, vs: '1101', sender: '', bank_tx: '' }], 13: [{ id: 902, method: 'cash', amount: 1000, share: 1000, status: 'verified', date: '2026-11-16', time: '09:00', vs: '1301', sender: '', bank_tx: '' }] };
const notes: Record<number, { id: number; text: string; date: string; time: string }[]> = {};
function balanceOf(a: AdmAppt): Balance {
  const list = money[a.id] ?? [];
  const paid = list.filter((p) => p.status === 'verified').reduce((n, p) => n + p.share, 0);
  const pending = list.filter((p) => p.status === 'reported' || p.status === 'received').reduce((n, p) => n + p.share, 0);
  const left = Math.max(0, a.price - paid);
  return { price: a.price, voucher: 0, due: a.price, paid, pending, outstanding: left, state: left === 0 ? 'paid' : paid > 0 ? 'partial' : 'unpaid', refund: 0 };
}
const healthMark: Record<number, 'has' | 'none' | 'unknown'> = { 11: 'has', 12: 'unknown', 13: 'none' };
const healthAnswer: Record<number, { state: string; names: string[]; note: string }> = { 11: { state: 'has', names: ['Latex'], note: 'sensitive eyes' }, 13: { state: 'none', names: [], note: '' } };
const payoutMock: { id: number; staff_id: number; name: string; amount: number; date: string; note: string }[] = [];
const askMock = { on: false };
const allergenMock: AllergenRow[] = [{ id: 1, active: true, names: { cs: 'Latex', en: 'Latex', ru: 'Латекс', uk: 'Латекс' } }];
const withPay = (a: AdmAppt): AdmAppt => { const b = balanceOf(a); return { ...a, health: healthMark[a.id] ?? 'unknown', pay: { state: b.state, outstanding: b.outstanding, pending: b.pending, refund: 0 } }; };
const luhn = (d: string): number => { let sum = 0; [...d].reverse().forEach((ch, i) => { const n = Number(ch) * (i % 2 === 0 ? 2 : 1); sum += n > 9 ? n - 9 : n; }); return (10 - (sum % 10)) % 10; };
export const itemSs = (id: number): string => { const b = `1${String(id).padStart(5, '0')}`; return b + luhn(b); };
const clientVs = (id: number): string => `9${String(id).padStart(6, '0')}`;
export function orderOf(a: AdmAppt, boss: boolean): import('../types').OrderDetail {
  const b = balanceOf(a);
  const list = money[a.id] ?? [];
  const state = (s: string) => (s === 'verified' ? 'verified' : s === 'cancelled' ? 'cancelled' : 'initiated') as 'verified' | 'initiated' | 'cancelled';
  return { id: a.id, ss: itemSs(a.id), visit_ss: null, vs: clientVs(a.client.id), service: a.service, staff: null, date: '2026-11-16', time: '11:00', price: a.price, voucher: 0, paid: b.paid, pending: b.pending, outstanding: b.outstanding, refund: 0,
    status: b.outstanding === 0 ? 'paid' : b.paid > 0 ? 'partial' : 'unpaid',
    payments: list.map((p) => ({ id: p.id, ss: itemSs(a.id), method: p.method, amount: p.share, state: state(p.status), date: p.date ?? '2026-11-16', time: p.time ?? '10:00', visit_wide: false, ...(boss ? { account: '1234567/2010', sender: p.sender } : {}) })),
    timeline: [{ key: 'ordered', date: '2026-11-15', time: '09:00', amount: null }, ...list.filter((p) => p.status === 'verified').map((p) => ({ key: 'verified', date: p.date ?? '2026-11-16', time: p.time ?? '10:00', amount: p.share }))], ...(boss ? { client: a.client.name } : {}) };
}
function sheetOf(a: AdmAppt, boss: boolean): BookingData {
  const b = balanceOf(a);
  const list = (money[a.id] ?? []).map((p) => (boss ? p : { id: p.id, method: p.method, amount: p.amount, share: p.share, status: p.status, date: p.date, time: p.time }));
  return { appointment: withPay(a), items: [{ id: a.id, service: a.service, staff_id: a.staff_id, date: '2026-11-16', time: '11:00', status: a.status, price: a.price, pay: b.state, left: b.outstanding }], balance: b, payments: list,
    ...(boss ? { commission: { enabled: 1, bp: 3333, price: a.price, studio: Math.floor((a.price * 3333 + 5000) / 10000), master: a.price - Math.floor((a.price * 3333 + 5000) / 10000), changes: 0 }, vs: clientVs(a.client.id), order: orderOf(a, true), notes: notes[a.id] ?? [] } : {}) };
}

const profiles: Record<number, { photo: string; languages: string; visible: boolean; notes: string; contact: string; texts: ProfileData['texts'] }> = {};
const commission: Record<number, { on: boolean; bp: number }> = {};

// a 1x1 PNG stand-in for the QR in the mock (the real PNG is produced and decode-tested on the server)
const MOCK_QR = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
let vsettings: VoucherSettings = { months: 12, partial: true, min: 100, terms: { cs: '', en: '', ru: '', uk: '' } };
const privacyMock = { on: false };
export const logoMock: { rev: number; src: string | null; dark: string | null } = { rev: 0, src: null, dark: null };      // an uploaded logo, shared with the client mock
const payRow = (id: number, status: string, amount: number, confirmed: boolean) => ({ id, status, method: 'bank' as const, kind: 'deposit', amount, vs: '9000001', ss: '1000118', name: 'Eva Kovářová', service: 'Lash fill', date: '2026-11-19', time: '10:30', confirmed_money: confirmed });
const payMock: PaymentsData = { bank_check: 'off', settings: { staff_only: true, mode: 'optional', full: true, deposit: true, percent: 30, bank: false, card: false, bank_name: '', bank_account: '', bank_iban: '' }, card_provider: 'none', bank_test: true, list: [payRow(1, 'refund_due', 300, true), payRow(2, 'reported', 450, false)] };
const studioMock: StudioInfo = { portfolio_url_cs: '', portfolio_url_ru: '', portfolio_url_uk: '', portfolio_url_en: '', studio_name: 'Lash Studio', address: '', studio_description_cs: '', studio_description_ru: '', studio_description_uk: '', studio_description_en: '', area_text_cs: '', area_text_ru: '', area_text_uk: '', area_text_en: '', address_mode: 'after_approval', address_new_clients_manual: true, address_release_timing: 'day_before', lat: 50.0755, lon: 14.4378, contact_name: 'Lash Master', contact_username: '', contact_mode: 'bot', instagram: '', portfolio_url: '', cancel_policy_cs: '', cancel_policy_en: '', cancel_policy_ru: '', cancel_policy_uk: '' };
const aiMock: AiState & { texts: Record<number, string> } = { mode: 'staff', setting: 'staff', env: { enabled: true, key: true, model: 'gemini-3.5-flash-lite', timeout_s: null, daily_limit: 200 }, stats: { calls: 4, ok: 0, codes: { timeout: 4 }, p50: 0, p95: 0, replies: { busy: { n: 2, p50: 6000, p95: 6000 }, sent: { n: 3, p50: 6000, p95: 6000 } }, today: 0, last_error: 'timeout' }, template: { cs: 'Jsi V, přátelská asistentka studia řas [název studia]…', ru: 'Ты V, дружелюбная ассистентка студии ресниц [название студии]…' }, placeholders: false, prompt: { id: null, text: '', versions: [] }, texts: {} };
let wizardMock: { step: number; skipped: string[] } = { step: 0, skipped: [] };
const sentCards: number[] = [];
const sentPreviews: string[] = [];
const requestsMock: RequestRow[] = [{ id: 1, name: 'Anna', lang: 'ru', reason: 'unanswered', status: 'open', created_at: 1_790_000_000, last_master_at: null, messages: ['Какой у вас адрес?', 'да'], phone: null, chat_id: 7001 }];
const vouchers: VoucherRow[] = [];
const voucherOps = new Map<string, VoucherRow>();

export function adminMock(route: string, d: Record<string, any>, env: AdminMockEnv): Ev | null {   // eslint-disable-line @typescript-eslint/no-explicit-any
  if (!route.startsWith('admin/')) return null;
  init(env);
  const ok = (data: unknown): Ev => ({ ok: true, data });
  const err = (status: number, code: string): Ev => ({ ok: false, status, error: { code } });
  const realOwner = env.role === 'owner';
  const owner = realOwner || env.role === 'admin';            // administrator: every business setting, not the System area
  const scope = owner ? state.staff : state.staff.filter((s) => s.mine);
  const can = (id: number) => scope.some((s) => s.id === id);
  const boot = (): AdminBoot => ({
    me: { id: 1, name: 'Anna Nováková', role: realOwner ? 'owner' : owner ? 'admin' : 'master', lang: env.lang ?? 'en' }, config: { tz: TZ, studio_name: 'Lash Studio', logo_rev: logoMock.rev, server_time: NOW, today: '2026-11-16' },
    staff: scope.map((s) => ({ ...s, future: state.appts.filter((a) => a.staff_id === s.id && ['pending', 'confirmed'].includes(a.status)).length })),
    services: state.services, categories: state.categories, loyalty_pending: state.loyaltyPending, settings: state.settings, can_manage: owner, is_owner: realOwner, vouchers_on: owner, suspicious_open: owner ? suspGroups.length : 0, protect_on: protectMode.on,
  });
  const apptOf = (id: number) => state.appts.find((a) => a.id === id);

  switch (route) {
    case 'admin/today': {
      const day = (a: AdmAppt) => ({ ...withPay(a), date: '2026-11-16', time: new Intl.DateTimeFormat('en-GB', { timeZone: TZ, hour: '2-digit', minute: '2-digit' }).format(a.start * 1000) });
      const mineList = state.appts.filter((a) => can(a.staff_id) && !a.status.startsWith('cancelled'));
      return ok({ date: '2026-11-16', today: mineList.map(day), pending: mineList.filter((a) => a.status === 'pending').map(day), next: mineList[0] ? day(mineList[0]) : null, requests_open: requestsMock.filter((r) => r.status === 'open').length,
        ...(owner ? { verify: [{ id: 901, appointment: 11, name: 'Eva Kovářová', amount: 300, status: 'reported' }], refunds: 1, cash_today: 1000 } : {}), mine_today: { earned: 0, expected: 666 } });
    }
    case 'admin/requests': return ok({ items: requestsMock.filter((r) => r.status === 'open') });
    case 'admin/requests/reply': { const r = requestsMock.find((x) => x.id === d.id); if (!r || r.status !== 'open') return err(409, 'closed'); r.last_master_at = NOW; return ok({ ok: true }); }
    case 'admin/requests/done': { const r = requestsMock.find((x) => x.id === d.id); if (r) r.status = 'done'; return ok({ ok: true, changed: !!r }); }
    case 'admin/bootstrap': return ok(boot());
    case 'admin/launch': {
      const done = (b: boolean, id: string, required = true, where = 'set') => ({ id, ok: b, required, where });
      const items = [done(studioMock.studio_name !== '' && studioMock.studio_name !== 'Lash Studio', 'studio', true, 'studio'), done(studioMock.address !== '', 'address', true, 'studio'), done(studioMock.contact_username !== '', 'contact', true, 'studio'),
        done(true, 'service', true, 'svc'), done(false, 'aftercare', true, 'svc'), done(true, 'hours', true, 'staff'), done(studioMock.cancel_policy_cs !== '', 'policy', true, 'studio'),
        done(privacyMock.on, 'privacy', true, 'privacy'), done(false, 'secrets', true, 'server'), done(state.settings.automation_on, 'automation', true, 'automation'), done((state.settings.review_links ?? []).some((l: { enabled: boolean }) => l.enabled), 'review', false, 'set'),
        done(false, 'ai', false, 'chat'), done(false, 'staff', true, 'staff')];
      const req = items.filter((i) => i.required);
      const mine = realOwner ? items : items.filter((i) => !['secrets', 'automation', 'ai'].includes(i.id));
      const mreq = mine.filter((i) => i.required);
      if (!owner) return ok({ items: [], progress: { done: 0, total: 0 }, studio: null, can_manage: false });
      return ok({ items: mine, progress: { done: mreq.filter((i) => i.ok).length, total: mreq.length }, studio: { ...studioMock, lat: studioMock.lat, lon: studioMock.lon }, can_manage: true });
    }
    case 'admin/settings/home': {
      if (!owner) return err(403, 'forbidden');
      const l = (adminMock('admin/launch', {}, env) as { data: { items: { id: string; ok: boolean; required: boolean }[]; progress: { done: number; total: number } } }).data;
      const open = l.items.filter((i) => i.required && !i.ok);
      const order = ['studio', 'contact', 'address', 'service', 'aftercare', 'hours', 'policy', 'privacy', 'staff', 'secrets', 'automation'];
      open.sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id));
      const screens: Record<string, string> = { studio: 'name', contact: 'contacts', address: 'place', service: 'services', aftercare: 'services', hours: 'schedule', policy: 'policy', privacy: 'privacy', staff: 'team', secrets: 'system', automation: 'system' };
      const bad = open.map((i) => i.id);
      return ok({
        progress: l.progress, items: l.items, next: open[0] ? { id: open[0].id, screen: screens[open[0].id] } : null,
        studio: { name: studioMock.studio_name, area: studioMock.area_text_cs, address_set: studioMock.address !== '', mode: studioMock.address_mode }, days_off: 2, vouchers: { n: vouchers.length, sum: vouchers.reduce((a, v) => a + v.balance, 0) },
        wizard: wizardMock, translate: !env.noTranslate, lang_hint: [studioMock.area_text_cs, studioMock.area_text_ru, studioMock.area_text_uk, studioMock.area_text_en].filter((x) => x !== '').length === 1,
        attention: { studio: bad.some((x) => ['studio', 'contact', 'address'].includes(x)), services: bad.some((x) => ['service', 'aftercare'].includes(x)), schedule: bad.includes('hours'), rules: bad.some((x) => ['policy', 'privacy'].includes(x)), marketing: false, team: bad.includes('staff'), ...(realOwner ? { system: bad.some((x) => ['secrets', 'automation'].includes(x)) } : {}) },
        ...(realOwner ? { system: { automation: state.settings.automation_on, backup_h: 3, keys: false } } : {}),
      });
    }
    case 'admin/setup/save': {
      if (!owner) return err(403, 'forbidden');
      wizardMock = { step: d.step, skipped: d.skipped };
      return ok({ wizard: wizardMock });
    }
    case 'admin/review/save': {
      if (!owner) return err(403, 'forbidden');
      if (!Array.isArray(d.links) || d.links.length > 4 || d.links.some((l: { url: string }) => !/^https:\/\/\S{4,}$/.test(l.url))) return err(400, 'bad_request');
      state.settings.review_links = (d.links as ReviewLink[]).map((l, i) => ({ ...l, id: l.id || 'r' + i, platform: 'other' }));
      return ok({ links: state.settings.review_links });
    }
    case 'admin/ai/state': case 'admin/ai/mode': case 'admin/ai/prompt': {
      if (!realOwner) return err(403, 'forbidden');
      if (route === 'admin/ai/mode') { if (!['off', 'staff', 'all'].includes(d.mode)) return err(400, 'bad_request'); aiMock.setting = d.mode; aiMock.mode = d.mode; }
      if (route === 'admin/ai/prompt') {
        const text = d.restore ? aiMock.prompt.versions.find((v: { id: number }) => v.id === d.restore) ? aiMock.texts[d.restore] : null : d.text;
        if (text === null || typeof text !== 'string' || text.length > 8000) return err(text === null ? 404 : 400, text === null ? 'not_found' : 'bad_request');
        const id = (aiMock.prompt.versions[0]?.id ?? 0) + 1;
        aiMock.texts[id] = text; aiMock.prompt = { id, text, versions: [{ id, chars: text.length, at: 1795000000 }, ...aiMock.prompt.versions].slice(0, 5) };
      }
      return ok({ ...aiMock, placeholders: env.aiph === true });
    }
    case 'admin/translate': {
      if (!owner) return err(403, 'forbidden');
      if (env.noTranslate) return err(503, 'unavailable');
      const drafts: Record<string, string> = {};
      for (const l of d.to as string[]) drafts[l] = `[${l}] ${d.text}`;
      return ok({ drafts });
    }
    case 'admin/payments': case 'admin/payments/save': case 'admin/payments/mark': {
      if (!owner) return err(403, 'forbidden');
      const x = d as { mode?: 'off' | 'optional' | 'required'; id?: number; action?: string };
      if (x.mode) payMock.settings.mode = x.mode;
      if (route === 'admin/payments' && typeof d.q === 'string' && d.q) return ok({ ...structuredClone(payMock), list: payMock.list.filter((p) => `${p.name} ${p.vs} ${p.amount}`.toLowerCase().includes(String(d.q).toLowerCase())) });
      if (x.id) payMock.list = payMock.list.map((p) => (p.id === x.id ? { ...p, status: x.action === 'refunded' ? 'refunded' : x.action === 'received' ? 'verified' : 'awaiting' } : p));
      return ok(structuredClone(payMock));
    }
    case 'admin/logo/save': {
      if (!owner) return err(403, 'forbidden');
      const x = d as { remove?: boolean; image_b64?: string; svg?: string; svg_dark?: string };
      const uri = (s: string) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(s.replace('<svg', s.includes('xmlns=') ? '<svg' : '<svg xmlns="http://www.w3.org/2000/svg"'))}`;
      logoMock.rev = x.remove ? 0 : logoMock.rev + 2; logoMock.src = x.remove ? null : x.svg ? uri(x.svg) : `data:image/webp;base64,${x.image_b64}`; logoMock.dark = !x.remove && x.svg_dark ? uri(x.svg_dark) : null;
      return ok({ logo_rev: logoMock.rev });
    }
    case 'admin/studio/save': {
      if (!owner) return err(403, 'forbidden');
      if ('studio_name' in d && !String(d.studio_name).trim()) return err(400, 'bad_request');
      if (JSON.stringify(d).includes('Testovac')) return { ok: false, status: 400, error: { code: 'address_in_text', message: 'area_text_cs' } } as unknown as Ev;
      Object.assign(studioMock, d);
      return adminMock('admin/launch', {}, env);
    }
    case 'admin/service/preview': return state.services.some((s) => s.id === d.id && !s.is_addon) && ['cs', 'en', 'ru', 'uk'].includes(d.lang) ? (sentPreviews.push(`${d.id}:${d.lang}`), ok({ sent: 3 })) : err(404, 'not_found');
    case 'admin/purchases': return owner ? ok({ items: purchaseReqs }) : err(403, 'forbidden');
    case 'admin/purchases/decline': { if (!owner) return err(403, 'forbidden'); purchaseReqs = purchaseReqs.filter((x) => x.id !== d.id); return ok({ items: purchaseReqs }); }
    case 'admin/vouchers/list': return owner ? ok({ enabled: true, settings: vsettings, items: [...vouchers].reverse() }) : err(403, 'forbidden');
    case 'admin/vouchers/settings': { if (!owner) return err(403, 'forbidden'); if (!(d.months >= 1 && d.months <= 60) || !(d.min >= 1)) return err(400, 'bad_request'); vsettings = { months: d.months, partial: d.partial === true, min: d.min, terms: d.terms }; return ok({ settings: vsettings }); }
    case 'admin/vouchers/create': {
      if (!owner) return err(403, 'forbidden');
      const seen = voucherOps.get(d.op); if (seen) return ok({ replayed: true, voucher: seen });
      if (d.kind === 'value' && !(d.value >= 100)) return err(400, 'bad_request');
      const worth = d.kind === 'value' ? d.value : (state.services.find((s) => s.id === d.service)?.price ?? 0);
      const v: VoucherRow = { id: vouchers.length + 1, kind: d.kind, hint: 'MOCK'.slice(0, 4), status: 'active', service: d.kind === 'service' ? (state.services.find((s) => s.id === d.service)?.name ?? '') : null,
        value: d.kind === 'value' ? d.value : 0, balance: d.kind === 'value' ? d.value : 0, reserved: 0, partial: d.kind === 'value' && d.partial !== false, expires_at: NOW + 365 * 86400, extended: false,
        sold_at: NOW, paid: worth, method: d.method, received: d.received, note: d.note ?? '' };
      vouchers.push(v); voucherOps.set(d.op, v); if (d.request) purchaseReqs = purchaseReqs.filter((x) => x.id !== d.request);
      return ok({ replayed: false, qr: MOCK_QR, code: 'MOCK-ABCD-EFGH-JKMN', link: 'https://t.me/mock_bot?start=gv_MOCKABCDEFGHJKMN', voucher: v });
    }
    case 'admin/vouchers/reissue': {
      if (!owner) return err(403, 'forbidden');
      const old = vouchers.find((x) => x.id === d.id); if (!old) return err(404, 'not_found');
      if (old.reserved > 0) return err(409, 'voucher_reserved');
      if (old.status !== 'active') return err(409, 'voucher_not_active');
      old.status = 'void';
      const nv: VoucherRow = { ...old, id: vouchers.length + 1, status: 'active', hint: 'NEW1', value: old.kind === 'value' ? old.balance : 0, paid: 0, received: 0 };
      vouchers.push(nv);
      return ok({ replayed: false, qr: MOCK_QR, code: 'NEW1-ABCD-EFGH-JKMN', link: 'https://t.me/mock_bot?start=gv_NEW1ABCDEFGHJKMN', voucher: nv });
    }
    case 'admin/vouchers/send-card': { if (!owner) return err(403, 'forbidden'); sentCards.push(String(d.png).length); return ok({ sent: true }); }
    case 'admin/vouchers/extend': { const v = vouchers.find((x) => x.id === d.id); if (!v) return err(404, 'not_found'); v.expires_at += d.months * 30 * 86400; v.extended = true; return ok({ ok: true, voucher: v }); }
    case 'admin/vouchers/void': { const v = vouchers.find((x) => x.id === d.id); if (!v) return err(404, 'not_found'); v.status = 'void'; return ok({ ok: true, voucher: v }); }
    case 'admin/calendar': {
      const ids: number[] = (d.staff ?? scope.map((s) => s.id)).filter(can);
      const from = d.from as string, days = d.days ?? 1;
      const lo = toUtc(from, 0, TZ), hi = toUtc(addDays(from, days), 0, TZ);
      const work: CalData['work'] = {};
      for (const id of ids) for (let i = 0; i < days; i++) (work[String(id)] ??= {})[addDays(from, i)] = iv(id, addDays(from, i));
      return ok({
        from, days, work,
        appointments: state.appts.filter((a) => ids.includes(a.staff_id) && ['pending', 'pending_deposit', 'confirmed', 'completed', 'no_show'].includes(a.status) && a.start < hi && a.end > lo).map(withPay),
        cancelled: state.appts.filter((a) => ids.includes(a.staff_id) && a.status.startsWith('cancelled') && a.start < hi && a.end > lo).map(withPay),
        blocks: state.blocks.filter((b) => ids.includes(b.staff_id) && b.start < hi && b.end > lo),
        overrides: state.overrides.filter((o) => ids.includes(o.staff_id) && o.date >= from && o.date < addDays(from, days)),
      } satisfies CalData);
    }
    case 'admin/clients/search': return ok({ clients: String(d.q).trim().length < 2 ? [] : state.clients.filter((c) => c.name.toLowerCase().includes(String(d.q).toLowerCase())) });
    case 'admin/clients/create': { const c = { id: state.nextId++, name: d.name, phone: d.phone || null, username: null, tg: false }; state.clients.push(c); return ok({ client: c }); }
    case 'admin/appointments/create': {
      const s = state.services.find((x) => x.id === d.service)!, cl = state.clients.find((x) => x.id === d.client_id);
      if (!cl) return err(404, 'not_found');
      const dur = s.duration_min + (d.addons ?? []).length * 15, end = d.start + dur * 60;
      const cands = d.staff > 0 ? [d.staff] : scope.filter((p) => !p.off.includes(d.service) && p.active).map((p) => p.id);
      const pick = cands.find((id: number) => !busy(id, d.start, end + s.buffer_min * 60) && (d.override || iv(id, new Date(d.start * 1000).toISOString().slice(0, 10)).some(([a, b]) => d.start >= a && end <= b)));
      if (pick === undefined) return ok({ outcome: 'slot_taken', alternatives: [] });
      const a: AdmAppt = { id: state.nextId++, rev: 1, staff_id: pick, status: 'confirmed', start: d.start, end, buffer_min: s.buffer_min, service_id: s.id, service: s.name, addons: [], price: s.price, auto: d.staff === 0, by: 'master', address: 'held', address_policy: 'default', client: cl };
      state.appts.push(a);
      return ok({ outcome: 'ok', appointment: a });
    }
    case 'admin/appointments/move': {
      const a = apptOf(d.id);
      if (!a || !can(a.staff_id)) return err(404, 'not_found');
      if (a.rev !== d.revision) return err(409, 'stale_revision');
      const to = d.staff > 0 ? d.staff : a.staff_id, end = d.start + (a.end - a.start);
      const inHours = iv(to, new Date(d.start * 1000).toISOString().slice(0, 10)).some(([x, y]) => d.start >= x && end <= y);
      if (busy(to, d.start, end + a.buffer_min * 60, a.id) || (!d.override && !inHours)) return ok({ outcome: 'slot_taken', alternatives: [] });
      Object.assign(a, { start: d.start, end, staff_id: to, rev: a.rev + 1, auto: false });
      return ok({ outcome: 'ok', appointment: a });
    }
    case 'admin/appointments/send-address': {
      const a = apptOf(d.id);
      if (!a || !can(a.staff_id)) return err(404, 'not_found');
      const result = a.address === 'sent' ? 'already' : a.status !== 'confirmed' ? 'not_confirmed' : 'queued';
      if (result === 'queued') a.address = 'sent';
      return ok({ result, appointment: a });
    }
    case 'admin/clients/address-policy': {
      const a = apptOf(d.appt);
      if (!a || !can(a.staff_id)) return err(404, 'not_found');
      a.address_policy = d.policy;
      return ok({ appointment: a });
    }
    case 'admin/locations': return owner ? ok({ items: locMock }) : err(403, 'forbidden');
    case 'admin/locations/save': {
      if (!owner) return err(403, 'forbidden');
      if (!String(d.name ?? '').trim()) return err(400, 'bad_request');
      if ((d.lat !== '') !== (d.lon !== '')) return { ok: false, status: 400, error: { code: 'bad_request', message: 'pin' } } as unknown as Ev;
      const row = { ...locBlank, id: d.id ?? Math.max(0, ...locMock.map((x) => x.id)) + 1, name: d.name, area: d.area, area_i18n: d.area_i18n ?? {}, address: d.address, lat: d.lat === '' ? null : Number(d.lat), lon: d.lon === '' ? null : Number(d.lon), phone: d.phone, active: d.active === true, staff: d.staff as number[],
        photo_url: d.photo_url ?? '', policy: d.policy ?? {}, hours: d.hours ?? [], days: d.days ?? [], schedule: d.schedule ?? [], services_off: d.services_off ?? [], used: 0 };
      const i = locMock.findIndex((x) => x.id === row.id);
      if (i >= 0) locMock[i] = { ...row, used: locMock[i]!.used }; else locMock.push(row);
      return ok({ items: locMock });
    }
    case 'admin/locations/impact': { const x = locMock.find((l) => l.id === d.id); return owner ? ok({ upcoming: x?.id === 1 ? 0 : x?.used ?? 0, total: x?.used ?? 0, default: x?.id === 1 }) : err(403, 'forbidden'); }
    case 'admin/locations/order': { if (!owner) return err(403, 'forbidden'); const ids = d.ids as number[]; locMock = ids.map((i) => locMock.find((l) => l.id === i)!).filter(Boolean); return ok({ items: locMock }); }
    case 'admin/service/order': return owner ? ok({ ok: true }) : err(403, 'forbidden');
    case 'admin/service/impact': return owner ? ok({ upcoming: 0, total: 0 }) : err(403, 'forbidden');
    case 'admin/locations/delete': { if (!owner) return err(403, 'forbidden'); const x = locMock.find((l) => l.id === d.id); if (x && x.used > 0) x.active = false; else locMock = locMock.filter((l) => l.id !== d.id); return ok({ items: locMock }); }
    case 'admin/protect': case 'admin/protect/save': {
      if (!owner) return err(403, 'forbidden');
      if (route === 'admin/protect/save') {
        for (const [k, v] of Object.entries((d.rules ?? {}) as Record<string, number>)) { const r = protectRanges[k]; if (!r || v < r[0] || v > r[1]) return err(400, 'bad_request'); protectRules[k] = v; }
        if (typeof d.mode === 'boolean') protectMode.on = d.mode;
      }
      return ok({ rules: protectRules, ranges: protectRanges, defaults: protectRules, mode: { on: protectMode.on, manual: protectMode.on, until: null }, open: suspGroups.length, listed: suspGroups.length });
    }
    case 'admin/suspicious': return owner ? ok({ groups: suspGroups, undo: suspUndo }) : err(403, 'forbidden');
    case 'admin/protect/cluster': {
      if (!owner) return err(403, 'forbidden');
      const ids = d.ids as number[];
      const bookings = suspGroups.flatMap((g) => g.clients).filter((c) => ids.includes(c.id)).reduce((n, c) => n + c.bookings, 0);
      if (d.confirm !== true) return ok({ preview: { accounts: ids.length, bookings, slots: bookings } });
      suspGroups = suspGroups.filter((g) => !g.clients.some((c) => ids.includes(c.id))); suspUndo = { id: 1, undo_until: 0 };
      return ok({ action: 1, preview: { accounts: 0, bookings: 0, slots: 0 }, undo_until: 0 });
    }
    case 'admin/protect/undo': { suspUndo = null; return ok({ restored: 2, kept_cancelled: 0 }); }
    case 'admin/protect/resolve': { suspGroups = suspGroups.filter((g) => g.key !== d.key); return ok({ groups: suspGroups, undo: suspUndo }); }
    case 'admin/client': case 'admin/client/status': {
      if (!owner) return err(403, 'forbidden');
      if (route === 'admin/client/status') standing.status = d.action === 'trust' ? 'trusted' : d.action === 'ban' ? 'banned' : d.action === 'unban' || d.action === 'lift' ? 'normal' : 'restricted';
      return ok({ id: d.id, name: 'Anna', ...standing, until: standing.status === 'restricted' ? '2026-12-16' : null, note: '', strikes: 1.5, no_show: 1, late_cancel: 1, exempt: false, flags: [{ kind: 'phone_dup', weight: 3, open: true, date: '2026-11-16' }], linked: [{ id: 22, name: 'Anya' }], history: [{ status: 'completed', n: 2 }, { status: 'no_show', n: 1 }] });
    }
    case 'admin/finance': return owner ? ok({ period_days: 30, earned: 12400, paid: { n: 9, sum: 11200 }, returned: 900, to_verify: { n: 2, sum: 1350 }, to_return: { n: 1, sum: 300 }, outstanding: 1800, vouchers: 4500, payments: [{ id: 1, amount: 900, name: 'Eva Kovářová', ss: '1000427', vs: '9000015', method: 'bank', date: '2026-11-15', account: '' }], refunds: [{ id: 2, amount: 300, name: 'Anna Nováková', ss: '1000329', vs: '9000012', method: 'bank', date: '2026-11-14', account: '1234567/2010' }] }) : err(403, 'forbidden');
    case 'admin/orders': {
      const q = String(d.q ?? '').trim().toLowerCase();
      let rows = state.appts.filter((a) => can(a.staff_id)).map((a) => { const b = balanceOf(a); return { id: a.id, ss: itemSs(a.id), client_id: a.client.id, client: a.client.name, vs: clientVs(a.client.id), service: a.service, staff_id: a.staff_id, staff: null, date: '2026-11-16', time: '11:00', price: a.price, paid: b.paid, outstanding: b.outstanding, status: (b.outstanding === 0 ? 'paid' : b.paid > 0 ? 'partial' : 'unpaid') as 'paid' | 'partial' | 'unpaid', cancelled: a.status.startsWith('cancelled') }; });
      if (q) rows = rows.filter((r) => r.ss === q || r.vs === q || r.client.toLowerCase().includes(q) || String(r.price) === q);
      if (d.status) rows = rows.filter((r) => r.status === d.status);
      return ok({ items: rows, next: null });
    }
    case 'admin/booking': case 'admin/booking/note': case 'admin/payments/verify': case 'admin/payments/record': {
      const a = apptOf(d.id);
      if (!a || !can(a.staff_id)) return err(404, 'not_found');
      if (route !== 'admin/booking' && !owner) return err(403, 'forbidden');
      if (route === 'admin/booking/note') (notes[a.id] ??= []).push({ id: state.nextId++, text: String(d.text), date: '2026-11-16', time: '12:00' });
      if (route === 'admin/payments/verify') {
        const p = (money[a.id] ?? []).find((x) => x.id === d.payment);
        if (!p) return err(404, 'not_found');
        Object.assign(p, { status: 'verified', amount: d.amount, share: Math.min(d.amount, a.price), date: d.date, time: d.time, sender: d.sender, bank_tx: d.bank_tx });
      }
      if (route === 'admin/payments/record') {
        if (d.amount > balanceOf(a).outstanding) return { ok: false, status: 400, error: { code: 'allocation', message: 'more_than_due' } } as unknown as Ev;
        (money[a.id] ??= []).push({ id: state.nextId++, method: d.method, amount: d.amount, share: d.amount, status: 'verified', date: d.date, time: d.time, vs: '1101', sender: d.sender, bank_tx: d.bank_tx });
      }
      return ok(sheetOf(a, owner));
    }
    case 'admin/appointments/status': {
      const a = apptOf(d.id);
      if (!a || !can(a.staff_id)) return err(404, 'not_found');
      if (a.rev !== d.revision) return err(409, 'stale_revision');
      const to = ({ confirm: 'confirmed', complete: 'completed', no_show: 'no_show', cancel: 'cancelled' } as Record<string, string>)[d.action];
      if (!to) return err(400, 'bad_request');
      Object.assign(a, { status: to === 'cancelled' ? 'cancelled_master' : to, rev: a.rev + 1 });
      return ok({ outcome: 'ok', appointment: a });
    }
    case 'admin/health': { const a = apptOf(d.id); return a && can(a.staff_id) ? ok({ mark: healthMark[a.id] ?? 'unknown', answer: healthAnswer[a.id] ?? null }) : err(404, 'not_found'); }
    case 'admin/health/save': {
      if (!owner) return err(403, 'forbidden');
      if (d.consent !== true) return err(400, 'bad_request');
      healthMark[d.id] = d.none ? 'none' : 'has';
      healthAnswer[d.id] = { state: d.none ? 'none' : 'has', names: allergenMock.filter((x) => (d.ids as number[]).includes(x.id)).map((x) => x.names.en), note: d.note };
      return ok({ mark: healthMark[d.id] });
    }
    case 'admin/allergens': case 'admin/allergens/save': {
      if (!owner) return err(403, 'forbidden');
      if (route === 'admin/allergens/save' && typeof d.ask === 'boolean') { askMock.on = d.ask; }
      else if (route === 'admin/allergens/save') { const i = allergenMock.findIndex((x) => x.id === d.id); const row = { id: d.id ?? allergenMock.length + 1, active: d.active, names: d.names }; if (i >= 0) allergenMock[i] = row; else allergenMock.push(row); }
      return ok({ ask: askMock.on, items: structuredClone(allergenMock) });
    }
    case 'admin/reports': {
      const custom = d.preset === 'custom';
      const range = custom ? { from: d.from, to: d.to } : { from: '2026-11-01', to: '2026-11-30' };
      const none = custom && d.from < '2026-11-01';
      const items = none ? [] : [{ id: 11, date: '2026-11-16', time: '11:00', client: 'Eva Kovářová', service: 'Lash fill', status: 'completed', price: 1800, bp: 3333, studio: 600, master: 1200, staff_id: 1, pay: 'paid' as const }];
      const base = { range, more: 0, items };
      if (!owner || d.mine) return ok({ scope: 'mine', ...base, items: items.map(({ staff_id: _s, pay: _p, ...x }) => ({ ...x, client: 'Eva' })), series: none ? [] : [{ key: '2026-11-16', earned: 1200 }], totals: { n: items.length, value: 1800, studio: 600, master: 1200, expected: 800, expected_n: 1, paid_out: 500 }, payouts: [{ amount: 500, date: '2026-11-15', note: 'cash' }] });
      return ok({ scope: 'studio', ...base, series: none ? [] : [{ key: '2026-11-15', earned: 0, cash: 300 }, { key: '2026-11-16', earned: 1800, cash: 1500 }],
        totals: { n: items.length, value: none ? 0 : 1800, studio: none ? 0 : 600, master: none ? 0 : 1200, cash: none ? 0 : 1800, refunds: 0, expected: 800, expected_n: 1, outstanding: 0, paid_out: payoutMock.reduce((n, p) => n + p.amount, 0) },
        masters: none ? [] : [{ id: 1, name: 'Jana', n: 1, value: 1800, studio: 600, master: 1200, cash: 1800, paid_out: 0 }], services: none ? [] : [{ id: 2, name: 'Lash fill', n: 1, value: 1800 }], clients: none ? [] : [{ id: 1, name: 'Eva Kovářová', n: 1, value: 1800, cash: 1800 }], payouts: [...payoutMock] });
    }
    case 'admin/payouts/add': { if (!owner) return err(403, 'forbidden'); payoutMock.push({ id: state.nextId++, staff_id: d.staff, name: 'Jana', amount: d.amount, date: d.date, note: d.note }); return ok({ ok: true }); }
    case 'admin/payouts/delete': { if (!owner) return err(403, 'forbidden'); payoutMock.splice(payoutMock.findIndex((p) => p.id === d.id), 1); return ok({ ok: true }); }
    case 'admin/profile': case 'admin/profile/save': {
      const p = state.staff.find((x) => x.id === d.staff);
      if (!p || !can(p.id)) return err(404, 'not_found');
      if (route === 'admin/profile/save') {
        if (!owner) return err(403, 'forbidden');
        profiles[p.id] = { photo: d.photo, languages: d.languages, visible: d.visible, texts: d.texts, notes: d.notes, contact: d.contact };
        Object.assign(p, { name: d.name || p.name, photo: d.photo, visible: d.visible });
      }
      const x = profiles[p.id] ?? { photo: '', languages: '', visible: true, notes: '', contact: '', texts: Object.fromEntries(['cs', 'en', 'ru', 'uk'].map((l) => [l, { title: '', bio: '', description: '', experience: '', qualifications: '' }])) as ProfileData['texts'] };
      const preview = { id: p.id, name: p.name, color: p.color, photo: x.photo, title: x.texts.en.title, bio: x.texts.en.bio, description: x.texts.en.description, experience: x.texts.en.experience, qualifications: x.texts.en.qualifications, languages: x.languages, services: [] };
      return ok({ staff: p.id, name: p.name, photo: x.photo, languages: x.languages, visible: x.visible, texts: x.texts, preview, ...(owner ? { private: { notes: x.notes, contact: x.contact } } : {}) });
    }
    case 'admin/photo/check': return owner ? ok({ result: String(d.url).startsWith('https://') ? (String(d.url).includes('page') ? 'type' : 'ok') : 'url' }) : err(403, 'forbidden');
    case 'admin/commission': case 'admin/commission/save': {
      if (!owner) return err(403, 'forbidden');
      if (route === 'admin/commission/save') { commission[d.staff] = { on: d.on, bp: d.bp }; const p = state.staff.find((x) => x.id === d.staff); if (p) p.commission = d.on ? d.bp : null; }
      return ok({ staff: d.staff, ...(commission[d.staff] ?? { on: false, bp: 0 }) });
    }
    case 'admin/staff/save': {
      if (!owner) return err(403, 'forbidden');
      let p = d.id ? state.staff.find((s) => s.id === d.id) : undefined;
      if (!p) { p = { id: state.nextId++, name: '', bio: '', color: '', active: true, linked: false, tg_id: null, mine: false, admin: false, off: [], weekly: JSON.parse(JSON.stringify(state.staff[0]?.weekly ?? {})), future: 0 }; state.staff.push(p); }
      Object.assign(p, { name: d.name, bio: d.bio, color: d.color, off: d.off });
      if (d.admin === true && d.link !== 'self' && d.link !== 'tg') return err(400, 'bad_request');
      p.admin = d.admin === true;
      if (d.link === 'tg') { p.linked = true; p.mine = false; p.tg_id = d.tg_id; } else if (d.link === 'self') { if (state.staff.some((s) => s.mine && s.id !== p!.id)) return err(409, 'already_linked'); p.mine = true; p.linked = true; } else if (d.link === 'none') { p.mine = false; p.linked = false; }
      return ok({ id: p.id, staff: boot().staff });
    }
    case 'admin/staff/delete': {
      if (!owner) return err(403, 'forbidden');
      if (state.staff.length <= 1) return err(409, 'last_staff');
      if (state.appts.some((a) => a.staff_id === d.id)) return err(409, 'has_history');
      state.staff = state.staff.filter((s) => s.id !== d.id);
      return ok({ staff: boot().staff });
    }
    case 'admin/staff/active': {
      if (!owner) return err(403, 'forbidden');
      const p = state.staff.find((s) => s.id === d.id);
      if (!p) return err(404, 'not_found');
      if (!d.active) {
        if (state.staff.filter((s) => s.active && s.id !== p.id).length === 0) return err(409, 'last_staff');
        if (state.appts.some((a) => a.staff_id === p.id && ['pending', 'confirmed'].includes(a.status))) return err(409, 'has_future');
      }
      p.active = d.active;
      return ok({ staff: boot().staff });
    }
    case 'admin/hours/save': {
      if (!can(d.staff)) return err(403, 'forbidden');
      state.staff.find((s) => s.id === d.staff)!.weekly = d.weekly;
      return ok({ staff: boot().staff });
    }
    case 'admin/override/save': case 'admin/override/delete': {
      const ids = d.staff === 0 ? state.staff.filter((s) => s.active).map((s) => s.id) : [d.staff];
      if ((d.staff === 0 && !owner) || (d.staff !== 0 && !can(d.staff))) return err(403, 'forbidden');
      for (const id of ids) {
        state.overrides = state.overrides.filter((o) => !(o.staff_id === id && o.date === d.date));
        if (route.endsWith('save')) state.overrides.push({ staff_id: id, date: d.date, closed: d.closed, intervals: d.intervals, note: d.note ?? '' });
      }
      return ok({ ok: true });
    }
    case 'admin/block/add': {
      if (!can(d.staff)) return err(403, 'forbidden');
      state.blocks.push({ id: state.nextId++, staff_id: d.staff, start: d.start, end: d.end, reason: d.reason ?? '' });
      return ok({ ok: true, overlaps: state.appts.filter((a) => a.staff_id === d.staff && a.start < d.end && a.end > d.start).length });
    }
    case 'admin/block/delete': state.blocks = state.blocks.filter((b) => b.id !== d.id); return ok({ ok: true });
    case 'admin/service/save': {
      if (!owner) return err(403, 'forbidden');
      if (d.duration_min % 5 || d.buffer_min % 5 || d.duration_min < 5) return err(400, 'bad_request');
      const names = d.names as SvcRow['names'] | undefined;
      if (!d.id && (!names || !Object.values(names).some((n) => n.trim()))) return err(400, 'bad_request');
      let cat: number | null = (d.category_id as number | null | undefined) ?? null;
      if (d.new_category) { cat = state.categories.length + 1; state.categories.push({ id: cat, name: String(d.new_category) }); }
      const label = names ? (names.en || names.cs || names.ru || names.uk) : '';
      if (d.id) {
        const row = state.services.find((s) => s.id === d.id)!;
        Object.assign(row, { duration_min: d.duration_min, buffer_min: d.buffer_min, price: d.price, price_from: d.price_from, active: d.active, staff_only: d.staff_only === true });
        if (d.aftercare) row.aftercare = d.aftercare;
        if ('rebook_after_days' in d) row.rebook_after_days = d.rebook_after_days || null;
        if (names) Object.assign(row, { names, name: label });
        if (!row.is_addon && ('category_id' in d || d.new_category)) row.category_id = cat;
      } else {
        const id = Math.max(0, ...state.services.map((s) => s.id)) + 1;
        state.services.push({ id, name: label, is_addon: d.is_addon === true, duration_min: d.duration_min, buffer_min: d.buffer_min, price: d.price, price_from: d.price_from, active: d.active, names: names!, category_id: d.is_addon === true ? null : cat });
      }
      return ok({ services: state.services, categories: state.categories });
    }
    case 'admin/service/delete': {
      if (!owner) return err(403, 'forbidden');
      const used = state.appts.some((a) => a.service_id === d.id);
      if (used) state.services.find((s) => s.id === d.id)!.active = false; else state.services = state.services.filter((s) => s.id !== d.id);
      return ok({ deleted: !used, services: state.services, categories: state.categories });
    }
    case 'admin/broadcast/info': return ok({ optin: 2, clients: 5, skipped: 1, min_days: 7, last: null });
    case 'admin/broadcast/send': {
      if (!owner) return err(403, 'forbidden');
      return ok({ sent: d.test ? 1 : 2, skipped: d.test ? 0 : 1, test: d.test === true, optin: 2, clients: 5, last: null });
    }
    case 'admin/loyalty/decide': {
      if (!owner) return err(403, 'forbidden');
      state.loyaltyPending = state.loyaltyPending.filter((p) => p.id !== d.id);
      return ok({ loyalty_pending: state.loyaltyPending });
    }
    case 'admin/settings/save': { if (!owner) return err(403, 'forbidden'); if ('privacy_reviewed' in d) privacyMock.on = d.privacy_reviewed === true; if ('google_review_url' in d && d.google_review_url !== '' && !/^https:\/\/\S{4,}$/.test(String(d.google_review_url))) return err(400, 'bad_request'); Object.assign(state.settings, d); if ('automation_enabled' in d) state.settings.automation_on = d.automation_enabled === true; if ('rem1_h' in d) { state.settings.rem1_auto = d.rem1_h === 0; state.settings.rem1_h = d.rem1_h === 0 ? state.settings.cancel_cutoff_h + 2 : d.rem1_h; state.settings.rem1_warn = !state.settings.rem1_auto && state.settings.rem1_h < state.settings.cancel_cutoff_h + 1; } return ok({ settings: state.settings }); }
    default: return err(404, 'not_found');
  }
}
export { minutesOf };

let purchaseReqs: { id: number; kind: 'self' | 'gift'; name: string; amount: number; service: number | null; service_name: string | null; recipient: string; message: string; date: string }[] = [{ id: 7, kind: 'gift', name: 'Anna', amount: 1500, service: null, service_name: null, recipient: 'Eva', message: 'Happy birthday', date: '2026-11-16' }];

const locBlank: import('../admin/types').LocationRow = { id: 0, name: '', area: '', address: '', lat: null, lon: null, phone: '', active: true, staff: [], used: 0, photo_url: '', area_i18n: {}, policy: {}, hours: [], days: [], schedule: [], services_off: [] };
let locMock: import('../admin/types').LocationRow[] = [{ ...locBlank, id: 1, name: 'Vinohrady', area: 'Praha 2', address: 'Vinohradská 12', used: 2, default: true, hours: [{ weekday: 1, start: '10:00', end: '18:00' }, { weekday: 2, start: '10:00', end: '18:00' }], staff: [1] },
  { ...locBlank, id: 2, name: 'Holešovice', area: 'Praha 7', address: 'Veletržní 840/45', lat: 50.1, lon: 14.43, staff: [1] }];

const protectRanges: Record<string, [number, number]> = { ap_new_open: [1, 5], ap_new_upcoming: [1, 10], ap_new_expire_h: [1, 72], ap_regular_upcoming: [1, 20], ap_vel_hour: [1, 20], ap_vel_day: [1, 50], ap_warn_at: [1, 40], ap_deposit_at: [1, 40], ap_approval_at: [1, 40], ap_ban_at: [0, 80], ap_strike_months: [1, 60], ap_surge_clients: [2, 50], ap_surge_minutes: [5, 240], ap_surge_slots: [2, 100] };
const protectRules: Record<string, number> = { ap_new_open: 1, ap_new_upcoming: 2, ap_new_expire_h: 6, ap_regular_upcoming: 4, ap_vel_hour: 3, ap_vel_day: 6, ap_warn_at: 2, ap_deposit_at: 4, ap_approval_at: 6, ap_ban_at: 0, ap_strike_months: 12, ap_surge_clients: 5, ap_surge_minutes: 30, ap_surge_slots: 8 };
const protectMode = { on: false };
let suspGroups: { key: string; kind: string; weight: number; at: number; bookings: number; clients: { id: number; name: string; status: string; bookings: number; exempt: boolean }[] }[] = [
  { key: 'p1234567890a', kind: 'phone_dup', weight: 3, at: 1794000000, bookings: 3, clients: [{ id: 21, name: 'Anna K.', status: 'normal', bookings: 2, exempt: false }, { id: 22, name: 'Anya K.', status: 'normal', bookings: 1, exempt: false }, { id: 23, name: 'Old Client', status: 'normal', bookings: 0, exempt: true }] },
  { key: 'i1234567890b', kind: 'ip', weight: 1, at: 1794000000, bookings: 0, clients: [{ id: 31, name: 'Eva N.', status: 'normal', bookings: 0, exempt: false }, { id: 32, name: 'Eva M.', status: 'normal', bookings: 0, exempt: false }] },
];
let suspUndo: { id: number; undo_until: number } | null = null;
const standing: { status: string } = { status: 'normal' };
