// Deducciones a partir de lo que se ve en la mesa: qué pintas le faltan a cada uno
// y qué repartos de las fichas ocultas son posibles. Es "localizar cartas", sin trampa.
import { allTiles, key, has, other } from '../rules/tiles.js';
import { shuffle } from '../rules/rng.js';

// Pintas que un jugador no lleva: las dos puntas cada vez que pasó.
// Al robar entra una ficha desconocida, así que lo que se sabía de ese jugador deja de valer.
export function voids(view) {
  const out = view.counts.map(() => new Set());
  for (const entry of view.log) {
    if (entry.type === 'draw') out[entry.seat].clear();
    if (entry.type === 'pass' && entry.ends) {
      out[entry.seat].add(entry.ends[0]);
      out[entry.seat].add(entry.ends[1]);
    }
  }
  return out;
}

// Pintas que cada jugador "inició": el número nuevo que dejó abierto al jugar.
export function opened(view) {
  const out = view.counts.map(() => []);
  let ends = null;
  for (const entry of view.log) {
    if (entry.type !== 'play') continue;
    const { tile, side, seat } = entry;
    if (!ends) {
      ends = [tile.lo, tile.hi];
      out[seat].push(tile.lo, tile.hi);
    } else if (side === 'L') {
      ends = [other(tile, ends[0]), ends[1]];
      out[seat].push(ends[0]);
    } else {
      ends = [ends[0], other(tile, ends[1])];
      out[seat].push(ends[1]);
    }
  }
  return out;
}

export function unseen(view) {
  const known = new Set([...view.line.map((p) => key(p.tile)), ...view.myTiles.map(key)]);
  return allTiles().filter((t) => !known.has(key(t)));
}

function tryDeal(view, pool, lacks) {
  const hands = view.counts.map(() => []);
  let rest = pool;
  // Primero los jugadores con más restricciones.
  const seats = view.counts.map((_, s) => s).filter((s) => s !== view.seat)
    .sort((a, b) => lacks[b].size - lacks[a].size);
  for (const seat of seats) {
    const take = [];
    const keep = [];
    for (const tile of rest) {
      const allowed = ![...lacks[seat]].some((n) => has(tile, n));
      if (allowed && take.length < view.counts[seat]) take.push(tile);
      else keep.push(tile);
    }
    if (take.length < view.counts[seat]) return null;
    hands[seat] = take;
    rest = keep;
  }
  if (rest.length !== view.stockCount) return null;
  hands[view.seat] = view.myTiles.slice();
  return { hands, stock: rest };
}

// Un reparto posible de lo que no se ve, coherente con la cuenta de fichas y los pases.
export function sampleWorld(view, rng) {
  const hidden = unseen(view);
  const lacks = voids(view);
  const none = view.counts.map(() => new Set());
  let deal = null;
  for (let attempt = 0; attempt < 30 && !deal; attempt++) deal = tryDeal(view, shuffle(hidden, rng), lacks);
  if (!deal) deal = tryDeal(view, shuffle(hidden, rng), none);
  return {
    mode: view.mode, hands: deal.hands, stock: deal.stock,
    line: view.line.slice(), origin: view.origin,
    turn: view.seat, starter: view.starter, mustOpen: view.mustOpen,
    log: view.log.slice(), status: 'playing', result: null,
  };
}
