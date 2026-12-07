// La caída venezolana, de 2, 3 o 4 jugadores. Todo es puro: cada jugada devuelve una partida nueva.
// Una "mano" es un mazo entero: la mesa inicial y los repartos de tres cartas hasta acabarlo.
import { deck, id, rank, ORDER, cardPoints, bestCanto, cantoStrength } from './cantos.js';
import { makeRng, shuffle, mixSeed } from './rng.js';

export const TARGET = 24;
export const CLEAN_TABLE = 4; // mesa limpia
export const HAND_SIZE = 3;
// De 2 y en parejas se anota cada carta que pase de 20; de 3, de 13 (14 el que reparte).
const CARD_PAR = 20;
const CARD_PAR_3 = 13;

// De 4 se juega en parejas, con el compañero enfrente; de 2 y de 3, cada uno por su cuenta.
export const sideOf = (players, seat) => (players === 4 ? seat % 2 : seat);
export const sideCount = (players) => (players === 4 ? 2 : players);
export const nextSeat = (players, seat) => (seat + 1) % players;

const note = (match, event) => ({ ...match, events: [...match.events, { ...event, at: match.events.length }] });

// Suma puntos a un bando y, si llega a la meta, termina la partida en ese instante.
function award(match, seat, points, event) {
  if (match.status === 'over' || points <= 0) return match;
  const side = sideOf(match.players, seat);
  const scores = match.scores.map((s, i) => (i === side ? s + points : s));
  return note({ ...match, scores }, { ...event, seat, side, points });
}

// Si varios cruzan la meta con la misma jugada, gana quien tenga más puntos; a igualdad, el más cercano al mano.
function checkOver(match) {
  if (match.status === 'over') return match;
  const top = Math.max(...match.scores);
  if (top < match.target) return match;
  const order = match.scores.map((_, side) => side).filter((side) => match.scores[side] === top);
  const fromMano = (side) => {
    for (let step = 0; step < match.players; step++) {
      if (sideOf(match.players, (match.mano + step) % match.players) === side) return step;
    }
    return match.players;
  };
  const winner = order.sort((a, b) => fromMano(a) - fromMano(b))[0];
  return note({ ...match, status: 'over', phase: 'over', winner }, { type: 'fin', side: winner });
}

export function newMatch({ players, seed, target = TARGET, dealer }) {
  if (![2, 3, 4].includes(players)) throw new Error('Jugadores no válidos');
  const first = dealer ?? (seed >>> 0) % players;
  return startHand({
    players, seed, target, handNo: -1, dealer: (first + players - 1) % players,
    scores: Array.from({ length: sideCount(players) }, () => 0),
    events: [], status: 'playing', winner: null,
  });
}

// Empieza una mano: nuevo mazo, rota quien reparte y le toca elegir cómo cuenta la mesa.
function startHand(match) {
  const handNo = match.handNo + 1;
  const dealer = nextSeat(match.players, match.dealer);
  const mano = nextSeat(match.players, dealer);
  return {
    ...match, handNo, dealer, mano,
    phase: 'direction', turn: dealer,
    deck: shuffle(deck(), makeRng(mixSeed(match.seed, handNo))),
    table: [], hands: Array.from({ length: match.players }, () => []),
    captured: Array.from({ length: match.players }, () => 0),
    cantos: Array.from({ length: match.players }, () => null),
    candidate: null, lastCapturer: null, round: 0, playsInRound: 0, tableCount: null, bonus: null,
  };
}

// La mesa inicial: cuatro cartas de valores distintos. Las que repiten vuelven al mazo.
function dealTable(match) {
  const table = [];
  const aside = [];
  let rest = match.deck;
  while (table.length < 4) {
    const [card, ...others] = rest;
    rest = others;
    if (table.some((c) => c.n === card.n)) aside.push(card);
    else table.push(card);
  }
  const rng = makeRng(mixSeed(match.seed, 1000 + match.handNo));
  return { ...match, table, deck: aside.length ? shuffle([...rest, ...aside], rng) : rest };
}

