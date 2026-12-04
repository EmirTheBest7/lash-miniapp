import { useEffect, useState } from 'preact/hooks';
import { Icon } from './Icon';

/** A person's picture from the studio's own web address, never copied by us. No referrer is sent; without one, or if it does not load, a plain profile icon. */
export function PersonPhoto({ url, name, size = 40 }: { url?: string; name: string; size?: number }) {
  const [bad, setBad] = useState(false);
  useEffect(() => setBad(false), [url]);
  const px = `${size}px`;
  if (!url || bad || !/^(https:|data:image\/)/i.test(url)) return <span class="photo none" style={{ width: px, height: px }} data-testid="photo-none" aria-label={name}><Icon name="user" /></span>;
  return <img class="photo" src={url} alt="" referrerpolicy="no-referrer" loading="lazy" style={{ width: px, height: px }} onError={() => setBad(true)} />;
}
