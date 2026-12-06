import { useEffect, useState } from 'preact/hooks';
import { api, getLocation, setLocation } from '../api';
import { useBack } from '../hooks';
import { t } from '../i18n';
import type { Ctx } from '../nav';
import type { PersonProfile } from '../types';
import { writeMaster } from '../ui/contact';
import { Cell, Empty, Section, Skeleton } from '../ui/components';
import { categoriesHere } from '../loc';
import { serviceLine } from './Home';

/** The first step of booking: every public service with its length and price. */
export function Services({ ctx, staff }: { ctx: Ctx; staff?: number }) {
  useBack(() => ctx.pop());
  const [only, setOnly] = useState<number[] | null>(null);        // starting from a person: only what they do
  useEffect(() => { if (staff) void api<PersonProfile>('staff/profile', { staff }).then((r) => setOnly(r.ok ? r.data.services.map((s) => s.id) : null)); }, [staff]);
  const cats = categoriesHere(ctx.boot);
  const categories = staff ? cats.map((c) => ({ ...c, services: c.services.filter((s) => only?.includes(s.id)) })).filter((c) => c.services.length) : cats;
  if (staff && !only) return <div class="page"><Skeleton lines={4} /></div>;
  return (
    <div class="page">
      <h1 class="large">{t('services.title')}</h1>
      {(ctx.boot.locations?.length ?? 0) >= 2 && getLocation() !== null && (
        <Section><Cell icon="pin" title={ctx.boot.locations!.find((l) => l.id === getLocation())?.name ?? ''} subtitle={t('loc.change')} chevron onClick={() => { setLocation(null); ctx.replace({ k: 'location', next: { k: 'services', staff } }); }} /></Section>
      )}
      {categories.length === 0 && <Empty title={t('home.empty')} icon="scissors" />}
      {categories.map((c) => (
        <Section title={c.name || undefined}>
          {c.services.map((s) => <Cell title={s.name} subtitle={s.description ? `${serviceLine(s)} · ${s.description}` : serviceLine(s)} chevron onClick={() => ctx.push({ k: 'pick', service: s.id, addons: [], staff })} />)}
        </Section>
      ))}
      <Section><Cell icon="chat" title={t('home.ask')} chevron onClick={() => void writeMaster(ctx)} /></Section>
    </div>
  );
}
