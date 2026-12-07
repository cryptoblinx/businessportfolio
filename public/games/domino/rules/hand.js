// Reglas de una mano de dominó venezolano. Todo es puro: cada función devuelve un estado nuevo.
import { allTiles, key, pips, isDouble, has, other, sumPips } from './tiles.js';
import { makeRng, shuffle } from './rng.js';

export const HAND_SIZE = 7;
export const seatCount = (mode) => (mode === 4 ? 4 : 2);
export const teamOf = (mode, seat) => (mode === 4 ? seat % 2 : seat);
export const nextSeatOf = (mode, seat) => (seat + 1) % seatCount(mode);
export const nextSeat = (hand, seat) => nextSeatOf(hand.mode, seat);

function findOpener(hands) {
  let best = null;
  const better = (rank, cand) => !best || rank > best.rank || (rank === best.rank && cand.hi > best.tile.hi);
  hands.forEach((tiles, seat) => {
    for (const tile of tiles) {
      // Los dobles van siempre por delante de cualquier ficha mixta.
      const rank = isDouble(tile) ? 100 + tile.hi : pips(tile);
      if (better(rank, tile)) best = { seat, tile, rank };
    }
  });
  return best;
}

export function dealHand({ mode, seed, starter = 0, firstHand = false }) {
  const n = seatCount(mode);
  const tiles = shuffle(allTiles(), makeRng(seed));
  const hands = [];
  for (let s = 0; s < n; s++) hands.push(tiles.slice(s * HAND_SIZE, (s + 1) * HAND_SIZE));
  const stock = tiles.slice(n * HAND_SIZE);
  let mustOpen = null;
  let first = starter;
  if (firstHand) {
    const opener = findOpener(hands);
    first = opener.seat;
    mustOpen = key(opener.tile);
  }
  return {
    mode, hands, stock, line: [], origin: 0,
    turn: first, starter: first, mustOpen,
    log: [], status: 'playing', result: null,
  };
}

export function endsOf(line) {
  if (!line.length) return null;
  return [line[0].a, line[line.length - 1].b];
}

// Jugadas válidas para un jugador, a partir solo de lo que él ve.
export function legalMovesFor({ tiles, line, mustOpen, mode, stockCount }) {
  if (!line.length) {
    const open = mustOpen ? tiles.filter((t) => key(t) === mustOpen) : tiles;
    return open.map((tile) => ({ type: 'play', tile, side: 'R' }));
  }
  const [left, right] = endsOf(line);
  const moves = [];
  for (const tile of tiles) {
    if (has(tile, left)) moves.push({ type: 'play', tile, side: 'L' });
    if (has(tile, right)) moves.push({ type: 'play', tile, side: 'R' });
  }
  if (moves.length) return moves;
  if (mode === 2 && stockCount > 0) return [{ type: 'draw' }];
  return [{ type: 'pass' }];
}

export function legalMoves(hand) {
  if (hand.status !== 'playing') return [];
  return legalMovesFor({
    tiles: hand.hands[hand.turn], line: hand.line, mustOpen: hand.mustOpen,
    mode: hand.mode, stockCount: hand.stock.length,
  });
}

const sameMove = (a, b) => a.type === b.type
  && (a.type !== 'play' || (key(a.tile) === key(b.tile) && a.side === b.side));

function isBlocked(hand) {
  if (hand.mode === 2 && hand.stock.length > 0) return false;
  const [left, right] = endsOf(hand.line);
  return hand.hands.every((tiles) => tiles.every((t) => !has(t, left) && !has(t, right)));
}

function finish(hand, reason, seat) {
  const pipsBySeat = hand.hands.map(sumPips);
  const teamPips = [0, 0];
  pipsBySeat.forEach((p, s) => { teamPips[teamOf(hand.mode, s)] += p; });
  let winnerTeam;
  if (reason === 'domino') winnerTeam = teamOf(hand.mode, seat);
  else if (teamPips[0] === teamPips[1]) winnerTeam = null;
  else winnerTeam = teamPips[0] < teamPips[1] ? 0 : 1;
  const points = winnerTeam === null ? 0 : teamPips[1 - winnerTeam];
  return { ...hand, status: 'done', result: { reason, winnerTeam, points, pipsBySeat, teamPips, closer: seat } };
}

export function applyMove(hand, move) {
  const legal = legalMoves(hand);
  if (!legal.some((m) => sameMove(m, move))) {
    throw new Error(`Jugada no válida: ${JSON.stringify(move)}`);
  }
  const seat = hand.turn;
  const ends = endsOf(hand.line);

  if (move.type === 'pass') {
    return { ...hand, turn: nextSeat(hand, seat), log: [...hand.log, { seat, type: 'pass', ends }] };
  }

  if (move.type === 'draw') {
    const [drawn, ...stock] = hand.stock;
    const hands = hand.hands.map((tiles, s) => (s === seat ? [...tiles, drawn] : tiles));
    // La ficha robada no se anota en el historial: es secreta.
    const next = { ...hand, hands, stock, log: [...hand.log, { seat, type: 'draw', ends }] };
    return isBlocked(next) ? finish(next, 'tranca', seat) : next;
  }

  const tile = move.tile;
  const hands = hand.hands.map((tiles, s) => (s === seat ? tiles.filter((t) => key(t) !== key(tile)) : tiles));
  let line;
  let origin = hand.origin;
  if (!hand.line.length) {
    line = [{ tile, a: tile.lo, b: tile.hi }];
    origin = 0;
  } else if (move.side === 'L') {
    line = [{ tile, a: other(tile, ends[0]), b: ends[0] }, ...hand.line];
    origin += 1;
  } else {
    line = [...hand.line, { tile, a: ends[1], b: other(tile, ends[1]) }];
  }
  const next = {
    ...hand, hands, line, origin, mustOpen: null,
    turn: nextSeat(hand, seat),
    log: [...hand.log, { seat, type: 'play', tile, side: move.side }],
  };
  if (!hands[seat].length) return finish(next, 'domino', seat);
  return isBlocked(next) ? finish(next, 'tranca', seat) : next;
}
