import { useEffect, useState } from 'preact/hooks';
import { api } from './api';

const KEY = 'lash.logo';
export interface Logo { src: string; dark: string | null }
interface Cached extends Logo { rev: number }

const read = (): Cached | null => { try { return JSON.parse(localStorage.getItem(KEY) ?? 'null') as Cached | null; } catch { return null; } };
const write = (c: Cached | null): void => { try { if (c) localStorage.setItem(KEY, JSON.stringify(c)); else localStorage.removeItem(KEY); } catch { /* blocked storage: fetched again next time */ } };

/** The studio logo as a data URI. The bootstrap carries only `logo_rev`; the picture is fetched once per revision and kept on the phone. */
export function useLogo(rev: number | undefined): Logo | null {
  const [logo, setLogo] = useState<Logo | null>(() => { const c = read(); return rev && c && c.rev === rev ? c : null; });
  useEffect(() => {
    if (!rev) { setLogo(null); write(null); return; }
    const c = read();
    if (c && c.rev === rev) { setLogo(c); return; }
    let live = true;
    void api<{ logo_rev: number; src: string | null; src_dark?: string | null }>('logo', {}).then((r) => {
      if (!live || !r.ok || !r.data.src) return;
      const next = { rev: r.data.logo_rev, src: r.data.src, dark: r.data.src_dark ?? null };
      write(next); setLogo(next);
    });
    return () => { live = false; };
  }, [rev]);
  return logo;
}

/** A typed SVG as something an <img> can show (scripts never run there); resolves false when it does not draw. */
export const svgUri = (svg: string): string => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(/^\s*<svg[^>]*\sxmlns=/.test(svg) ? svg : svg.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"'))}`;
export const draws = (svg: string): Promise<boolean> => new Promise((ok) => { const i = new Image(); i.onload = () => ok(true); i.onerror = () => ok(false); i.src = svgUri(svg); });

/** Shrinks a picked image to a small WebP / PNG (at most `maxBytes`) in the browser; it also drops any EXIF. Resolves the base64 body, or null when it cannot be made small enough. */
export async function shrinkImage(file: File, maxBytes = 36000): Promise<string | null> {
  const bmp = await createImageBitmap(file).catch(() => null);
  if (!bmp) return null;
  for (const side of [192, 160, 128, 96]) {
    const k = Math.min(1, side / Math.max(bmp.width, bmp.height));
    const cv = document.createElement('canvas');
    cv.width = Math.max(1, Math.round(bmp.width * k)); cv.height = Math.max(1, Math.round(bmp.height * k));
    cv.getContext('2d')?.drawImage(bmp, 0, 0, cv.width, cv.height);
    for (const q of [0.9, 0.75, 0.6]) {
      const blob = await new Promise<Blob | null>((ok) => cv.toBlob(ok, 'image/webp', q));
      if (blob && blob.size <= maxBytes && /^image\/(webp|png)$/.test(blob.type)) return await blobToBase64(blob);
    }
  }
  return null;
}

function blobToBase64(b: Blob): Promise<string> {
  return new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1] ?? ''); r.onerror = () => no(r.error); r.readAsDataURL(b); });
}
