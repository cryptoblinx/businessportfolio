/** Run mount() once the element is within rootMargin of the viewport. Returns a disconnect function. */
export function mountWhenNear(el: Element, mount: () => void, rootMargin = '600px'): () => void {
  const io = new IntersectionObserver((entries) => {
    if (!entries.some((e) => e.isIntersecting)) return;
    io.disconnect();
    mount();
  }, { rootMargin });
  io.observe(el);
  return () => io.disconnect();
}

const CAL_SCRIPT = 'https://app.cal.com/embed/embed.js';
const CAL_TIMEOUT_MS = 8000;

/** Cal.com's official queue stub: Cal(...) calls are queued until embed.js loads and drains them. */
function installCalStub(onError: () => void) {
  const w = window as any;
  if (w.Cal) return;
  const push = (api: any, args: IArguments | unknown[]) => api.q.push(args);
  w.Cal = function (...args: unknown[]) {
    const cal = w.Cal;
    if (!cal.loaded) {
      cal.ns = {};
      cal.q = cal.q || [];
      const s = document.createElement('script');
      s.src = CAL_SCRIPT;
      s.async = true;
      s.onerror = onError;
      document.head.appendChild(s);
      cal.loaded = true;
    }
    push(cal, args);
  };
  w.Cal.q = [];
}

/** Loads Cal.com's inline embed into `host`. If it never shows up, the host is hidden and the plain link stays. */
export function mountCal(host: HTMLElement, calLink: string) {
  host.dataset.mounted = 'true';
  const fail = () => { host.hidden = true; host.dataset.failed = 'true'; };
  const timer = setTimeout(() => { if (!host.querySelector('iframe, cal-inline')) fail(); }, CAL_TIMEOUT_MS);
  installCalStub(() => { clearTimeout(timer); fail(); });
  const Cal = (window as any).Cal;
  Cal('init', { origin: 'https://cal.com' });
  Cal('inline', { elementOrSelector: host, calLink, layout: 'month_view' });
  Cal('ui', { theme: 'dark', cssVarsPerTheme: { dark: { 'cal-brand': '#e2a76f' } } });
}
