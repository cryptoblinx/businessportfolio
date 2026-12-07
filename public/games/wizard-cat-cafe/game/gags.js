import * as THREE from 'three';
import { loadModel } from './models.js';
import { loadCat, faceTowards } from './characters.js';
import { labelSprite, squareCollider } from './build.js';

// Small cat jokes scattered around the office. Each builder returns any of:
// update(time, dt, actors), automate(taskId), cats (walking cats the game loop must animate).

const KEYS = 'jjjkkkl;;hgfdsa   ';
const TYPING_INTERVAL = 0.11;
const SCREEN_CHARS = 46;
const MUG_TRIGGER = 2.6;
const MUG_SLIDE_SPEED = 0.3;
const MUG_SLIDE_DISTANCE = 0.16;
const GRAVITY = 9;
const CHASE_SPEED = 1.7;
const CHASE_STOP = 0.45;
const GIVE_WAY = 1.3;
const SCARE_RADIUS = 1.2;
const SCARE_SECONDS = 0.6;
const SCARE_HEIGHT = 0.75;
const SCARE_COOLDOWN = 6;
const NAP_HEIGHT = 0.44;
const BED_HEIGHT = 0.5;
const CAT_HEIGHT = 1.05;
const BOX_HEIGHT = 0.8;
const BOX_STRETCH = 1.45;
const BOX_HALF = 0.55;
const LITTER_HEIGHT = 0.4;
const LITTER_HALF = 0.5;
const MUG_HEIGHT = 0.15;
const SITTING_HEIGHT = 0.8;
const CUCUMBER_THICKNESS = 0.13;
const YARN_HEIGHT = 0.4;

function smallSign(text, y) {
  const sign = labelSprite(text);
  sign.scale.set(1.9, 0.38, 1);
  sign.position.y = y;
  return sign;
}

function snore(parent, y) {
  const zzz = smallSign('z z z', y);
  zzz.scale.set(0.9, 0.2, 1);
  parent.add(zzz);
  return (time) => { zzz.position.y = y + Math.sin(time * 1.6) * 0.06; };
}

// Asleep on the keyboard, curled up. The monitor fills with whatever the belly is pressing.
async function buildKeyboardNap(scene, gag, tools) {
  const desk = await tools.placeDesk(gag.x, gag.z, { messy: false, turn: gag.turn ?? 0 });
  const cat = await loadModel(gag.model, NAP_HEIGHT, gag.outfit);
  cat.position.set(0, tools.deskHeight, 0.16);
  cat.rotation.y = gag.catTurn ?? 0;
  desk.group.add(cat);
  const bob = snore(desk.group, tools.deskHeight + NAP_HEIGHT + 0.45);

  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 160;
  const context = canvas.getContext('2d');
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  desk.screen.material = new THREE.MeshBasicMaterial({ map: texture });
  let typed = '';
  let nextKey = 0;
  let done = false;

  function draw(text, color) {
    context.fillStyle = '#10131c';
    context.fillRect(0, 0, 256, 160);
    context.fillStyle = color;
    context.font = '700 30px monospace';
    for (let line = 0; line * 12 < text.length; line += 1) context.fillText(text.slice(line * 12, line * 12 + 12), 14, 40 + line * 34);
    texture.needsUpdate = true;
  }
  draw('', '#ff8a7a');

  return {
    update(time) {
      bob(time);
      if (done || time < nextKey) return;
      nextKey = time + TYPING_INTERVAL;
      typed = (typed + KEYS[Math.floor(Math.random() * KEYS.length)]).slice(-SCREEN_CHARS);
      draw(typed, '#ff8a7a');
    },
    automate(taskId) {
      if (taskId !== gag.task) return;
      done = true;
      draw('inbox zero  :3', '#4dffb0');
    },
  };
}

// Curled up asleep in a cat bed on the floor, optionally in a patch of sun.
async function buildBedNap(scene, gag, tools) {
  const group = new THREE.Group();
  group.position.set(gag.x, 0, gag.z);
  group.rotation.y = gag.turn ?? 0;
  if (gag.sun) {
    const patch = new THREE.Mesh(
      new THREE.PlaneGeometry(1.9, 1.5),
      new THREE.MeshBasicMaterial({ color: 0xffe9a3, transparent: true, opacity: 0.45, depthWrite: false }),
    );
    patch.rotation.x = -Math.PI / 2;
    patch.position.y = 0.015;
    group.add(patch);
  }
  const height = gag.height ?? BED_HEIGHT;
  group.add(await loadModel(gag.model, height, gag.outfit));
  if (gag.sign) group.add(smallSign(gag.sign, height + 0.85));
  const bob = snore(group, height + 0.45);
  scene.add(group);
  tools.colliders.push(squareCollider(gag.x, gag.z, 0.4));
  return { update: bob };
}

