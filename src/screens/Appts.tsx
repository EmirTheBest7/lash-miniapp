import { useState } from 'preact/hooks';
import { dayMonth, duration, money, stamp, whenLong } from '../format';
import { t } from '../i18n';
import type { Ctx } from '../nav';
import type { Appt } from '../types';
import { apptActions } from '../ui/appt';
import { PayAction } from '../ui/Pay';
import { writeMaster } from '../ui/contact';
import { Button, Cell, Section, Sheet } from '../ui/components';
import { Icon } from '../ui/Icon';
import { OrderSheet } from '../ui/OrderBlock';

export function Appts({ ctx }: { ctx: Ctx }) {
  const { boot } = ctx;
  const [open, setOpen] = useState<Appt | null>(null);
  const [order, setOrder] = useState<number | null>(null);
  const act = apptActions(ctx);
  const past = boot.past ?? [];
  const run = (f: (a: Appt) => unknown) => { const a = open!; setOpen(null); void f(a); };

  return (
    <div class="page">
      <h1 class="large">{t('appts.title')}</h1>
      {boot.my.length === 0 ? (
        <div class="soft-empty" data-testid="no-upcoming">
          <Icon name="calendar" />
          <p>{t('appts.empty')}</p>
          {boot.categories.length > 0 && <Button onClick={() => ctx.push({ k: 'services' })}>{t('home.book')}</Button>}
        </div>
      ) : (
        <Section title={t('appts.upcoming')}>
          {boot.my.map((a) => (
            <Cell icon="calendar" title={`${dayMonth(a.date)}, ${a.time}`} subtitle={`${t(a.status === 'confirmed' ? 'appts.confirmed' : 'appts.pending')} · ${a.service}${a.staff ? ` · ${a.staff}` : ''}`} chevron onClick={() => setOpen(a)} />
          ))}
        </Section>
      )}
      <Section title={t('appts.past')}>
        {past.length === 0 && <div class="note" data-testid="no-past">{t('appts.past_empty')}</div>}
        {past.map((p) => (
          <Cell icon="clock" title={p.service} subtitle={dayMonth(p.date)} after={<span class="again"><Icon name="repeat" />{t('act.repeat')}</span>} onClick={() => ctx.push({ k: 'pick', service: p.service_id, addons: [] })} />
        ))}
      </Section>
      <Sheet open={open !== null} onClose={() => setOpen(null)} title={open?.service}>
        {open && (
          <Section footer={open.status === 'pending' && open.decide_by ? t('done.decide_by', { by: stamp(open.decide_by) }) : open.status === 'confirmed' && !open.address_visible ? t('adr.later') : undefined}>
            {open.payment && open.payment.status !== 'cancelled' && <PayAction ctx={ctx} appt={open} payment={open.payment} />}
            <Cell title={whenLong(open.date, open.time)} subtitle={`${duration(open.duration_min)}${open.price ? ` · ${money(open.price)}` : ''}${open.staff ? ` · ${open.staff}` : ''}${open.location ? ` · ${open.location}` : ''}`} />
            <Cell icon="list" title={t('ord.open')} chevron onClick={() => { setOrder(open.id); }} />
            {open.address_visible && <Cell icon="pin" title={t('act.directions')} chevron onClick={() => run(act.directions)} />}
            {open.can_change ? (
              <>
                <Cell icon="calendar" title={t('appts.reschedule')} chevron onClick={() => run(act.move)} />
                <Cell icon="close" title={t('appts.cancel')} destructive onClick={() => run(act.cancel)} />
              </>
            ) : (
              <>
                <Cell icon="info" title={t('appts.too_late')} />
                <Cell icon="chat" title={t('appts.message')} chevron onClick={() => void writeMaster(ctx)} />
              </>
            )}
          </Section>
        )}
      </Sheet>
      <OrderSheet apptId={order} title={open?.service} onClose={() => setOrder(null)} />
    </div>
  );
}
