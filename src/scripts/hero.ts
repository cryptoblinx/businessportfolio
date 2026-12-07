import { pickQuality } from '../scene/quality';
import type { Copy } from '../content/copy';

function hasWebGL(): boolean {
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') || c.getContext('webgl'));
  } catch {
    return false;
  }
}

function whenIdle(fn: () => void) {
  if ('requestIdleCallback' in window) (window as any).requestIdleCallback(fn, { timeout: 1500 });
  else setTimeout(fn, 200);
}

async function boot() {
  const section = document.getElementById('hero');
  if (!section) return;
  const canvas = section.querySelector('canvas')!;
  const overlay = section.querySelector<HTMLElement>('.overlay')!;
  const copy = JSON.parse(document.getElementById('hero-copy')!.textContent || '{}') as Copy['hero'];
  if (!hasWebGL()) { section.dataset.state = 'fallback'; return; }

  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const quality = pickQuality({ width: innerWidth, reducedMotion: reduced, deviceMemory: (navigator as any).deviceMemory });
  let scene: import('../scene/BrainScene').BrainScene;
  try {
    const { BrainScene } = await import('../scene/BrainScene');
    scene = new BrainScene(canvas, overlay, copy, quality);
  } catch (err) {
    console.error('hero: 3D scene failed, showing the still image', err);
    section.dataset.state = 'fallback';
    return;
  }
  canvas.addEventListener('webglcontextlost', () => { scene.dispose(); section.dataset.state = 'fallback'; });
  if (new URLSearchParams(location.search).has('debug')) (window as any).__hero = scene;

  if (!quality.animate) {
    scene.setProgress(1);
    section.dataset.state = 'static-ordered';
    return;
  }

  section.addEventListener('pointermove', (e) => {
    const r = canvas.getBoundingClientRect();
    scene.setPointer(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
  });
  section.addEventListener('pointerleave', () => scene.setPointer(9, 9));

  const [{ gsap }, { ScrollTrigger }] = await Promise.all([import('gsap'), import('gsap/ScrollTrigger')]);
  gsap.registerPlugin(ScrollTrigger);
  // The track's height is set in CSS from the first paint; the sticky hero reads progress through it.
  const track = section.parentElement!;
  ScrollTrigger.create({ trigger: track, start: 'top top', end: 'bottom bottom', scrub: 0.6, onUpdate: (st) => scene.setProgress(st.progress) });
  scene.start();
  section.dataset.state = 'live';
}

whenIdle(() => { void boot(); });
