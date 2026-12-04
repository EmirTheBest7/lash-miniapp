import { useEffect, useState } from 'preact/hooks';
import { api, newOpId } from '../api';
import { useBack } from '../hooks';
import { t } from '../i18n';
import type { Ctx, Screen } from '../nav';
import { confirmNative, haptic } from '../tg';
import type { HealthData } from '../types';
import { Button, Cell, Section, Skeleton, Switch } from '../ui/components';

/**
 * Allergies: asked once before the first booking (can be skipped, then nothing is stored) and reviewable from the profile. Nothing is saved
 * without the explicit consent switch.
 */
export function Health({ ctx, next }: { ctx: Ctx; next?: Screen }) {
  const [d, setD] = useState<HealthData | null>(null);
  const [none, setNone] = useState(false);
  const [ids, setIds] = useState<number[]>([]);
  const [note, setNote] = useState('');
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  useBack(() => ctx.pop());
  useEffect(() => {
    void api<HealthData>('health', {}).then((r) => {
      if (!r.ok) { ctx.toast(t('err.network')); return; }
      setD(r.data);
      if (r.data.mine) { setNone(r.data.mine.state === 'none'); setIds(r.data.mine.ids); setNote(r.data.mine.note); }
    });
  }, []);
  if (!d) return <div class="page"><Skeleton lines={5} /></div>;
  const answered = none || ids.length > 0 || note.trim() !== '';
  const done = () => { if (next) ctx.replace(next); else ctx.pop(); };
  async function save() {
    if (busy || !answered || !consent) return;
    setBusy(true);
    const r = await api('health/save', { consent: true, none, ids: none ? [] : ids, note: none ? '' : note.trim() }, newOpId());
    setBusy(false);
    if (!r.ok) { haptic.error(); ctx.toast(t('err.generic')); return; }
    haptic.success(); ctx.toast(t('health.saved')); await ctx.reload(); done();
  }
  async function forget() {
    if (!(await confirmNative(t('health.delete_confirm')))) return;
    const r = await api('health/delete', {}, newOpId());
    if (!r.ok) { ctx.toast(t('err.generic')); return; }
    haptic.success(); ctx.toast(t('health.deleted')); await ctx.reload(); done();
  }
  const pick = (id: number, on: boolean) => { setNone(false); setIds((c) => (on ? [...c, id] : c.filter((x) => x !== id))); };
  return (
    <div class="page" data-testid="health">
      <h1 class="large">{t('health.q')}</h1>
      <Section footer={t('health.who')}>
        <Cell title={t('health.none')} after={<Switch label={t('health.none')} checked={none} onChange={(on) => { setNone(on); if (on) { setIds([]); setNote(''); } }} />} />
        {d.options.map((o) => <Cell title={o.name} after={<Switch label={o.name} checked={ids.includes(o.id)} onChange={(on) => pick(o.id, on)} />} />)}
        <label class="field"><span>{t('health.note')}</span><textarea maxLength={500} value={note} onInput={(e) => { setNone(false); setNote((e.target as HTMLTextAreaElement).value); }} /></label>
      </Section>
      <Section>
        <Cell title={t('health.consent')} after={<Switch label={t('health.consent')} checked={consent} onChange={setConsent} />} />
      </Section>
      <Button onClick={() => void save()} disabled={busy || !answered || !consent}>{t(next ? 'health.save' : 'health.save_only')}</Button>
      {next && <Button secondary onClick={done}>{t('health.skip')}</Button>}
      {!next && d.mine && <Button secondary onClick={() => void forget()}>{t('health.delete')}</Button>}
    </div>
  );
}
