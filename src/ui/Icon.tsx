const P: Record<string, string> = {
  chevron: 'M9 6l6 6-6 6', back: 'M15 6l-6 6 6 6', check: 'M5 12.5l4.5 4.5L19 7.5', close: 'M6 6l12 12M18 6L6 18', plus: 'M12 5v14M5 12h14',
  calendar: 'M4 7h16v13H4zM8 3v4M16 3v4M4 11h16', user: 'M12 12a4 4 0 100-8 4 4 0 000 8zM4 20c1-4 4-6 8-6s7 2 8 6', clock: 'M12 21a9 9 0 100-18 9 9 0 000 18zM12 7v5l3 2',
  info: 'M12 21a9 9 0 100-18 9 9 0 000 18zM12 11v6M12 7.5v.5', list: 'M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01', settings: 'M12 15a3 3 0 100-6 3 3 0 000 6z',
  home: 'M4 11l8-7 8 7v9H4zM10 20v-6h4v6', scissors: 'M6 8a2.5 2.5 0 100-5 2.5 2.5 0 000 5zM6 21a2.5 2.5 0 100-5 2.5 2.5 0 000 5zM8 7l12 10M8 17L20 7', rules: 'M6 3h9l4 4v14H6zM9 12h7M9 16h7', heart: 'M12 20s-7-4.5-7-10a4 4 0 017-2.5A4 4 0 0119 10c0 5.500-7 10-7 10z',
  mail: 'M3 6h18v12H3zM3 7l9 7 9-7', gift: 'M4 10h16v10H4zM3 7h18v3H3zM12 7v13M12 7c-3 0-4-4-1-4 2 0 1 4 1 4zm0 0c3 0 4-4 1-4-2 0-1 4-1 4z', team: 'M9 11a3 3 0 100-6 3 3 0 000 6zM3 20c.5-3.500 3-5 6-5s5.500 1.500 6 5M17 10a2.500 2.500 0 100-5M17 15c2.500.300 4 1.800 4.500 5', help: 'M12 21a9 9 0 100-18 9 9 0 000 18zM9.500 9.500a2.500 2.500 0 114 2c-.800.600-1.500 1-1.500 2M12 17v.5', system: 'M5 7h14M5 12h14M5 17h14M9 5v4M15 10v4M8 15v4',
};
Object.assign(P, {
  phone: 'M6 3h4l1.5 5-2.5 1.5a11 11 0 005.5 5.5L16 12.500l5 1.500v4a2 2 0 01-2 2C10.700 20 4 13.300 4 5a2 2 0 012-2z', globe: 'M12 21a9 9 0 100-18 9 9 0 000 18zM3 12h18M12 3c-6 6-6 12 0 18M12 3c6 6 6 12 0 18',
  bell: 'M6 16v-5a6 6 0 0112 0v5l1.500 2h-15zM10 21h4', megaphone: 'M4 10v4h3l9 5V5l-9 5H4zM19 9a4 4 0 010 6M7 14l1.500 6', shield: 'M12 3l8 3v6c0 5-3.500 8-8 9-4.500-1-8-4-8-9V6zM8.500 12l2.500 2.500 4.500-5',
  trash: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5', database: 'M12 8c4.400 0 8-1.100 8-2.500S16.400 3 12 3 4 4.100 4 5.500 7.600 8 12 8zM4 5.500v13C4 19.900 7.600 21 12 21s8-1.100 8-2.500v-13M4 12c0 1.400 3.600 2.500 8 2.500s8-1.100 8-2.500',
  chat: 'M4 5h16v11H10l-5 4v-4H4zM8 9h8M8 12h5', star: 'M12 3.500l2.600 5.400 5.900.800-4.300 4.100 1.100 5.900L12 16.900 6.700 19.700l1.100-5.900L3.500 9.700l5.900-.800z', image: 'M4 5h16v14H4zM4 16l5-5 4 4 3-3 4 4M15 9h.010',
  camera: 'M7 3h10a4 4 0 014 4v10a4 4 0 01-4 4H7a4 4 0 01-4-4V7a4 4 0 014-4zM12 16a4 4 0 100-8 4 4 0 000 8zM17.200 6.800h.010', pin: 'M12 21s7-6.200 7-11.500a7 7 0 10-14 0C5 14.800 12 21 12 21zM12 12a2.500 2.500 0 100-5 2.500 2.500 0 000 5z',
  repeat: 'M4 12V9a3 3 0 013-3h12M16 3l3 3-3 3M20 12v3a3 3 0 01-3 3H5M8 21l-3-3 3-3',
});
export type IconName = keyof typeof P | 'phone' | 'globe' | 'bell' | 'megaphone' | 'shield' | 'trash' | 'database' | 'chat' | 'star' | 'image' | 'camera' | 'pin' | 'repeat';
export function Icon({ name, class: cls = '' }: { name: IconName; class?: string }) {
  return <svg class={`icon ${cls}`} viewBox="0 0 24 24" aria-hidden="true"><path d={P[name]} /></svg>;
}
