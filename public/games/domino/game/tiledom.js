// Una ficha dibujada con HTML: se usa en tu mano y en el resumen de la mano.

// Casillas encendidas en una cuadrícula de 3 x 3 para cada número.
export const PIP_CELLS = {
  0: [], 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8],
};

function half(value) {
  const el = document.createElement('span');
  el.className = 'tile-half';
  for (let cell = 0; cell < 9; cell++) {
    const dot = document.createElement('i');
    if (PIP_CELLS[value].includes(cell)) dot.className = 'on';
    el.append(dot);
  }
  return el;
}

export function tileElement(tile, { tag = 'span', small = false } = {}) {
  const el = document.createElement(tag);
  el.className = `tile${small ? ' tile-small' : ''}`;
  el.dataset.key = `${tile.lo}-${tile.hi}`;
  el.append(half(tile.hi), half(tile.lo));
  if (tag === 'button') {
    el.type = 'button';
    el.setAttribute('aria-label', `Ficha ${tile.lo} ${tile.hi}`);
  }
  return el;
}
