import { useEffect, useState } from 'preact/hooks';
import { t } from '../i18n';
import { haptic } from '../tg';
import { Icon, type IconName } from './Icon';

export type Tab = 'home' | 'appts' | 'card' | 'profile';
export const TABS: { k: Tab; icon: IconName; label: string }[] = [
  { k: 'home', icon: 'home', label: 'tab.home' }, { k: 'appts', icon: 'calendar', label: 'tab.appts' }, { k: 'card', icon: 'wallet', label: 'tab.card' }, { k: 'profile', icon: 'user', label: 'tab.profile' },
];

/** The client's floating tab bar: a translucent pill with a sliding "lens" behind the active tab. It compacts to icons while scrolling down. Solid and still when the phone asks for less transparency or motion (ui.css). */
export function ClientBar({ tab, onTab }: { tab: Tab; onTab: (t: Tab) => void }) {
  const [compact, setCompact] = useState(false);
  useEffect(() => {
    setCompact(false);
    let last = window.scrollY, frame = 0;
    const read = () => {
      frame = 0;
      const y = window.scrollY;
      if (y < 24) setCompact(false); else if (y > last + 8) setCompact(true); else if (y < last - 8) setCompact(false);
      if (Math.abs(y - last) > 8) last = y;
    };
    const on = () => { if (!frame) frame = requestAnimationFrame(read); };
    window.addEventListener('scroll', on, { passive: true });
    return () => { window.removeEventListener('scroll', on); cancelAnimationFrame(frame); };
  }, [tab]);
  useEffect(() => { document.body.classList.add('has-cbar'); return () => document.body.classList.remove('has-cbar'); }, []);
  const at = TABS.findIndex((x) => x.k === tab);
  return (
    <nav class={`cbar${compact ? ' compact' : ''}`} role="tablist" data-testid="cbar">
      <span class="cbar-lens" aria-hidden="true" style={{ transform: `translateX(${at * 100}%)` }} />
      {TABS.map((x) => (
        <button role="tab" aria-selected={x.k === tab} aria-label={t(x.label)} onClick={() => { haptic.select(); if (x.k === tab) window.scrollTo({ top: 0 }); else onTab(x.k); }}>
          <Icon name={x.icon} /><span class="cbar-lb">{t(x.label)}</span>
        </button>
      ))}
    </nav>
  );
}
