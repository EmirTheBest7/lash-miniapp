import { getLocation } from './api';
import type { Bootstrap, Category } from './types';

/** The catalog as the chosen location offers it (a service switched off there is not listed). */
export function categoriesHere(boot: Bootstrap): Category[] {
  const off = boot.locations?.find((l) => l.id === getLocation())?.off ?? [];
  return off.length ? boot.categories.map((c) => ({ ...c, services: c.services.filter((s) => !off.includes(s.id)) })).filter((c) => c.services.length > 0) : boot.categories;
}
