// La flor: qué es, cuánto vale, cómo se cobra al final de la mano y qué pasa cuando se reclama.
import { envidoValue, isPerico, isPerica, isPiece } from './cards.js';

export const FLOR_POINTS = 3;
const RESERVADA_VALUE = 1000; // invencible

const teamOf = (seat) => seat % 2;
const manoOrder = (hand, seat) => (seat - hand.mano + 4) % 4;

export function isReservada(cards, vira) {
  return cards.some((c) => isPerico(c, vira)) && cards.some((c) => isPerica(c, vira));
}

// Tres cartas del mismo palo, o una pieza con dos del mismo palo, o perico con perica (regla 64).
export function hasFlor(cards, vira) {
  if (cards.length !== 3) return false;
  if (isReservada(cards, vira)) return true;
  const plain = cards.filter((c) => !isPiece(c, vira));
  if (plain.length === 3) return plain.every((c) => c.s === plain[0].s);
  return plain.length === 2 && plain[0].s === plain[1].s;
}

// Flor blanca: 20 más las tres cartas. Con pieza: la suma de las tres, sin los 20 (págs. 20-21).
export function florValue(cards, vira) {
  if (!hasFlor(cards, vira)) return 0;
  if (isReservada(cards, vira)) return RESERVADA_VALUE;
  const sum = cards.reduce((total, c) => total + envidoValue(c, vira), 0);
  return cards.some((c) => isPiece(c, vira)) ? sum : 20 + sum;
}

export function newFlorState() {
  return {
    said: [false, false, false, false], // quién cantó flor (aunque sea mentira)
    ley: [false, false, false, false], // quién jugó "a ley"
    burnt: [false, false, false, false], // quién quemó su flor por no cantarla a tiempo
    talk: null, // { speaker, chicaBy }: flores en los dos bandos, toca decir si envida o es chica
    envite: null, // envite de flores, con la misma forma que el envido
    chica: false, // los dos se achicaron
  };
}

// Asientos que cantaron flor, con el valor real de sus cartas (0 si la flor es falsa).
function declared(hand) {
  return [0, 1, 2, 3].filter((seat) => hand.flor.said[seat])
    .map((seat) => ({ seat, value: florValue(hand.dealt[seat], hand.vira) }));
}

// La reservada no hace falta cantarla si ningún contrario cantó flor ni jugó a ley (regla 67).
function silentReservada(hand) {
  return [0, 1, 2, 3].filter((seat) => {
    if (hand.flor.said[seat] || !isReservada(hand.dealt[seat], hand.vira)) return false;
    const rivals = [0, 1, 2, 3].filter((s) => teamOf(s) !== teamOf(seat));
    return rivals.every((s) => !hand.flor.said[s] && !hand.flor.ley[s]);
  });
}

const byStrength = (hand) => (a, b) => b.value - a.value || manoOrder(hand, a.seat) - manoOrder(hand, b.seat);

// Puntos de flor de la mano. Solo cobra una pareja (p.21).
export function settleFlor(hand) {
  const flores = [...declared(hand), ...silentReservada(hand).map((seat) => ({ seat, value: RESERVADA_VALUE, silent: true }))];
  if (!flores.length) return null;
  const teams = [0, 1].map((t) => flores.filter((f) => teamOf(f.seat) === t));
  const envite = hand.flor.envite;
  const shown = flores.map((f) => ({ ...f }));
  if (!teams[0].length || !teams[1].length) {
    const team = teams[0].length ? 0 : 1;
    // "Con flor envido" que nadie quiso: cobra su flor y un punto de envite (regla 54).
    const refused = envite && envite.status === 'declined' && envite.by === team;
    return { team, points: FLOR_POINTS * teams[team].length, envite: refused ? envite.prev : 0, shown, reason: 'sola' };
  }
  if (envite && envite.status === 'declined') {
    // No querido: quien envidó cobra su flor y lo apostado antes (regla 54).
    return { team: envite.by, points: FLOR_POINTS * teams[envite.by].length, envite: envite.prev, shown, reason: 'noQuerida' };
  }
  const best = flores.slice().sort(byStrength(hand))[0];
  const team = teamOf(best.seat);
  const rivalTop = Math.max(...teams[1 - team].map((f) => f.value));
  // Con dos flores en la pareja, cada una cobra solo si le gana a la contraria (p.51-52).
  const winning = teams[team].filter((f) => f.value > rivalTop || f.seat === best.seat).length;
  const wanted = envite && envite.status === 'accepted';
  return {
    team, points: FLOR_POINTS * winning, envite: wanted ? envite.stake : 0, shown,
    reason: wanted ? 'querida' : 'mayor',
  };
}

// La reservada cobra además un punto de envido aunque nadie haya envidado (regla 66),
// salvo que su compañero también tenga flor (regla 69) o ya haya puntos de envite de flores.
export function reservadaEnvido(hand, flor) {
  if (!flor || flor.envite > 0) return null;
  const owner = flor.shown.find((f) => f.value === RESERVADA_VALUE && teamOf(f.seat) === flor.team);
  if (!owner) return null;
  const partner = (owner.seat + 2) % 4;
  if (hasFlor(hand.dealt[partner], hand.vira)) return null;
  // Respalda el envido que se haya jugado, con flor o sin flor (regla 65).
  const stake = hand.envido.status === 'accepted' || hand.envido.status === 'annulled' ? Math.max(1, hand.envido.stake) : 1;
  return { team: flor.team, points: stake, wanted: true, reservada: true };
}

// Aplica una reclamación de flor. Devuelve el resultado corregido y lo que se descubrió.
// Flor falsa: quien la cantó no cobra nada y el contrario cobra lo que aquel había ganado (p.20).
// Flor escondida: pierde la flor, no cobra envido ni truco, y el contrario cobra 1 de truco (regla 56, p.47-48).
export function applyClaim(hand, result, claim) {
  const { by, target } = claim;
  const team = teamOf(target);
  const real = hasFlor(hand.dealt[target], hand.vira);
  const said = hand.flor.said[target];
  const allowedSilent = silentReservada(hand).includes(target);
  const next = { ...result, claims: [...(result.claims || [])] };
  if (said && !real) {
    if (next.flor && next.flor.team === team) next.flor = null;
    if (next.envido && next.envido.team === team) next.envido = { ...next.envido, team: by, claimed: true };
    if (next.truco.team === team) next.truco = { ...next.truco, team: by, reason: 'florFalsa' };
    next.claims.push({ by, target, hit: true, kind: 'falsa' });
  } else if (real && !said && !allowedSilent) {
    if (next.envido && next.envido.team === team) next.envido = null;
    if (next.truco.team === team) next.truco = { team: by, points: 1, juego: false, reason: 'florEscondida' };
    next.claims.push({ by, target, hit: true, kind: 'escondida' });
  } else {
    next.claims.push({ by, target, hit: false, kind: null });
  }
  return next;
}
