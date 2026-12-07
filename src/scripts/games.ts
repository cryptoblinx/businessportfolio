import type { GameId } from '../content/copy';

const PHONE_MAX = 768;

export function gameSrc(id: GameId): string {
  return `/games/${id}/index.html`;
}

export function initGames(root: HTMLElement) {
  const tabs = [...root.querySelectorAll<HTMLButtonElement>('[role=tab]')];
  const stage = root.querySelector<HTMLElement>('.stage')!;
  const play = root.querySelector<HTMLButtonElement>('.play')!;
  const blurbs = [...root.querySelectorAll<HTMLElement>('.blurb')];
  const close = root.querySelector<HTMLButtonElement>('.close')!;

  const stop = () => {
    stage.querySelector('iframe')?.remove();
    stage.classList.remove('playing', 'full');
    document.body.style.overflow = '';
    close.hidden = true;
  };
  close.addEventListener('click', stop);
  let current = tabs[0].dataset.id as GameId;

  const select = (tab: HTMLButtonElement) => {
    current = tab.dataset.id as GameId;
    tabs.forEach((t) => { const on = t === tab; t.setAttribute('aria-selected', String(on)); t.tabIndex = on ? 0 : -1; });
    blurbs.forEach((b) => { b.hidden = b.dataset.id !== current; });
    stop();
  };

  tabs.forEach((t, i) => {
    t.addEventListener('click', () => select(t));
    t.addEventListener('keydown', (e) => {
      const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
      if (!d) return;
      const next = tabs[(i + d + tabs.length) % tabs.length];
      next.focus(); select(next);
    });
  });

  play.addEventListener('click', () => {
    const src = gameSrc(current);
    stage.querySelector('iframe')?.remove();
    const frame = document.createElement('iframe');
    frame.src = src;
    frame.title = tabs.find((t) => t.dataset.id === current)?.textContent ?? 'Game';
    frame.allow = 'fullscreen; autoplay';
    stage.appendChild(frame);
    stage.classList.add('playing');
    if (innerWidth < PHONE_MAX) {
      if (typeof frame.requestFullscreen === 'function') frame.requestFullscreen().catch(() => { /* the inline frame still works */ });
      else {
        // iPhone Safari has no element fullscreen: fill the screen ourselves, with a way out.
        stage.classList.add('full');
        document.body.style.overflow = 'hidden';
        close.hidden = false;
      }
    }
    frame.focus();
  });
}
