// Dónde va cada ficha de la hilera sobre la mesa. Puro, sin 3D, para poder probarlo.
// Unidades: una ficha mide 1 x 2. El eje x va a la derecha y el z hacia el jugador.
// El brazo derecho avanza a +x, al llegar al borde baja una ficha (hacia +z) y vuelve
// en sentido contrario; el izquierdo hace lo mismo hacia -x y hacia el fondo (-z).

const LONG = 2;
const SHORT = 1;
const ROW_GAP = 2;

function walkArm(entries, start, hx0, vz, halfWidth, arm) {
  const placed = [];
  let hx = hx0;
  let tip = { ...start };
  let afterTurn = false;
  // Hacia dónde apunta el eje a -> b de una ficha que avanza en la dirección dada.
  const axis = (dx, dz) => (arm === 'R' ? { ax: dx, az: dz } : { ax: -dx, az: -dz });
  for (const entry of entries) {
    const crosswise = entry.double && !afterTurn;
    const length = crosswise ? SHORT : LONG;
    if (Math.abs(tip.x + hx * length) > halfWidth) {
      // No cabe en la fila: esta ficha baja en vertical y la fila siguiente vuelve.
      placed.push({
        x: tip.x + hx * SHORT / 2, z: tip.z + vz * SHORT / 2, w: SHORT, d: LONG,
        ...axis(0, vz), entry,
      });
      tip = { x: tip.x + hx * SHORT, z: tip.z + vz * ROW_GAP };
      hx = -hx;
      afterTurn = true;
      continue;
    }
    placed.push({
      x: tip.x + hx * length / 2, z: tip.z,
      w: crosswise ? SHORT : LONG, d: crosswise ? LONG : SHORT,
      ...(crosswise ? axis(0, 1) : axis(hx, 0)), entry,
    });
    tip = { x: tip.x + hx * length, z: tip.z };
    afterTurn = false;
  }
  return { placed, next: { x: tip.x + hx, z: tip.z } };
}

export function layoutLine(line, origin, { halfWidth = 7 } = {}) {
  if (!line.length) return { placements: [], anchors: { L: { x: 0, z: 0 }, R: { x: 0, z: 0 } } };
  const mark = (p) => ({ tile: p.tile, a: p.a, b: p.b, double: p.tile.lo === p.tile.hi });
  const first = mark(line[origin]);
  const firstLength = first.double ? SHORT : LONG;
  const center = {
    x: 0, z: 0, w: firstLength, d: first.double ? LONG : SHORT,
    ax: first.double ? 0 : 1, az: first.double ? 1 : 0, entry: first,
  };
  const right = walkArm(line.slice(origin + 1).map(mark), { x: firstLength / 2, z: 0 }, 1, 1, halfWidth, 'R');
  const left = walkArm(line.slice(0, origin).reverse().map(mark), { x: -firstLength / 2, z: 0 }, -1, -1, halfWidth, 'L');
  const out = (p) => ({
    x: p.x, z: p.z, w: p.w, d: p.d, ax: p.ax, az: p.az,
    a: p.entry.a, b: p.entry.b, tile: p.entry.tile, double: p.entry.double,
  });
  return {
    placements: [...left.placed.map(out).reverse(), out(center), ...right.placed.map(out)],
    anchors: { L: left.next, R: right.next },
  };
}

export function boundsOf(placements) {
  if (!placements.length) return { minX: -1, maxX: 1, minZ: -1, maxZ: 1 };
  return placements.reduce((b, p) => ({
    minX: Math.min(b.minX, p.x - p.w / 2), maxX: Math.max(b.maxX, p.x + p.w / 2),
    minZ: Math.min(b.minZ, p.z - p.d / 2), maxZ: Math.max(b.maxZ, p.z + p.d / 2),
  }), { minX: Infinity, maxX: -Infinity, minZ: Infinity, maxZ: -Infinity });
}
