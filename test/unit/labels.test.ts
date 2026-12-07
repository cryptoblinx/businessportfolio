import { describe, it, expect } from 'vitest';
import { labelVisibility } from '../../src/scene/labels';
import { scrollState } from '../../src/scene/scroll-state';

const free = { left: 0, top: 500, right: 300, bottom: 700 };
const base = { screen: { x: 800, y: 100, z: 0.5 }, blocked: free, index: 2, timeMs: 0 };

describe('labelVisibility', () => {
  it('shows complaints while chaotic, tilted', () => {
    const v = labelVisibility({ ...base, state: scrollState(0) });
    expect(v.mode).toBe('chaos');
    expect(v.tiltDeg).not.toBe(0);
  });
  it('shows roles once the brain fires, straight', () => {
    const v = labelVisibility({ ...base, state: scrollState(1) });
    expect(v).toEqual({ opacity: 0.95, mode: 'ok', tiltDeg: 0 });
  });
  it('is hidden in the middle of the transition', () => {
    expect(labelVisibility({ ...base, state: scrollState(0.6) }).mode).toBe('hidden');
  });
  it('never covers the name and headline', () => {
    const v = labelVisibility({ ...base, screen: { x: 100, y: 600, z: 0.5 }, state: scrollState(1) });
    expect(v.opacity).toBe(0);
  });
  it('is hidden behind the camera', () => {
    expect(labelVisibility({ ...base, screen: { x: 800, y: 100, z: 1.2 }, state: scrollState(1) }).mode).toBe('hidden');
  });
});
