import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';

const MODEL_PATH = './assets/models/';
const loader = new GLTFLoader();
const cache = new Map();

function loadScene(file) {
  if (!cache.has(file)) {
    cache.set(file, loader.loadAsync(MODEL_PATH + file));
  }
  return cache.get(file);
}

const recoloured = new Map();
const MIN_SATURATION = 0.45;
const MIN_LIGHTNESS = 0.12;

function hueOf(red, green, blue, max, delta) {
  if (max === red) return (((green - blue) / delta) % 6 + 6) % 6 * 60;
  if (max === green) return ((blue - red) / delta + 2) * 60;
  return ((red - green) / delta + 4) * 60;
}

function hslToRgb(hue, saturation, lightness) {
  const chroma = (1 - Math.abs(2 * lightness - 1)) * saturation;
  const channel = (offset) => {
    const k = (offset + hue / 30) % 12;
    return lightness - (chroma / 2) * Math.max(-1, Math.min(k - 3, 9 - k, 1)) * 2;
  };
  return [channel(0), channel(8), channel(4)];
}

// Repaints the strongly coloured parts of a texture (hats and ties) so one cat model can dress
// differently. `rules` is a list of { from: [startHue, endHue], to: hue } in degrees.
function recolourTexture(map, rules) {
  const { width, height } = map.image;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d', { willReadFrequently: true });
  context.drawImage(map.image, 0, 0);
  const pixels = context.getImageData(0, 0, width, height);
  const data = pixels.data;
  for (let index = 0; index < data.length; index += 4) {
    const red = data[index] / 255;
    const green = data[index + 1] / 255;
    const blue = data[index + 2] / 255;
    const max = Math.max(red, green, blue);
    const delta = max - Math.min(red, green, blue);
    const lightness = max - delta / 2;
    if (delta === 0 || lightness < MIN_LIGHTNESS) continue;
    const saturation = delta / (1 - Math.abs(2 * lightness - 1));
    const hue = hueOf(red, green, blue, max, delta);
    const rule = rules.find(({ from, minSaturation = MIN_SATURATION }) => (
      saturation >= minSaturation
      && (from[0] <= from[1] ? hue >= from[0] && hue <= from[1] : hue >= from[0] || hue <= from[1])
    ));
    if (!rule) continue;
    const [newRed, newGreen, newBlue] = hslToRgb(rule.to, Math.min(1, saturation), lightness);
    data[index] = newRed * 255;
    data[index + 1] = newGreen * 255;
    data[index + 2] = newBlue * 255;
  }
  context.putImageData(pixels, 0, 0);
  const texture = new THREE.CanvasTexture(canvas);
  texture.flipY = map.flipY;
  texture.colorSpace = map.colorSpace;
  texture.wrapS = map.wrapS;
  texture.wrapT = map.wrapT;
  return texture;
}

function applyOutfit(model, file, outfit) {
  model.traverse((node) => {
    if (!node.isMesh || !node.material.map) return;
    const key = `${file}|${outfit.id}|${node.material.map.uuid}`;
    if (!recoloured.has(key)) recoloured.set(key, recolourTexture(node.material.map, outfit.rules));
    node.material = node.material.clone();
    node.material.map = recoloured.get(key);
  });
}

// Loads a model, scales it to `height` metres, centres it and stands it on the floor.
// Each call returns its own copy, so the same file can be placed many times.
// `outfit` ({ id, rules }) repaints hat and tie colours; see recolourTexture.
export async function loadModel(file, height, outfit = null) {
  const gltf = await loadScene(file);
  // SkeletonUtils keeps bones bound to the copy, so rigged models can be reused too.
  const model = cloneSkinned(gltf.scene);
  if (outfit) applyOutfit(model, file, outfit);
  model.traverse((node) => { if (node.isSkinnedMesh) node.frustumCulled = false; });
  model.position.set(0, 0, 0);
  model.scale.setScalar(1);
  const bounds = new THREE.Box3().setFromObject(model);
  const size = bounds.getSize(new THREE.Vector3());
  const scale = height / size.y;
  model.scale.setScalar(scale);
  bounds.setFromObject(model);
  const center = bounds.getCenter(new THREE.Vector3());
  model.position.set(-center.x, -bounds.min.y, -center.z);

  const holder = new THREE.Group();
  holder.add(model);
  holder.userData.animations = gltf.animations;
  holder.userData.size = { width: size.x * scale, height, depth: size.z * scale };
  return holder;
}