// If it fits, it sits. A full-size cat standing in a box that is only just big enough.
async function buildBoxCat(scene, gag, tools) {
  const group = new THREE.Group();
  group.position.set(gag.x, 0, gag.z);
  group.rotation.y = gag.turn ?? 0;
  const crate = await loadModel('prop_cardboard.glb', BOX_HEIGHT);
  // Wider than it is tall, so a fat cat's arms and robe stay inside the cardboard.
  crate.scale.x *= BOX_STRETCH;
  crate.scale.z *= BOX_STRETCH;
  const cat = await loadModel(gag.model, CAT_HEIGHT, gag.outfit);
  cat.position.y = 0.05;
  group.add(crate, cat, smallSign(gag.sign, CAT_HEIGHT + 0.5));
  scene.add(group);
  tools.colliders.push(squareCollider(gag.x, gag.z, BOX_HALF));
  return {
    update(time) { cat.rotation.z = Math.sin(time * 1.3 + gag.x) * 0.03; },
  };
}

// A cat on a desk next to a mug. Walk past and the mug goes over the edge.
async function buildMugCat(scene, gag, tools) {
  const desk = await tools.placeDesk(gag.x, gag.z, { messy: false, turn: gag.turn ?? 0 });
  const cat = await loadModel(gag.model, SITTING_HEIGHT, gag.outfit);
  cat.position.set(-0.36, tools.deskHeight, 0);
  cat.rotation.y = 0.35;
  // The mug spins around its middle as it falls, so the model hangs from a centred pivot.
  const mugModel = await loadModel('prop_mug.glb', MUG_HEIGHT);
  mugModel.position.y = -MUG_HEIGHT / 2;
  const mug = new THREE.Group();
  mug.add(mugModel);
  const start = new THREE.Vector3(0.12, tools.deskHeight + MUG_HEIGHT / 2, 0.2);
  mug.position.copy(start);
  desk.group.add(cat, mug);
  let stage = 'waiting';
  let fallSpeed = 0;

  return {
    update(time, dt, actors) {
      if (stage === 'waiting') {
        if (Math.hypot(actors.player.x - gag.x, actors.player.z - gag.z) > MUG_TRIGGER) return;
        stage = 'pushing';
      }
      if (stage === 'pushing') {
        mug.position.z += MUG_SLIDE_SPEED * dt;
        mug.position.x += MUG_SLIDE_SPEED * 0.4 * dt;
        cat.rotation.z = -0.12;
        if (mug.position.z - start.z < MUG_SLIDE_DISTANCE + 0.2) return;
        stage = 'falling';
      }
      if (stage === 'falling') {
        fallSpeed += GRAVITY * dt;
        mug.position.y -= fallSpeed * dt;
        mug.position.z += 0.5 * dt;
        mug.rotation.x += 9 * dt;
        if (mug.position.y > MUG_HEIGHT / 2) return;
        mug.position.y = MUG_HEIGHT / 2;
        mug.rotation.set(Math.PI / 2, 0, 0.6);
        cat.rotation.z = 0;
        stage = 'done';
        actors.toast(gag.toast);
        actors.sound('clink', gag);
      }
    },
  };
}

