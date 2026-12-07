import { describe, it, expect } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

const DOMINO = path.resolve(process.env.GAMES_HOME ?? '..', 'domino-game/src/index.html');
import { rewriteImportMap } from '../../lib/import-map.mjs';

describe('rewriteImportMap', () => {
  it.skipIf(!existsSync(DOMINO))('points the real domino page at the bundled three.js', () => {
    const html = readFileSync(DOMINO, 'utf8');
    const out = rewriteImportMap(html, '/games/domino/');
    expect(out).toContain('"/games/domino/vendor/three/three.module.min.js"');
    expect(out).not.toContain('node_modules');
  });
  it('rewrites addon paths too', () => {
    const out = rewriteImportMap('{"three/addons/": "/node_modules/three/examples/jsm/"}', '/games/x/');
    expect(out).toBe('{"three/addons/": "/games/x/vendor/three/addons/"}');
  });
  it('leaves pages without node_modules untouched', () => {
    expect(rewriteImportMap('<p>hi</p>', '/games/x/')).toBe('<p>hi</p>');
  });
});
