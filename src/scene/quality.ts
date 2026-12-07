export interface Quality { neurons: number; pulses: number; maxDpr: number; animate: boolean }

export function pickQuality(env: { width: number; reducedMotion: boolean; deviceMemory?: number }): Quality {
  const light = env.width < 768 || (env.deviceMemory !== undefined && env.deviceMemory <= 4);
  const base = light ? { neurons: 90, pulses: 30, maxDpr: 1.5 } : { neurons: 200, pulses: 70, maxDpr: 2 };
  return { ...base, animate: !env.reducedMotion };
}