// Somebody left a laser pointer on. One cat has not done any work since.
async function buildLaserChase(scene, gag) {
  const dot = new THREE.Mesh(
    new THREE.CircleGeometry(0.07, 16),
    new THREE.MeshBasicMaterial({ color: 0xff2a2a }),
  );
  dot.rotation.x = -Math.PI / 2;
  const glow = new THREE.PointLight(0xff2a2a, 1.5, 1.6);
  glow.position.y = 0.2;
  dot.add(glow);
  scene.add(dot);
  const cat = await loadCat(gag.model, 1, gag.outfit);
  cat.root.position.set(gag.x, 0, gag.z);
  if (cat.walk) cat.walk.timeScale = 1.5;

  return {
    cats: [cat],
    update(time, dt, actors) {
      // The dot wanders, then now and then darts somewhere else entirely.
      const dart = Math.floor(time / 4.5) * 2.4;
      dot.position.set(
        gag.x + Math.sin(time * 0.9 + dart) * gag.reachX,
        0.02,
        gag.z + Math.sin(time * 1.3 + 1 + dart * 0.7) * gag.reachZ,
      );
      const position = cat.root.position;
      const deltaX = dot.position.x - position.x;
      const deltaZ = dot.position.z - position.z;
      const distance = Math.hypot(deltaX, deltaZ);
      const blocked = position.distanceTo(actors.player) < GIVE_WAY;
      cat.moving = distance > CHASE_STOP && !blocked && !actors.paused;
      faceTowards(cat, dot.position.x, dot.position.z);
      if (!cat.moving) return;
      const step = Math.min(distance, CHASE_SPEED * dt);
      position.x += (deltaX / distance) * step;
      position.z += (deltaZ / distance) * step;
    },
  };
}

async function buildLitterBox(scene, gag, tools) {
  const group = new THREE.Group();
  group.position.set(gag.x, 0, gag.z);
  group.rotation.y = gag.turn ?? 0;
  group.add(await loadModel('prop_litter.glb', LITTER_HEIGHT), smallSign(gag.sign, 0.95));
  scene.add(group);
  tools.colliders.push(squareCollider(gag.x, gag.z, LITTER_HALF));
  return {};
}

// Cats and cucumbers. Any strolling cat that walks past it jumps.
async function buildCucumber(scene, gag) {
  const cucumber = await loadModel('prop_cucumber.glb', CUCUMBER_THICKNESS);
  cucumber.rotation.y = gag.turn ?? 0.6;
  cucumber.position.set(gag.x, 0, gag.z);
  scene.add(cucumber);
  const scares = new Map();

  return {
    update(time, dt, actors) {
      for (const cat of actors.wanderers) {
        const position = cat.root.position;
        const startedAt = scares.get(cat);
        const near = Math.hypot(position.x - gag.x, position.z - gag.z) < SCARE_RADIUS;
        if (near && (startedAt === undefined || time - startedAt > SCARE_COOLDOWN)) {
          scares.set(cat, time);
          actors.sound('yowl', gag);
        }
        if (!scares.has(cat)) continue;
        const progress = (time - scares.get(cat)) / SCARE_SECONDS;
        position.y = progress < 1 ? Math.sin(progress * Math.PI) * SCARE_HEIGHT : 0;
      }
    },
  };
}

// The server cables, as a cat would keep them.
async function buildYarn(scene, gag) {
  for (const [index, [offsetX, offsetZ, color]] of gag.balls.entries()) {
    const ball = await loadModel('prop_yarn.glb', YARN_HEIGHT);
    // The wool is white in the model, so each ball takes its colour from a tint.
    ball.traverse((node) => {
      if (!node.isMesh) return;
      node.material = node.material.clone();
      node.material.color.set(color);
    });
    ball.position.set(gag.x + offsetX, 0, gag.z + offsetZ);
    ball.rotation.y = index * 2.1;
    scene.add(ball);
  }
  if (gag.sign) {
    const sign = smallSign(gag.sign, 0.95);
    sign.position.x = gag.x;
    sign.position.z = gag.z;
    scene.add(sign);
  }
  return {};
}

const BUILDERS = {
  keyboardNap: buildKeyboardNap,
  bedNap: buildBedNap,
  boxCat: buildBoxCat,
  mugCat: buildMugCat,
  laserChase: buildLaserChase,
  litterBox: buildLitterBox,
  cucumber: buildCucumber,
  yarn: buildYarn,
};

export async function buildGags(scene, list, tools) {
  const gags = [];
  for (const gag of list) {
    const build = BUILDERS[gag.kind];
    if (!build) throw new Error(`Unknown gag: ${gag.kind}`);
    gags.push(await build(scene, gag, tools));
  }
  return {
    cats: gags.flatMap((gag) => gag.cats ?? []),
    update(time, dt, actors) { for (const gag of gags) gag.update?.(time, dt, actors); },
    automate(taskId) { for (const gag of gags) gag.automate?.(taskId); },
  };
}
