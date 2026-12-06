import { useEffect, useState } from 'preact/hooks';
import { api, newOpId } from '../api';
import { duration, money } from '../format';
import { getLang, t } from '../i18n';
import { haptic } from '../tg';
import { Button, Cell, Section, Switch } from '../ui/components';
import { confirmNative } from '../tg';
import { clearDraft, CollectionPage, EditPage, ItemCard, loadDraft, saveDraft } from './kit/Collection';
import { AllergenList } from './Allergens';
import { LangTabs } from './LangTabs';
import { PreviewBox } from './PreviewBox';
import type { AdminBoot, SvcRow } from './types';

type Names = Record<'cs' | 'en' | 'ru' | 'uk', string>;
const EMPTY: Names = { cs: '', en: '', ru: '', uk: '' };
const NEW_CAT = -1;

/** Create, rename, price, time and delete services and add-ons. The buffer is reserved on the calendar but never shown to customers. */
export function ServicesTab({ boot, toast, reloadBoot, onVouchers }: { boot: AdminBoot; toast: (s: string) => void; reloadBoot: () => Promise<void>; onVouchers?: () => void }) {
  const [allergens, setAllergens] = useState(false);
  // edit: an existing row, or { addon } while creating
  const [edit, setEdit] = useState<SvcRow | { addon: boolean } | null>(null);
  const [f, setF] = useState({ dur: 60, buf: 15, price: 0, from: false, active: true, staffOnly: false, names: EMPTY, after: EMPTY, desc: EMPTY, pre: EMPTY, rebook: 0, cat: 0, newCat: '' });
  const [busy, setBusy] = useState(false);
  const [confirmDel, setConfirmDel] = useState(false);
  const [base, setBase] = useState('');
  const existing = edit !== null && 'id' in edit ? edit : null;
  const isAddon = edit !== null && ('id' in edit ? edit.is_addon : edit.addon);
  const open = (s: SvcRow) => { setEdit(s); setConfirmDel(false); setF({ dur: s.duration_min, buf: s.buffer_min, price: s.price, from: s.price_from, active: s.active, staffOnly: !!s.staff_only, names: s.names, desc: s.descriptions ?? EMPTY, pre: s.precare ?? EMPTY, after: s.aftercare ?? EMPTY, rebook: s.rebook_after_days ?? 0, cat: s.category_id ?? 0, newCat: '' }); };
  const create = (addon: boolean) => { setEdit({ addon }); setConfirmDel(false); setF({ dur: addon ? 15 : 60, buf: addon ? 0 : 15, price: 0, from: false, active: true, staffOnly: false, names: EMPTY, after: EMPTY, desc: EMPTY, pre: EMPTY, rebook: addon ? 0 : 14, cat: 0, newCat: '' }); };
  const num = (v: string): number => Math.max(0, Math.round(Number(v) || 0));

  async function save() {
    if (!edit || busy) return;
    if (!Object.values(f.names).some((n) => n.trim() !== '')) { haptic.error(); toast(t('adm.name_required')); return; }
    setBusy(true);
    const body: Record<string, unknown> = { duration_min: f.dur, buffer_min: f.buf, price: f.price, price_from: f.from, active: f.active, staff_only: f.staffOnly, names: f.names, descriptions: f.desc, precare: f.pre, aftercare: f.after, rebook_after_days: isAddon ? null : (f.rebook || null) };
    if (existing) body.id = existing.id; else body.is_addon = isAddon;
    if (!isAddon) { if (f.cat === NEW_CAT) { if (f.newCat.trim()) body.new_category = f.newCat.trim(); } else body.category_id = f.cat === 0 ? null : f.cat; }
    const r = await api('admin/service/save', body, newOpId());
    setBusy(false);
    if (!r.ok) { haptic.error(); toast(t(r.error.code === 'bad_request' ? 'adm.bad_input' : 'err.network')); return; }
    haptic.success(); toast(t('adm.saved')); setEdit(null); await reloadBoot();
  }

  async function remove() {
    if (!existing || busy) return;
    if (!confirmDel) { setConfirmDel(true); return; }
    setBusy(true);
    const r = await api<{ deleted: boolean }>('admin/service/delete', { id: existing.id }, newOpId());
    setBusy(false);
    if (!r.ok) { haptic.error(); toast(t('err.network')); return; }
    haptic.success(); toast(t(r.data.deleted ? 'adm.deleted' : 'adm.hidden_only')); setEdit(null); await reloadBoot();
  }

  const bodyOf = (s: SvcRow, over: Record<string, unknown> = {}): Record<string, unknown> => ({ id: s.id, duration_min: s.duration_min, buffer_min: s.buffer_min, price: s.price, price_from: s.price_from, active: s.active, staff_only: !!s.staff_only, names: s.names, descriptions: s.descriptions ?? EMPTY,
    precare: s.precare ?? EMPTY, aftercare: s.aftercare ?? EMPTY, rebook_after_days: s.rebook_after_days ?? null, ...(s.is_addon ? {} : { category_id: s.category_id }), ...over });
  async function toggleActive(s: SvcRow) {
    const r = await api('admin/service/save', bodyOf(s, { active: !s.active }), newOpId());
    if (!r.ok) { haptic.error(); toast(t('err.generic')); return; }
    haptic.success(); await reloadBoot();
  }
  async function removeRow(s: SvcRow) {
    const im = await api<{ upcoming: number; total: number }>('admin/service/impact', { id: s.id });
    if (!im.ok) { toast(t('err.generic')); return; }
    if (im.data.upcoming > 0) { if (await confirmNative(t('adm.coll_impact', { n: im.data.upcoming, name: s.name }))) await toggleActive({ ...s, active: true }); return; }
    if (!(await confirmNative(t(im.data.total > 0 ? 'adm.loc_q_off' : 'adm.loc_q_delete', { name: s.name })))) return;
    const r = await api<{ deleted: boolean }>('admin/service/delete', { id: s.id }, newOpId());
    if (!r.ok) { haptic.error(); toast(t('err.network')); return; }
    haptic.success(); toast(t(r.data.deleted ? 'adm.deleted' : 'adm.hidden_only')); await reloadBoot();
  }
  async function move(s: SvcRow, by: number) {
    const list = boot.services.filter((x) => x.is_addon === s.is_addon);
    const i = list.findIndex((x) => x.id === s.id); const j = i + by;
    if (j < 0 || j >= list.length) return;
    const ids = list.map((x) => x.id); [ids[i], ids[j]] = [ids[j]!, ids[i]!];
    const r = await api('admin/service/order', { ids }, newOpId());
    if (r.ok) await reloadBoot();
  }
  const dup = (s: SvcRow) => { open({ ...s, id: 0, names: Object.fromEntries(Object.entries(s.names).map(([k, v]) => [k, v ? `${v} (2)` : v])) as SvcRow['names'] }); setEdit({ addon: s.is_addon }); };
  const lang = getLang() as 'cs' | 'en' | 'ru' | 'uk';
  const draftKey = `svc.${existing?.id ?? (isAddon ? 'newaddon' : 'new')}`;
  const sig = JSON.stringify(f);
  const dirty = edit !== null && (existing === null || sig !== base);
  useEffect(() => { if (edit !== null && dirty) saveDraft(draftKey, f); }, [sig]);
  useEffect(() => { if (edit !== null) setBase(JSON.stringify(f)); }, [edit]);
  const group = (addon: boolean) => boot.services.filter((x) => x.is_addon === addon);
  const card = (s: SvcRow, i: number, all: SvcRow[]) => (
    <ItemCard testid="svc-card" title={s.name} onOpen={() => open(s)} lines={[`${duration(s.duration_min)} · ${money(s.price, s.price_from)}`, `${t('adm.buffer', { n: s.buffer_min })}`]}
      chips={[{ label: t(s.active ? 'adm.coll_active' : 'adm.coll_hidden'), tone: s.active ? 'ok' : 'off' }, ...(s.staff_only ? [{ label: t('adm.staff_only_tag'), tone: 'off' as const }] : [])]}
      menu={[{ label: t('adm.coll_edit'), onClick: () => open(s) }, { label: t('adm.coll_dup'), onClick: () => dup(s) }, ...(i > 0 ? [{ label: t('adm.coll_up'), onClick: () => void move(s, -1) }] : []), ...(i < all.length - 1 ? [{ label: t('adm.coll_down'), onClick: () => void move(s, 1) }] : []),
        { label: t(s.active ? 'adm.coll_hide' : 'adm.coll_show'), onClick: () => void toggleActive(s) }, { label: t('adm.coll_delete'), danger: true, onClick: () => void removeRow(s) }]} />
  );
  if (edit !== null) {
    const name = f.names[lang] || f.names.cs || Object.values(f.names).find(Boolean) || '…';
    const desc = f.desc[lang] || f.desc.cs || '';
    return (
      <EditPage title={existing ? existing.name || name : t(isAddon ? 'adm.new_addon' : 'adm.new_service')} onBack={() => { setEdit(null); setConfirmDel(false); }} onSave={() => void save()} saving={busy} dirty={dirty} draftKey={draftKey}
        preview={<><b>{name}</b><span class="coll-line">{duration(f.dur)} · {money(f.price, f.from)}</span>{desc && <span class="coll-line" style={{ whiteSpace: 'normal' }}>{desc}</span>}</>}>
        {loadDraft(draftKey) && existing === null && <div class="note">{t('adm.coll_draft')}</div>}
        <Section footer={t('adm.names_note')}>
          <LangTabs label={t('adm.name_label')} values={f.names} rows={1} max={60} canTranslate={!!boot.can_translate} toast={toast} onChange={(l, v) => setF((p) => ({ ...p, names: { ...p.names, [l]: v } }))} />
          <LangTabs label={t('adm.desc_label')} values={f.desc} rows={2} max={300} canTranslate={!!boot.can_translate} toast={toast} onChange={(l, v) => setF((p) => ({ ...p, desc: { ...p.desc, [l]: v } }))} />
        </Section>
        {!isAddon && (
          <label class="field"><span>{t('adm.category')}</span>
            <select value={f.cat} onChange={(e) => setF({ ...f, cat: Number((e.target as HTMLSelectElement).value) })}>
              <option value={0}>{t('adm.cat_none')}</option>
              {boot.categories.map((c) => <option value={c.id} key={c.id}>{c.name}</option>)}
              <option value={NEW_CAT}>{t('adm.cat_new')}</option>
            </select>
            {f.cat === NEW_CAT && <input maxLength={60} placeholder={t('adm.cat_new_ph')} value={f.newCat} onInput={(e) => setF({ ...f, newCat: (e.target as HTMLInputElement).value })} />}
          </label>
        )}
        <div class="row2">
          <label class="field" style={{ padding: 0 }}><span>{t('adm.duration')}</span><input type="number" inputMode="numeric" min={5} max={600} step={5} value={f.dur} onInput={(e) => setF({ ...f, dur: num((e.target as HTMLInputElement).value) })} /></label>
          <label class="field" style={{ padding: 0 }}><span>{t('adm.buffer_label')}</span><input type="number" inputMode="numeric" min={0} max={240} step={5} value={f.buf} onInput={(e) => setF({ ...f, buf: num((e.target as HTMLInputElement).value) })} /></label>
        </div>
        <div class="note" data-testid="reserved">{t('adm.reserved', { n: duration(f.dur + f.buf) })} · {t('adm.client_sees', { n: duration(f.dur) })}</div>
        <label class="field"><span>{t('adm.price')}</span><input type="number" inputMode="numeric" min={0} step={10} value={f.price} onInput={(e) => setF({ ...f, price: num((e.target as HTMLInputElement).value) })} /></label>
        <Section>
          <Cell title={t('adm.price_from')} after={<Switch label={t('adm.price_from')} checked={f.from} onChange={(v) => setF({ ...f, from: v })} />} />
          <Cell title={t('adm.active')} after={<Switch label={t('adm.active')} checked={f.active} onChange={(v) => setF({ ...f, active: v })} />} />
          <Cell title={t('adm.staff_only')} subtitle={t('adm.staff_only_hint')} after={<Switch label={t('adm.staff_only')} checked={f.staffOnly} onChange={(v) => setF({ ...f, staffOnly: v })} />} />
        </Section>
        {!isAddon && (
          <Section title={t('adm.aftercare')} footer={t('adm.aftercare_note')}>
            <label class="field"><span>{t('adm.rebook_days')}</span><input type="number" inputMode="numeric" min={0} max={365} value={f.rebook} onInput={(e) => setF({ ...f, rebook: Math.min(365, num((e.target as HTMLInputElement).value)) })} /></label>
            <LangTabs label={t('adm.aftercare_text')} values={f.after} rows={3} max={800} canTranslate={!!boot.can_translate} toast={toast} onChange={(l, v) => setF((p) => ({ ...p, after: { ...p.after, [l]: v } }))} />
            <LangTabs label={t('adm.precare_label')} values={f.pre} rows={3} max={800} canTranslate={!!boot.can_translate} toast={toast} onChange={(l, v) => setF((p) => ({ ...p, pre: { ...p.pre, [l]: v } }))} />
          </Section>
        )}
        {existing && !isAddon && <PreviewBox boot={boot} toast={toast} serviceId={existing.id} />}
        {existing && <Section><Cell title={t('adm.coll_delete')} destructive onClick={() => void removeRow(existing)} /></Section>}
      </EditPage>
    );
  }
  return (
    <>
      <CollectionPage title={t('adm.tab_services')} intro={t('adm.svc_intro')} addLabel={t('adm.new_service')} onAdd={() => create(false)} count={group(false).length}
        empty={{ icon: 'scissors', text: t('adm.svc_empty') }}
        extra={<>
          {boot.can_manage && <Section><Cell icon="shield" title={t('adm.al_title')} chevron onClick={() => setAllergens(true)} /></Section>}
          {onVouchers && <Section><Cell icon="gift" title={t('adm.tab_vouchers')} chevron onClick={onVouchers} /></Section>}
        </>}>
        {group(false).map(card)}
      </CollectionPage>
      <div class="page" style={{ paddingTop: 0 }}>
        <Section title={t('adm.addons')} footer={t('adm.addon_note')}>
          {group(true).map((s, i, all) => <div>{card(s, i, all)}</div>)}
          <Cell icon="plus" title={t('adm.new_addon')} chevron onClick={() => create(true)} />
        </Section>
      </div>
      <AllergenList open={allergens} onClose={() => setAllergens(false)} toast={toast} />
    </>
  );
}
