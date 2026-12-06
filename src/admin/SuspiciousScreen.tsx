import { useEffect, useState } from 'preact/hooks';
import { api, newOpId } from '../api';
import { dayMonth } from '../format';
import { t } from '../i18n';
import { confirmNative, haptic } from '../tg';
import { Button, Cell, Section } from '../ui/components';
import { Shell } from './Shell';
import type { Ctx } from './useSettings';
import { ClientStanding } from './ClientStanding';

interface Group { key: string; kind: string; weight: number; at: number; bookings: number; clients: { id: number; name: string; status: string; bookings: number; exempt: boolean }[] }

/** The list of suspicious signal groups: reasons, linked accounts and their status, with a cluster action (preview, confirm, 10-minute undo). Owner and administrators only. */
export function SuspiciousScreen({ c }: { c: Ctx }) {
  const [groups, setGroups] = useState<Group[] | null>(null);
  const [pick, setPick] = useState<Record<string, number[]>>({});
  const [undo, setUndo] = useState<{ id: number } | null>(null);
  const [card, setCard] = useState<number | null>(null);
  const load = async () => {
    const r = await api<{ groups: Group[]; undo: { id: number } | null }>('admin/suspicious', {});
    if (!r.ok) return;
    setGroups(r.data.groups); setUndo(r.data.undo);
    setPick(Object.fromEntries(r.data.groups.map((g) => [g.key, g.clients.filter((x) => !x.exempt && x.status !== 'banned').map((x) => x.id)])));
  };
  useEffect(() => { void load(); }, []);
  async function ban(g: Group) {
    const ids = pick[g.key] ?? [];
    if (!ids.length) return;
    const p = await api<{ preview: { accounts: number; bookings: number; slots: number } }>('admin/protect/cluster', { ids }, newOpId());
    if (!p.ok) { c.toast(t('err.generic')); return; }
    if (!(await confirmNative(t('adm.ap_preview', p.data.preview)))) return;
    const r = await api<{ action: number }>('admin/protect/cluster', { ids, confirm: true, key: g.key }, newOpId());
    if (!r.ok) { haptic.error(); c.toast(t('err.generic')); return; }
    haptic.success(); c.toast(t('adm.ap_done')); await load();
  }
  async function undoLast() {
    if (!undo) return;
    const r = await api<{ restored: number; kept_cancelled: number }>('admin/protect/undo', { action: undo.id }, newOpId());
    if (!r.ok) { c.toast(t('adm.ap_too_late')); await load(); return; }
    c.toast(t('adm.ap_undone', { r: r.data.restored, k: r.data.kept_cancelled })); await load();
  }
  async function trust(g: Group) { for (const id of pick[g.key] ?? []) await api('admin/client/status', { id, action: 'trust' }, newOpId()); await api('admin/protect/resolve', { key: g.key }, newOpId()); await load(); }
  async function restrict(g: Group) { for (const id of pick[g.key] ?? []) await api('admin/client/status', { id, action: 'restrict', days: 30 }, newOpId()); c.toast(t('adm.ap_restricted')); await load(); }
  return (
    <Shell title={t('adm.ap_susp')} onBack={() => c.open(null)}>
      <div class="studio-desc">{t('adm.ap_susp_note')}</div>
      {undo && <Section><Cell icon="repeat" title={t('adm.ap_undo_last')} chevron onClick={() => void undoLast()} /></Section>}
      {groups && groups.length === 0 && <div class="note" data-testid="susp-empty">{t('adm.ap_none')}</div>}
      {(groups ?? []).map((g) => (
        <section class="section" data-testid="susp-group" data-kind={g.kind}>
          <div class="sec-title">{t(`adm.ap_k_${g.kind}`)} · {t(g.weight >= 3 ? 'adm.ap_strong' : g.weight === 2 ? 'adm.ap_medium' : 'adm.ap_weak')}</div>
          <div class="sec-body">
            {g.clients.map((x) => (
              <Cell title={x.name} subtitle={[t(`adm.ap_st_${x.status}`), t('adm.ap_n_book', { n: x.bookings }), x.exempt ? t('adm.ap_has_visits') : ''].filter(Boolean).join(' · ')}
                after={<input type="checkbox" aria-label={x.name} checked={(pick[g.key] ?? []).includes(x.id)} disabled={x.exempt || x.status === 'banned'} onClick={(e) => e.stopPropagation()}
                  onChange={(e) => { const on = (e.target as HTMLInputElement).checked; setPick({ ...pick, [g.key]: on ? [...(pick[g.key] ?? []), x.id] : (pick[g.key] ?? []).filter((i) => i !== x.id) }); }} />}
                chevron onClick={() => setCard(x.id)} />
            ))}
          </div>
          <div class="pay-btns">
            <button class="vch-apply" onClick={() => void restrict(g)}>{t('adm.ap_a_restrict')}</button>
            <button class="vch-apply" data-testid="susp-ban" onClick={() => void ban(g)}>{t('adm.ap_a_ban')}</button>
            <button class="vch-apply" onClick={() => void trust(g)}>{t('adm.ap_a_trust')}</button>
          </div>
          <div class="sec-foot">{dayMonth(new Date(g.at * 1000).toISOString().slice(0, 10))}</div>
        </section>
      ))}
      <ClientStanding id={card} onClose={() => { setCard(null); void load(); }} toast={c.toast} />
    </Shell>
  );
}
