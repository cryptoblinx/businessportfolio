const AUTO_DELAY_MS = 700;

export function initFlips(root: ParentNode) {
  const cards = [...root.querySelectorAll<HTMLButtonElement>('.pain')];
  const set = (c: HTMLButtonElement, on: boolean) => c.setAttribute('aria-pressed', String(on));
  for (const c of cards) {
    c.addEventListener('click', () => set(c, c.getAttribute('aria-pressed') !== 'true'));
    c.addEventListener('pointerenter', (e) => { if ((e as PointerEvent).pointerType === 'mouse') set(c, true); });
    c.addEventListener('pointerleave', (e) => { if ((e as PointerEvent).pointerType === 'mouse') set(c, false); });
  }
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const list = cards[0]?.parentElement;
  if (!list) return;
  const io = new IntersectionObserver((entries) => {
    if (!entries.some((e) => e.isIntersecting)) return;
    io.disconnect();
    cards.forEach((c, i) => {
      setTimeout(() => set(c, true), 600 + i * AUTO_DELAY_MS);
      setTimeout(() => { if (!c.matches(':hover, :focus')) set(c, false); }, 4200 + i * AUTO_DELAY_MS);
    });
  }, { threshold: 0.5 });
  io.observe(list);
}
