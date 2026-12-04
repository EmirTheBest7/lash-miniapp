import { useEffect, useState } from 'preact/hooks';
import { api, newOpId } from '../api';
import { dayLong } from '../format';
import { LANGS, setLang, t } from '../i18n';
import type { Ctx } from '../nav';
import { confirmNative, haptic, requestPhone, telegramUser, webApp } from '../tg';
import type { LangCode, MyData } from '../types';
import { MemberCard } from '../ui/Card';
import { Button, Cell, Empty, Section, Segmented, Sheet, Switch } from '../ui/components';

const LANG_NAME: Record<LangCode, string> = { cs: 'Čeština', en: 'English', ru: 'Русский', uk: 'Українська' };

/** The profile tab: who the studio sees (from the client's Telegram account), their settings and their data. */
export function Profile({ ctx }: { ctx: Ctx }) {
  const { boot } = ctx;
  const [mk, setMk] = useState(boot.marketing);
  const [sheet, setSheet] = useState<'lang' | 'notif' | 'privacy' | 'data' | null>(null);
  const [data, setData] = useState<MyData | null>(null);
  const [erased, setErased] = useState(false);
  const tg = telegramUser();
  const name = boot.me.name || tg?.first_name || '';
  const loadData = async () => { const r = await api<MyData>('mydata', {}); if (r.ok) setData(r.data); };
  useEffect(() => { void loadData(); }, []);
  const close = () => setSheet(null);

  async function toggleMarketing(on: boolean) {
    setMk(on);
    const r = await api('marketing', { on }, newOpId());
    if (!r.ok) setMk(!on);
  }
  async function changeLang(l: LangCode) {
    close();
    const r = await api('language', { lang: l }, newOpId());
    if (r.ok) { setLang(l); await ctx.reload(); }
  }
  /** Telegram asks the client to share the number WITH THE BOT; it arrives there a moment later. */
  async function sharePhone() {
    if (!(await requestPhone())) return;
    for (let i = 0; i < 5; i++) {
      await new Promise((r) => setTimeout(r, 1200));
      const r = await api<MyData>('mydata', {});
      if (r.ok && r.data.phone && r.data.phone !== data?.phone) { setData(r.data); haptic.success(); ctx.toast(t('profile.phone_saved')); return; }
    }
    await loadData();
  }
  async function forgetChat() {
    if (!(await confirmNative(t('profile.forget_confirm')))) return;
    const r = await api('chat/forget', {}, newOpId());
    ctx.toast(t(r.ok ? 'profile.forgotten' : 'err.generic'));
    if (r.ok) await loadData();
  }

  /** The client's own "delete my data": one button, one native confirmation. Afterwards the app makes NO further call (any call would start a new record). */
  async function erase() {
    if (!(await confirmNative(t('profile.erase_confirm')))) return;
    const r = await api<{ outcome: 'ok' | 'too_late' }>('mydata/erase', { confirm: true }, newOpId());
    if (!r.ok) { ctx.toast(t('err.generic')); return; }
    if (r.data.outcome === 'too_late') { haptic.error(); ctx.toast(t('profile.erase_late')); return; }
    haptic.success(); setErased(true);
  }

  if (erased) {
    return <div class="page erased"><Empty title={t('profile.erased')} text={t('profile.erased_text')} icon="check" action={<Button onClick={() => webApp()?.close()}>{t('btn.close')}</Button>} /></div>;
  }
  return (
    <div class="page">
      <div class="prof-head">
        {tg?.photo_url ? <img class="prof-ava" src={tg.photo_url} alt="" referrerpolicy="no-referrer" /> : <span class="prof-ava prof-ini" aria-hidden="true">{(name[0] ?? '?').toUpperCase()}</span>}
        <h1 class="large" style={{ margin: '8px 0 0' }}>{name}</h1>
        {boot.me.username && <div class="prof-user">@{boot.me.username}</div>}
        <div class="prof-user" style={{ fontSize: '13px' }}>{t('profile.from_tg')}</div>
      </div>
      <MemberCard ctx={ctx} />
      <Section title={t('profile.you')}>
        <Cell icon="phone" title={t('profile.phone')} subtitle={data?.phone ?? (boot.me.phone_set ? t('profile.phone_set') : t('profile.phone_missing'))} after={t(boot.me.phone_set || data?.phone ? 'profile.phone_change' : 'profile.phone_add')} chevron onClick={() => void sharePhone()} />
        <Cell icon="globe" title={t('home.language')} after={LANG_NAME[boot.me.lang]} chevron onClick={() => setSheet('lang')} />
      </Section>
      <Section title={t('profile.settings')}>
        {(boot.intake_ask || boot.intake_done) && <Cell icon="info" title={t('health.title')} subtitle={t(boot.intake_done ? 'health.answered' : 'health.not_answered')} chevron onClick={() => ctx.push({ k: 'health' })} />}
        <Cell icon="megaphone" title={t('home.offers')} subtitle={t('home.offers_note')} after={<Switch label={t('home.offers')} checked={mk} onChange={(on) => void toggleMarketing(on)} />} />
        <Cell icon="bell" title={t('profile.notif')} chevron onClick={() => setSheet('notif')} />
      </Section>
      <Section title={t('profile.data_title')}>
        <Cell icon="shield" title={t('profile.privacy')} chevron onClick={() => setSheet('privacy')} />
        <Cell icon="database" title={t('profile.mydata')} chevron onClick={() => { void loadData(); setSheet('data'); }} />
        <Cell icon="chat" title={t('profile.forget')} destructive onClick={() => void forgetChat()} />
      </Section>
      <Sheet open={sheet === 'lang'} onClose={close} title={t('home.language')}>
        <Segmented options={LANGS.map((l) => ({ value: l, label: l.toUpperCase() }))} value={boot.me.lang} onChange={(l) => void changeLang(l)} />
      </Sheet>
      <Sheet open={sheet === 'notif'} onClose={close} title={t('profile.notif')}>
        <div class="note pre">{t('profile.notif_text')}</div>
      </Sheet>
      <Sheet open={sheet === 'privacy'} onClose={close} title={boot.privacy.title}>
        <div class="note pre">{boot.privacy.text}</div>
      </Sheet>
      <Sheet open={sheet === 'data'} onClose={close} title={t('profile.mydata')}>
        {data && (
          <Section>
            <Cell icon="user" title={data.name} subtitle={data.username ? `@${data.username}` : undefined} />
            <Cell icon="phone" title={t('profile.phone')} after={data.phone ?? '–'} />
            <Cell icon="clock" title={t('profile.since')} after={dayLong(data.since)} />
            <Cell icon="calendar" title={t('profile.n_appts')} after={String(data.appointments)} />
            <Cell icon="chat" title={t('profile.n_chat')} after={String(data.chat_messages)} />
          </Section>
        )}
        <Section>
          <Cell icon="trash" title={t('profile.erase')} destructive onClick={() => void erase()} />
        </Section>
      </Sheet>
    </div>
  );
}
