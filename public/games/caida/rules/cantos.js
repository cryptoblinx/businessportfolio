// Cartas y cantos de la caída. Carta: {n, s}; n: 1..7, 10, 11, 12; s: o oros, c copas, e espadas, b bastos.

export const ORDER = [1, 2, 3, 4, 5, 6, 7, 10, 11, 12];
export const SUITS = ['o', 'c', 'e', 'b'];
export const id = (card) => `${card.s}${card.n}`;
// Posición en el orden de la caída: el 7 y el 10 van seguidos.
export const rank = (n) => ORDER.indexOf(n);

export function deck() {
  return SUITS.flatMap((s) => ORDER.map((n) => ({ n, s })));
}

// Lo que vale una caída, y una ronda, según la carta: 1 del as al 7, 2 la sota, 3 el caballo, 4 el rey.
export function cardPoints(n) {
  if (n === 10) return 2;
  if (n === 11) return 3;
  if (n === 12) return 4;
  return 1;
}

export const CANTO_NAMES = { registro: 'Registro', vigia: 'Vigía', patrulla: 'Patrulla', trivilin: 'Trivilín', ronda: 'Ronda' };
// Cuál gana cuando cantan varios en la misma ronda.
const PRIORITY = { registro: 5, vigia: 4, patrulla: 3, trivilin: 2, ronda: 1 };

// El mejor canto de una mano de tres cartas, o null.
export function bestCanto(hand) {
  if (!hand || hand.length !== 3) return null;
  const values = hand.map((c) => c.n);
  const unique = new Set(values);
  // Registro: as, caballo y rey.
  if (unique.size === 3 && unique.has(1) && unique.has(11) && unique.has(12)) return { type: 'registro', points: 8 };
  // Trivilín: tres iguales.
  if (unique.size === 1) return { type: 'trivilin', points: 5, value: values[0] };
  const pair = values.find((v) => values.filter((x) => x === v).length === 2);
  const kicker = values.find((v) => v !== pair);
  // Vigía: pareja y una carta pegada a la pareja, por arriba o por abajo.
  if (pair !== undefined && Math.abs(rank(kicker) - rank(pair)) === 1) return { type: 'vigia', points: 7, value: pair, kicker };
  // Patrulla: tres seguidas.
  const sorted = values.slice().sort((a, b) => rank(a) - rank(b));
  if (unique.size === 3 && rank(sorted[1]) === rank(sorted[0]) + 1 && rank(sorted[2]) === rank(sorted[1]) + 1) {
    return { type: 'patrulla', points: 6, value: sorted[2] };
  }
  // Ronda: pareja y cualquier otra carta.
  if (pair !== undefined) return { type: 'ronda', points: cardPoints(pair), value: pair, kicker };
  return null;
}

// Para comparar dos cantos: primero el tipo, luego la carta más alta, luego la tercera carta.
export function cantoStrength(canto) {
  if (!canto) return -1;
  const tie = canto.type === 'registro' ? 0 : rank(canto.value) * 100 + (canto.kicker === undefined ? 0 : rank(canto.kicker));
  return PRIORITY[canto.type] * 10000 + tie;
}

const NUMBER_NAMES = { 1: 'ases', 10: 'sotas', 11: 'caballos', 12: 'reyes' };
export function cantoText(canto) {
  if (!canto) return '';
  const name = CANTO_NAMES[canto.type];
  if (canto.type === 'registro') return name;
  if (canto.type === 'patrulla') return `${name} al ${canto.value}`;
  return `${name} de ${NUMBER_NAMES[canto.value] || `${canto.value}`}`;
}
