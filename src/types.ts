export type Role = 'client' | 'master' | 'owner';
export type LangCode = 'cs' | 'en' | 'ru' | 'uk';
export interface Me { id: number; name: string; username: string | null; role: Role; lang: LangCode; phone_set: boolean; privacy_accepted: boolean; staff?: boolean }
export interface Config { tz: string; studio_name: string; logo_rev?: number; currency: string; min_client_version: number; contact_username: string | null; contact_mode: 'bot' | 'direct'; server_time: number }
export interface Service { id: number; name: string; description: string; duration_min: number; price: number; price_from: boolean }
export interface Category { id: number; name: string; services: Service[] }
export interface Addon { id: number; name: string; duration_min: number; price: number }
export type ApptStatus = 'pending' | 'pending_deposit' | 'confirmed';
export interface Staff { id: number; name: string; bio: string; color: string; title?: string; photo?: string }
export type Person = Staff;
export type CardTheme = 'plum' | 'espresso' | 'ivory' | 'rose';
export interface CardFace { studio: string; initial: string; name: string; since: string; theme: CardTheme; voucher_czk: number; voucher_services: string[]; loyalty: { visits: number; percent: number; progress: number; ready: number | null; pending: boolean; new: boolean } | null }
export interface CardData { vouchers: { hint: string; kind: 'value' | 'service'; amount: number; service: string | null; expires: string }[]; rewards: { percent: number; status: string; date: string }[]; visits: { date: string; service: string; price: number; discount_pct: number; voucher: number }[] }
export interface ChainItem { service: number; addons?: number[]; staff?: number }
export interface ChainSlot { start: number; date: string; time: string; items: { service_id: number; service: string; start: number; time: string; end_time: string; price: number; price_from: boolean; staff: string | null }[] }
export interface HealthData { options: { id: number; name: string }[]; mine: { state: 'none' | 'has'; ids: number[]; note: string } | null }
export interface PersonProfile extends Staff { description: string; experience: string; qualifications: string; languages: string; services: { id: number; name: string; price: number; price_from: boolean; duration_min: number }[] }
export interface PayOffer { mode: 'optional' | 'required'; bank: boolean; card: boolean; full: boolean; deposit: boolean; percent: number; test: boolean }
export interface PayRow { status: 'awaiting' | 'reported' | 'received' | 'refund_due' | 'refunded' | 'cancelled'; method: 'bank' | 'card'; kind: 'deposit' | 'full'; amount: number }
export interface Appt { location?: string | null; id: number; rev: number; service_id: number; service: string; staff_id: number; staff: string | null; start: number; date: string; time: string; duration_min: number; status: ApptStatus; decide_by: string | null; can_change: boolean; price?: number; address_visible?: boolean; payment?: PayRow | null }
export interface Studio { name: string; description: string; area: string; hours: { date: string; today: boolean; from: string; to: string } | null; links: { reviews: string | null; portfolio: string | null; instagram: string | null } }
export interface PastVisit { id: number; service_id: number; service: string; date: string; time: string; price: number }
export interface MyData { name: string; username: string | null; phone: string | null; since: string; appointments: number; chat_messages: number }
export interface StripDay { date: string; status: 'free' | 'full' | 'closed'; free: number }
export interface Slot { start: number; date: string; time: string; adjacent?: boolean }
export interface Quote { duration_min: number; price: number; price_from: boolean; warnings: string[]; will_wait: boolean; cancel_cutoff_h: number }
export interface Availability { strip: StripDay[]; first: { date: string; slots: Slot[] } | null; quote: Quote; staff: Staff[] }
export interface Bootstrap {
  me: Me; config: Config; start_param: string | null;
  categories: Category[]; addons: Addon[]; my: Appt[];
  again: { service_id: number; suggest: string } | null;
  team?: number;
  card?: CardFace;
  locations?: { id: number; name: string; area: string; photo?: string; today?: string | null; off?: number[] }[];
  standing?: { code: string; n?: number; max?: number }[];
  intake_done?: boolean;
  intake_ask?: boolean;
  policy: { cancel_cutoff_h: number; horizon_days: number };
  privacy: { title: string; text: string };
  marketing: boolean;
  past?: PastVisit[]; visits?: number; popular?: number[]; studio?: Studio; vouchers?: { chat: string | null; bank?: boolean; min?: number; pending?: string | null } | null;
  payments?: PayOffer | null;     // optional: an older server does not send them
  loyalty: { visits: number; percent: number; progress: number; ready: number | null; pending: boolean } | null;
}
export type Outcome = 'payment_required' | 'voucher_rejected' | 'ok' | 'idempotent' | 'slot_taken' | 'needs_gate' | 'too_late' | 'not_active' | 'illegal_state';
export interface AptRow { id: number; rev: number; start: number; date: string; time: string; status: string; service: string; staff_id: number; staff: string | null; decide_by: string | null }
export interface BookData { outcome: Outcome; appointment?: AptRow; alternatives?: Slot[]; needs?: { privacy: boolean; phone: boolean }; warnings?: string[]; reason?: string; until?: string | null; my?: Appt[]; payment?: PayRow | null }

export type OpType = 'payment' | 'partial' | 'paid_studio' | 'refund' | 'voucher_in' | 'voucher_used' | 'voucher_expired' | 'gift_sent' | 'gift_request' | 'gift_received' | 'request' | 'loyalty';
export interface OpItem {
  id: string; ss: string | null; type: OpType; status: 'pending' | 'done' | 'declined'; date: string; time: string; amount: number | null; title: string; pct: number | null;
  visit: { date: string; time: string; service: string; staff: string | null } | null; vs: string | null; voucher: string | null;
  timeline: { key: string; date: string; time: string }[]; gift: { to: string; message: string; link: string | null; request: number } | null;
}
export interface OpsPage { items: OpItem[]; next: number | null; counts: Record<'all' | 'payments' | 'vouchers' | 'refunds', number> }

export interface OrderPayment { id: number; ss: string; method: 'bank' | 'card' | 'cash'; amount: number; state: 'initiated' | 'verified' | 'refund_due' | 'refunded' | 'cancelled'; date: string; time: string; visit_wide: boolean; account?: string; sender?: string; bank_tx?: string }
export interface OrderDetail {
  id: number; ss: string; visit_ss: string | null; vs: string; service: string; staff: string | null; date: string; time: string; price: number; voucher: number; paid: number; pending: number;
  outstanding: number; refund: number; status: 'paid' | 'partial' | 'unpaid' | 'refund_due' | 'refunded'; payments: OrderPayment[]; timeline: { key: string; date: string; time: string; amount: number | null }[]; client?: string;
}
