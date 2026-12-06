import { useEffect, useState } from 'preact/hooks';
import { api, newOpId } from '../api';
import { dayShort } from '../format';
import { getLang, t } from '../i18n';
import { confirmNative, haptic } from '../tg';
import { Button, Cell, Chip, Section, Switch } from '../ui/components';
import { Avatar } from '../ui/components';
import { clearDraft, CollectionPage, EditPage, ItemCard, loadDraft, saveDraft } from './kit/Collection';
import type { LocationRow } from './types';
import type { Ctx } from './useSettings';

const blank = (): LocationRow => ({ id: 0, name: '', area: '', address: '', lat: null, lon: null, phone: '', active: true, staff: [], used: 0, photo_url: '', area_i18n: {}, policy: {}, hours: [], days: [], schedule: [], services_off: [] });
const WD = [1, 2, 3, 4, 5, 6, 7];
const wdName = (n: number): string => dayShort(`2026-11-${15 + n}`);                  // 2026-11-16 is a Monday
const LANGS = ['cs', 'en', 'ru', 'uk'] as const;

/** Locations (owner): a collection page with cards, and one edit page (the same form for adding and editing) with a live preview of the client's card. */
export function LocationsScreen({ c }: { c: Ctx }) {
  const [items, setItems] = useState<LocationRow[] | null>(null);
  const [edit, setEdit] = useState<LocationRow | null>(null);
  const load = () => api<{ items: LocationRow[] }>('admin/locations', {}).then((r) => { if (r.ok) setItems(r.data.items); });
  useEffect(() => { void load(); }, []);
  const people = c.boot.staff.filter((s) => s.active);
  const apply = (r: { ok: boolean; data?: { items: LocationRow[] } }) => { if (r.ok && r.data) { setItems(r.data.items); void c.reloadBoot(); } return r.ok; };

  async function toggle(l: LocationRow) {
    const r = await api<{ items: LocationRow[] }>('admin/locations/save', { ...payload(l), active: !l.active }, newOpId());
    if (!apply(r)) c.toast(t('err.generic'));
  }
  async function remove(l: LocationRow) {
    const im = await api<{ upcoming: number; total: number; default: boolean }>('admin/locations/impact', { id: l.id }, undefined);
    if (!im.ok) { c.toast(t('err.generic')); return; }
    if (im.data.default) { c.toast(t('adm.loc_main_keep')); return; }
    if (im.data.upcoming > 0) {
      if (await confirmNative(t('adm.coll_impact', { n: im.data.upcoming, name: l.name }))) await toggle({ ...l, active: true });
      return;
    }
    if (!(await confirmNative(t(im.data.total > 0 ? 'adm.loc_q_off' : 'adm.loc_q_delete', { name: l.name })))) return;
    const r = await api<{ items: LocationRow[] }>('admin/locations/delete', { id: l.id }, newOpId());
    if (!apply(r)) c.toast(t('err.generic'));
  }
  async function move(l: LocationRow, by: number) {
    const ids = (items ?? []).map((x) => x.id);
    const i = ids.indexOf(l.id); const j = i + by;
    if (j < 0 || j >= ids.length) return;
    [ids[i], ids[j]] = [ids[j]!, ids[i]!];
    apply(await api<{ items: LocationRow[] }>('admin/locations/order', { ids }, newOpId()));
  }
  if (edit) return <LocationEdit c={c} start={edit} people={people} onClose={() => { setEdit(null); void load(); }} />;
  const hoursToday = (l: LocationRow): string => { const d = new Date().getDay() || 7; const h = l.hours.filter((x) => x.weekday === d); return h.length ? `${h[0]!.start}–${h[h.length - 1]!.end}` : ''; };
  return (
    <>
      <CollectionPage onBack={() => c.open(null)} title={t('adm.loc_title')} intro={t('adm.loc_intro')} addLabel={t('adm.loc_add')} onAdd={() => setEdit(blank())} count={(items ?? []).length} empty={{ icon: 'pin', text: t('adm.loc_empty') }}
        extra={<div class="note">{(items ?? []).filter((l) => l.active).length >= 2 ? t('adm.loc_note_many') : t('adm.loc_note_one')}</div>}>
        {(items ?? []).map((l, i, all) => (
          <ItemCard title={l.name} testid="loc-card" onOpen={() => setEdit(l)}
            lines={[[l.area_i18n[getLang() as 'cs'] || l.area, hoursToday(l)].filter(Boolean).join(' · '), l.staff.length || l.schedule.length ? t('adm.loc_n_staff', { n: new Set([...l.staff, ...l.schedule.map((s) => s.staff)]).size }) : t('adm.loc_all_staff')]}
            chips={[{ label: t(l.active ? 'adm.coll_active' : 'adm.coll_hidden'), tone: l.active ? 'ok' : 'off' }, ...(l.default ? [{ label: t('adm.loc_main'), tone: 'ok' as const }] : [])]}
            lead={<span class="avatars">{[...new Set([...l.staff, ...l.schedule.map((s) => s.staff)])].slice(0, 3).map((id) => <Avatar name={c.boot.staff.find((s) => s.id === id)?.name ?? '?'} />)}</span>}
            menu={[{ label: t('adm.coll_edit'), onClick: () => setEdit(l) }, { label: t('adm.coll_dup'), onClick: () => setEdit({ ...l, id: 0, name: `${l.name} (2)`, default: false }) },
              ...(i > 0 ? [{ label: t('adm.coll_up'), onClick: () => void move(l, -1) }] : []), ...(i < all.length - 1 ? [{ label: t('adm.coll_down'), onClick: () => void move(l, 1) }] : []),
              { label: t(l.active ? 'adm.coll_hide' : 'adm.coll_show'), onClick: () => void toggle(l) }, { label: t('adm.coll_delete'), danger: true, onClick: () => void remove(l) }]} />
        ))}
      </CollectionPage>
    </>
  );
}

