import * as THREE from 'three';

const WALK_SPEED = 4.2;
const JUMP_SPEED = 4.6;
const GRAVITY = 13;
const RADIUS = 0.38;
const NPC_RADIUS = 0.45;
const ZOOM_MIN = 1.8;
const ZOOM_MAX = 8;
const ZOOM_STEP = 0.0035;
// Tab steps through these: over the shoulder, high above the room, up close.
const VIEWS = [
  { distance: 3.6, pitch: 0.42 },
  { distance: 7, pitch: 1.0 },
  { distance: 2.1, pitch: 0.2 },
];
const CAMERA_TARGET_HEIGHT = 0.8;
const MOUSE_SENSITIVITY = 0.0026;
const PITCH_MIN = 0.05;
const PITCH_MAX = 1.1;
const TURN_RATE = 12;
const CAMERA_MARGIN = 0.35;

const KEY_AXES = {
  KeyW: [0, 1], ArrowUp: [0, 1],
  KeyS: [0, -1], ArrowDown: [0, -1],
  KeyA: [-1, 0], ArrowLeft: [-1, 0],
  KeyD: [1, 0], ArrowRight: [1, 0],
};

const MIN_CAMERA_REACH = 0.25;

// Fraction of `offset` the camera can travel from `origin` before leaving [-limit, limit].
function axisReach(origin, offset, limit) {
  if (Math.abs(offset) < 1e-5) return 1;
  const edge = offset > 0 ? limit : -limit;
  return Math.max(0, (edge - origin) / offset);
}

function pushOutOfBox(position, box) {
  const nearestX = THREE.MathUtils.clamp(position.x, box.minX, box.maxX);
  const nearestZ = THREE.MathUtils.clamp(position.z, box.minZ, box.maxZ);
  const deltaX = position.x - nearestX;
  const deltaZ = position.z - nearestZ;
  const distance = Math.hypot(deltaX, deltaZ);
  if (distance >= RADIUS) return;
  if (distance > 1e-5) {
    position.x = nearestX + (deltaX / distance) * RADIUS;
    position.z = nearestZ + (deltaZ / distance) * RADIUS;
    return;
  }
  // Centre is inside the box: leave through the nearest side.
  const exits = [
    [box.minX - RADIUS - position.x, 0], [box.maxX + RADIUS - position.x, 0],
    [0, box.minZ - RADIUS - position.z], [0, box.maxZ + RADIUS - position.z],
  ];
  const [moveX, moveZ] = exits.reduce((best, exit) => (
    Math.abs(exit[0]) + Math.abs(exit[1]) < Math.abs(best[0]) + Math.abs(best[1]) ? exit : best
  ));
  position.x += moveX;
  position.z += moveZ;
}

function pushOutOfCircle(position, other) {
  const deltaX = position.x - other.x;
  const deltaZ = position.z - other.z;
  const distance = Math.hypot(deltaX, deltaZ);
  const minimum = RADIUS + NPC_RADIUS;
  if (distance >= minimum || distance < 1e-5) return;
  position.x = other.x + (deltaX / distance) * minimum;
  position.z = other.z + (deltaZ / distance) * minimum;
}

