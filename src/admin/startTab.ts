const KEY = 'adm.start';
export type Start = 'today' | 'cal';
/** Which screen the staff app opens on: "Today" (default) or the calendar. A per-device choice. */
export function getStart(): Start {
  try { return localStorage.getItem(KEY) === 'cal' ? 'cal' : 'today'; } catch { return 'today'; }
}
export function setStart(s: Start): void {
  try { localStorage.setItem(KEY, s); } catch { /* blocked storage: the default holds */ }
}
