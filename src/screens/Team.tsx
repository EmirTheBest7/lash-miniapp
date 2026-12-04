import { useEffect, useState } from 'preact/hooks';
import { api } from '../api';
import { duration, money } from '../format';
import { useBack } from '../hooks';
import { t } from '../i18n';
import type { Ctx } from '../nav';
import type { Person, PersonProfile } from '../types';
import { Button, Cell, Empty, Section, Sheet, Skeleton } from '../ui/components';
import { PersonPhoto } from '../ui/Person';

/** What clients see about a person. The staff app uses the same component for its preview. */
export function ProfileView({ p }: { p: PersonProfile }) {
  return (
    <div data-testid="profile-view">
      <div class="person-head">
        <PersonPhoto url={p.photo} name={p.name} size={88} />
        <h3>{p.name}</h3>
        {p.title && <div class="c-sub">{p.title}</div>}
        {p.bio && <p>{p.bio}</p>}
      </div>
      {p.description && <div class="note pre">{p.description}</div>}
      {(p.experience || p.qualifications || p.languages) && (
        <Section>
          {p.experience && <Cell title={t('team.experience')} subtitle={p.experience} />}
          {p.qualifications && <Cell title={t('team.qualifications')} subtitle={p.qualifications} />}
          {p.languages && <Cell title={t('team.languages')} subtitle={p.languages} />}
        </Section>
      )}
      {p.services.length > 0 && (
        <Section title={t('team.services')}>
          {p.services.map((s) => <Cell title={s.name} subtitle={duration(s.duration_min)} after={money(s.price, s.price_from)} />)}
        </Section>
      )}
    </div>
  );
}

/** A profile over the current step: closing it returns there with every choice kept. */
export function ProfileSheet({ staff, onClose, onChoose }: { staff: number | null; onClose: () => void; onChoose: (id: number) => void }) {
  const [p, setP] = useState<PersonProfile | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (staff === null) return;
    let live = true;
    setP(null); setFailed(false);
    void api<PersonProfile>('staff/profile', { staff }).then((r) => { if (!live) return; if (r.ok) setP(r.data); else setFailed(true); });
    return () => { live = false; };
  }, [staff]);
  return (
    <Sheet open={staff !== null} onClose={onClose}>
      {!p && !failed && <Skeleton lines={4} />}
      {failed && <Empty title={t('err.generic')} />}
      {p && <ProfileView p={p} />}
      {p && <Button onClick={() => onChoose(p.id)}>{t('team.choose')}</Button>}
      <Button secondary onClick={onClose}>{t('short.done')}</Button>
    </Sheet>
  );
}

export function TeamScreen({ ctx }: { ctx: Ctx }) {
  const [list, setList] = useState<Person[] | null>(null);
  const [open, setOpen] = useState<number | null>(null);
  useBack(() => (open !== null ? setOpen(null) : ctx.pop()));
  useEffect(() => { void api<{ staff: Person[] }>('staff/list', {}).then((r) => setList(r.ok ? r.data.staff : [])); }, []);
  return (
    <div class="page">
      <h1 class="large">{t('team.title')}</h1>
      {!list && <Skeleton lines={3} />}
      {list && (
        <Section>
          {list.map((p) => (
            <button class="person-row" onClick={() => setOpen(p.id)}>
              <PersonPhoto url={p.photo} name={p.name} size={48} />
              <span class="grow"><b>{p.name}</b><span class="c-sub">{p.title || p.bio}</span></span>
            </button>
          ))}
        </Section>
      )}
      <ProfileSheet staff={open} onClose={() => setOpen(null)} onChoose={(id) => { setOpen(null); ctx.push({ k: 'services', staff: id }); }} />
    </div>
  );
}
