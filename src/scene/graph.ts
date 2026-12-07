import type { Vec3 } from './brain-shape';

const d2 = (a: Vec3, b: Vec3) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2 + (a.z - b.z) ** 2;

export function buildEdges(points: Vec3[], k = 3, maxDist2 = 0.55): { i: number; j: number }[] {
  const seen = new Set<string>();
  const edges: { i: number; j: number }[] = [];
  points.forEach((p, i) => {
    const near = points.map((q, j) => ({ j, d: d2(p, q) })).filter((n) => n.j !== i).sort((a, b) => a.d - b.d).slice(0, k);
    for (const { j, d } of near) {
      if (d > maxDist2) continue;
      const [a, b] = i < j ? [i, j] : [j, i];
      const key = a + '-' + b;
      if (!seen.has(key)) { seen.add(key); edges.push({ i: a, j: b }); }
    }
  });
  return edges;
}

export function farthestPointSample(points: Vec3[], count: number, start = 0): number[] {
  const chosen = [start];
  const best = points.map((p) => d2(p, points[start]));
  while (chosen.length < Math.min(count, points.length)) {
    let idx = 0;
    best.forEach((d, i) => { if (d > best[idx]) idx = i; });
    chosen.push(idx);
    points.forEach((p, i) => { best[i] = Math.min(best[i], d2(p, points[idx])); });
  }
  return chosen;
}
