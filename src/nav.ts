import type { Appt, Bootstrap, Quote, Slot, Staff } from './types';

export type Screen =
  | { k: 'home' }
  | { k: 'pick'; service: number; addons: number[]; move?: Appt; prefer?: string; staff?: number }
  | { k: 'summary'; service: number; addons: number[]; slot: Slot; quote: Quote | null; move?: Appt; staff?: Staff }
  | { k: 'done'; kind: 'confirmed' | 'pending' | 'moved'; when: { date: string; time: string }; service: string; staff: string | null; decideBy: string | null; notes?: string[]; appt?: number; payment?: import('./types').PayRow | null }
  | { k: 'services'; staff?: number }
  | { k: 'team' }
  | { k: 'location'; next: Screen }
  | { k: 'chain'; items: import('./types').ChainItem[]; slot: import('./types').ChainSlot }
  | { k: 'health'; next?: Screen }
  | { k: 'appts' }
  | { k: 'card' }
  | { k: 'profile' };

export interface Ctx {
  boot: Bootstrap;
  push(s: Screen): void;
  pop(): void;
  replace(s: Screen): void;
  home(): void;
  toast(text: string): void;
  setMy(my: Appt[]): void;
  reload(): Promise<void>;
}
