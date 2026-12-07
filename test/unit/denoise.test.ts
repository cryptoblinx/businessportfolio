import { describe, it, expect } from 'vitest';
import { denoise, trainingPhase } from '../../src/scene/denoise';

describe('denoise', () => {
  const src = new Uint8ClampedArray([10, 20, 30, 255, 200, 100, 50, 255]);
  it('noise 0 copies the image', () => {
    const out = new Uint8ClampedArray(8);
    denoise(src, out, 0, () => 0.5);
    expect([...out]).toEqual([...src]);
  });
  it('noise 1 is pure noise with opaque alpha', () => {
    const out = new Uint8ClampedArray(8);
    denoise(src, out, 1, () => 0);
    expect([...out]).toEqual([0, 0, 0, 255, 0, 0, 0, 255]);
  });
});

describe('trainingPhase', () => {
  it('starts at zero', () => { expect(trainingPhase(0)).toEqual({ progress: 0, outputIndex: 0 }); });
  it('finishes each cycle and rotates outputs', () => { expect(trainingPhase(14 + 13)).toEqual({ progress: 1, outputIndex: 1 }); });
  it('wraps after three outputs', () => { expect(trainingPhase(14 * 3 + 1).outputIndex).toBe(0); });
});
