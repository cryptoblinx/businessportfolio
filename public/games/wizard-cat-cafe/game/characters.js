import * as THREE from 'three';
import { loadModel } from './models.js';

const HOP_SPEED = 9;
const HOP_HEIGHT = 0.14;
const WANDER_SPEED = 1.1;
const WAYPOINT_REACHED = 0.15;
const STOP_NEAR_PLAYER = 1.7;
const WALK_CLIP = 'walk';
const WALK_TIME_SCALE = 1.7;
const STROLL_TIME_SCALE = 0.85;
const ARM_BONES = /(Shoulder|Arm|Hand)/;
const LEG_BONES = /(UpLeg|Leg|Foot|Toe)/;
const LEG_SWING = 0.6;
// Where the sun sits, as [x, y, z]. The world lights the room from here and shadows fall away from it.
export const SUN_POSITION = [6, 12, 8];
const SHADOW_FLOOR_GAP = 0.01;
const SHADOW_OPACITY = 0.22;
const SHADOW_SPREAD = 0.3;
const SHADOW_FADE = 0.9;


function blobShadow(radius) {
  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(radius, 20),
    new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: SHADOW_OPACITY, depthWrite: false }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = SHADOW_FLOOR_GAP;
  return shadow;
}

// Keeps the shadow on the floor while the cat is in the air: it slides away from the sun,
// spreads out and gets fainter the higher the cat goes.
function settleShadow(cat) {
  const lift = cat.root.position.y + cat.body.position.y;
  const [sunX, sunY, sunZ] = SUN_POSITION;
  const worldX = (-sunX / sunY) * lift;
  const worldZ = (-sunZ / sunY) * lift;
  // The shadow hangs off the cat, which turns, so the slide is worked out in the cat's own axes.
  const turn = cat.root.rotation.y;
  cat.shadow.position.set(
    worldX * Math.cos(turn) - worldZ * Math.sin(turn),
    SHADOW_FLOOR_GAP - cat.root.position.y,
    worldX * Math.sin(turn) + worldZ * Math.cos(turn),
  );
  cat.shadow.scale.setScalar(1 + lift * SHADOW_SPREAD);
  cat.shadow.material.opacity = SHADOW_OPACITY / (1 + lift * SHADOW_FADE);
}

function alertBadge() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const context = canvas.getContext('2d');
  context.fillStyle = '#ff4d3d';
  context.beginPath();
  context.arc(64, 64, 56, 0, Math.PI * 2);
  context.fill();
  context.fillStyle = '#ffffff';
  context.font = '900 92px "Trebuchet MS", sans-serif';
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.fillText('!', 64, 70);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, depthTest: false }));
  sprite.scale.set(0.42, 0.42, 1);
  sprite.renderOrder = 6;
  return sprite;
}

// The walk clip is a human walk: arms drop to the sides and legs take long strides. On a fat cat
// in a robe that crushes the sleeves into the body and drags the hem into spikes. So the arms stay
// in the pose the cat was sculpted in, and the legs take shorter steps.
function tailorWalk(clip, model) {
  const tracks = [];
  for (const track of clip.tracks) {
    const [boneName, property] = track.name.split('.');
    if (property !== 'quaternion' && !(property === 'position' && /Hips$/.test(boneName))) continue;
    if (ARM_BONES.test(boneName)) continue;
    const bone = LEG_BONES.test(boneName) ? model.getObjectByName(boneName) : null;
    if (!bone) {
      tracks.push(track);
      continue;
    }
    const values = track.values.slice();
    const key = new THREE.Quaternion();
    for (let offset = 0; offset < values.length; offset += 4) {
      key.fromArray(values, offset);
      key.copy(bone.quaternion.clone().slerp(key, LEG_SWING)).toArray(values, offset);
    }
    tracks.push(new THREE.QuaternionKeyframeTrack(track.name, track.times, values));
  }
  return new THREE.AnimationClip(clip.name, clip.duration, tracks);
}

// Loads a cat model and wraps it with a shadow and an alert badge.
export async function loadCat(file, height = 1.05, outfit = null) {
  const model = await loadModel(file, height, outfit);

  const body = new THREE.Group();
  body.add(model);
  const root = new THREE.Group();
  const shadow = blobShadow(height * 0.38);
  root.add(body, shadow);

  const badge = alertBadge();
  badge.position.y = height + 0.4;
  badge.visible = false;
  root.add(badge);

  // Rigged cats (exported from Tripo with a walk clip) step properly; the rest hop.
  let mixer = null;
  let walk = null;
  const clip = model.userData.animations.find((entry) => entry.name === WALK_CLIP);
  if (clip) {
    mixer = new THREE.AnimationMixer(model);
    walk = mixer.clipAction(tailorWalk(clip, model));
    walk.timeScale = WALK_TIME_SCALE;
    walk.play();
    walk.paused = true;
  }

  return { root, body, shadow, badge, height, mixer, walk, lastTime: 0, phase: Math.random() * 6, moving: false };
}

export function faceTowards(cat, x, z) {
  cat.root.rotation.y = Math.atan2(x - cat.root.position.x, z - cat.root.position.z);
}

export function animateCat(cat, time) {
  poseCat(cat, time);
  settleShadow(cat);
}

function poseCat(cat, time) {
  if (cat.mixer) {
    const dt = time - cat.lastTime;
    cat.lastTime = time;
    cat.walk.paused = !cat.moving;
    if (!cat.moving) cat.walk.time = 0;
    cat.mixer.update(cat.moving ? dt : 0);
    if (cat.badge.visible) cat.badge.position.y = cat.height + 0.4 + Math.sin(time * 6) * 0.06;
    return;
  }
  if (cat.moving) {
    cat.body.position.y = Math.abs(Math.sin(time * HOP_SPEED + cat.phase)) * HOP_HEIGHT;
    cat.body.rotation.z = Math.sin(time * HOP_SPEED + cat.phase) * 0.07;
    cat.body.scale.y = 1;
  } else {
    cat.body.position.y = 0;
    cat.body.rotation.z = 0;
    cat.body.scale.y = 1 + Math.sin(time * 2.2 + cat.phase) * 0.018;
  }
  if (cat.badge.visible) cat.badge.position.y = cat.height + 0.4 + Math.sin(time * 6) * 0.06;
}

export function createWanderer(cat, path) {
  let target = 0;
  cat.root.position.set(path[0][0], 0, path[0][1]);
  // Wanderers stroll, so their steps play slower than the hero's jog.
  if (cat.walk) cat.walk.timeScale = STROLL_TIME_SCALE;

  function update(dt, playerPosition, paused) {
    const position = cat.root.position;
    const nearPlayer = position.distanceTo(playerPosition) < STOP_NEAR_PLAYER;
    if (paused || nearPlayer) {
      cat.moving = false;
      if (nearPlayer) faceTowards(cat, playerPosition.x, playerPosition.z);
      return;
    }
    const [goalX, goalZ] = path[target];
    const deltaX = goalX - position.x;
    const deltaZ = goalZ - position.z;
    const distance = Math.hypot(deltaX, deltaZ);
    if (distance < WAYPOINT_REACHED) {
      target = (target + 1) % path.length;
      return;
    }
    const step = Math.min(distance, WANDER_SPEED * dt);
    position.x += (deltaX / distance) * step;
    position.z += (deltaZ / distance) * step;
    faceTowards(cat, goalX, goalZ);
    cat.moving = true;
  }

  return { cat, update };
}
