import { useRef, useState } from 'preact/hooks';
import { api, newOpId } from '../api';
import { t } from '../i18n';
import { shrinkImage, useLogo } from '../logo';
import { haptic } from '../tg';
import { Button, Section } from '../ui/components';
import type { Ctx } from './useSettings';

/** Studio logo (owner): pick a picture, it is shrunk on the phone and shown to clients on their home screen. */
export function LogoBox({ c }: { c: Ctx }) {
  const rev = c.boot.config.logo_rev ?? 0;
  const src = useLogo(rev);
  const [busy, setBusy] = useState(false);
  const pick = useRef<HTMLInputElement>(null);

  async function onFile(e: Event) {
    const input = e.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file || busy) return;
    setBusy(true);
    const b64 = await shrinkImage(file);
    if (!b64) { haptic.error(); c.toast(t('adm.logo_bad')); setBusy(false); return; }
    const r = await api('admin/logo/save', { image_b64: b64 }, newOpId());
    setBusy(false);
    if (!r.ok) { haptic.error(); c.toast(t(r.error.code === 'forbidden' ? 'err.forbidden' : 'adm.logo_bad')); return; }
    haptic.success(); c.toast(t('adm.logo_saved')); await c.reloadBoot();
  }
  async function remove() {
    if (busy) return;
    setBusy(true);
    const r = await api('admin/logo/save', { remove: true }, newOpId());
    setBusy(false);
    if (r.ok) { c.toast(t('adm.logo_removed')); await c.reloadBoot(); }
  }
  return (
    <Section title={t('adm.logo_title')} footer={t('adm.logo_note')}>
      <div class="logo-preview" data-testid="logo-preview">
        <div class="studio-top">
          {src ? <div class="home-logo"><img src={src} alt="" /></div> : <div class="home-empty">{t('adm.logo_none')}</div>}
          <h1 class="large">{c.boot.config.studio_name}</h1>
        </div>
        <div class="cap">{t('adm.logo_preview')}</div>
      </div>
      <div class="logo-box">
        <div class="logo-actions">
          <Button secondary onClick={() => pick.current?.click()} disabled={busy}>{t(rev ? 'adm.logo_change' : 'adm.logo_upload')}</Button>
          {rev > 0 && <button class="link" onClick={() => void remove()} disabled={busy}>{t('adm.logo_remove')}</button>}
        </div>
        <input ref={pick} type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={(e) => void onFile(e)} />
      </div>
    </Section>
  );
}
