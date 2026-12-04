import { useEffect, useState } from 'preact/hooks';
import { api, newOpId } from '../api';
import { czk } from '../format';
import { t } from '../i18n';
import { haptic } from '../tg';
import { ProfileView } from '../screens/Team';
import { Button, Cell, Section, Segmented, Sheet, Skeleton, Switch } from '../ui/components';
import { PersonPhoto } from '../ui/Person';
import type { ProfileData } from './types';

type Lang = 'cs' | 'en' | 'ru' | 'uk';
const FIELDS = [['title', 80, 'adm.pf_title'], ['bio', 200, 'adm.pf_bio'], ['description', 1000, 'adm.pf_desc'], ['experience', 500, 'adm.pf_exp'], ['qualifications', 500, 'adm.pf_quals']] as const;
const val = (e: Event) => (e.target as HTMLInputElement).value;

/** The public face of a person (what clients see), plus the studio's private notes. A new photo address is checked by the server before saving. */
export function PublicProfile({ staff, canEdit, toast, reloadBoot }: { staff: number; canEdit: boolean; toast: (s: string) => void; reloadBoot: () => Promise<void> }) {
  const [d, setD] = useState<ProfileData | null>(null);
  const [lang, setLang] = useState<Lang>((['cs', 'en', 'ru', 'uk'].includes(document.documentElement.lang) ? document.documentElement.lang : 'en') as Lang);
  const [checked, setChecked] = useState('');
  const [saved, setSaved] = useState('');
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState(false);
  const take = (x: ProfileData) => { setD(x); setSaved(x.photo); setChecked(x.photo); };
  useEffect(() => { void api<ProfileData>('admin/profile', { staff }).then((r) => { if (r.ok) take(r.data); else toast(t('err.network')); }); }, [staff]);
  if (!d) return <Skeleton lines={5} />;
  const text = d.texts[lang];
  const set = (patch: Partial<ProfileData>) => setD({ ...d, ...patch });

  async function check() {
    if (busy || !d) return;
    setBusy(true);
    const r = await api<{ result: string }>('admin/photo/check', { url: d.photo.trim() });
    setBusy(false);
    if (!r.ok) { haptic.error(); toast(t(r.error.code === 'rate_limited' ? 'err.rate' : 'err.network')); return; }
    if (r.data.result === 'ok') { setChecked(d.photo.trim()); haptic.success(); toast(t('adm.pf_photo_ok')); } else { haptic.error(); toast(t(`adm.pf_photo_${r.data.result}`)); }
  }

  async function save() {
    if (busy || !d) return;
    setBusy(true);
    const r = await api<ProfileData>('admin/profile/save', { staff, name: d.name.trim(), photo: d.photo.trim(), languages: d.languages, visible: d.visible, texts: d.texts, notes: d.private?.notes ?? '', contact: d.private?.contact ?? '' }, newOpId());
    setBusy(false);
    if (!r.ok) { haptic.error(); toast(t(r.error.code === 'last_visible' ? 'adm.pf_last_visible' : r.error.code === 'address_in_text' ? 'adm.pf_address' : r.error.code === 'bad_request' ? 'adm.bad_input' : 'err.network')); return; }
    haptic.success(); toast(t('adm.saved')); take(r.data); await reloadBoot();
  }

  if (!canEdit) return <ProfileView p={d.preview} />;
  const dirtyPhoto = d.photo.trim() !== '' && d.photo.trim() !== saved && d.photo.trim() !== checked;
  return (
    <>
      <Section footer={t('adm.pf_photo_hint')}>
        <div class="person-head"><PersonPhoto url={d.photo.trim() === checked ? checked : saved} name={d.name || t('staff.default')} size={72} /></div>
        <label class="field"><span>{t('adm.pf_photo')}</span><input inputMode="url" value={d.photo} maxLength={500} placeholder="https://" onInput={(e) => set({ photo: val(e) })} /></label>
        {dirtyPhoto && <Cell icon="image" title={t('adm.pf_photo_check')} onClick={() => void check()} />}
      </Section>
      <Section>
        <label class="field"><span>{t('adm.name')}</span><input value={d.name} maxLength={40} onInput={(e) => set({ name: val(e) })} /></label>
        <label class="field"><span>{t('adm.pf_langs')}</span><input value={d.languages} maxLength={80} onInput={(e) => set({ languages: val(e) })} /></label>
        <Cell title={t('adm.pf_visible')} after={<Switch label={t('adm.pf_visible')} checked={d.visible} onChange={(visible) => set({ visible })} />} />
      </Section>
      <Segmented value={lang} onChange={setLang} options={(['cs', 'en', 'ru', 'uk'] as const).map((l) => ({ value: l, label: l.toUpperCase() }))} />
      <Section>
        {FIELDS.map(([f, max, key]) => (
          <label class="field"><span>{t(key)}</span>
            {max > 200 ? <textarea maxLength={max} value={text[f]} onInput={(e) => set({ texts: { ...d.texts, [lang]: { ...text, [f]: val(e) } } })} />
              : <input maxLength={max} value={text[f]} onInput={(e) => set({ texts: { ...d.texts, [lang]: { ...text, [f]: val(e) } } })} />}
          </label>
        ))}
      </Section>
      {d.private && (
        <Section title={t('adm.pf_private')}>
          <label class="field"><span>{t('adm.pf_notes')}</span><textarea maxLength={1000} value={d.private.notes} onInput={(e) => set({ private: { ...d.private!, notes: val(e) } })} /></label>
          <label class="field"><span>{t('adm.pf_contact')}</span><input maxLength={200} value={d.private.contact} onInput={(e) => set({ private: { ...d.private!, contact: val(e) } })} /></label>
        </Section>
      )}
      <Button onClick={() => void save()} disabled={busy || dirtyPhoto}>{t('adm.save')}</Button>
      <Button secondary onClick={() => setPreview(true)}>{t('adm.pf_preview')}</Button>
      <Sheet open={preview} onClose={() => setPreview(false)} title={t('adm.pf_preview')}>{preview && <ProfileView p={d.preview} />}</Sheet>
    </>
  );
}