export function createPlayer({ cat, camera, canvas, getRoom, getColliders, getNpcPositions, onJump }) {
  const keys = new Set();
  let yaw = 0;
  let view = 0;
  let pitch = VIEWS[view].pitch;
  let distance = VIEWS[view].distance;
  let verticalSpeed = 0;
  let height = 0;
  let frozen = true;
  let dragging = false;
  let stick = [0, 0];
  let jumpHeld = false;

  function nextView() {
    view = (view + 1) % VIEWS.length;
    ({ pitch, distance } = VIEWS[view]);
  }

  function look(deltaX, deltaY) {
    yaw -= deltaX * MOUSE_SENSITIVITY;
    pitch = THREE.MathUtils.clamp(pitch + deltaY * MOUSE_SENSITIVITY, PITCH_MIN, PITCH_MAX);
  }

  function zoomBy(amount) {
    distance = THREE.MathUtils.clamp(distance + amount, ZOOM_MIN, ZOOM_MAX);
  }

  const isLocked = () => document.pointerLockElement === canvas;

  window.addEventListener('keydown', (event) => {
    keys.add(event.code);
    if (event.code === 'Tab') {
      event.preventDefault();
      if (!event.repeat) nextView();
    }
    if (event.code === 'Space' || event.code.startsWith('Arrow')) event.preventDefault();
  });
  window.addEventListener('keyup', (event) => keys.delete(event.code));
  window.addEventListener('blur', () => keys.clear());
  canvas.addEventListener('mousedown', () => { dragging = true; });
  window.addEventListener('mouseup', () => { dragging = false; });
  window.addEventListener('mousemove', (event) => {
    if (!isLocked() && !dragging) return;
    look(event.movementX, event.movementY);
  });

  canvas.addEventListener('wheel', (event) => {
    event.preventDefault();
    zoomBy(event.deltaY * ZOOM_STEP);
  }, { passive: false });

  function readInput() {
    // A thumb on the touch pad wins over the keyboard and keeps its analogue direction.
    if (stick[0] !== 0 || stick[1] !== 0) return stick;
    let strafe = 0;
    let forward = 0;
    for (const code of keys) {
      const axis = KEY_AXES[code];
      if (!axis) continue;
      strafe += axis[0];
      forward += axis[1];
    }
    return [Math.sign(strafe), Math.sign(forward)];
  }

  function move(dt) {
    const position = cat.root.position;
    const [strafe, forward] = frozen ? [0, 0] : readInput();
    const moveX = -Math.sin(yaw) * forward + Math.cos(yaw) * strafe;
    const moveZ = -Math.cos(yaw) * forward - Math.sin(yaw) * strafe;
    const length = Math.hypot(moveX, moveZ);
    cat.moving = length > 0;
    if (cat.moving) {
      position.x += (moveX / length) * WALK_SPEED * dt;
      position.z += (moveZ / length) * WALK_SPEED * dt;
      const goal = Math.atan2(moveX, moveZ);
      const difference = Math.atan2(Math.sin(goal - cat.root.rotation.y), Math.cos(goal - cat.root.rotation.y));
      cat.root.rotation.y += difference * Math.min(1, TURN_RATE * dt);
    }

    for (const box of getColliders()) pushOutOfBox(position, box);
    for (const other of getNpcPositions()) pushOutOfCircle(position, other);
    const room = getRoom();
    position.x = THREE.MathUtils.clamp(position.x, -room.halfWidth + RADIUS, room.halfWidth - RADIUS);
    position.z = THREE.MathUtils.clamp(position.z, -room.halfDepth + RADIUS, room.halfDepth - RADIUS);

    if (!frozen && height === 0 && (keys.has('Space') || jumpHeld)) {
      verticalSpeed = JUMP_SPEED;
      onJump?.();
    }
    verticalSpeed -= GRAVITY * dt;
    height = Math.max(0, height + verticalSpeed * dt);
    if (height === 0) verticalSpeed = 0;
    position.y = height;
  }

  function placeCamera() {
    const position = cat.root.position;
    const room = getRoom();
    const horizontal = Math.cos(pitch) * distance;
    const offsetX = Math.sin(yaw) * horizontal;
    const offsetY = Math.sin(pitch) * distance;
    const offsetZ = Math.cos(yaw) * horizontal;
    // Pull the camera in along its own line of sight instead of sliding it along a wall.
    const reach = Math.min(
      1,
      axisReach(position.x, offsetX, room.halfWidth - CAMERA_MARGIN),
      axisReach(position.z, offsetZ, room.halfDepth - CAMERA_MARGIN),
      (room.wallHeight - CAMERA_MARGIN - CAMERA_TARGET_HEIGHT) / Math.max(offsetY, 1e-5),
    );
    const pull = Math.max(reach, MIN_CAMERA_REACH);
    camera.position.set(
      position.x + offsetX * pull,
      CAMERA_TARGET_HEIGHT + offsetY * pull,
      position.z + offsetZ * pull,
    );
    camera.lookAt(position.x, CAMERA_TARGET_HEIGHT, position.z);
  }

  return {
    position: cat.root.position,
    isWalking: () => cat.moving && height === 0,
    update(dt) {
      move(dt);
      placeCamera();
    },
    setFrozen(value) { frozen = value; },
    setStick(strafe, forward) { stick = [strafe, forward]; },
    setJump(held) { jumpHeld = held; },
    look,
    zoomBy,
    nextView,
    isLocked,
    lock() {
      // Embedded previews refuse pointer lock; dragging the mouse still turns the camera.
      Promise.resolve(canvas.requestPointerLock?.()).catch(() => {});
    },
  };
}
