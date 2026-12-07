import * as THREE from 'three';

// Small building blocks shared by the room builder and the cat gags.

export function box(width, height, depth, color, options = {}) {
  const material = new THREE.MeshStandardMaterial({ color, roughness: 0.8, ...options });
  return new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), material);
}

export function cssColor(hex) {
  return `#${hex.toString(16).padStart(6, '0')}`;
}

export function labelSprite(text, color = '#2b1b47', background = 'rgba(255,255,255,0.92)') {
  const canvas = document.createElement('canvas');
  canvas.width = 640;
  canvas.height = 128;
  const context = canvas.getContext('2d');
  context.fillStyle = background;
  context.beginPath();
  context.roundRect(8, 8, 624, 112, 28);
  context.fill();
  context.fillStyle = color;
  context.font = '700 54px "Trebuchet MS", sans-serif';
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.fillText(text, 320, 68, 600);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, depthTest: false }));
  sprite.scale.set(2.6, 0.52, 1);
  sprite.renderOrder = 5;
  return sprite;
}

export function colliderFor(size, x, z, quarterTurn = false) {
  const halfX = (quarterTurn ? size.depth : size.width) / 2;
  const halfZ = (quarterTurn ? size.width : size.depth) / 2;
  return { minX: x - halfX, maxX: x + halfX, minZ: z - halfZ, maxZ: z + halfZ };
}

export function squareCollider(x, z, half) {
  return { minX: x - half, maxX: x + half, minZ: z - half, maxZ: z + half };
}
