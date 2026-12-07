// Baraja española de 40 cartas y lo que vale cada carta según la vira.
// Carta: {n, s}. n: 1..7, 10 sota, 11 caballo, 12 rey. s: o oros, c copas, e espadas, b bastos.

export const SUITS = ['o', 'c', 'e', 'b'];
export const NUMBERS = [1, 2, 3, 4, 5, 6, 7, 10, 11, 12];
export const SOTA = 10;
export const CABALLO = 11;
export const REY = 12;
export const SUIT_NAMES = { o: 'oros', c: 'copas', e: 'espadas', b: 'bastos' };
export const NUMBER_NAMES = { 1: 'as', 10: 'sota', 11: 'caballo', 12: 'rey' };

export const id = (card) => `${card.n}${card.s}`;
export const same = (a, b) => a.n === b.n && a.s === b.s;

export function deck() {
  return SUITS.flatMap((s) => NUMBERS.map((n) => ({ n, s })));
}

// Perico: caballo del palo de la vira. Perica: su sota.
// Si la vira es una de esas dos figuras, el rey del palo ocupa su lugar.
export function pieces(vira) {
  return {
    perico: { n: vira.n === CABALLO ? REY : CABALLO, s: vira.s },
    perica: { n: vira.n === SOTA ? REY : SOTA, s: vira.s },
  };
}

export const isPerico = (card, vira) => same(card, pieces(vira).perico);
export const isPerica = (card, vira) => same(card, pieces(vira).perica);
export const isPiece = (card, vira) => isPerico(card, vira) || isPerica(card, vira);

// Valor para el truco: más alto gana. Las cartas del mismo escalón empardan.
export const PASSED_RANK = 0;
export function trucoRank(card, vira) {
  if (isPerico(card, vira)) return 16;
  if (isPerica(card, vira)) return 15;
  const { n, s } = card;
  if (n === 1 && s === 'e') return 14; // espadilla
  if (n === 1 && s === 'b') return 13; // bastillo
  if (n === 7 && s === 'e') return 12;
  if (n === 7 && s === 'o') return 11;
  if (n === 3) return 10;
  if (n === 2) return 9;
  if (n === 1) return 8;
  if (n === REY) return 7;
  if (n === CABALLO) return 6;
  if (n === SOTA) return 5;
  if (n === 7) return 4;
  if (n === 6) return 3;
  if (n === 5) return 2;
  return 1;
}

// Valor para el envido.
export function envidoValue(card, vira) {
  if (isPerico(card, vira)) return 30;
  if (isPerica(card, vira)) return 29;
  return card.n <= 7 ? card.n : 0;
}

// Puntos de envido de una mano de tres cartas.
export function handEnvido(cards, vira) {
  const piece = cards.filter((c) => isPiece(c, vira))
    .sort((a, b) => envidoValue(b, vira) - envidoValue(a, vira))[0];
  if (piece) {
    const rest = cards.filter((c) => !same(c, piece)).map((c) => envidoValue(c, vira));
    return envidoValue(piece, vira) + Math.max(...rest);
  }
  let best = Math.max(...cards.map((c) => envidoValue(c, vira)));
  for (const suit of SUITS) {
    const values = cards.filter((c) => c.s === suit).map((c) => envidoValue(c, vira)).sort((a, b) => b - a);
    if (values.length >= 2) best = Math.max(best, 20 + values[0] + values[1]);
  }
  return best;
}

export function cardName(card) {
  return `${NUMBER_NAMES[card.n] || card.n} de ${SUIT_NAMES[card.s]}`;
}
