// Señas. Solo las clásicas: las de las piezas y matas, "ven a mí" y "voy a ti".
// Cada pareja ve solo sus propias señas, nunca las de los contrarios (decisión de Jose, 2026-12-04).
// No enseñan ninguna carta y pueden ser mentira.
import { pieces } from './cards.js';

export const SIGNS = ['perico', 'perica', 'espadilla', 'bastillo', 'ven', 'voy'];

export const SIGN_INFO = {
  perico: { short: 'Perico', gesture: 'Guiña el ojo derecho', means: 'Tengo el perico' },
  perica: { short: 'Perica', gesture: 'Guiña el ojo izquierdo', means: 'Tengo la perica' },
  espadilla: { short: 'Espadilla', gesture: 'Infla la mejilla derecha', means: 'Tengo la espadilla' },
  bastillo: { short: 'p1p3 burro', gesture: 'Infla la mejilla izquierda', means: 'Tengo el p1p3 burro' },
  ven: { short: 'Ven a mí', gesture: 'Te llama con la cabeza', means: 'Ven a mí: juega bajito, que yo la gano' },
  voy: { short: 'Voy a ti', gesture: 'Baja la mirada', means: 'Voy a ti: no llevo nada, gánala tú' },
};

// La carta de la que habla una seña de pieza o mata; null para "ven" y "voy".
export function signCard(sign, vira) {
  if (sign === 'perico') return pieces(vira).perico;
  if (sign === 'perica') return pieces(vira).perica;
  if (sign === 'espadilla') return { n: 1, s: 'e' };
  if (sign === 'bastillo') return { n: 1, s: 'b' };
  return null;
}

// Añade una seña a la mano. No gasta turno: es un canal aparte de las jugadas.
export function applySign(hand, seat, sign) {
  if (!SIGNS.includes(sign)) throw new Error(`Seña no válida: ${sign}`);
  if (hand.status !== 'playing') throw new Error('La mano ya terminó');
  const entry = { seat, sign, round: hand.rounds.length };
  return { ...hand, signs: [...(hand.signs || []), entry] };
}

// Las señas que ve un jugador: las suyas y las de su compañero. Las de los contrarios no las ve nunca.
export function signsFor(hand, seat) {
  return (hand.signs || []).filter((entry) => entry.seat % 2 === seat % 2);
}
