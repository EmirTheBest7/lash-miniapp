import type { Logo } from '../logo';

/** The studio logo; when it has a drawing of its own for dark mode, CSS shows the one that matches Telegram's theme. */
export function LogoImg({ logo }: { logo: Logo }) {
  return (
    <div class={`home-logo${logo.dark ? ' two' : ''}`}>
      <img class="on-light" src={logo.src} alt="" />
      {logo.dark && <img class="on-dark" src={logo.dark} alt="" />}
    </div>
  );
}
