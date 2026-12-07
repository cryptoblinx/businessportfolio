import { describe, it, expect } from 'vitest';
import { mulberry32 } from '../../src/scene/rng';
import { sampleBrainPoint, sampleScatterPoint } from '../../src/scene/brain-shape';
import { buildEdges, farthestPointSample } from '../../src/scene/graph';
import { scrollState, smoothstep } from '../../src/scene/scroll-state';
import { pickQuality } from '../../src/scene/quality';

const r0 = mulberry32(3);
const pts = Array.from({ length: 200 }, () => sampleBrainPoint(r0));

describe('rng', () => {
  it('is deterministic per seed', () => {
    const a = mulberry32(9), b = mulberry32(9);
    expect([a(), a(), a()]).toEqual([b(), b(), b()]);
  });
});

describe('brain shape', () => {
  it('brain points stay inside the shape and off the fissure', () => {
    const r = mulberry32(1);
    for (let n = 0; n < 2000; n++) {
      const p = sampleBrainPoint(r);
      expect(Math.abs(p.x)).toBeGreaterThanOrEqual(0.07);
      expect(Math.abs(p.x)).toBeLessThanOrEqual(1.77);
      expect(Math.abs(p.z)).toBeLessThanOrEqual(1.25);
    }
  });
  it('both hemispheres are filled', () => {
    expect(pts.filter((p) => p.x < 0).length).toBeGreaterThan(60);
    expect(pts.filter((p) => p.x > 0).length).toBeGreaterThan(60);
  });
  it('scatter points stay in their box', () => {
    const r = mulberry32(2);
    for (let n = 0; n < 500; n++) {
      const p = sampleScatterPoint(r);
      expect(p.x).toBeGreaterThanOrEqual(-2.1); expect(p.x).toBeLessThanOrEqual(3.9);
      expect(p.y).toBeGreaterThanOrEqual(-1.6); expect(p.y).toBeLessThanOrEqual(2.4);
    }
  });
});

describe('graph', () => {
  it('edges are unique, ordered and short', () => {
    const e = buildEdges(pts, 3, 0.55);
    expect(e.length).toBeGreaterThan(100);
    expect(new Set(e.map((x) => x.i + '-' + x.j)).size).toBe(e.length);
    expect(e.every((x) => x.i < x.j)).toBe(true);
    for (const { i, j } of e) {
      const a = pts[i], b = pts[j];
      expect((a.x - b.x) ** 2 + (a.y - b.y) ** 2 + (a.z - b.z) ** 2).toBeLessThanOrEqual(0.55);
    }
  });
  it('farthest point sample spreads labels', () => {
    const s = farthestPointSample(pts, 10);
    expect(new Set(s).size).toBe(10);
    expect(s[0]).toBe(0);
  });
});

describe('scroll state', () => {
  it('endpoints', () => {
    expect(scrollState(0)).toEqual({ order: 0, chaos: 1, fire: 0 });
    expect(scrollState(1)).toEqual({ order: 1, chaos: 0, fire: 1 });
    expect(scrollState(-5)).toEqual(scrollState(0));
    expect(scrollState(7)).toEqual(scrollState(1));
  });
  it('smoothstep midpoint', () => { expect(smoothstep(0.5)).toBeCloseTo(0.5); });
});

describe('quality', () => {
  it('tiers', () => {
    expect(pickQuality({ width: 1440, reducedMotion: false })).toEqual({ neurons: 200, pulses: 70, maxDpr: 2, animate: true });
    expect(pickQuality({ width: 375, reducedMotion: false }).neurons).toBe(90);
    expect(pickQuality({ width: 1440, reducedMotion: false, deviceMemory: 4 }).neurons).toBe(90);
    expect(pickQuality({ width: 1440, reducedMotion: true }).animate).toBe(false);
  });
});