/** What the studio takes from this person's bookings (owner and administrators). Only new bookings are affected. */
export function CommissionBox({ staff, price, toast, reloadBoot }: { staff: number; price: number; toast: (s: string) => void; reloadBoot: () => Promise<void> }) {
  const [on, setOn] = useState(false);
  const [pct, setPct] = useState('');
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  useEffect(() => { void api<{ on: boolean; bp: number }>('admin/commission', { staff }).then((r) => { if (r.ok) { setOn(r.data.on); setPct(String(r.data.bp / 100)); setReady(true); } }); }, [staff]);
  if (!ready) return <Skeleton lines={3} />;
  // basis points from the typed percent without float money: "33,33" -> 3333
  const m = /^\s*(\d{1,3})(?:[.,](\d{1,2}))?\s*$/.exec(pct);
  const bp = m ? Number(m[1]) * 100 + Number((m[2] ?? '').padEnd(2, '0')) : -1;
  const valid = bp >= 0 && bp <= 10000;
  const studio = on && valid ? Math.floor((price * bp + 5000) / 10000) : 0;
  async function save() {
    if (busy || (on && !valid)) return;
    setBusy(true);
    const r = await api('admin/commission/save', { staff, on, bp: valid ? bp : 0 }, newOpId());
    setBusy(false);
    if (!r.ok) { haptic.error(); toast(t('err.network')); return; }
    haptic.success(); toast(t('adm.saved')); await reloadBoot();
  }
  return (
    <>
      <Section footer={t('adm.cm_new_only')}>
        <Cell title={t('adm.cm_on')} after={<Switch label={t('adm.cm_on')} checked={on} onChange={setOn} />} />
        {on && <label class="field"><span>{t('adm.cm_pct')}</span><input inputMode="decimal" value={pct} maxLength={6} onInput={(e) => setPct(val(e))} /></label>}
        <div class="note" data-testid="cm-preview">{!on ? t('adm.bk_comm_off') : valid ? t('adm.bk_comm_line', { s: czk(studio), m: czk(price - studio), p: czk(price) }) : t('adm.bad_input')}</div>
      </Section>
      <Button onClick={() => void save()} disabled={busy || (on && !valid)}>{t('adm.save')}</Button>
    </>
  );
}
