export interface Vec3 { x: number; y: number; z: number }

const HEMI_X = 0.82;
const RADII = { x: 0.95, y: 1.05, z: 1.25 };
const FISSURE = 0.07;

/** A point inside one of two half-ellipsoid shells, like a brain seen from the front. */
export function sampleBrainPoint(rand: () => number): Vec3 {
  for (;;) {
    const x = (rand() - 0.5) * 3.4;
    const y = (rand() - 0.5) * 2.2;
    const z = (rand() - 0.5) * 2.6;
    const cx = x < 0 ? -HEMI_X : HEMI_X;
    const e = ((x - cx) / RADII.x) ** 2 + (y / RADII.y) ** 2 + (z / RADII.z) ** 2;
    if (e < 1 && e > 0.25 && Math.abs(x) >= FISSURE) return { x, y: y - 0.15 * (z / RADII.z) ** 2, z };
  }
}

/** The disorganised start: spread to the right and up, away from the headline. */
export function sampleScatterPoint(rand: () => number): Vec3 {
  return { x: -2.1 + rand() * 6, y: -1.6 + rand() * 4, z: -2 + rand() * 4 };
}
