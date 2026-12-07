// La mesa en 3D: paño, borde de madera, las cartas de la mesa en su sitio y el mazo junto a quien reparte.
// Las cartas son las imágenes pixeladas; se agrandan sin suavizar para que conserven su dibujo.
import * as THREE from 'three';
import { id } from '../rules/cantos.js';

const TILT = THREE.MathUtils.degToRad(58);
const FOV = 38;
const MOVE_MS = 330;
const TABLE = { width: 15, depth: 13 };
export const CARD = { width: 1.46, depth: 2.26, thick: 0.04 };
const COLS = 4;
const GAP = { x: 1.72, z: 2.5 };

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

function buildTable() {
  const group = new THREE.Group();
  const wood = new THREE.Mesh(
    new THREE.ExtrudeGeometry(roundedRect(TABLE.width + 1.6, TABLE.depth + 1.6, 2.2), { depth: 0.7, bevelEnabled: false }),
    new THREE.MeshStandardMaterial({ color: 0x6a4222, roughness: 0.7 }),
  );
  wood.rotation.x = Math.PI / 2;
  wood.position.y = -0.02;
  wood.receiveShadow = true;
  const feltGeometry = new THREE.ShapeGeometry(roundedRect(TABLE.width, TABLE.depth, 1.6));
  const uv = feltGeometry.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / TABLE.width + 0.5, uv.getY(i) / TABLE.depth + 0.5);
  const felt = new THREE.Mesh(feltGeometry, new THREE.MeshStandardMaterial({ map: feltTexture(), roughness: 0.95 }));
  felt.rotation.x = -Math.PI / 2;
  felt.receiveShadow = true;
  group.add(wood, felt);
  return group;
}

// Desde dónde llega (y hacia dónde se va) una carta de cada asiento, según cuántos juegan.
function sides(players) {
  const bottom = { x: 0, z: 7.5 };
  const top = { x: 0, z: -7.5 };
  const right = { x: 8, z: -2 };
  const left = { x: -8, z: -2 };
  if (players === 2) return [bottom, top];
  if (players === 3) return [bottom, right, left];
  return [bottom, right, top, left];
}

