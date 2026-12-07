// On-screen controls for phones and tablets: an arrow pad to walk, buttons to use, jump and
// change view, one finger on the scene to look around and a pinch to zoom.

const DEAD_ZONE = 0.22;
const LOOK_SPEED = 1.6;
const PINCH_ZOOM = 0.02;
const ARROW_THRESHOLD = 0.38;
const SIDES = ['up', 'down', 'left', 'right'];

export function isTouchDevice(params = new URLSearchParams(window.location.search)) {
  return params.has('touch') || window.matchMedia('(pointer: coarse)').matches;
}

function element(id) {
  const node = document.getElementById(id);
  if (!node) throw new Error(`Missing touch element #${id}`);
  return node;
}

function bindPad(pad, player) {
  let pointer = null;

  function steer(event) {
    const bounds = pad.getBoundingClientRect();
    const radius = bounds.width / 2;
    const offsetX = (event.clientX - bounds.left - radius) / radius;
    const offsetY = (event.clientY - bounds.top - radius) / radius;
    const length = Math.hypot(offsetX, offsetY);
    const active = length > DEAD_ZONE;
    const strafe = active ? offsetX / Math.max(length, 1) : 0;
    const forward = active ? -offsetY / Math.max(length, 1) : 0;
    player.setStick(strafe, forward);
    pad.dataset.up = forward > ARROW_THRESHOLD;
    pad.dataset.down = forward < -ARROW_THRESHOLD;
    pad.dataset.left = strafe < -ARROW_THRESHOLD;
    pad.dataset.right = strafe > ARROW_THRESHOLD;
  }

  function release(event) {
    if (event.pointerId !== pointer) return;
    pointer = null;
    player.setStick(0, 0);
    for (const side of SIDES) pad.dataset[side] = false;
  }

  pad.addEventListener('pointerdown', (event) => {
    event.preventDefault();
    pointer = event.pointerId;
    steer(event);
    // Capture keeps the thumb steering after it slides off the pad; not every browser allows it.
    try { pad.setPointerCapture(pointer); } catch { /* steering still works inside the pad */ }
  });
  pad.addEventListener('pointermove', (event) => { if (event.pointerId === pointer) steer(event); });
  pad.addEventListener('pointerup', release);
  pad.addEventListener('pointercancel', release);
}

function bindLook(canvas, player) {
  const fingers = new Map();
  let pinch = 0;

  const spread = () => {
    const [first, second] = [...fingers.values()];
    return Math.hypot(first.x - second.x, first.y - second.y);
  };

  canvas.addEventListener('pointerdown', (event) => {
    if (event.pointerType !== 'touch') return;
    fingers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (fingers.size === 2) pinch = spread();
  });
  canvas.addEventListener('pointermove', (event) => {
    const last = fingers.get(event.pointerId);
    if (!last) return;
    const deltaX = event.clientX - last.x;
    const deltaY = event.clientY - last.y;
    fingers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (fingers.size === 1) {
      player.look(deltaX * LOOK_SPEED, deltaY * LOOK_SPEED);
      return;
    }
    if (fingers.size !== 2) return;
    const now = spread();
    player.zoomBy((pinch - now) * PINCH_ZOOM);
    pinch = now;
  });
  const lift = (event) => fingers.delete(event.pointerId);
  canvas.addEventListener('pointerup', lift);
  canvas.addEventListener('pointercancel', lift);
}

function holdButton(button, onChange) {
  button.addEventListener('pointerdown', (event) => { event.preventDefault(); onChange(true); });
  for (const type of ['pointerup', 'pointercancel', 'pointerleave']) {
    button.addEventListener(type, () => onChange(false));
  }
}

export function createTouchControls({ player, canvas, onUse }) {
  const root = element('touch');
  document.body.classList.add('is-touch');
  root.hidden = false;
  bindPad(element('touch-pad'), player);
  bindLook(canvas, player);
  holdButton(element('touch-jump'), (held) => player.setJump(held));
  element('touch-use').addEventListener('click', onUse);
  element('touch-view').addEventListener('click', () => player.nextView());
  // A long press must not open the browser menu under the player's thumbs.
  root.addEventListener('contextmenu', (event) => event.preventDefault());

  return {
    setVisible(visible) { root.hidden = !visible; },
  };
}
