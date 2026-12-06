import { useEffect, useState } from 'preact/hooks';
import { api, newOpId } from '../api';
import { t } from '../i18n';
import { confirmNative, haptic } from '../tg';
import { Button, Cell, Section, Sheet, Skeleton } from '../ui/components';

interface Standing { id: number; name: string; status: 'normal' | 'restricted' | 'banned' | 'trusted'; note: string; until: string | null; strikes: number; no_show: number; late_cancel: number; exempt: boolean;
  flags: { kind: string; weight: number; open: boolean; date: string }[]; linked: { id: number; name: string }[]; history: { status: string; n: number }[] }

/** A client's standing for the owner and administrators: strikes, signals, linked accounts, history and the manual overrides. Never shown to masters or to the client. */
export function ClientStanding({ id, onClose, toast }: { id: number | null; onClose: () => void; toast: (s: string) => void }) {
  const [d, setD] = useState<Standing | null>(null);
  useEffect(() => { setD(null); if (id !== null) void api<Standing>('admin/client', { id }).then((r) => { if (r.ok) setD(r.data); }); }, [id]);
  async function act(action: string, extra: Record<string, unknown> = {}) {
    if (id === null) return;
    if (action === 'ban' && !(await confirmNative(t('adm.ap_q_ban')))) return;
    const r = await api<Standing>('admin/client/status', { id, action, ...extra }, newOpId());
    if (!r.ok) { haptic.error(); toast(t('err.generic')); return; }
    haptic.success(); setD(r.data); toast(t('adm.ap_saved'));
  }
  return (
    <Sheet open={id !== null} onClose={onClose} title={d?.name}>
      <div data-testid="client-standing">
        {!d && <Skeleton lines={4} />}
        {d && (
          <>
            <Section>
              <Cell title={t('adm.ap_status')} after={<b data-testid="cs-status">{t(`adm.ap_st_${d.status}`)}</b>} subtitle={d.until ? t('adm.ap_until', { d: d.until }) : undefined} />
              <Cell title={t('adm.ap_strikes')} after={String(d.strikes)} subtitle={t('adm.ap_strikes_note', { a: d.no_show, b: d.late_cancel })} />
              {d.exempt && <div class="note">{t('adm.ap_exempt')}</div>}
            </Section>
            {d.flags.length > 0 && <Section title={t('adm.ap_flags')}>{d.flags.map((f) => <Cell title={t(`adm.ap_k_${f.kind}`)} subtitle={`${f.date}${f.open ? '' : ' · ' + t('adm.ap_closed')}`} />)}</Section>}
            {d.linked.length > 0 && <Section title={t('adm.ap_linked')}>{d.linked.map((l) => <Cell title={l.name} />)}</Section>}
            {d.history.length > 0 && <Section title={t('adm.ap_history')}><div class="tl">{d.history.map((h) => <div><span>{t(`adm.ap_h_${h.status}`)}</span><span>{h.n}</span></div>)}</div></Section>}
            <Section title={t('adm.ap_override')}>
              <div class="pay-btns">
                <button class="vch-apply" onClick={() => void act('warn')}>{t('adm.ap_a_warn')}</button>
                <button class="vch-apply" onClick={() => void act('approval')}>{t('adm.ap_a_approval')}</button>
                <button class="vch-apply" onClick={() => void act('deposit')}>{t('adm.ap_a_deposit')}</button>
                <button class="vch-apply" onClick={() => void act('restrict', { days: 30 })}>{t('adm.ap_a_restrict30')}</button>
                {d.status === 'trusted' ? <button class="vch-apply" onClick={() => void act('untrust')}>{t('adm.ap_a_untrust')}</button> : <button class="vch-apply" onClick={() => void act('trust')}>{t('adm.ap_a_trust')}</button>}
                {(d.status === 'restricted') && <button class="vch-apply" onClick={() => void act('lift')}>{t('adm.ap_a_lift')}</button>}
                {d.status === 'banned' ? <button class="vch-apply" onClick={() => void act('unban')}>{t('adm.ap_a_unban')}</button> : <button class="vch-apply" data-testid="cs-ban" onClick={() => void act('ban')}>{t('adm.ap_a_ban1')}</button>}
              </div>
            </Section>
          </>
        )}
        <Button secondary onClick={onClose}>{t('short.done')}</Button>
      </div>
    </Sheet>
  );
}
