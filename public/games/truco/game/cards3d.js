// Cartas en 3D: una lámina con la imagen pixelada de la carta, sin suavizar. Las piezas llevan un marco dorado.
import * as THREE from 'three';

export const CARD = { width: 1.5, depth: 2.32, thick: 0.035 };
const geometry = new THREE.BoxGeometry(CARD.width, CARD.thick, CARD.depth);
const frameGeometry = new THREE.BoxGeometry(CARD.width + 0.2, CARD.thick * 0.6, CARD.depth + 0.2);
const edge = new THREE.MeshStandardMaterial({ color: 0xe9dfc6, roughness: 0.6 });
const gold = new THREE.MeshStandardMaterial({ color: 0xf3b23a, roughness: 0.4, emissive: 0x7a4f08, emissiveIntensity: 0.5 });
const loader = new THREE.TextureLoader();
const materials = new Map();

function material(name) {
  if (!materials.has(name)) {
    const texture = loader.load(`./assets/cartas/${name}.png`);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.magFilter = THREE.NearestFilter; // se ven los puntos del dibujo
    materials.set(name, new THREE.MeshStandardMaterial({ map: texture, roughness: 0.6 }));
  }
  return materials.get(name);
}

// gold: marco dorado de las piezas. faceDown: boca abajo. (label ya no se pinta en la mesa: va en tu mano.)
export function makeCardMesh(card, { gold: isPiece = false, faceDown = false } = {}) {
  const back = material('dorso');
  const top = faceDown || !card ? back : material(`${card.s}${card.n}`);
  // Orden de caras de la caja: +x, -x, +y (arriba), -y, +z, -z.
  const mesh = new THREE.Mesh(geometry, [edge, edge, top, back, edge, edge]);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  if (isPiece && !faceDown) {
    const frame = new THREE.Mesh(frameGeometry, gold);
    frame.position.y = -CARD.thick * 0.3;
    mesh.add(frame);
  }
  return mesh;
}
