// Partida a 100 puntos: reparte manos, lleva el marcador y rota la salida a la derecha.
import { dealHand, applyMove, nextSeatOf } from './hand.js';
import { mixSeed } from './rng.js';

export const TARGET = 100;
export const TARGETS = [100, 150, 200];

export function newMatch({ mode, level, seed, target = TARGET }) {
  if (!TARGETS.includes(target)) throw new Error(`Meta no válida: ${target}`);
  const hand = dealHand({ mode, seed: mixSeed(seed, 0), firstHand: true });
  return {
    mode, level, seed, target, handNo: 0, starter: hand.starter,
    scores: [0, 0], hand, status: 'playing', winnerTeam: null, zapato: false,
  };
}

export function playMove(match, move) {
  if (match.status !== 'playing') throw new Error('La partida ya terminó');
  const hand = applyMove(match.hand, move);
  if (hand.status !== 'done') return { ...match, hand };
  const { winnerTeam, points } = hand.result;
  const scores = match.scores.map((s, team) => (team === winnerTeam ? s + points : s));
  const done = scores.some((s) => s >= (match.target ?? TARGET));
  return {
    ...match, hand, scores,
    status: done ? 'done' : 'playing',
    winnerTeam: done ? (scores[0] >= scores[1] ? 0 : 1) : null,
    // Zapato: ganar la partida dejando al contrario en cero.
    zapato: done && Math.min(...scores) === 0,
  };
}

export function startNextHand(match) {
  if (match.status !== 'playing') throw new Error('La partida ya terminó');
  if (match.hand.status !== 'done') throw new Error('La mano no ha terminado');
  const handNo = match.handNo + 1;
  const starter = nextSeatOf(match.mode, match.starter);
  const hand = dealHand({ mode: match.mode, seed: mixSeed(match.seed, handNo), starter });
  return { ...match, handNo, starter, hand };
}
