/** Blend an image towards random noise, like one step of a diffusion model in reverse. */
export function denoise(src: Uint8ClampedArray, out: Uint8ClampedArray, noise: number, rand: () => number): void {
  for (let i = 0; i < src.length; i += 4) {
    const r = rand() * 255;
    out[i] = src[i] * (1 - noise) + r * noise;
    out[i + 1] = src[i + 1] * (1 - noise) + r * noise;
    out[i + 2] = src[i + 2] * (1 - noise) + r * noise;
    out[i + 3] = 255;
  }
}

const clamp01 = (t: number) => Math.min(1, Math.max(0, t));

/** Where a training cycle is at a given time: progress 0..1 and which output image is shown. */
export function trainingPhase(tSeconds: number, cycle = 14): { progress: number; outputIndex: number } {
  const ph = (tSeconds % cycle) / cycle;
  return { progress: clamp01((ph - 0.08) / 0.75), outputIndex: Math.floor(tSeconds / cycle) % 3 };
}
