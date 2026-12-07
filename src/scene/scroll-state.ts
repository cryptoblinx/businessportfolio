const clamp01 = (t: number) => Math.min(1, Math.max(0, t));

export function smoothstep(t: number): number {
  const x = clamp01(t);
  return x * x * (3 - 2 * x);
}

/** order: 0 scattered → 1 brain. chaos: complaints visible. fire: impulses and messages flow. */
export function scrollState(progress: number): { order: number; chaos: number; fire: number } {
  const order = smoothstep(progress);
  return { order, chaos: Math.max(0, 1 - order / 0.3), fire: clamp01((order - 0.85) / 0.15) };
}
