import type { Copy, Locale } from './types';
import { en } from './en';
import { es } from './es';

export type { Copy, Locale, GameId, Department } from './types';

const COPY: Record<Locale, Copy> = { en, es };

export function getCopy(locale: Locale): Copy {
  return COPY[locale];
}
