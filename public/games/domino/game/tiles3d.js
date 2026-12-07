// Fichas en 3D: una caja color marfil con la cara de pintas pintada en un lienzo.
import * as THREE from 'three';
import { PIP_CELLS } from './tiledom.js';

export const TILE = { long: 2, short: 1, thick: 0.34 };
const FACE_PX = 128;
const IVORY = '#f6efdc';
const INK = '#1c1a17';

const geometry = new THREE.BoxGeometry(TILE.long * 0.96, TILE.thick, TILE.short * 0.96);
const sideMaterial = new THREE.MeshStandardMaterial({ color: 0xe9dfc6, roughness: 0.45 });
const backMaterial = new THREE.MeshStandardMaterial({ color: 0xcfc3a4, roughness: 0.6 });
const faceCache = new Map();

function drawHalf(ctx, value, offsetX) {
  const pad = FACE_PX * 0.2;
  const step = (FACE_PX - 2 * pad) / 2;
  ctx.fillStyle = INK;
  for (const cell of PIP_CELLS[value]) {
    const col = cell % 3;
    const row = Math.floor(cell / 3);
    ctx.beginPath();
    ctx.arc(offsetX + pad + col * step, pad + row * step, FACE_PX * 0.085, 0, Math.PI * 2);
    ctx.fill();
  }
}

// La cara muestra "a" en la mitad izquierda (-x) y "b" en la derecha (+x).
function faceMaterial(a, b) {
  const id = `${a}-${b}`;
  if (faceCache.has(id)) return faceCache.get(id);
  const canvas = document.createElement('canvas');
  canvas.width = FACE_PX * 2;
  canvas.height = FACE_PX;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = IVORY;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  drawHalf(ctx, a, 0);
  drawHalf(ctx, b, FACE_PX);
  ctx.strokeStyle = '#b7ac90';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(FACE_PX, FACE_PX * 0.14);
  ctx.lineTo(FACE_PX, FACE_PX * 0.86);
  ctx.stroke();
  ctx.fillStyle = '#c9a44a';
  ctx.beginPath();
  ctx.arc(FACE_PX, FACE_PX / 2, FACE_PX * 0.05, 0, Math.PI * 2);
  ctx.fill();
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  const material = new THREE.MeshStandardMaterial({ map: texture, roughness: 0.35 });
  faceCache.set(id, material);
  return material;
}

export function makeTileMesh(a, b) {
  // Orden de caras de la caja: +x, -x, +y (arriba), -y, +z, -z.
  const face = faceMaterial(a, b).clone();
  const mesh = new THREE.Mesh(geometry, [sideMaterial, sideMaterial, face, backMaterial, sideMaterial, sideMaterial]);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.userData.face = face;
  return mesh;
}
