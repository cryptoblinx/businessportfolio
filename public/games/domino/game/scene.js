// La mesa en 3D: paño, borde de madera, fichas que caen a su sitio y una cámara que encuadra sola.
import * as THREE from 'three';
import { layoutLine, boundsOf } from './layout.js';
import { makeTileMesh, TILE } from './tiles3d.js';

const TILT = THREE.MathUtils.degToRad(54);
const FOV = 38;
const DROP_MS = 380;
const MIN_VIEW = { width: 9, depth: 7 };
const TABLE_DEPTH = 22;
const PORTRAIT_HALF_WIDTH = 4.5;
const LANDSCAPE_HALF_WIDTH = 8;

function roundedRect(width, depth, radius) {
  const shape = new THREE.Shape();
  const x = -width / 2;
  const y = -depth / 2;
  shape.moveTo(x + radius, y);
  shape.lineTo(x + width - radius, y);
  shape.quadraticCurveTo(x + width, y, x + width, y + radius);
  shape.lineTo(x + width, y + depth - radius);
  shape.quadraticCurveTo(x + width, y + depth, x + width - radius, y + depth);
  shape.lineTo(x + radius, y + depth);
  shape.quadraticCurveTo(x, y + depth, x, y + depth - radius);
  shape.lineTo(x, y + radius);
  shape.quadraticCurveTo(x, y, x + radius, y);
  return shape;
}

function feltTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const ctx = canvas.getContext('2d');
  const glow = ctx.createRadialGradient(128, 110, 20, 128, 128, 190);
  glow.addColorStop(0, '#2f8f66');
  glow.addColorStop(1, '#174c36');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, 256, 256);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function buildTable(halfWidth) {
  const group = new THREE.Group();
  const width = 2 * (halfWidth + 2.4);
  const wood = new THREE.Mesh(
    new THREE.ExtrudeGeometry(roundedRect(width + 1.6, TABLE_DEPTH + 1.6, 2.2), { depth: 0.7, bevelEnabled: false }),
    new THREE.MeshStandardMaterial({ color: 0x6a4222, roughness: 0.7 }),
  );
  wood.rotation.x = Math.PI / 2;
  wood.position.y = -0.02;
  wood.receiveShadow = true;
  const feltGeometry = new THREE.ShapeGeometry(roundedRect(width, TABLE_DEPTH, 1.6));
  // La textura cubre todo el paño.
  const uv = feltGeometry.attributes.uv;
  for (let i = 0; i < uv.count; i++) {
    uv.setXY(i, uv.getX(i) / width + 0.5, uv.getY(i) / TABLE_DEPTH + 0.5);
  }
  const felt = new THREE.Mesh(feltGeometry, new THREE.MeshStandardMaterial({ map: feltTexture(), roughness: 0.95 }));
  felt.rotation.x = -Math.PI / 2;
  felt.receiveShadow = true;
  group.add(wood, felt);
  return group;
}

