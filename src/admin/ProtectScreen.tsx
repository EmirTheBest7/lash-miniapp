import { useEffect, useState } from 'preact/hooks';
import { api, newOpId } from '../api';
import { t } from '../i18n';
import { haptic } from '../tg';
import { Button, Cell, Section, Switch } from '../ui/components';
import { Shell } from './Shell';
import type { Ctx } from './useSettings';

interface ProtectData { rules: Record<string, number>; ranges: Record<string, [number, number]>; defaults: Record<string, number>; mode: { on: boolean; manual: boolean; until: number | null }; open: number; listed: number }

const GROUPS: { title: string; keys: string[] }[] = [
  { title: 'adm.ap_g_new', keys: ['ap_new_open', 'ap_new_upcoming', 'ap_new_expire_h'] },
  { title: 'adm.ap_g_regular', keys: ['ap_regular_upcoming', 'ap_vel_hour', 'ap_vel_day'] },
  { title: 'adm.ap_g_ladder', keys: ['ap_warn_at', 'ap_deposit_at', 'ap_approval_at', 'ap_ban_at', 'ap_strike_months'] },
  { title: 'adm.ap_g_surge', keys: ['ap_surge_clients', 'ap_surge_minutes', 'ap_surge_slots'] },
];

/** Protection (owner and administrators): limits for new and regular clients, the strike ladder, and the studio-wide protection mode. Every number is checked in its range on the server. */
export function ProtectScreen({ c }: { c: Ctx }) {
  const [d, setD] = useState<ProtectData | null>(null);
  const [v, setV] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const take = (x: ProtectData) => { setD(x); setV(Object.fromEntries(Object.entries(x.rules).map(([k, n]) => [k, String(n)]))); };
  useEffect(() => { void api<ProtectData>('admin/protect', {}).then((r) => { if (r.ok) take(r.data); }); }, []);
  async function save(extra: Record<string, unknown> = {}) {
    if (!d || busy) return;
    const rules: Record<string, number> = {};
    for (const [k, s] of Object.entries(v)) {
      if (k === 'ap_mode_manual' || k === 'ap_ban_contact') continue;
      const n = Number(s); const [lo, hi] = d.ranges[k]!;
      if (!Number.isInteger(n) || n < lo || n > hi) { haptic.error(); c.toast(t('adm.ap_range', { lo, hi })); return; }
      rules[k] = n;
    }
    setBusy(true);
    const r = await api<ProtectData>('admin/protect/save', { rules, ...extra }, newOpId());
    setBusy(false);
    if (!r.ok) { haptic.error(); c.toast(t('err.generic')); return; }
    haptic.success(); take(r.data); void c.reloadBoot();
  }
  return (
    <Shell title={t('adm.ap_title')} onBack={() => c.open(null)}>
      <div class="studio-desc">{t('adm.ap_intro')}</div>
      {d && (
        <>
          <Section title={t('adm.ap_mode')} footer={t('adm.ap_mode_note')}>
            <Cell title={t('adm.ap_mode_on')} subtitle={d.mode.on && !d.mode.manual ? t('adm.ap_mode_auto') : undefined} after={<Switch label={t('adm.ap_mode_on')} checked={d.mode.on} onChange={(on) => void save({ mode: on })} />} />
          </Section>
          <Section><Cell icon="shield" title={t('adm.ap_list', { n: d.listed })} chevron onClick={() => c.open('suspicious')} /></Section>
          {GROUPS.map((g) => (
            <Section title={t(g.title)} footer={g.title === 'adm.ap_g_ladder' ? t('adm.ap_ladder_note') : undefined}>
              {g.keys.map((k) => (
                <label class="field"><span>{t(`adm.${k}`)} ({d.ranges[k]![0]}–{d.ranges[k]![1]})</span><input type="number" inputMode="numeric" data-testid={k} value={v[k] ?? ''} onInput={(e) => setV({ ...v, [k]: (e.target as HTMLInputElement).value })} /></label>
              ))}
            </Section>
          ))}
          <Button disabled={busy} onClick={() => void save()}>{t('adm.loc_save')}</Button>
        </>
      )}
    </Shell>
  );
}
