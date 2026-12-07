import type { scrollState } from './scroll-state';

type State = ReturnType<typeof scrollState>;
interface Box { left: number; top: number; right: number; bottom: number }

const MARGIN = 24;

export function labelVisibility(args: { state: State; screen: { x: number; y: number; z: number }; blocked: Box; index: number; timeMs: number }): { opacity: number; mode: 'chaos' | 'ok' | 'hidden'; tiltDeg: number } {
  const { state, screen, blocked, index, timeMs } = args;
  if (screen.z >= 1) return { opacity: 0, mode: 'hidden', tiltDeg: 0 };
  const covers = screen.x > blocked.left - MARGIN && screen.x < blocked.right + MARGIN && screen.y > blocked.top - MARGIN && screen.y < blocked.bottom + MARGIN;
  if (state.chaos > 0) {
    const flicker = Math.max(0, Math.sin(timeMs * 0.0009 * (1 + index * 0.37) + index * 2.1));
    return { opacity: covers ? 0 : state.chaos * (0.15 + 0.75 * flicker), mode: 'chaos', tiltDeg: Math.sin(index * 7.3) * 7 };
  }
  if (state.fire > 0.3) return { opacity: covers ? 0 : Math.min(1, state.fire) * 0.95, mode: 'ok', tiltDeg: 0 };
  return { opacity: 0, mode: 'hidden', tiltDeg: 0 };
}