function dealHands(match) {
  let rest = match.deck;
  const hands = match.hands.map(() => []);
  for (let i = 0; i < HAND_SIZE; i++) {
    for (let step = 0; step < match.players; step++) {
      const seat = (match.mano + step) % match.players;
      hands[seat] = [...hands[seat], rest[0]];
      rest = rest.slice(1);
    }
  }
  return {
    ...match, hands, deck: rest, round: match.round + 1, playsInRound: 0, candidate: null,
    // Los cantos se detectan al recibir las cartas y se cobran al acabar la ronda.
    cantos: hands.map((hand) => bestCanto(hand)),
    turn: match.mano, phase: 'play',
  };
}

// Quien reparte cuenta la mesa de 1 a 4 o de 4 a 1. Anota el número de cada carta que coincida con su puesto;
// si no acierta ninguna, anota 1 cada contrario (de 4, la pareja contraria anota 1).
function chooseDirection(match, direction) {
  const numbers = direction === 'down' ? [4, 3, 2, 1] : [1, 2, 3, 4];
  let next = dealTable(match);
  const hits = next.table.map((card, i) => (card.n === numbers[i] ? numbers[i] : 0));
  const points = hits.reduce((a, b) => a + b, 0);
  next = { ...next, tableCount: { direction, numbers, hits, points } };
  if (points > 0) next = award(next, match.dealer, points, { type: 'mesa', hits });
  else {
    const seen = new Set();
    for (let step = 1; step < match.players; step++) {
      const seat = (match.dealer + step) % match.players;
      const side = sideOf(match.players, seat);
      if (side === sideOf(match.players, match.dealer) || seen.has(side)) continue;
      seen.add(side);
      next = award(next, seat, 1, { type: 'mesaFallada' });
    }
  }
  next = checkOver(next);
  return next.status === 'over' ? next : dealHands(next);
}

// Cartas que se lleva quien juega "card": la igual y las que le siguen en escalera hacia arriba.
export function captureOf(table, card) {
  if (!table.some((c) => c.n === card.n)) return [];
  const taken = [];
  for (let r = rank(card.n); r < ORDER.length; r++) {
    const found = table.find((c) => c.n === ORDER[r]);
    if (!found) break;
    taken.push(found);
  }
  return taken;
}

// Al acabar la ronda cobra solo el mejor canto; si los mejores empatan, no cobra nadie.
function payCantos(match) {
  const sung = match.cantos.map((canto, seat) => ({ canto, seat })).filter((x) => x.canto);
  if (!sung.length) return match;
  const best = Math.max(...sung.map((x) => cantoStrength(x.canto)));
  const winners = sung.filter((x) => cantoStrength(x.canto) === best);
  const cleared = { ...match, cantos: match.cantos.map(() => null) };
  if (winners.length > 1) return note(cleared, { type: 'cantoEmpate', seats: winners.map((w) => w.seat) });
  const [{ canto, seat }] = winners;
  return award(cleared, seat, canto.points, { type: 'canto', canto, others: sung.filter((x) => x.seat !== seat).map((x) => ({ seat: x.seat, canto: x.canto })) });
}

