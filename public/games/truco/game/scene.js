// La mesa en 3D: paño, borde de madera, el mazo con la vira y las cartas jugadas delante de cada uno.
import * as THREE from 'three';
import { makeCardMesh, CARD } from './cards3d.js';
import { isPerico, isPerica, id } from '../rules/cards.js';
import { cardLabel } from './carddom.js';

const TILT = THREE.MathUtils.degToRad(56);
const FOV = 38;
const DROP_MS = 340;
const TABLE = { width: 15, depth: 13 };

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

// Dónde deja sus cartas cada asiento (0 tú, 1 derecha, 2 enfrente, 3 izquierda) y hacia dónde las va corriendo.
function slots(portrait) {
  const side = portrait ? 2.0 : 3.6;
  const near = portrait ? 2.9 : 2.3;
  return [
    { x: 0, z: near, dx: 1 },
    { x: side, z: 0, dx: 1 },
    { x: 0, z: -near, dx: 1 },
    { x: -side, z: 0, dx: -1 },
  ];
}
const FROM = [{ x: 0, z: 7 }, { x: 8, z: 0 }, { x: 0, z: -7 }, { x: -8, z: 0 }];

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
  Object.assign(sun.shadow.camera, { left: -12, right: 12, top: 12, bottom: -12, near: 1, far: 40 });
  scene.add(sun, buildTable());

  const group = new THREE.Group();
  scene.add(group);
  const meshes = new Map(); // "vuelta:asiento" -> mallas
  const drops = [];
  let portrait = false;
  let lastHand = null;

  function clearCards() {
    group.clear();
    meshes.clear();
    drops.length = 0;
  }

  const looks = (card, vira) => ({ label: cardLabel(card, vira), gold: isPerico(card, vira) || isPerica(card, vira) });

  function addDeck(hand) {
    // El mazo con la vira queda entre el pie (que reparte) y el mano (que sale), a la derecha del pie.
    // En vertical las esquinas de abajo quedan muy cerca de la cámara: el mazo se arrima un poco al centro.
    const far = { x: portrait ? 2.9 : 5.0, z: portrait ? 3.7 : 3.3 };
    const corners = [{ x: far.x, z: far.z }, { x: far.x, z: -far.z }, { x: -far.x, z: -far.z }, { x: -far.x, z: far.z }];
    const corner = corners[hand.pie];
    const vira = makeCardMesh(hand.vira);
    vira.position.set(corner.x - Math.sign(corner.x) * 0.9, CARD.thick / 2, corner.z);
    vira.rotation.y = Math.PI / 2;
    group.add(vira);
    for (let i = 0; i < 6; i++) {
      const card = makeCardMesh(null, { faceDown: true });
      card.position.set(corner.x, CARD.thick * (i + 1.5), corner.z);
      group.add(card);
    }
  }

  // Dibuja el estado de la mano. La carta recién jugada cae desde el lado de quien la jugó.
  function setHand(hand, options = {}) {
    let animate = options.animate !== false;
    // Al acabar la mano se destapan las cartas de un "matar tapado": se redibuja todo.
    const ended = lastHand && lastHand.status === 'playing' && hand.status !== 'playing';
    if (!lastHand || lastHand.vira !== hand.vira || hand.log.length < lastHand.log.length || ended) {
      clearCards();
      addDeck(hand);
      if (ended) animate = false;
    }
    lastHand = hand;
    const places = slots(portrait);
    hand.rounds.forEach((round, r) => round.forEach((play) => {
      const key = `${r}:${play.seat}`;
      if (meshes.has(key)) return;
      const slot = places[play.seat];
      const x = slot.x + slot.dx * r * 0.62;
      const y = CARD.thick / 2 + r * CARD.thick * 1.2;
      const made = [];
      if (play.under) {
        const under = makeCardMesh(null, { faceDown: true });
        under.position.set(x + 0.28, y, slot.z - 0.3);
        group.add(under);
        made.push(under);
      }
      // Las pasadas van siempre boca abajo; las de un "matar tapado", hasta que acaba la mano.
      const faceDown = Boolean(play.down) || ((play.tapado || play.hidden) && hand.status === 'playing');
      const mesh = makeCardMesh(play.card, { ...(play.card ? looks(play.card, hand.vira) : {}), faceDown });
      const target = new THREE.Vector3(x, y + (play.under ? CARD.thick * 1.2 : 0), slot.z);
      mesh.rotation.y = (play.seat % 2 ? 0.1 : -0.06) * (r + 1);
      group.add(mesh);
      made.push(mesh);
      meshes.set(key, made);
      const last = hand.log[hand.log.length - 1];
      const fresh = animate && last && last.type === 'play' && last.seat === play.seat && id(last.card) === id(play.card);
      if (fresh) {
        const from = FROM[play.seat];
        const start = new THREE.Vector3(from.x, 2.6, from.z);
        mesh.position.copy(start);
        drops.push({ mesh, start, target, began: performance.now(), landed: false });
      } else {
        mesh.position.copy(target);
      }
    }));
  }

  function resize() {
    const box = canvas.parentElement.getBoundingClientRect();
    const width = Math.max(1, Math.floor(box.width));
    const height = Math.max(1, Math.floor(box.height));
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    const nowPortrait = width < height;
    const viewWidth = nowPortrait ? 8.4 : 12.5;
    const viewDepth = nowPortrait ? 11.5 : 8.2;
    const half = Math.tan(THREE.MathUtils.degToRad(FOV / 2));
    const fitWidth = (viewWidth / 2) / (half * camera.aspect);
    const fitDepth = (viewDepth / 2) * Math.sin(TILT) / half + (viewDepth / 2) * Math.cos(TILT);
    const dist = Math.max(fitWidth, fitDepth) * 1.05;
    const targetZ = nowPortrait ? -0.6 : -0.4;
    camera.position.set(0, Math.sin(TILT) * dist, targetZ + Math.cos(TILT) * dist);
    camera.lookAt(0, 0, targetZ);
    if (nowPortrait !== portrait) {
      portrait = nowPortrait;
      if (lastHand) {
        const hand = lastHand;
        lastHand = null;
        setHand(hand, { animate: false });
      }
    }
  }

  function frame(now) {
    for (let i = drops.length - 1; i >= 0; i--) {
      const drop = drops[i];
      const t = Math.min(1, (now - drop.began) / DROP_MS);
      const eased = 1 - (1 - t) ** 3;
      drop.mesh.position.lerpVectors(drop.start, drop.target, eased);
      drop.mesh.position.y = drop.target.y + (1 - eased) * 2.6;
      if (t >= 0.85 && !drop.landed) { drop.landed = true; onLand(); }
      if (t >= 1) {
        drop.mesh.position.copy(drop.target);
        drops.splice(i, 1);
      }
    }
    renderer.render(scene, camera);
  }

  resize();
  return { setHand, resize, frame, clear: () => { clearCards(); lastHand = null; } };
}
