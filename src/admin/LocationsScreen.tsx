import { useEffect, useState } from 'preact/hooks';
import { api, newOpId } from '../api';
import { t } from '../i18n';
import { confirmNative, haptic } from '../tg';
import { Button, Cell, Chip, Section, Sheet, Switch } from '../ui/components';
import { Shell } from './Shell';
import type { LocationRow } from './types';
import type { Ctx } from './useSettings';

const blank = (): LocationRow => ({ id: 0, name: '', area: '', address: '', lat: null, lon: null, phone: '', active: true, staff: [], used: 0 });

/** Locations (owner): offices clients can choose between. The exact address and the pin are private: clients get them with the booking, never in the list. */
export function LocationsScreen({ c }: { c: Ctx }) {
  const [items, setItems] = useState<LocationRow[] | null>(null);
  const [edit, setEdit] = useState<LocationRow | null>(null);
  const [lat, setLat] = useState('');
  const [lon, setLon] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => { void api<{ items: LocationRow[] }>('admin/locations', {}).then((r) => { if (r.ok) setItems(r.data.items); }); }, []);
  const open = (l: LocationRow) => { setEdit({ ...l }); setLat(l.lat === null ? '' : String(l.lat)); setLon(l.lon === null ? '' : String(l.lon)); };
  const people = c.boot.staff.filter((s) => s.active);
  async function save() {
    if (!edit || busy) return;
    if (!edit.name.trim()) { haptic.error(); c.toast(t('adm.loc_need_name')); return; }
    setBusy(true);
    const r = await api<{ items: LocationRow[] }>('admin/locations/save', { ...(edit.id ? { id: edit.id } : {}), name: edit.name.trim(), area: edit.area.trim(), address: edit.address.trim(), phone: edit.phone.trim(), lat: lat.trim(), lon: lon.trim(), active: edit.active, staff: edit.staff }, newOpId());
    setBusy(false);
    if (!r.ok) { haptic.error(); c.toast(t(r.error.message === 'pin' ? 'adm.loc_bad_pin' : 'err.generic')); return; }
    haptic.success(); setItems(r.data.items); setEdit(null); void c.reloadBoot();
  }
  async function remove() {
    if (!edit || !edit.id) return;
    if (!(await confirmNative(t(edit.used > 0 ? 'adm.loc_q_off' : 'adm.loc_q_delete', { name: edit.name })))) return;
    const r = await api<{ items: LocationRow[] }>('admin/locations/delete', { id: edit.id }, newOpId());
    if (r.ok) { setItems(r.data.items); setEdit(null); void c.reloadBoot(); } else c.toast(t('err.generic'));
  }
  const live = (items ?? []).filter((l) => l.active).length;
  return (
    <Shell title={t('adm.loc_title')} onBack={() => c.open(null)}>
      <Section footer={live >= 2 ? t('adm.loc_note_many') : t('adm.loc_note_one')}>
        {(items ?? []).map((l) => <Cell icon="pin" title={l.name} subtitle={[l.area, l.active ? '' : t('adm.loc_off'), l.staff.length ? t('adm.loc_n_staff', { n: l.staff.length }) : t('adm.loc_all_staff')].filter(Boolean).join(' · ')} chevron onClick={() => open(l)} />)}
        <Cell icon="plus" title={t('adm.loc_add')} chevron onClick={() => open(blank())} />
      </Section>
      <Sheet open={edit !== null} onClose={() => setEdit(null)} title={edit?.id ? edit.name : t('adm.loc_add')}>
        {edit && (
          <div data-testid="loc-form">
            <label class="field"><span>{t('adm.loc_name')}</span><input maxLength={60} value={edit.name} onInput={(e) => setEdit({ ...edit, name: (e.target as HTMLInputElement).value })} /></label>
            <label class="field"><span>{t('adm.loc_area')}</span><input maxLength={80} placeholder={t('adm.loc_area_hint')} value={edit.area} onInput={(e) => setEdit({ ...edit, area: (e.target as HTMLInputElement).value })} /></label>
            <label class="field"><span>{t('adm.loc_address')}</span><input maxLength={200} value={edit.address} onInput={(e) => setEdit({ ...edit, address: (e.target as HTMLInputElement).value })} /></label>
            <div class="note">{t('adm.loc_address_note')}</div>
            <label class="field"><span>{t('adm.loc_lat')}</span><input inputMode="decimal" value={lat} onInput={(e) => setLat((e.target as HTMLInputElement).value)} /></label>
            <label class="field"><span>{t('adm.loc_lon')}</span><input inputMode="decimal" value={lon} onInput={(e) => setLon((e.target as HTMLInputElement).value)} /></label>
            <label class="field"><span>{t('adm.loc_phone')}</span><input maxLength={30} inputMode="tel" value={edit.phone} onInput={(e) => setEdit({ ...edit, phone: (e.target as HTMLInputElement).value })} /></label>
            <Section title={t('adm.loc_who')} footer={t('adm.loc_who_note')}>
              <div class="ops-chips">{people.map((s) => <Chip label={s.name} selected={edit.staff.includes(s.id)} onClick={() => setEdit({ ...edit, staff: edit.staff.includes(s.id) ? edit.staff.filter((x) => x !== s.id) : [...edit.staff, s.id] })} />)}</div>
            </Section>
            <Section><Cell title={t('adm.loc_active')} after={<Switch label={t('adm.loc_active')} checked={edit.active} onChange={(v) => setEdit({ ...edit, active: v })} />} /></Section>
            <Button disabled={busy} onClick={() => void save()}>{t('adm.loc_save')}</Button>
            {edit.id > 0 && <Button secondary onClick={() => void remove()}>{t(edit.used > 0 ? 'adm.loc_switch_off' : 'adm.loc_delete')}</Button>}
          </div>
        )}
      </Sheet>
    </Shell>
  );
}
