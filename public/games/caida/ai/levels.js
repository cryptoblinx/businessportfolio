// La computadora, en tres niveles. Recibe solo lo que ve su silla: su mano, la mesa y lo que ya se jugó a la vista.
import { id, cardPoints, deck } from '../rules/cantos.js';
import { captureOf, sideOf, CLEAN_TABLE, nextSeat } from '../rules/game.js';

export const LEVELS = ['facil', 'medio', 'master'];

// Lo que ve un jugador. Nunca incluye las manos de otros ni el orden del mazo.
export function viewFor(match, seat) {
  return {
    seat, players: match.players, phase: match.phase, turn: match.turn, dealer: match.dealer,
    myCards: match.hands[seat].slice(), table: match.table.slice(),
    counts: match.hands.map((hand) => hand.length), deckCount: match.deck.length,
    captured: match.captured.slice(), scores: match.scores.slice(), target: match.target,
    candidate: match.candidate, myCanto: match.cantos[seat],
    // Todo lo jugado en esta mano fue a la vista de todos.
    seen: match.events.filter((e) => e.type === 'play' && e.handNo === match.handNo).map((e) => e.card),
    handNo: match.handNo,
  };
}

// Cuántas cartas de ese número quedan sin ver (ni en mi mano, ni en la mesa, ni jugadas).
function unseenOf(view, n, known) {
  return 4 - known.filter((c) => c.n === n).length;
}

// Probabilidad de que el siguiente jugador lleve alguna carta de ese número.
function holdsChance(copies, unseen, handSize) {
  if (copies <= 0 || handSize <= 0 || unseen <= 0) return 0;
  let none = 1;
  for (let i = 0; i < handSize; i++) none *= Math.max(0, unseen - copies - i) / Math.max(1, unseen - i);
  return 1 - none;
}

function score(view, card, known, careful) {
  const taken = captureOf(view.table, card);
  const next = nextSeat(view.players, view.seat);
  const rival = sideOf(view.players, next) !== sideOf(view.players, view.seat);
  const unseenTotal = Math.max(1, 40 - known.length);
  const nextHand = Math.max(0, view.counts[next] - (next === view.seat ? 1 : 0));
  if (taken.length) {
    let value = taken.length + 1;
    const fell = view.candidate && view.candidate.card.n === card.n && sideOf(view.players, view.candidate.by) !== sideOf(view.players, view.seat);
    if (fell) value += 10 * cardPoints(card.n);
    const left = view.table.length - taken.length;
    if (left === 0 && view.deckCount > 0) value += 10 * CLEAN_TABLE;
    // Dejar una sola carta en la mesa regala la mesa limpia si el siguiente la lleva.
    if (careful && left === 1 && rival && view.deckCount > 0) {
      const lone = view.table.find((c) => !taken.some((t) => id(t) === id(c)));
      value -= 10 * CLEAN_TABLE * holdsChance(unseenOf(view, lone.n, known), unseenTotal, nextHand);
    }
    return value;
  }
  // Poner una carta en la mesa: el riesgo es que el siguiente haga caída con ella.
  const copies = unseenOf(view, card.n, known);
  if (!careful) return -copies - cardPoints(card.n) * 0.5;
  const risk = rival ? holdsChance(copies, unseenTotal, nextHand) * cardPoints(card.n) * 10 : 0;
  // Con la mesa vacía, la carta que pongo queda sola: el siguiente puede hacer caída y mesa limpia a la vez.
  const alone = rival && view.table.length === 0 && view.deckCount > 0 ? holdsChance(copies, unseenTotal, nextHand) * CLEAN_TABLE * 10 : 0;
  return -risk - alone - cardPoints(card.n) * 0.2;
}

export function chooseMove(view, level, rng) {
  if (view.phase === 'direction') return { type: 'direction', direction: rng() < 0.5 ? 'up' : 'down' };
  if (view.phase === 'handEnd') return { type: 'next' };
  const cards = view.myCards;
  if (level === 'facil') {
    // Recoge si puede la mayoría de las veces; si no, cualquier carta.
    const taking = cards.filter((c) => captureOf(view.table, c).length);
    if (taking.length && rng() < 0.7) return { type: 'play', card: taking[Math.floor(rng() * taking.length)] };
    return { type: 'play', card: cards[Math.floor(rng() * cards.length)] };
  }
  // Medio cuenta solo lo que tiene delante; Máster lleva la cuenta de todo lo jugado en el mazo.
  const known = level === 'master' ? [...view.myCards, ...view.table, ...view.seen.filter((c) => !view.table.some((t) => id(t) === id(c)))]
    : [...view.myCards, ...view.table];
  let best = cards[0];
  let bestScore = -Infinity;
  for (const card of cards) {
    const value = score(view, card, known, level === 'master');
    if (value > bestScore) { best = card; bestScore = value; }
  }
  return { type: 'play', card: best };
}

export const allCards = deck;
