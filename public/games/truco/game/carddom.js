// Una carta en HTML: tu mano y el resumen de la mano. Usa las cartas pixeladas, agrandadas sin suavizar.
import { cardName, isPerico, isPerica } from '../rules/cards.js';

export const cardImage = (card) => `./assets/cartas/${card.s}${card.n}.png`;

// El nombre que lleva en la cinta: las piezas y las dos matas mayores.
export function cardLabel(card, vira) {
  if (isPerico(card, vira)) return 'Perico';
  if (isPerica(card, vira)) return 'Perica';
  if (card.n === 1 && card.s === 'e') return 'Espadilla';
  // El as de bastos lleva el nombre que le da Jose, escrito tal cual lo pidió.
  if (card.n === 1 && card.s === 'b') return 'p1p3 burro';
  return '';
}

export function cardElement(card, vira, { tag = 'span', small = false } = {}) {
  const el = document.createElement(tag);
  el.className = `card-face${small ? ' card-small' : ''}`;
  el.dataset.id = `${card.n}${card.s}`;
  const piece = isPerico(card, vira) || isPerica(card, vira);
  const label = cardLabel(card, vira);
  const img = document.createElement('img');
  img.className = 'pix';
  img.alt = '';
  img.src = cardImage(card);
  el.append(img);
  if (label && !small) {
    const ribbon = document.createElement('em');
    ribbon.className = 'ribbon';
    ribbon.textContent = label;
    el.append(ribbon);
  }
  if (piece) el.classList.add('is-piece');
  if (tag === 'button') {
    el.type = 'button';
    el.setAttribute('aria-label', label ? `${label}, ${cardName(card)}` : cardName(card));
  }
  return el;
}
