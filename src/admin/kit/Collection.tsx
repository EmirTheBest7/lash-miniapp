import type { ComponentChildren } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { t } from '../../i18n';
import { confirmNative, hasNativeBack, haptic } from '../../tg';
import { useBack } from '../../hooks';
import { Button, Cell, Section, Sheet } from '../../ui/components';
import { Icon, type IconName } from '../../ui/Icon';

/**
 * The one pattern for every admin list (locations, services, team, ...): a title and one line of explanation, a big "+ Add" button on top (and a bar at the bottom
 * once the top one has scrolled away), cards with the key facts, a ⋯ menu per card, an empty state with the same button.
 */
export function CollectionPage({ title, intro, addLabel, onAdd, empty, count, children, extra, onBack }: {
  onBack?: () => void; title: string; intro: string; addLabel: string; onAdd: () => void; empty: { icon: IconName; text: string }; count: number; children: ComponentChildren; extra?: ComponentChildren;
}) {
  const top = useRef<HTMLDivElement>(null);
  const [away, setAway] = useState(false);
  useEffect(() => {
    const on = () => { const r = top.current?.getBoundingClientRect(); setAway(!!r && r.bottom < 0); };
    on(); window.addEventListener('scroll', on, { passive: true });
    return () => window.removeEventListener('scroll', on);
  }, []);
  return (
    <div class="page" data-testid="collection">
      {onBack && !hasNativeBack() && <div class="back-row"><button onClick={onBack} aria-label={t('adm.s_back')}><Icon name="back" />{t('adm.tab_settings')}</button></div>}
      {onBack && <BackBinder on={onBack} />}
      <h1 class="large">{title}</h1>
      <p class="studio-desc">{intro}</p>
      <div ref={top} class="coll-add"><Button onClick={onAdd}>＋ {addLabel}</Button></div>
      {extra}
      {count === 0 ? (
        <div class="soft-empty" data-testid="coll-empty"><Icon name={empty.icon} /><p>{empty.text}</p><Button onClick={onAdd}>＋ {addLabel}</Button></div>
      ) : <div class="coll-list">{children}</div>}
      {away && count > 0 && <div class="coll-sticky" data-testid="coll-sticky"><Button onClick={onAdd}>＋ {addLabel}</Button></div>}
    </div>
  );
}

/** Binds Telegram's back arrow for as long as it is on screen. */
function BackBinder({ on }: { on: () => void }) {
  useBack(on);
  return null;
}

export interface MenuItem { label: string; onClick: () => void; danger?: boolean }

/** A card with the key facts at a glance and a ⋯ menu. Tapping the card opens the edit page. */
export function ItemCard({ title, lines, chips, onOpen, menu, lead, testid }: {
  title: string; lines: string[]; chips?: { label: string; tone?: 'ok' | 'off' }[]; onOpen: () => void; menu: MenuItem[]; lead?: ComponentChildren; testid?: string;
}) {
  const [open, setOpen] = useState(false);
  return (
    <div class="coll-card" data-testid={testid ?? 'coll-card'}>
      <button class="coll-main" onClick={onOpen}>
        {lead && <span class="coll-lead">{lead}</span>}
        <span class="coll-text">
          <span class="coll-title">{title}</span>
          {lines.filter(Boolean).map((l) => <span class="coll-line">{l}</span>)}
          {chips && chips.length > 0 && <span class="coll-chips">{chips.map((c) => <span class={`op-chip ${c.tone === 'ok' ? '' : 'pending'}`}>{c.label}</span>)}</span>}
        </span>
      </button>
      <button class="coll-more" aria-label={t('adm.coll_menu')} data-testid="coll-menu" onClick={() => { haptic.select(); setOpen(true); }}><Icon name="more" /></button>
      <Sheet open={open} onClose={() => setOpen(false)} title={title}>
        <Section>{menu.map((m) => <Cell title={m.label} destructive={m.danger} onClick={() => { setOpen(false); m.onClick(); }} />)}</Section>
      </Sheet>
    </div>
  );
}

/** Edit page: one scrollable form, a live preview of what clients see, a sticky Save, a draft kept in this browser, and a warning before leaving with unsaved changes. */
export function EditPage({ title, onBack, onSave, saving, dirty, preview, previewTitle, draftKey, children }: {
  title: string; onBack: () => void; onSave: () => void; saving?: boolean; dirty: boolean; preview?: ComponentChildren; previewTitle?: string; draftKey?: string; children: ComponentChildren;
}) {
  const leave = async () => { if (!dirty || await confirmNative(t('adm.coll_discard'))) { if (draftKey) clearDraft(draftKey); onBack(); } };
  useBack(() => void leave());
  return (
    <div class="page edit-page" data-testid="edit-page">
      <div class="back-row"><button onClick={() => void leave()} aria-label={t('adm.s_back')}><Icon name="back" />{t('adm.s_back')}</button></div>
      <h1 class="large">{title}</h1>
      {children}
      {preview && <Section title={previewTitle ?? t('adm.coll_preview')} footer={t('adm.coll_preview_note')}><div class="coll-preview" data-testid="preview">{preview}</div></Section>}
      <div class="coll-sticky save"><Button disabled={saving || !dirty} onClick={onSave}>{saving ? '…' : t('adm.save')}</Button></div>
    </div>
  );
}

// ---- drafts: kept in this browser only (never sent anywhere) --------------------------------------------------------
export function loadDraft<T>(key: string): T | null {
  try { const s = localStorage.getItem('draft.' + key); return s ? (JSON.parse(s) as T) : null; } catch { return null; }
}
export function saveDraft(key: string, v: unknown): void {
  try { localStorage.setItem('draft.' + key, JSON.stringify(v)); } catch { /* storage may be unavailable */ }
}
export function clearDraft(key: string): void {
  try { localStorage.removeItem('draft.' + key); } catch { /* ignore */ }
}
