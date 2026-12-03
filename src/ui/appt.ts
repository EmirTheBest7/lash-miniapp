import { api, newOpId } from '../api';
import { whenLong } from '../format';
import { t } from '../i18n';
import type { Ctx } from '../nav';
import { confirmNative, haptic } from '../tg';
import type { Appt } from '../types';

/** The three things a client does with an upcoming booking; shared by the home card and "My appointments". */
export function apptActions(ctx: Ctx) {
  return {
    move(a: Appt) { ctx.push({ k: 'pick', service: a.service_id, addons: [], move: a }); },
    async cancel(a: Appt) {
      if (!(await confirmNative(t('appts.cancel_confirm', { service: a.service, when: whenLong(a.date, a.time) })))) return;
      const r = await api<{ outcome: string; my: Appt[] }>('appointments/cancel', { id: a.id, revision: a.rev }, newOpId());
      if (!r.ok) {
        if (r.error.code === 'stale_revision') { ctx.toast(t('err.stale')); await ctx.reload(); return; }
        ctx.toast(t('err.network')); return;
      }
      ctx.setMy(r.data.my);
      haptic.success();
      ctx.toast(r.data.outcome === 'ok' ? t('appts.cancelled') : t('appts.too_late'));
    },
    /** "How to get there": the server sends the address into the client's own chat, only when it has been released. */
    async directions(a: Appt) {
      const r = await api<{ sent: boolean; already?: boolean }>('appointments/address', { id: a.id }, newOpId());
      ctx.toast(t(!r.ok ? 'err.generic' : r.data.already ? 'adr.already' : r.data.sent ? 'adr.sent' : 'adr.later'));
    },
  };
}