function payload(l: LocationRow): Record<string, unknown> {
  return { ...(l.id ? { id: l.id } : {}), name: l.name.trim(), area: l.area.trim(), area_i18n: l.area_i18n, address: l.address.trim(), phone: l.phone.trim(), lat: l.lat ?? '', lon: l.lon ?? '', active: l.active, staff: l.staff,
    photo_url: l.photo_url.trim(), policy: l.policy.mode ? l.policy : {}, hours: l.hours, days: l.days, schedule: l.schedule, services_off: l.services_off };
}

function LocationEdit({ c, start, people, onClose }: { c: Ctx; start: LocationRow; people: Ctx['boot']['staff']; onClose: () => void }) {
  const key = `loc.${start.id}`;
  const draft = loadDraft<LocationRow>(key);
  const [l, setL] = useState<LocationRow>(draft ?? start);
  const [saved, setSaved] = useState(JSON.stringify(start));
  const [busy, setBusy] = useState(false);
  const [lat, setLat] = useState(l.lat === null ? '' : String(l.lat));
  const [lon, setLon] = useState(l.lon === null ? '' : String(l.lon));
  const dirty = JSON.stringify(l) !== saved || lat !== (start.lat === null ? '' : String(start.lat)) || lon !== (start.lon === null ? '' : String(start.lon));
  useEffect(() => { if (dirty) saveDraft(key, l); }, [l, dirty]);
  const mains = c.boot.services.filter((s) => !s.is_addon);
  const patch = (p: Partial<LocationRow>) => setL((x) => ({ ...x, ...p }));
  const hoursFor = (wd: number) => l.hours.filter((h) => h.weekday === wd);
  const setHours = (wd: number, from: string, to: string, on: boolean) => patch({ hours: [...l.hours.filter((h) => h.weekday !== wd), ...(on ? [{ weekday: wd, start: from, end: to }] : [])] });
  const works = (sid: number, wd: number) => l.schedule.some((s) => s.staff === sid && s.weekday === wd);
  const flipWork = (sid: number, wd: number) => patch({ schedule: works(sid, wd) ? l.schedule.filter((s) => !(s.staff === sid && s.weekday === wd)) : [...l.schedule, { staff: sid, weekday: wd }] });
  async function save() {
    if (busy) return;
    if (!l.name.trim()) { haptic.error(); c.toast(t('adm.loc_need_name')); return; }
    setBusy(true);
    const r = await api<{ items: LocationRow[] }>('admin/locations/save', payload({ ...l, lat: lat.trim() === '' ? null : Number(lat), lon: lon.trim() === '' ? null : Number(lon) }), newOpId());
    setBusy(false);
    if (!r.ok) { haptic.error(); c.toast(t(r.error.message === 'pin' ? 'adm.loc_bad_pin' : r.error.message === 'hours' ? 'adm.loc_bad_hours' : r.error.message === 'photo' ? 'adm.loc_bad_photo' : 'err.generic')); return; }
    haptic.success(); clearDraft(key); void c.reloadBoot(); c.toast(t('adm.saved')); onClose();
  }
  const lang = getLang() as 'cs' | 'en' | 'ru' | 'uk';
  const area = l.area_i18n[lang] || l.area_i18n.cs || l.area;
  const todayWd = new Date().getDay() || 7;
  return (
    <EditPage title={l.id ? l.name || t('adm.loc_add') : t('adm.loc_add')} onBack={onClose} onSave={() => void save()} saving={busy} dirty={dirty || !l.id} draftKey={key}
      preview={<><b>{l.name || '…'}</b><span class="coll-line">{area}</span>{hoursFor(todayWd)[0] && <span class="coll-line">{t('adm.loc_today', { h: `${hoursFor(todayWd)[0]!.start}–${hoursFor(todayWd)[0]!.end}` })}</span>}{l.photo_url && <img src={l.photo_url} alt="" referrerPolicy="no-referrer" />}</>}>
      {draft && <div class="note" data-testid="draft-note">{t('adm.coll_draft')}</div>}
      <Section title={t('adm.loc_s_basic')}>
        <label class="field"><span>{t('adm.loc_name')}</span><input data-testid="loc-name" maxLength={60} value={l.name} onInput={(e) => patch({ name: (e.target as HTMLInputElement).value })} /></label>
        {LANGS.map((g) => <label class="field"><span>{t('adm.loc_area')} · {g.toUpperCase()}</span><input maxLength={80} value={l.area_i18n[g] ?? ''} onInput={(e) => patch({ area_i18n: { ...l.area_i18n, [g]: (e.target as HTMLInputElement).value } })} /></label>)}
        <label class="field"><span>{t('adm.loc_photo')}</span><input maxLength={300} inputMode="url" placeholder="https://" value={l.photo_url} onInput={(e) => patch({ photo_url: (e.target as HTMLInputElement).value })} /></label>
        <label class="field"><span>{t('adm.loc_phone')}</span><input maxLength={30} inputMode="tel" value={l.phone} onInput={(e) => patch({ phone: (e.target as HTMLInputElement).value })} /></label>
        <Cell title={t('adm.loc_active')} after={<Switch label={t('adm.loc_active')} checked={l.active} onChange={(v) => patch({ active: v })} />} />
      </Section>
      <Section title={t('adm.loc_s_place')} footer={l.default ? t('adm.loc_main_note') : t('adm.loc_address_note')}>
        <label class="field"><span>{t('adm.loc_address')}</span><input maxLength={200} value={l.address} onInput={(e) => patch({ address: (e.target as HTMLInputElement).value })} /></label>
        <label class="field"><span>{t('adm.loc_lat')}</span><input inputMode="decimal" value={lat} onInput={(e) => setLat((e.target as HTMLInputElement).value)} /></label>
        <label class="field"><span>{t('adm.loc_lon')}</span><input inputMode="decimal" value={lon} onInput={(e) => setLon((e.target as HTMLInputElement).value)} /></label>
        <Cell title={t('adm.loc_own_policy')} subtitle={t('adm.loc_own_policy_note')} after={<Switch label={t('adm.loc_own_policy')} checked={!!l.policy.mode} onChange={(v) => patch({ policy: v ? { mode: 'after_approval', timing: 'day_before', manual: true } : {} })} />} />
        {l.policy.mode && (
          <>
            <label class="field"><span>{t('adm.loc_pol_mode')}</span><select value={l.policy.mode} onChange={(e) => patch({ policy: { ...l.policy, mode: (e.target as HTMLSelectElement).value } })}>{['auto_confirmed', 'after_approval', 'manual'].map((m) => <option value={m}>{t(`adm.loc_pm_${m}`)}</option>)}</select></label>
            <label class="field"><span>{t('adm.loc_pol_timing')}</span><select value={l.policy.timing} onChange={(e) => patch({ policy: { ...l.policy, timing: (e.target as HTMLSelectElement).value } })}>{['on_release', 'day_before'].map((m) => <option value={m}>{t(`adm.loc_pt_${m}`)}</option>)}</select></label>
            <Cell title={t('adm.loc_pol_manual')} after={<Switch label={t('adm.loc_pol_manual')} checked={!!l.policy.manual} onChange={(v) => patch({ policy: { ...l.policy, manual: v } })} />} />
          </>
        )}
      </Section>
      <Section title={t('adm.loc_s_hours')} footer={t('adm.loc_hours_note')}>
        {WD.map((wd) => { const h = hoursFor(wd)[0]; return (
          <div class="wd-row" data-testid={`loc-wd-${wd}`}>
            <Switch label={wdName(wd)} checked={!!h} onChange={(on) => setHours(wd, '10:00', '18:00', on)} /><span style={{ width: '38px' }}>{wdName(wd)}</span>
            {h && <><input type="time" aria-label={`${wdName(wd)} ${t('adm.from')}`} value={h.start} onInput={(e) => setHours(wd, (e.target as HTMLInputElement).value, h.end, true)} /><input type="time" aria-label={`${wdName(wd)} ${t('adm.to')}`} value={h.end} onInput={(e) => setHours(wd, h.start, (e.target as HTMLInputElement).value, true)} /></>}
          </div>); })}
        <Section title={t('adm.loc_s_days')}>
          {l.days.map((d) => <Cell title={d.date} subtitle={d.closed ? t('adm.loc_closed') : `${d.start}–${d.end}`} after={<button class="link" onClick={() => patch({ days: l.days.filter((x) => x.date !== d.date) })}>{t('adm.coll_delete')}</button>} />)}
          <label class="field"><span>{t('adm.loc_add_closed')}</span><input type="date" data-testid="loc-closed" value="" onChange={(e) => { const v = (e.target as HTMLInputElement).value; if (v) patch({ days: [...l.days.filter((x) => x.date !== v), { date: v, closed: true, start: null, end: null }] }); }} /></label>
        </Section>
      </Section>
      <Section title={t('adm.loc_s_team')} footer={t('adm.loc_who_note2')}>
        {people.map((p) => (
          <div><div class="c-title" style={{ padding: '6px 16px 0' }}>{p.name}</div><div class="wd-grid">{WD.map((wd) => <Chip label={wdName(wd)} selected={works(p.id, wd)} onClick={() => flipWork(p.id, wd)} />)}</div></div>
        ))}
      </Section>
      <Section title={t('adm.loc_s_services')} footer={t('adm.loc_services_note')}>
        {mains.map((s) => <Cell title={s.name} after={<Switch label={s.name} checked={!l.services_off.includes(s.id)} onChange={(v) => patch({ services_off: v ? l.services_off.filter((x) => x !== s.id) : [...l.services_off, s.id] })} />} />)}
      </Section>
    </EditPage>
  );
}
