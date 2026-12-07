// Partidas enteras de computadora contra computadora, para medir los niveles.
import { teamOf } from '../rules/hand.js';
import { newMatch, playMove, startNextHand } from '../rules/match.js';
import { makeRng } from '../rules/rng.js';
import { viewFor } from './view.js';
import { chooseMove } from './levels.js';

// levels[0] juega por la pareja 0 y levels[1] por la pareja 1.
export function playMatch({ mode, levels, seed, samples }) {
  const rng = makeRng(seed ^ 0x9e3779b9);
  let match = newMatch({ mode, level: levels[0], seed });
  for (;;) {
    while (match.hand.status === 'playing') {
      const seat = match.hand.turn;
      const view = viewFor(match.hand, seat, match.scores);
      match = playMove(match, chooseMove(view, levels[teamOf(mode, seat)], rng, { samples }));
    }
    if (match.status === 'done') return match;
    match = startNextHand(match);
  }
}

export function series({ mode, levels, matches, samples, firstSeed = 1 }) {
  const wins = [0, 0];
  for (let i = 0; i < matches; i++) {
    wins[playMatch({ mode, levels, seed: firstSeed + i, samples }).winnerTeam] += 1;
  }
  return wins;
}
