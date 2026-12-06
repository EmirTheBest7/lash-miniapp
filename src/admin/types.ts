export interface ProfileData { staff: number; name: string; photo: string; languages: string; visible: boolean; texts: Record<'cs' | 'en' | 'ru' | 'uk', Record<'title' | 'bio' | 'description' | 'experience' | 'qualifications', string>>; preview: import('../types').PersonProfile; private?: { notes: string; contact: string } }
export interface StaffRow { photo?: string; visible?: boolean; commission?: number | null; id: number; name: string; bio: string; color: string; active: boolean; linked: boolean; tg_id: number | null; mine: boolean; admin: boolean; off: number[]; weekly: Record<string, [string, string][]>; future: number }
export interface SvcRow { descriptions?: Record<'cs' | 'en' | 'ru' | 'uk', string>; precare?: Record<'cs' | 'en' | 'ru' | 'uk', string>; id: number; name: string; is_addon: boolean; duration_min: number; buffer_min: number; price: number; price_from: boolean; active: boolean; staff_only?: boolean; aftercare?: Record<'cs' | 'en' | 'ru' | 'uk', string>; rebook_after_days?: number | null; names: Record<'cs' | 'en' | 'ru' | 'uk', string>; category_id: number | null }
export interface AdminSettings extends SchedSettings { slot_step_min: number; min_notice_h: number; horizon_days: number; cancel_cutoff_h: number; buffer_may_exceed_close: boolean; loyalty_enabled: boolean; loyalty_visits: number; loyalty_percent: number }
export type PayState = 'paid' | 'partial' | 'unpaid';
export interface Balance { price: number; voucher: number; due: number; paid: number; pending: number; outstanding: number; state: PayState; refund: number }
export interface FinanceData { period_days: number; earned: number; paid: { n: number; sum: number }; returned: number; to_verify: { n: number; sum: number }; to_return: { n: number; sum: number }; outstanding: number; vouchers: number;
  payments: { id: number; amount: number; name: string; ss: string; vs: string; method: string; date: string; account: string }[]; refunds: { id: number; amount: number; name: string; ss: string; vs: string; method: string; date: string; account: string }[] }
