import { useState } from 'preact/hooks';
import { api, newOpId } from '../api';
import { useBack } from '../hooks';
import { LANGS, setLang, t } from '../i18n';
import type { Ctx } from '../nav';
import { telegramUser } from '../tg';
import type { LangCode } from '../types';
import { writeMaster } from '../ui/contact';
import { Cell, Section, Segmented, Sheet, Switch } from '../ui/components';

/** "My profile": who the studio sees (from the client's Telegram account) and the few settings that belong to them. */
export function Profile({ ctx }: { ctx: Ctx }) {
  const { boot } = ctx;
  const [mk, setMk] = useState(boot.marketing);
  const [privacy, setPrivacy] = useState(false);
  useBack(() => ctx.pop());
  const tg = telegramUser();
  const name = boot.me.name || tg?.first_name || '';
  const upcoming = boot.my.length;

  async function toggleMarketing(on: boolean) {
    setMk(on);
    const r = await api('marketing', { on }, newOpId());
    if (!r.ok) setMk(!on);
  }
  async function changeLang(l: LangCode) {
    const r = await api('language', { lang: l }, newOpId());
    if (r.ok) { setLang(l); await ctx.reload(); }
  }

  return (
    <div class="page">
      <div class="prof-head">
        {tg?.photo_url ? <img class="prof-ava" src={tg.photo_url} alt="" referrerpolicy="no-referrer" /> : <span class="prof-ava prof-ini" aria-hidden="true">{(name[0] ?? '?').toUpperCase()}</span>}
        <h1 class="large" style={{ margin: '8px 0 0' }}>{name}</h1>
        {boot.me.username && <div class="prof-user">@{boot.me.username}</div>}
        <div class="note" style={{ margin: '4px 16px 0' }}>{t('profile.from_tg')}</div>
      </div>
      <Section title={t('profile.you')}>
        <Cell icon="user" title={t('profile.phone')} after={t(boot.me.phone_set ? 'profile.phone_set' : 'profile.phone_missing')} />
        <Cell icon="list" title={t('home.my')} after={upcoming ? String(upcoming) : undefined} chevron onClick={() => ctx.push({ k: 'appts' })} />
        {boot.loyalty && <Cell icon="heart" title={t('loy.title')} subtitle={boot.loyalty.ready !== null ? t('loy.ready', { p: boot.loyalty.ready }) : boot.loyalty.pending ? t('loy.pending') : t('loy.progress', { n: boot.loyalty.progress, total: boot.loyalty.visits, p: boot.loyalty.percent })} after={`${boot.loyalty.progress}/${boot.loyalty.visits}`} />}
      </Section>
      <Section title={t('profile.settings')}>
        <Cell icon="settings" title={t('home.offers')} subtitle={t('home.offers_note')} after={<Switch label={t('home.offers')} checked={mk} onChange={(on) => void toggleMarketing(on)} />} />
      </Section>
      <Section title={t('home.language')}>
        <Segmented options={LANGS.map((l) => ({ value: l, label: l.toUpperCase() }))} value={boot.me.lang} onChange={(l) => void changeLang(l)} />
      </Section>
      <Section>
        <Cell icon="info" title={t('profile.privacy')} after={t(boot.me.privacy_accepted ? 'profile.privacy_ok' : 'profile.privacy_no')} chevron onClick={() => setPrivacy(true)} />
        <Cell icon="list" title={t('home.write_master')} chevron onClick={() => void writeMaster(ctx)} />
      </Section>
      <Sheet open={privacy} onClose={() => setPrivacy(false)} title={boot.privacy.title}>
        <div class="note" style={{ whiteSpace: 'pre-wrap' }}>{boot.privacy.text}</div>
      </Sheet>
    </div>
  );
}
