// Lo que ve un jugador desde su silla. La computadora solo recibe esto: nunca las cartas de otros.
import { actorOf, legalMoves } from '../rules/hand.js';
import { signsFor } from '../rules/signs.js';
import { hasFlor, florValue } from '../rules/flor.js';

// ¿Ve este jugador la cara de esa carta jugada? Las pasadas no las ve nadie más;
// las de un "matar tapado" se destapan al acabar la mano (regla 39).
export function canSee(hand, seat, play) {
  if (play.seat === seat) return true;
  if (play.down) return false;
  if (play.tapado || play.hidden) return hand.status !== 'playing';
  return true;
}

export function viewFor(hand, seat) {
  const shown = (play) => (canSee(hand, seat, play) ? play.card : null);
  return {
    seat,
    pie: hand.pie,
    mano: hand.mano,
    vira: hand.vira,
    myCards: hand.hands[seat].slice(),
    myDealt: hand.dealt[seat].slice(),
    // La carta del compañero que vio al picar o al repartir (solo el antepié y el pie ven una).
    partnerCard: (hand.seen && hand.seen[seat]) || null,
    // Solo las señas de su pareja.
    signs: signsFor(hand, seat),
    // De las cartas jugadas tapadas debajo de otra no se ve nada.
    rounds: hand.rounds.map((round) => round.map((p) => ({
      seat: p.seat, card: shown(p), hasUnder: Boolean(p.under),
      down: Boolean(p.down), tapado: Boolean(p.tapado), hidden: Boolean(p.hidden),
    }))),
    roundWinners: hand.roundWinners.slice(),
    counts: hand.hands.map((cards) => cards.length),
    played: hand.played.slice(),
    showdown: hand.showdown,
    turn: hand.turn,
    actor: actorOf(hand),
    truco: { ...hand.truco },
    envido: { ...hand.envido },
    // Lo que cada uno ha dicho de su flor (puede ser mentira) y lo que yo llevo de verdad.
    flor: { ...hand.flor },
    myFlor: hasFlor(hand.dealt[seat], hand.vira) ? florValue(hand.dealt[seat], hand.vira) : 0,
    status: hand.status,
    scores: hand.scores.slice(),
    log: hand.log.map((entry) => (entry.type === 'play' && !canSee(hand, seat, entry) ? { ...entry, card: null } : entry)),
    passAll: hand.passAll.slice(),
    cantando: hand.cantando,
    legal: actorOf(hand) === seat ? legalMoves(hand) : [],
  };
}
