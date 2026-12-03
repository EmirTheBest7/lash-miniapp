import { useBack } from '../hooks';
import { t } from '../i18n';
import type { Ctx } from '../nav';
import { writeMaster } from '../ui/contact';
import { Cell, Empty, Section } from '../ui/components';
import { serviceLine } from './Home';

/** The first step of booking: every public service with its length and price. */
export function Services({ ctx }: { ctx: Ctx }) {
  useBack(() => ctx.pop());
  return (
    <div class="page">
      <h1 class="large">{t('services.title')}</h1>
      {ctx.boot.categories.length === 0 && <Empty title={t('home.empty')} icon="scissors" />}
      {ctx.boot.categories.map((c) => (
        <Section title={c.name || undefined}>
          {c.services.map((s) => <Cell title={s.name} subtitle={s.description ? `${serviceLine(s)} · ${s.description}` : serviceLine(s)} chevron onClick={() => ctx.push({ k: 'pick', service: s.id, addons: [] })} />)}
        </Section>
      ))}
      <Section><Cell icon="chat" title={t('home.ask')} chevron onClick={() => void writeMaster(ctx)} /></Section>
    </div>
  );
}