export function createScene(canvas, { onLand = () => {} } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 200);
  scene.add(new THREE.HemisphereLight(0xfff4dc, 0x1a2238, 1.25));
  const sun = new THREE.DirectionalLight(0xffffff, 1.5);
  sun.position.set(-6, 14, 8);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -14, right: 14, top: 14, bottom: -14, near: 1, far: 40 });
  scene.add(sun);

  let halfWidth = LANDSCAPE_HALF_WIDTH;
  let table = buildTable(halfWidth);
  scene.add(table);
  const tileGroup = new THREE.Group();
  scene.add(tileGroup);

  const meshes = new Map(); // clave de ficha -> malla
  const drops = [];
  let seatDirs = [];
  let lastHand = null;
  let anchors = { L: { x: 0, z: 0 }, R: { x: 0, z: 0 } };
  const view = { x: 0, z: 0, dist: 20 };
  const goal = { x: 0, z: 0, dist: 20 };
  let snap = true;

  function setMode(mode) {
    seatDirs = mode === 4
      ? [{ x: 0, z: 1 }, { x: 1, z: 0 }, { x: 0, z: -1 }, { x: -1, z: 0 }]
      : [{ x: 0, z: 1 }, { x: 0, z: -1 }];
  }

  function aim(bounds) {
    // El ancho se ve siempre entero y centrado: así la cámara casi no se mueve al crecer la hilera.
    // A los lados (en horizontal) y arriba se deja sitio para las caras de los jugadores.
    const sidePad = camera.aspect < 1 ? 1.5 : 5;
    const width = Math.max(2 * (halfWidth + 1) + sidePad, MIN_VIEW.width);
    const minZ = bounds.minZ - 2.4;
    const maxZ = bounds.maxZ + 1;
    const depth = Math.max(maxZ - minZ, MIN_VIEW.depth);
    const half = Math.tan(THREE.MathUtils.degToRad(FOV / 2));
    const fitWidth = (width / 2) / (half * camera.aspect);
    const fitDepth = (depth / 2) * Math.sin(TILT) / half + (depth / 2) * Math.cos(TILT);
    goal.x = 0;
    goal.z = (minZ + maxZ) / 2;
    goal.dist = Math.max(fitWidth, fitDepth) * 1.08;
  }

  function placeCamera() {
    camera.position.set(view.x, Math.sin(TILT) * view.dist, view.z + Math.cos(TILT) * view.dist);
    camera.lookAt(view.x, 0, view.z);
  }

  // Dibuja la hilera de una mano. Las fichas nuevas caen desde el lado de quien jugó.
  function setLine(hand, { animate = true } = {}) {
    lastHand = hand;
    const layout = layoutLine(hand.line, hand.origin, { halfWidth });
    anchors = layout.anchors;
    const wanted = new Set(layout.placements.map((p) => `${p.tile.lo}-${p.tile.hi}`));
    for (const [id, mesh] of meshes) {
      if (!wanted.has(id)) {
        tileGroup.remove(mesh);
        mesh.userData.face.dispose();
        meshes.delete(id);
      }
    }
    const lastPlay = [...hand.log].reverse().find((entry) => entry.type === 'play');
    for (const place of layout.placements) {
      const id = `${place.tile.lo}-${place.tile.hi}`;
      let mesh = meshes.get(id);
      const isNew = !mesh;
      if (isNew) {
        mesh = makeTileMesh(place.a, place.b);
        meshes.set(id, mesh);
        tileGroup.add(mesh);
      }
      mesh.rotation.y = Math.atan2(-place.az, place.ax);
      const target = new THREE.Vector3(place.x, TILE.thick / 2, place.z);
      const fresh = isNew && animate && lastPlay && `${lastPlay.tile.lo}-${lastPlay.tile.hi}` === id;
      if (fresh) {
        const from = seatDirs[lastPlay.seat] || { x: 0, z: 1 };
        const start = new THREE.Vector3(place.x + from.x * 7, 3.2, place.z + from.z * 7);
        mesh.position.copy(start);
        drops.push({ mesh, start, target, began: performance.now(), landed: false });
      } else if (!drops.some((d) => d.mesh === mesh)) {
        mesh.position.copy(target);
      }
    }
    aim(boundsOf(layout.placements));
    if (!animate) snap = true;
  }

  function resize() {
    const box = canvas.parentElement.getBoundingClientRect();
    const width = Math.max(1, Math.floor(box.width));
    const height = Math.max(1, Math.floor(box.height));
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    const wantedHalf = width < height ? PORTRAIT_HALF_WIDTH : LANDSCAPE_HALF_WIDTH;
    if (wantedHalf !== halfWidth) {
      halfWidth = wantedHalf;
      scene.remove(table);
      table = buildTable(halfWidth);
      scene.add(table);
    }
    if (lastHand) setLine(lastHand, { animate: false });
    else aim(boundsOf([]));
    snap = true;
  }

  // Punto de la pantalla (en píxeles del escenario) donde iría la próxima ficha de cada punta.
  function anchorOnScreen(side) {
    const point = new THREE.Vector3(anchors[side].x, TILE.thick, anchors[side].z).project(camera);
    const box = canvas.getBoundingClientRect();
    return { x: (point.x + 1) / 2 * box.width, y: (1 - point.y) / 2 * box.height };
  }

  function frame(now) {
    const ease = snap ? 1 : 0.07;
    view.x += (goal.x - view.x) * ease;
    view.z += (goal.z - view.z) * ease;
    view.dist += (goal.dist - view.dist) * ease;
    snap = false;
    placeCamera();
    for (let i = drops.length - 1; i >= 0; i--) {
      const drop = drops[i];
      const t = Math.min(1, (now - drop.began) / DROP_MS);
      const eased = 1 - (1 - t) ** 3;
      drop.mesh.position.lerpVectors(drop.start, drop.target, eased);
      drop.mesh.position.y = drop.target.y + (1 - eased) * 3 + (t > 0.85 ? Math.sin((t - 0.85) / 0.15 * Math.PI) * 0.08 : 0);
      if (t >= 0.85 && !drop.landed) { drop.landed = true; onLand(); }
      if (t >= 1) {
        drop.mesh.position.copy(drop.target);
        drops.splice(i, 1);
      }
    }
    renderer.render(scene, camera);
  }

  function clear() {
    for (const mesh of meshes.values()) {
      tileGroup.remove(mesh);
      mesh.userData.face.dispose();
    }
    meshes.clear();
    drops.length = 0;
    lastHand = null;
    aim(boundsOf([]));
    snap = true;
  }

  setMode(4);
  resize();
  return { setMode, setLine, resize, frame, clear, anchorOnScreen };
}
