// Fichas: {lo, hi} con lo <= hi. Datos planos, sin clases.

export const MAX_PIP = 6;
export const TOTAL_PIPS = 168;

export function allTiles() {
  const tiles = [];
  for (let lo = 0; lo <= MAX_PIP; lo++) {
    for (let hi = lo; hi <= MAX_PIP; hi++) tiles.push({ lo, hi });
  }
  return tiles;
}

export const key = (t) => `${t.lo}-${t.hi}`;
export const pips = (t) => t.lo + t.hi;
export const isDouble = (t) => t.lo === t.hi;
export const has = (t, n) => t.lo === n || t.hi === n;
export const other = (t, n) => (t.lo === n ? t.hi : t.lo);
export const sumPips = (tiles) => tiles.reduce((s, t) => s + pips(t), 0);
