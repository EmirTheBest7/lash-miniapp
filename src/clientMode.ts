/** "Client mode": a staff member sees the app exactly as a client does. Remembered per device; every API call then carries `as_client`, which the server may only use to LOWER the role. */
const KEY = 'lash.clientmode';
let mem: boolean | null = null;

export function clientMode(): boolean {
  if (mem === null) {
    try { mem = localStorage.getItem(KEY) === '1'; } catch { mem = false; }
    if (new URLSearchParams(location.search).get('view') === 'client') mem = true;
  }
  return mem;
}

export function setClientMode(on: boolean): void {
  mem = on;
  try { if (on) localStorage.setItem(KEY, '1'); else localStorage.removeItem(KEY); } catch { /* blocked storage: lasts until the app closes */ }
}