export interface LocationRow {
  id: number; name: string; area: string; address: string; lat: number | null; lon: number | null; phone: string; active: boolean; staff: number[]; used: number; default?: boolean; photo_url: string;
  area_i18n: Partial<Record<'cs' | 'en' | 'ru' | 'uk', string>>; policy: { mode?: string; timing?: string; manual?: boolean }; hours: { weekday: number; start: string; end: string }[];
  days: { date: string; closed: boolean; start: string | null; end: string | null }[]; schedule: { staff: number; weekday: number }[]; services_off: number[];
}
export interface OrderRow { id: number; ss: string; client_id: number; client: string; vs: string; service: string; staff_id: number; staff: string | null; date: string; time: string; price: number; paid: number; outstanding: number; status: 'paid' | 'partial' | 'unpaid' | 'refund_due' | 'refunded'; cancelled: boolean }
export interface BookingPayment { id: number; method: 'cash' | 'bank' | 'card'; amount: number; share: number; status: string; date: string | null; time: string | null; vs?: string; ss?: string; account?: string; sender?: string; bank_tx?: string }
export interface BookingData {
  appointment: AdmAppt; items: { id: number; service: string; staff_id: number; date: string; time: string; status: string; price: number; pay: PayState; left: number }[];
  balance: Balance; payments: BookingPayment[];
  commission?: { enabled: number; bp: number; price: number; studio: number; master: number; changes: number }; vs?: string; order?: import('../types').OrderDetail; notes?: { id: number; text: string; date: string; time: string }[];
}
export interface AdminBoot {
  me: { id: number; name: string; role: 'master' | 'admin' | 'owner'; lang: string };
  payments_open?: number; locations_n?: number; suspicious_open?: number; protect_on?: boolean; config: { tz: string; studio_name: string; logo_rev?: number; server_time: number; today: string };
  staff: StaffRow[]; services: SvcRow[]; vouchers_on?: boolean; requests_open?: number; categories: { id: number; name: string }[]; loyalty_pending: { id: number; client: string; percent: number }[]; settings: AdminSettings; can_manage: boolean; is_owner?: boolean; can_translate?: boolean;
}
export interface LaunchItem { id: string; ok: boolean; required: boolean; where: string }
export interface PaymentsData { bank_check: string; settings: { auto_verify?: boolean; staff_only: boolean; mode: 'off' | 'optional' | 'required'; full: boolean; deposit: boolean; percent: number; bank: boolean; card: boolean; bank_name: string; bank_account: string; bank_iban: string }; card_provider: 'none' | 'test' | 'live'; bank_test: boolean; list: { id: number; appointment?: number; status: string; method: 'bank' | 'card' | 'cash'; kind: string; amount: number; vs: string; ss: string; account?: string; name: string; service: string; date: string; time: string; confirmed_money: boolean }[] }
export interface StudioInfo {
  card_theme?: 'plum' | 'espresso' | 'ivory' | 'rose';
  studio_name: string; address: string; studio_description_cs: string; studio_description_ru: string; studio_description_uk: string; studio_description_en: string; area_text_cs: string; area_text_ru: string; area_text_uk: string; area_text_en: string; address_mode: 'auto_confirmed' | 'after_approval' | 'manual'; address_new_clients_manual: boolean; address_release_timing: 'on_release' | 'day_before'; lat: number | null; lon: number | null; contact_name: string; contact_username: string; contact_mode: 'bot' | 'direct'; instagram: string; portfolio_url: string; portfolio_url_cs: string; portfolio_url_ru: string; portfolio_url_uk: string; portfolio_url_en: string;
  cancel_policy_cs: string; cancel_policy_en: string; cancel_policy_ru: string; cancel_policy_uk: string;
}
export interface LaunchData { items: LaunchItem[]; progress: { done: number; total: number }; studio: StudioInfo | null; can_manage: boolean; warnings?: string[] }
export type Lang4 = 'cs' | 'ru' | 'uk' | 'en';
export interface ReviewLink { id: string; platform: string; label: Record<Lang4, string>; url: string; enabled: boolean }
export interface SettingsHomeData {
  progress: { done: number; total: number }; next: { id: string; screen: string } | null; items: LaunchItem[];
  studio: { name: string; area: string; address_set: boolean; mode: string }; days_off: number; vouchers: { n: number; sum: number };
  translate: boolean; lang_hint: boolean; wizard: { step: number; skipped: string[] }; attention: Record<string, boolean>;
  system?: { automation: boolean; backup_h: number | null; keys: boolean };
}
export interface AiState {
  mode: 'off' | 'staff' | 'all'; setting: 'off' | 'staff' | 'all';
  env: { enabled: boolean; key: boolean; model: string; timeout_s: number | null; daily_limit: number };
  stats: { calls: number; ok: number; codes: Record<string, number>; p50: number; p95: number; replies: Record<string, { n: number; p50: number; p95: number }>; today: number; last_error: string };
  placeholders: boolean; template: Record<'cs' | 'ru', string>;
  prompt: { id: number | null; text: string; versions: { id: number; chars: number; at: number }[] };
}
export type ViewAs = 'real' | 'admin' | 'master';
export type VoucherStatus = 'active' | 'reserved' | 'used' | 'expired' | 'void';
export interface VoucherRow {
  id: number; kind: 'value' | 'service'; hint: string; status: VoucherStatus; service: string | null; value: number; balance: number; reserved: number; partial: boolean;
  expires_at: number; extended: boolean; sold_at: number; paid: number; method: 'cash' | 'transfer' | 'other'; received: number; note: string;
}
export interface VoucherSettings { months: number; partial: boolean; min: number; terms: Record<'cs' | 'en' | 'ru' | 'uk', string> }
export interface VoucherCreated { replayed: boolean; code?: string; link?: string | null; qr?: string; voucher: VoucherRow }
export type AdmStatus = 'pending' | 'pending_deposit' | 'confirmed' | 'completed' | 'no_show';
export interface SeriesRow { key: string; earned: number; cash?: number }
export interface ReportItem { id: number; date: string; time: string; client: string; service: string; status: string; price: number; bp: number; studio: number; master: number; staff_id?: number; pay?: PayState }
interface ReportBase { range: { from: string; to: string }; series: SeriesRow[]; items: ReportItem[]; more: number }
export type ReportData = ReportBase & ({
  scope: 'studio'; totals: { n: number; value: number; studio: number; master: number; cash: number; refunds: number; expected: number; expected_n: number; outstanding: number; paid_out: number };
  masters: { id: number; name: string; n: number; value: number; studio: number; master: number; cash: number; paid_out: number }[]; services: { id: number; name: string; n: number; value: number }[];
  clients: { id: number; name: string; n: number; value: number; cash: number }[]; payouts: { id: number; staff_id: number; name: string; amount: number; date: string; note: string }[];
} | { scope: 'mine'; totals: { n: number; value: number; studio: number; master: number; expected: number; expected_n: number; paid_out: number }; payouts: { amount: number; date: string; note: string }[] });
export type TodayAppt = AdmAppt & { date: string; time: string };
export interface TodayData { date: string; today: TodayAppt[]; pending: TodayAppt[]; next: TodayAppt | null; requests_open: number; verify?: { id: number; appointment: number; name: string; amount: number; status: string }[]; refunds?: number; cash_today?: number; mine_today?: { earned: number; expected: number } }
export interface AllergenRow { id: number; active: boolean; names: Record<'cs' | 'en' | 'ru' | 'uk', string> }
export interface AdmAppt { health?: 'has' | 'none' | 'unknown'; pay?: { state: PayState; outstanding: number; pending: number; refund: number };
  id: number; rev: number; staff_id: number; status: AdmStatus; start: number; end: number; buffer_min: number; service_id: number; service: string; addons: string[];
  price: number; auto: boolean; by: string; address: 'none' | 'held' | 'sent'; address_policy: 'default' | 'always' | 'never'; client: { id: number; name: string; phone: string | null; username: string | null; tg: boolean };
}
export interface Block { id: number; staff_id: number; start: number; end: number; reason: string }
export interface Override { staff_id: number; date: string; closed: boolean; intervals: [string, string][]; note: string }
export interface CalData { cancelled?: AdmAppt[]; from: string; days: number; appointments: AdmAppt[]; work: Record<string, Record<string, [number, number][]>>; blocks: Block[]; overrides: Override[] }
export interface ClientHit { id: number; name: string; phone: string | null; username: string | null; tg: boolean }
export type MoveData = { outcome: string; appointment?: AdmAppt; alternatives?: { start: number; time: string; date: string }[]; reason?: string };

export interface SchedSettings {
  review_links: ReviewLink[];
  automation_on: boolean; waitlist_min_notice_h: number;
  rem1_on: boolean; rem1_h: number; rem1_auto: boolean; rem1_warn: boolean; rem2_on: boolean; rem2_h: number;
  rem_unanswered_on: boolean; rem_unanswered_h: number; agenda_on: boolean; agenda_time: string; agenda_empty: boolean;
  waitlist_on: boolean; waitlist_offer_h: number; backup_on: boolean; backup_time: string; backup_key: boolean; backup_last: number; ad_min_days: number;
  privacy_reviewed?: boolean; autocomplete_on: boolean; autocomplete_h: number; fill_nudge_on: boolean; google_review_url: string; review_delay_h: number; review_gap_days: number;
}
export interface BroadcastInfo { optin: number; clients: number; skipped?: number; min_days?: number; last: { text: string; recipients: number; at: number } | null }

export interface RequestRow { id: number; name: string; lang: string; reason: 'asked' | 'health' | 'complaint' | 'unanswered'; status: 'open' | 'done'; created_at: number; last_master_at: number | null; messages: string[]; phone: string | null; chat_id: number | null }
