/**
 * The games load three.js from node_modules during development. In the portfolio they carry
 * their own copy under <base>vendor/three/, so the import map has to point there.
 * @param {string} html
 * @param {string} base e.g. '/games/domino/'
 * @returns {string}
 */
export function rewriteImportMap(html, base) {
  return html
    .replaceAll('/node_modules/three/build/three.module.js', `${base}vendor/three/three.module.min.js`)
    .replaceAll('/node_modules/three/examples/jsm/', `${base}vendor/three/addons/`);
}