export function createScene(canvas, { onLand = () => {} } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 200);
  scene.add(new THREE.HemisphereLight(0xfff4dc, 0x1a2238, 1.3));
  const sun = new THREE.DirectionalLight(0xffffff, 1.4);
  sun.position.set(-6, 14, 8);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -12, right: 12, top: 12, bottom: -12, near: 1, far: 40 });
  scene.add(sun, buildTable());

  const group = new THREE.Group();
  const deckGroup = new THREE.Group();
  scene.add(group, deckGroup);

  const loader = new THREE.TextureLoader();
  const geometry = new THREE.BoxGeometry(CARD.width, CARD.thick, CARD.depth);
  const edge = new THREE.MeshStandardMaterial({ color: 0xe9dfc6, roughness: 0.6 });
  const materials = new Map();
  function material(name) {
    if (!materials.has(name)) {
      const texture = loader.load(`./assets/cartas/${name}.png`);
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.magFilter = THREE.NearestFilter; // sin suavizar: se ven los puntos del dibujo
      materials.set(name, new THREE.MeshStandardMaterial({ map: texture, roughness: 0.6 }));
    }
    return materials.get(name);
  }
  function cardMesh(name) {
    const mesh = new THREE.Mesh(geometry, [edge, edge, material(name), material('dorso'), edge, edge]);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
  }

  const onTable = new Map(); // id de carta -> { mesh, slot }
  const moving = [];
  let players = 4;
  let handKey = '';
  let portrait = false;

  const slotPosition = (slot) => new THREE.Vector3(
    ((slot % COLS) - (COLS - 1) / 2) * GAP.x,
    CARD.thick / 2,
    (Math.floor(slot / COLS) - 1) * GAP.z,
  );
  const freeSlot = () => {
    const used = new Set([...onTable.values()].map((entry) => entry.slot));
    let slot = 0;
    while (used.has(slot)) slot += 1;
    return slot;
  };
  const edgeOf = (seat) => { const s = sides(players)[seat] || { x: 0, z: 7.5 }; return new THREE.Vector3(s.x, 1.6, s.z); };

  function glide(mesh, to, { then = null, sound = false, delay = 0 } = {}) {
    moving.push({ mesh, from: mesh.position.clone(), to, began: performance.now() + delay, then, sound, done: false });
  }

  function drawDeck(match) {
    deckGroup.clear();
    if (!match.deck.length) return;
    const side = sides(players)[match.dealer];
    // En vertical la mesa es estrecha: el mazo se arrima para que no se corte.
    const reach = portrait ? 2.9 : 5.2;
    const at = { x: Math.sign(side.x || 1) * reach, z: side.z > 0 ? 3.9 : -4.4 };
    const layers = Math.max(1, Math.ceil(match.deck.length / 6));
    for (let i = 0; i < layers; i++) {
      const mesh = cardMesh('dorso');
      mesh.material = [edge, edge, material('dorso'), material('dorso'), edge, edge];
      mesh.position.set(at.x, CARD.thick * (i + 0.5) * 1.6, at.z);
      mesh.rotation.y = 0.12;
      deckGroup.add(mesh);
    }
  }

  // Pone la mesa como dice la partida. "event" es la última jugada, para animarla.
  function setMatch(match, event = null) {
    const key = `${match.handNo}`;
    if (key !== handKey || match.players !== players) {
      handKey = key;
      players = match.players;
      group.clear();
      onTable.clear();
      moving.length = 0;
    }
    drawDeck(match);
    const wanted = new Set(match.table.map(id));
    const played = event && event.type === 'play' ? event : null;
    const lifted = event && event.type === 'levante' ? event : null;

    // Cartas que salen de la mesa: se van hacia quien las recogió.
    const leaving = [...onTable.entries()].filter(([cardId]) => !wanted.has(cardId));
    const taker = played ? played.seat : lifted ? lifted.seat : match.lastCapturer ?? 0;
    let hop = 0;
    if (played && played.taken.length) {
      // La carta jugada cae sobre la que recoge y después se van todas juntas.
      const target = leaving.find(([cardId]) => cardId === played.taken[0]);
      const mesh = cardMesh(id(played.card));
      mesh.position.copy(edgeOf(played.seat));
      group.add(mesh);
      const landing = target ? target[1].mesh.position.clone().add(new THREE.Vector3(0.25, CARD.thick * 1.5, 0.3)) : slotPosition(0);
      hop = MOVE_MS;
      glide(mesh, landing, { sound: true, then: () => glide(mesh, edgeOf(taker), { delay: 180, then: () => group.remove(mesh) }) });
    }
    for (const [cardId, entry] of leaving) {
      onTable.delete(cardId);
      glide(entry.mesh, edgeOf(taker), { delay: hop + 180, then: () => group.remove(entry.mesh) });
    }
    // Cartas nuevas en la mesa.
    for (const card of match.table) {
      const cardId = id(card);
      if (onTable.has(cardId)) continue;
      const slot = freeSlot();
      const mesh = cardMesh(cardId);
      const target = slotPosition(slot);
      mesh.rotation.y = ((slot * 37) % 9 - 4) * 0.012;
      onTable.set(cardId, { mesh, slot });
      group.add(mesh);
      if (played && id(played.card) === cardId) {
        mesh.position.copy(edgeOf(played.seat));
        glide(mesh, target, { sound: true });
      } else if (event && event.type === 'deal') {
        mesh.position.copy(edgeOf(match.dealer));
        glide(mesh, target, { sound: true, delay: slot * 140 });
      } else {
        mesh.position.copy(target);
      }
    }
  }

  function resize() {
    const box = canvas.parentElement.getBoundingClientRect();
    const width = Math.max(1, Math.floor(box.width));
    const height = Math.max(1, Math.floor(box.height));
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    portrait = width < height;
    const viewWidth = portrait ? 8.2 : 12.5;
    const viewDepth = portrait ? 11 : 8.2;
    const half = Math.tan(THREE.MathUtils.degToRad(FOV / 2));
    const fitWidth = (viewWidth / 2) / (half * camera.aspect);
    const fitDepth = (viewDepth / 2) * Math.sin(TILT) / half + (viewDepth / 2) * Math.cos(TILT);
    const dist = Math.max(fitWidth, fitDepth) * 1.05;
    const targetZ = portrait ? -0.4 : -0.2;
    camera.position.set(0, Math.sin(TILT) * dist, targetZ + Math.cos(TILT) * dist);
    camera.lookAt(0, 0, targetZ);
  }

  function frame(now) {
    for (let i = moving.length - 1; i >= 0; i--) {
      const move = moving[i];
      if (now < move.began) continue;
      const t = Math.min(1, (now - move.began) / MOVE_MS);
      const eased = 1 - (1 - t) ** 3;
      move.mesh.position.lerpVectors(move.from, move.to, eased);
      move.mesh.position.y = move.from.y + (move.to.y - move.from.y) * eased + Math.sin(Math.PI * t) * 0.9;
      if (t >= 0.85 && move.sound && !move.done) { move.done = true; onLand(); }
      if (t >= 1) {
        move.mesh.position.copy(move.to);
        moving.splice(i, 1);
        if (move.then) move.then();
      }
    }
    renderer.render(scene, camera);
  }

  resize();
  return { setMatch, resize, frame, clear() { group.clear(); onTable.clear(); deckGroup.clear(); moving.length = 0; handKey = ''; } };
}
