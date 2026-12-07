// Chicos enteros de computadora contra computadora, para medir los niveles.
import { actorOf, teamOf } from '../rules/hand.js';
import { applySign } from '../rules/signs.js';
import { newMatch, playMove, startNextHand } from '../rules/match.js';
import { makeRng } from '../rules/rng.js';
import { viewFor } from './view.js';
import { chooseMove, chooseSign, chooseClaim } from './levels.js';

// Al empezar cada vuelta, los jugadores de computadora hacen su seña. Devuelve la mano con las señas nuevas.
// skip: asientos que no señalan solos (la persona). Los de nivel "azar" tampoco.
export function autoSigns(hand, levelOf, skip = []) {
  let next = hand;
  for (let seat = 0; seat < 4; seat++) {
    if (skip.includes(seat) || levelOf(seat) === 'azar') continue;
    const sign = chooseSign(viewFor(next, seat), levelOf(seat));
    if (sign) next = applySign(next, seat, sign);
  }
  return next;
}

// levels[0] juega por la pareja 0 y levels[1] por la pareja 1.
export function playMatch({ levels, seed, onMove }) {
  const rng = makeRng(seed ^ 0x9e3779b9);
  const levelOf = (seat) => levels[teamOf(seat)];
  let match = newMatch({ level: levels[0], seed });
  for (;;) {
    let round = 0;
    while (match.hand.status === 'playing') {
      if (match.hand.rounds.length !== round) {
        round = match.hand.rounds.length;
        match = { ...match, hand: autoSigns(match.hand, levelOf) };
      }
      const seat = actorOf(match.hand);
      const move = chooseMove(viewFor(match.hand, seat), levelOf(seat), rng);
      if (onMove) onMove(match.hand, move);
      match = playMove(match, move);
    }
    // Fin de la mano: cada pareja decide si reclama una flor.
    while (match.hand.status === 'review') {
      const seat = actorOf(match.hand);
      const move = chooseClaim(viewFor(match.hand, seat), levelOf(seat));
      if (onMove) onMove(match.hand, move);
      match = playMove(match, move);
    }
    if (match.status === 'done') return match;
    match = startNextHand(match);
  }
}

export function series({ levels, matches, firstSeed = 1 }) {
  const wins = [0, 0];
  for (let i = 0; i < matches; i++) wins[playMatch({ levels, seed: firstSeed + i }).winnerTeam] += 1;
  return wins;
}
