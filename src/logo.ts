import { useEffect, useState } from 'preact/hooks';
import { api } from './api';

const KEY = 'lash.logo';
interface Cached { rev: number; src: string }

const read = (): Cached | null => { try { return JSON.parse(localStorage.getItem(KEY) ?? 'null') as Cached | null; } catch { return null; } };
const write = (c: Cached | null): void => { try { if (c) localStorage.setItem(KEY, JSON.stringify(c)); else localStorage.removeItem(KEY); } catch { /* blocked storage: fetched again next time */ } };

/** The studio logo as a data URI. The bootstrap carries only `logo_rev`; the picture is fetched once per revision and kept on the phone. */
export function useLogo(rev: number | undefined): string | null {
  const [src, setSrc] = useState<string | null>(() => { const c = read(); return rev && c && c.rev === rev ? c.src : null; });
  useEffect(() => {
    if (!rev) { setSrc(null); write(null); return; }
    const c = read();
    if (c && c.rev === rev) { setSrc(c.src); return; }
    let live = true;
    void api<{ logo_rev: number; src: string | null }>('logo', {}).then((r) => {
      if (!live || !r.ok || !r.data.src) return;
      write({ rev: r.data.logo_rev, src: r.data.src }); setSrc(r.data.src);
    });
    return () => { live = false; };
  }, [rev]);
  return src;
}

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
