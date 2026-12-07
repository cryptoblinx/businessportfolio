// Los tres niveles de la computadora. Todos reciben solo lo que ve su silla.
import { key, pips, isDouble, has, other } from '../rules/tiles.js';
import { legalMoves, applyMove, teamOf, endsOf } from '../rules/hand.js';
import { legalFromView } from './view.js';
import { voids, opened, sampleWorld } from './infer.js';

export const LEVELS = ['facil', 'medio', 'master'];
const EASY_HEAVY_CHANCE = 0.3;
const MASTER_SAMPLES = 24;

// Número que queda abierto en la punta donde se juega.
function leaves(move, ends) {
  if (!ends) return [move.tile.lo, move.tile.hi];
  return [other(move.tile, move.side === 'L' ? ends[0] : ends[1])];
}

const heaviest = (moves) => moves.reduce((best, m) => (pips(m.tile) > pips(best.tile) ? m : best));

function facil(moves, rng) {
  if (rng() < EASY_HEAVY_CHANCE) return heaviest(moves);
  return moves[Math.floor(rng() * moves.length)];
}

// Medio: suelta dobles y fichas pesadas, y procura quedarse con salida.
function medioScore(move, tiles, ends) {
  const rest = tiles.filter((t) => key(t) !== key(move.tile));
  const follow = leaves(move, ends).reduce((n, v) => n + rest.filter((t) => has(t, v)).length, 0);
  return pips(move.tile) + (isDouble(move.tile) ? 4 : 0) + 2 * follow;
}

function medio(moves, tiles, ends) {
  let best = moves[0];
  let bestScore = -Infinity;
  for (const move of moves) {
    const score = medioScore(move, tiles, ends);
    if (score > bestScore) { best = move; bestScore = score; }
  }
  return best;
}

// Termina una mano imaginaria jugando todos a nivel medio.
function playOut(hand) {
  let h = hand;
  while (h.status === 'playing') {
    const moves = legalMoves(h);
    h = applyMove(h, moves[0].type === 'play' ? medio(moves, h.hands[h.turn], endsOf(h.line)) : moves[0]);
  }
  return h.result;
}

// Principios del Tigre de Carayaca, como pequeños empujones sobre la simulación.
function tigrePrior(move, view, lacks, started) {
  const mine = view.myTiles;
  const myTeam = teamOf(view.mode, view.seat);
  let score = 0;
  if (!view.ends) {
    // Salida: mejor un doble acompañado, y entre iguales el mayor.
    const companions = mine.filter((t) => key(t) !== key(move.tile) && has(t, move.tile.lo)).length;
    if (isDouble(move.tile)) score += 3 + 2 * companions + 0.3 * move.tile.hi;
    return score;
  }
  for (const value of leaves(move, view.ends)) {
    const held = mine.filter((t) => has(t, value)).length;
    view.counts.forEach((_, seat) => {
      if (seat === view.seat) return;
      const friend = teamOf(view.mode, seat) === myTeam;
      // Repetir el juego del compañero; no repetir el del contrario salvo con mayoría.
      if (started[seat].includes(value)) score += friend ? 3 : (held >= 4 ? 0 : -3);
      // Dejar la pinta a la que pasó el contrario; no dejársela al compañero que pasó.
      if (lacks[seat].has(value)) score += friend ? -2 : 2;
    });
    // Fichas no puestas primero: soltar la pinta en la que no tenemos mayoría.
    if (held <= 2) score += 2;
  }
  return score;
}

function master(moves, view, rng, samples) {
  const lacks = voids(view);
  const started = opened(view);
  const myTeam = teamOf(view.mode, view.seat);
  // Con las dos puntas iguales, jugar a un lado u otro da lo mismo.
  const seen = new Set();
  const options = moves.filter((m) => {
    const id = `${key(m.tile)}:${view.ends ? leaves(m, view.ends)[0] : 'x'}:${view.ends && view.ends[0] === view.ends[1] ? '' : m.side}`;
    if (seen.has(id)) return false;
    seen.add(id);
    return true;
  });
  const totals = options.map(() => 0);
  for (let i = 0; i < samples; i++) {
    const world = sampleWorld(view, rng);
    options.forEach((move, index) => {
      const result = playOut(applyMove(world, move));
      if (result.winnerTeam === myTeam) totals[index] += result.points;
      else if (result.winnerTeam !== null) totals[index] -= result.points;
    });
  }
  let best = options[0];
  let bestScore = -Infinity;
  options.forEach((move, index) => {
    const score = totals[index] / samples + tigrePrior(move, view, lacks, started);
    if (score > bestScore) { best = move; bestScore = score; }
  });
  return best;
}

export function chooseMove(view, level, rng, { samples = MASTER_SAMPLES } = {}) {
  const moves = legalFromView(view);
  if (moves.length === 1 || moves[0].type !== 'play') return moves[0];
  if (level === 'master') return master(moves, view, rng, samples);
  if (level === 'medio') return medio(moves, view.myTiles, view.ends);
  return facil(moves, rng);
}