// Fin del mazo: las cartas que sobran son del último que recogió, y se cuentan las cartas.
function endHand(match) {
  let next = match;
  if (next.table.length && next.lastCapturer !== null) {
    const count = next.table.length;
    next = note({
      ...next, table: [],
      captured: next.captured.map((c, s) => (s === next.lastCapturer ? c + count : c)),
    }, { type: 'levante', seat: next.lastCapturer, count });
  }
  const bonus = [];
  if (next.players === 3) {
    next.captured.forEach((cards, seat) => {
      const points = cards - (seat === next.dealer ? CARD_PAR_3 + 1 : CARD_PAR_3);
      if (points > 0) bonus.push({ seat, cards, points });
    });
  } else {
    const perSide = next.scores.map((_, side) => next.captured.reduce((sum, c, seat) => (sideOf(next.players, seat) === side ? sum + c : sum), 0));
    perSide.forEach((cards, side) => {
      if (cards > CARD_PAR) bonus.push({ seat: sideOf(next.players, 0) === side ? 0 : 1, cards, points: cards - CARD_PAR });
    });
  }
  for (const item of bonus) next = award(next, item.seat, item.points, { type: 'cartas', cards: item.cards });
  next = checkOver({ ...next, bonus });
  return next.status === 'over' ? next : { ...next, phase: 'handEnd', turn: null };
}

function playCard(match, card) {
  const seat = match.turn;
  const hands = match.hands.map((hand, s) => (s === seat ? hand.filter((c) => id(c) !== id(card)) : hand));
  const taken = captureOf(match.table, card);
  const playsInRound = match.playsInRound + 1;
  const lastOfRound = playsInRound === match.players * HAND_SIZE;
  let next = { ...match, hands, playsInRound };
  next = note(next, { type: 'play', seat, card, taken: taken.map(id), handNo: match.handNo });

  if (taken.length) {
    const table = match.table.filter((c) => !taken.some((t) => id(t) === id(c)));
    next = {
      ...next, table, lastCapturer: seat, candidate: null,
      captured: match.captured.map((c, s) => (s === seat ? c + taken.length + 1 : c)),
    };
    // Caída: llevarse la carta que acaba de poner el jugador anterior, si no es de tu bando.
    const fell = match.candidate && match.candidate.card.n === card.n
      && sideOf(match.players, match.candidate.by) !== sideOf(match.players, seat);
    if (fell) next = award(next, seat, cardPoints(card.n), { type: 'caida', card, from: match.candidate.by });
    // Mesa limpia: dejar la mesa vacía, salvo en la última ronda del mazo.
    if (!table.length && match.deck.length > 0) next = award(next, seat, CLEAN_TABLE, { type: 'limpia' });
  } else {
    // La carta queda en la mesa. La que cierra la ronda no puede dar caída.
    next = { ...next, table: [...match.table, card], candidate: lastOfRound ? null : { card, by: seat } };
  }

  next = checkOver(next);
  if (next.status === 'over') return next;
  if (!lastOfRound) return { ...next, turn: nextSeat(match.players, seat) };
  next = checkOver(payCantos(next));
  if (next.status === 'over') return next;
  return next.deck.length ? dealHands(next) : endHand(next);
}

export function legalMoves(match) {
  if (match.status === 'over') return [];
  if (match.phase === 'direction') return [{ type: 'direction', direction: 'up' }, { type: 'direction', direction: 'down' }];
  if (match.phase === 'handEnd') return [{ type: 'next' }];
  // Cualquier carta de la mano: si su número está en la mesa, recoge; si no, se queda en la mesa.
  return match.hands[match.turn].map((card) => ({ type: 'play', card }));
}

export function applyMove(match, move) {
  if (match.status === 'over') throw new Error('La partida ya terminó');
  if (match.phase === 'direction') {
    if (move.type !== 'direction' || !['up', 'down'].includes(move.direction)) throw new Error('Jugada no válida');
    return chooseDirection(match, move.direction);
  }
  if (match.phase === 'handEnd') {
    if (move.type !== 'next') throw new Error('Jugada no válida');
    return startHand(match);
  }
  const card = move.type === 'play' && move.card && match.hands[match.turn].find((c) => id(c) === id(move.card));
  if (!card) throw new Error('Jugada no válida');
  return playCard(match, card);
}

// Quién tiene que hacer algo ahora. Entre manos, cualquiera puede pasar a la siguiente.
export const actorOf = (match) => (match.status === 'over' ? null : match.turn);
