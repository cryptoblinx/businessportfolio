// Tus fichas, abajo: grandes y planas. Se tocan o se arrastran a la mesa.
import { tileElement } from './tiledom.js';

const DRAG_START_PX = 10;

export function createHandBar(root, { onPick, onDrop }) {
  let drag = null;

  function endDrag(event, dropped) {
    if (!drag) return;
    const { ghost, source, key, moved } = drag;
    drag = null;
    ghost?.remove();
    source.classList.remove('is-dragging');
    if (!moved) { if (dropped) onPick(key); return; }
    const barTop = root.getBoundingClientRect().top;
    if (dropped && event.clientY < barTop) onDrop(key, event.clientX, event.clientY);
  }

  root.addEventListener('pointerdown', (event) => {
    const source = event.target.closest('.tile');
    if (!source || drag) return;
    drag = { source, key: source.dataset.key, x: event.clientX, y: event.clientY, moved: false, ghost: null, id: event.pointerId };
    source.setPointerCapture(event.pointerId);
  });

  root.addEventListener('pointermove', (event) => {
    if (!drag || event.pointerId !== drag.id) return;
    if (!drag.moved) {
      // Solo cuenta como arrastre si sube hacia la mesa; de lado es deslizar la fila.
      if (drag.y - event.clientY < DRAG_START_PX) return;
      drag.moved = true;
      drag.ghost = drag.source.cloneNode(true);
      drag.ghost.classList.add('tile-ghost');
      document.body.append(drag.ghost);
      drag.source.classList.add('is-dragging');
    }
    drag.ghost.style.transform = `translate(${event.clientX}px, ${event.clientY}px) translate(-50%, -70%)`;
  });

  root.addEventListener('pointerup', (event) => endDrag(event, true));
  root.addEventListener('pointercancel', (event) => endDrag(event, false));

  return {
    render(tiles, { playable = new Set(), selected = null, active = false } = {}) {
      const sorted = tiles.slice().sort((a, b) => b.hi - a.hi || b.lo - a.lo);
      root.classList.toggle('is-active', active);
      root.dataset.rows = sorted.length > 14 ? 'scroll' : sorted.length > 7 ? '2' : '1';
      root.replaceChildren(...sorted.map((tile) => {
        const el = tileElement(tile, { tag: 'button' });
        const id = `${tile.lo}-${tile.hi}`;
        if (active && playable.has(id)) el.classList.add('is-playable');
        if (selected === id) el.classList.add('is-selected');
        return el;
      }));
    },
    shake(key) {
      const el = root.querySelector(`[data-key="${key}"]`);
      if (!el) return;
      el.classList.remove('is-shaking');
      requestAnimationFrame(() => el.classList.add('is-shaking'));
    },
  };
}
