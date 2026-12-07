// Un chico a 24 piedras: reparte manos, cobra primero el envido y después el truco, y rota el pie.
import { dealHand, applyMove, nextSeat, TARGET } from './hand.js';
import { mixSeed } from './rng.js';

export { TARGET };

// speakers: en red, qué sillas son de personas. Contra la computadora no se pasa.
export function newMatch({ level, seed, pie, speakers = null }) {
  const firstPie = pie ?? (seed >>> 0) % 4;
  return {
    level, seed, speakers, handNo: 0, pie: firstPie, scores: [0, 0],
    hand: dealHand({ seed: mixSeed(seed, 0), pie: firstPie, scores: [0, 0], speakers }),
    status: 'playing', winnerTeam: null,
  };
}

// Reparte los puntos de una mano terminada. El envido se cobra antes que el truco:
// si con él se llega a 24, el truco ya no cuenta (reglas 20 y 40).
export function scoreHand(scores, result) {
  const next = scores.slice();
  const awarded = { flor: 0, envido: 0, truco: 0 };
  // La flor y el envite van antes que el truco.
  if (result.flor) {
    next[result.flor.team] += result.flor.points;
    awarded.flor = result.flor.points;
    if (next[result.flor.team] >= TARGET) return { scores: next, awarded };
  }
  if (result.envido) {
    next[result.envido.team] += result.envido.points;
    awarded.envido = result.envido.points;
    if (next[result.envido.team] >= TARGET) return { scores: next, awarded };
  }
  const { team, points, juego } = result.truco;
  awarded.truco = juego ? TARGET - next[team] : points;
  next[team] = juego ? TARGET : next[team] + points;
  return { scores: next, awarded };
}

export function playMove(match, move) {
  if (match.status !== 'playing') throw new Error('El chico ya terminó');
  const hand = applyMove(match.hand, move);
  if (hand.status !== 'done') return { ...match, hand };
  const { scores, awarded } = scoreHand(match.scores, hand.result);
  const winner = scores.findIndex((s) => s >= TARGET);
  return {
    ...match, hand, scores, awarded,
    status: winner >= 0 ? 'done' : 'playing',
    winnerTeam: winner >= 0 ? winner : null,
  };
}

export function startNextHand(match) {
  if (match.status !== 'playing') throw new Error('El chico ya terminó');
  if (match.hand.status !== 'done') throw new Error('La mano no ha terminado');
  const handNo = match.handNo + 1;
  const pie = nextSeat(match.pie);
  return {
    ...match, handNo, pie,
    hand: dealHand({ seed: mixSeed(match.seed, handNo), pie, scores: match.scores, speakers: match.speakers || null }),
  };
}
