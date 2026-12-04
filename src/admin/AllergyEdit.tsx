import { useEffect, useState } from 'preact/hooks';
import { api, newOpId } from '../api';
import { t } from '../i18n';
import { haptic } from '../tg';
import { Button, Cell, Section, Switch } from '../ui/components';
import type { AllergenRow } from './types';

/** The owner or an administrator records what the client said; the switch states that the client agreed to this being stored. */
export function AllergyEdit({ appt, initial, onDone, toast }: { appt: number; initial: { state: string; names: string[]; note: string } | null; onDone: (saved: boolean) => void; toast: (s: string) => void }) {
  const lang = (['cs', 'en', 'ru', 'uk'].includes(document.documentElement.lang) ? document.documentElement.lang : 'en') as 'en';
  const [list, setList] = useState<AllergenRow[]>([]);
  const [none, setNone] = useState(initial?.state === 'none');
  const [ids, setIds] = useState<number[]>([]);
  const [note, setNote] = useState(initial?.note ?? '');
  const [agreed, setAgreed] = useState(false);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    void api<{ items: AllergenRow[] }>('admin/allergens', {}).then((r) => {
      if (!r.ok) { toast(t('err.network')); return; }
      setList(r.data.items);
      setIds(r.data.items.filter((a) => initial?.names.includes(a.names[lang] || a.names.en || a.names.cs)).map((a) => a.id));
    });
  }, [appt]);
  const answered = none || ids.length > 0 || note.trim() !== '';
  async function save() {
    if (busy || !answered || !agreed) return;
    setBusy(true);
    const r = await api('admin/health/save', { id: appt, consent: true, none, ids: none ? [] : ids, note: none ? '' : note.trim() }, newOpId());
    setBusy(false);
    if (!r.ok) { haptic.error(); toast(t('adm.bad_input')); return; }
    haptic.success(); toast(t('adm.saved')); onDone(true);
  }
  return (
    <div data-testid="allergy-edit">
      <Section>
        <Cell title={t('adm.hl_none')} after={<Switch label={t('adm.hl_none')} checked={none} onChange={(on) => { setNone(on); if (on) { setIds([]); setNote(''); } }} />} />
        {list.filter((a) => a.active || ids.includes(a.id)).map((a) => {
          const name = a.names[lang] || a.names.en || a.names.cs;
          return <Cell title={name} after={<Switch label={name} checked={ids.includes(a.id)} onChange={(on) => { setNone(false); setIds((c) => (on ? [...c, a.id] : c.filter((x) => x !== a.id))); }} />} />;
        })}
        <label class="field"><span>{t('health.note')}</span><textarea maxLength={500} value={note} onInput={(e) => { setNone(false); setNote((e.target as HTMLTextAreaElement).value); }} /></label>
        <Cell title={t('adm.hl_agreed')} after={<Switch label={t('adm.hl_agreed')} checked={agreed} onChange={setAgreed} />} />
      </Section>
      <Button onClick={() => void save()} disabled={busy || !answered || !agreed}>{t('adm.save')}</Button>
      <Button secondary onClick={() => onDone(false)}>{t('short.cancel')}</Button>
    </div>
  );
}
