import { useEffect, useState } from 'preact/hooks';
import { api, newOpId } from '../api';
import { t } from '../i18n';
import { haptic } from '../tg';
import { Button, Cell, Section, Sheet, Skeleton, Switch } from '../ui/components';
import type { AllergenRow } from './types';

const LANGS = ['cs', 'en', 'ru', 'uk'] as const;
const empty = (): AllergenRow => ({ id: 0, active: true, names: { cs: '', en: '', ru: '', uk: '' } });

/** The list clients tick before their first visit (owner and administrators). Entries are switched off, never deleted. */
export function AllergenList({ open, onClose, toast }: { open: boolean; onClose: () => void; toast: (s: string) => void }) {
  const [list, setList] = useState<AllergenRow[] | null>(null);
  const [edit, setEdit] = useState<AllergenRow | null>(null);
  const [ask, setAsk] = useState(false);
  useEffect(() => { if (open) { setEdit(null); void api<{ ask: boolean; items: AllergenRow[] }>('admin/allergens', {}).then((r) => { if (r.ok) { setList(r.data.items); setAsk(r.data.ask); } }); } }, [open]);
  async function toggleAsk(on: boolean) {
    setAsk(on);
    const r = await api('admin/allergens/save', { ask: on }, newOpId());
    if (!r.ok) { setAsk(!on); toast(t('err.network')); } else haptic.success();
  }
  async function save() {
    if (!edit) return;
    const r = await api<{ items: AllergenRow[] }>('admin/allergens/save', { ...(edit.id ? { id: edit.id } : {}), names: edit.names, active: edit.active }, newOpId());
    if (!r.ok) { haptic.error(); toast(t('adm.bad_input')); return; }
    haptic.success(); setList(r.data.items); setEdit(null); toast(t('adm.saved'));
  }
  const lang = (LANGS.includes(document.documentElement.lang as 'en') ? document.documentElement.lang : 'en') as 'en';
  return (
    <Sheet open={open} onClose={onClose} title={t('adm.al_title')}>
      {!list && <Skeleton lines={4} />}
      {list && !edit && (
        <>
          <Section footer={t('adm.al_ask_note')}><Cell title={t('adm.al_ask')} after={<Switch label={t('adm.al_ask')} checked={ask} onChange={(on) => void toggleAsk(on)} />} /></Section>
          <Section>{list.map((a) => <Cell title={a.names[lang] || a.names.en || a.names.cs} subtitle={a.active ? undefined : t('adm.al_off')} chevron onClick={() => setEdit({ ...a, names: { ...a.names } })} />)}</Section>
          <Button secondary onClick={() => setEdit(empty())}>{t('adm.al_add')}</Button>
        </>
      )}
      {edit && (
        <>
          <Section>
            {LANGS.map((l) => <label class="field"><span>{l.toUpperCase()}</span><input maxLength={60} value={edit.names[l]} onInput={(e) => setEdit({ ...edit, names: { ...edit.names, [l]: (e.target as HTMLInputElement).value } })} /></label>)}
            <Cell title={t('adm.al_active')} after={<Switch label={t('adm.al_active')} checked={edit.active} onChange={(active) => setEdit({ ...edit, active })} />} />
          </Section>
          <Button onClick={() => void save()}>{t('adm.save')}</Button>
          <Button secondary onClick={() => setEdit(null)}>{t('short.cancel')}</Button>
        </>
      )}
    </Sheet>
  );
}
