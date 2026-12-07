import { denoise, trainingPhase } from '../scene/denoise';

const W = 180, H = 320;
const PARTICLE_STEP = 0.011;

interface Labels { step: string; total: string | null; generating: string; consistency: string }

function loadPixels(src: string): Promise<ImageData> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const c = document.createElement('canvas'); c.width = W; c.height = H;
      const x = c.getContext('2d')!; x.drawImage(img, 0, 0, W, H);
      resolve(x.getImageData(0, 0, W, H));
    };
    img.onerror = () => reject(new Error(`models: could not load ${src}`));
    img.src = src;
  });
}

export async function initModels(root: HTMLElement, outputs: string[], labels: Labels) {
  const out = root.querySelector<HTMLCanvasElement>('.out-canvas')!;
  const ox = out.getContext('2d')!;
  const steps = root.querySelector<HTMLElement>('.steps')!;
  const outLabel = root.querySelector<HTMLElement>('.out-label')!;
  const loss = root.querySelector<SVGPathElement>('.loss')!;
  const dot = root.querySelector<SVGCircleElement>('.loss-dot')!;
  const sheet = [...root.querySelectorAll<HTMLImageElement>('.dataset img')];
  const fly = root.querySelector<HTMLCanvasElement>('.fly')!;
  const fx = fly.getContext('2d')!;
  const L = loss.getTotalLength();
  loss.style.strokeDasharray = String(L);

  let sources: ImageData[];
  try { sources = await Promise.all(outputs.map(loadPixels)); } catch (err) { console.error(err); return; }
  const buffer = ox.createImageData(W, H);

  const paint = (progress: number, idx: number) => {
    loss.style.strokeDashoffset = String(L * (1 - progress));
    const pt = loss.getPointAtLength(L * progress);
    dot.setAttribute('cx', String(pt.x)); dot.setAttribute('cy', String(pt.y));
    steps.textContent = labels.total ? `${labels.step} ${Math.round(progress * Number(labels.total)).toLocaleString('en-US')} / ${Number(labels.total).toLocaleString('en-US')}` : `${labels.step} ${Math.round(progress * 100)}%`;
    const g = 1 - progress * progress * (3 - 2 * progress);
    denoise(sources[idx].data, buffer.data, g, Math.random);
    ox.putImageData(buffer, 0, 0);
    outLabel.textContent = progress < 1 ? labels.generating : labels.consistency;
  };

  if (matchMedia('(prefers-reduced-motion: reduce)').matches) { paint(1, 0); return; }

  let visible = false, raf = 0, t0 = 0, parts: { x: number; y: number; tx: number; ty: number; k: number }[] = [];
  const rel = (el: Element) => { const a = el.getBoundingClientRect(), b = fly.getBoundingClientRect(); return { x: a.left - b.left + a.width / 2, y: a.top - b.top + a.height / 2 }; };
  const loop = (now: number) => {
    if (!visible) return;
    if (!t0) t0 = now;
    const t = (now - t0) / 1000;
    const { progress, outputIndex } = trainingPhase(t);
    paint(progress, outputIndex);
    const lit = Math.floor(t * 2.2) % sheet.length;
    sheet.forEach((im, i) => im.classList.toggle('lit', i === lit && progress < 1));
    const d = devicePixelRatio || 1;
    if (fly.width !== fly.clientWidth * d) { fly.width = fly.clientWidth * d; fly.height = fly.clientHeight * d; }
    fx.setTransform(d, 0, 0, d, 0, 0);
    if (progress < 1 && Math.random() < 0.22) { const a = rel(sheet[lit]), b = rel(dot); parts.push({ x: a.x, y: a.y, tx: b.x, ty: b.y, k: 0 }); }
    if (progress > 0.05 && progress < 1 && Math.random() < 0.16) { const a = rel(dot), b = rel(out); parts.push({ x: a.x, y: a.y, tx: b.x + (Math.random() - 0.5) * 60, ty: b.y + (Math.random() - 0.5) * 110, k: 0 }); }
    fx.clearRect(0, 0, fly.clientWidth, fly.clientHeight);
    parts = parts.filter((q) => q.k < 1);
    for (const q of parts) {
      q.k += PARTICLE_STEP;
      const e = q.k * q.k * (3 - 2 * q.k);
      fx.fillStyle = `rgba(255,197,138,${1 - q.k * 0.6})`;
      fx.beginPath(); fx.arc(q.x + (q.tx - q.x) * e, q.y + (q.ty - q.y) * e - Math.sin(q.k * Math.PI) * 25, 1.8, 0, 7); fx.fill();
    }
    raf = requestAnimationFrame(loop);
  };
  paint(0, 0);
  new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
    cancelAnimationFrame(raf);
    if (visible) raf = requestAnimationFrame(loop);
  }, { threshold: 0.2 }).observe(root);
}
