import { useEffect, useState } from 'preact/hooks';

export type NavStyle = 'bottom' | 'top';
const KEY = 'adm.nav';
const subs = new Set<(s: NavStyle) => void>();

/** Where the staff app's tabs sit: a bottom bar (default) or the classic top switcher. A per-device choice, so localStorage only; it may be blocked, then the default holds. */
export function getNavStyle(): NavStyle {
  try { return localStorage.getItem(KEY) === 'top' ? 'top' : 'bottom'; } catch { return 'bottom'; }
}

export function setNavStyle(s: NavStyle): void {
  try { localStorage.setItem(KEY, s); } catch { /* blocked storage: the choice lasts until the app closes */ }
  cur = s;
  subs.forEach((f) => f(s));
}

let cur: NavStyle | null = null;
export function useNavStyle(): NavStyle {
  const [s, setS] = useState<NavStyle>(cur ?? getNavStyle());
  useEffect(() => { subs.add(setS); return () => { subs.delete(setS); }; }, []);
  return s;
}
