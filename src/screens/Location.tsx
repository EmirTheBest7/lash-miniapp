import { getLocation, setLocation } from '../api';
import { useBack } from '../hooks';
import { t } from '../i18n';
import type { Ctx, Screen } from '../nav';
import { Cell, Section } from '../ui/components';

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
        {list.map((l) => <Cell icon="pin" title={l.name} subtitle={l.area || undefined} selected={cur === l.id} chevron onClick={() => { setLocation(l.id); ctx.replace(next); }} />)}
      </Section>
    </div>
  );
}
