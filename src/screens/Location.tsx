import { getLocation, setLocation } from '../api';
import { useBack } from '../hooks';
import { t } from '../i18n';
import type { Ctx, Screen } from '../nav';
import { Section } from '../ui/components';

/** Where to be served. Shown only when the studio has two or more locations; the exact address is never here (it arrives with the booking). */
export function LocationPick({ ctx, next }: { ctx: Ctx; next: Screen }) {
  useBack(() => ctx.pop());
  const list = ctx.boot.locations ?? [];
  const cur = getLocation();
  return (
    <div class="page" data-testid="location-step">
      <h1 class="large">{t('loc.title')}</h1>
      <p class="studio-desc">{t('loc.sub')}</p>
      <Section>
        {list.map((l) => (
          <button class="loc-card" data-testid="loc-choice" aria-pressed={cur === l.id} onClick={() => { setLocation(l.id); ctx.replace(next); }}>
            {l.photo && <img src={l.photo} alt="" loading="lazy" referrerPolicy="no-referrer" />}
            <span class="loc-body"><b>{l.name}</b>{l.area && <span>{l.area}</span>}<span class="loc-hours">{l.today ? t('loc.today', { h: l.today }) : ''}</span></span>
          </button>
        ))}
      </Section>
    </div>
  );
}
