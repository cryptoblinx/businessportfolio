// Partidas enteras de computadora contra computadora, para medir los niveles.
import { newMatch, applyMove, actorOf, sideOf } from '../rules/game.js';
import { makeRng } from '../rules/rng.js';
import { viewFor, chooseMove } from './levels.js';

// levels: un nivel por bando (de 4, por pareja; de 2 y de 3, por jugador).
export function playMatch({ players, levels, seed, onMove }) {
  const rng = makeRng(seed ^ 0x9e3779b9);
  let match = newMatch({ players, seed });
  let guard = 0;
  while (match.status !== 'over') {
    if (++guard > 20000) throw new Error('La partida no termina');
    const seat = match.phase === 'handEnd' ? 0 : actorOf(match);
    const move = chooseMove(viewFor(match, seat), levels[sideOf(players, seat)], rng);
    if (onMove) onMove(match, move, seat);
    match = applyMove(match, move);
  }
  return match;
}

export function series({ players, levels, matches, firstSeed = 1 }) {
  const wins = levels.map(() => 0);
  for (let i = 0; i < matches; i++) wins[playMatch({ players, levels, seed: firstSeed + i }).winner] += 1;
  return wins;
}
