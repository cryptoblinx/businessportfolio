import * as THREE from 'three';
import { loadModel } from './models.js';
import { box, cssColor, labelSprite, colliderFor } from './build.js';
import { wallSpot, wallLength, seededRandom } from './geometry.js';
import { buildGags } from './gags.js';
import { SUN_POSITION } from './characters.js';

const COLORS = {
  paper: 0xfdfbf4,
  screenBusy: 0xff5a4d,
  screenCalm: 0x4dffb0,
  elevator: 0xc9a23a,
  elevatorDoor: 0xaab1c2,
  marker: 0xffd84d,
};

export const DESK_HEIGHT = 0.62;
const DESK_OFFSET = 1.05;
const MARKER_HEIGHT = 0.9;
const WINDOW_SPACING = 5.2;
const WINDOW_CLEARANCE = 2.4;
const TIDY_SPEED = 5;

function floorTexture(room, theme) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const context = canvas.getContext('2d');
  context.fillStyle = theme.floor;
  context.fillRect(0, 0, 256, 256);
  context.strokeStyle = theme.floorLine;
  context.lineWidth = 6;
  context.strokeRect(0, 0, 256, 256);
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(room.halfWidth, room.halfDepth);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function buildRoom(scene, floor) {
  const { room, theme, layout } = floor;
  const width = room.halfWidth * 2;
  const depth = room.halfDepth * 2;
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(width, depth),
    new THREE.MeshStandardMaterial({ map: floorTexture(room, theme), roughness: 0.95 }),
  );
  ground.rotation.x = -Math.PI / 2;
  scene.add(ground);

  const walls = [
    [width, 0, -room.halfDepth - 0.15, 0.3],
    [width, 0, room.halfDepth + 0.15, 0.3],
    [0.3, -room.halfWidth - 0.15, 0, depth],
    [0.3, room.halfWidth + 0.15, 0, depth],
  ];
  for (const [wallWidth, x, z, wallDepth] of walls) {
    const wall = box(wallWidth, room.wallHeight, wallDepth, theme.wall);
    wall.position.set(x, room.wallHeight / 2, z);
    scene.add(wall);
    const trim = box(wallWidth + 0.02, 0.35, wallDepth + 0.02, theme.trim);
    trim.position.set(x, 0.175, z);
    scene.add(trim);
  }

  for (const wall of theme.windows) {
    const count = Math.floor((wallLength(room, wall) / 2 - 2) / WINDOW_SPACING);
    for (let index = -count; index <= count; index += 1) {
      const at = index * WINDOW_SPACING;
      const elevator = layout.elevator;
      if (elevator && elevator.wall === wall && Math.abs(elevator.at - at) < WINDOW_CLEARANCE) continue;
      const spot = wallSpot(room, wall, at, 0.03);
      const pane = box(3, 1.6, 0.05, theme.glass, { emissive: theme.glass, emissiveIntensity: 0.55 });
      pane.position.set(spot.x, 2.6, spot.z);
      pane.rotation.y = spot.turn;
      scene.add(pane);
    }
  }

  for (const rug of layout.rugs ?? []) {
    const mat = new THREE.Mesh(
      new THREE.PlaneGeometry(rug.width, rug.depth),
      new THREE.MeshStandardMaterial({ color: rug.color, roughness: 1 }),
    );
    mat.rotation.x = -Math.PI / 2;
    mat.position.set(rug.x, 0.012, rug.z);
    scene.add(mat);
  }
}

// A desk with a monitor whose screen colour shows whether the work is automated.
async function buildDesk(messy, height, random) {
  const group = new THREE.Group();
  const desk = await loadModel('prop_desk.glb', height);
  group.add(desk);
  const scale = height / DESK_HEIGHT;

  const monitor = box(0.42 * scale, 0.28 * scale, 0.04, 0x22242c);
  monitor.position.set(0, height + 0.24 * scale, -0.12);
  const stand = box(0.06, 0.1 * scale, 0.06, 0x22242c);
  stand.position.set(0, height + 0.05 * scale, -0.12);
  const screen = new THREE.Mesh(
    new THREE.PlaneGeometry(0.37 * scale, 0.23 * scale),
    new THREE.MeshStandardMaterial({
      color: 0x111111,
      emissive: messy ? COLORS.screenBusy : COLORS.screenCalm,
      emissiveIntensity: 0.9,
    }),
  );
  screen.position.set(0, height + 0.24 * scale, -0.098);
  group.add(monitor, stand, screen);

  const mess = new THREE.Group();
  if (messy) {
    for (let index = 0; index < 5; index += 1) {
      const sheet = box(0.16, 0.02 + random() * 0.1, 0.22, COLORS.paper);
      sheet.position.set(-0.32 + random() * 0.64, height + 0.06, 0.08 + random() * 0.14);
      sheet.rotation.y = random() * 0.8 - 0.4;
      mess.add(sheet);
    }
    const parcels = await loadModel('prop_boxes.glb', 0.45 + random() * 0.35);
    parcels.position.set(random() < 0.5 ? -0.85 : 0.85, 0, 0.35 + random() * 0.3);
    parcels.rotation.y = random() * Math.PI;
    mess.add(parcels);
  }
  group.add(mess);
  return { group, screen, mess, size: desk.userData.size };
}

function buildElevator(scene, room, elevator) {
  const spot = wallSpot(room, elevator.wall, elevator.at, 0.02);
  const group = new THREE.Group();
  group.position.set(spot.x, 0, spot.z);
  group.rotation.y = spot.turn;
  const frame = box(2.6, 2.6, 0.12, COLORS.elevator, { metalness: 0.15, roughness: 0.45 });
  frame.position.y = 1.3;
  const cabin = box(2.1, 2.3, 0.1, 0x1b1230, { emissive: 0x5b3a8c, emissiveIntensity: 0.5 });
  cabin.position.set(0, 1.15, 0.03);
  const doors = [-1, 1].map((side) => {
    const door = box(1.05, 2.3, 0.08, COLORS.elevatorDoor, { metalness: 0.1, roughness: 0.4 });
    door.position.set(side * 0.525, 1.15, 0.1);
    door.userData.side = side;
    return door;
  });
  const sign = labelSprite('ELEVATOR');
  sign.position.set(0, 3.1, 0.2);
  group.add(frame, cabin, ...doors, sign);
  scene.add(group);
  return { doors, open: false };
}

function buildMarker(color, point) {
  const marker = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.22, 0),
    new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 1.2 }),
  );
  marker.position.y = MARKER_HEIGHT;
  const glow = new THREE.PointLight(color, 3, 4);
  glow.position.y = MARKER_HEIGHT;
  const group = new THREE.Group();
  group.add(marker, glow);
  group.position.set(point.x, 0, point.z);
  group.userData.spin = marker;
  return group;
}

// A free-standing live board, used on the top floor.
function buildScreen(scene, colliders, screen) {
  const panel = box(3, 1.7, 0.12, 0x15101f, { emissive: screen.color, emissiveIntensity: 0.35 });
  panel.position.set(screen.x, 1.6, screen.z);
  const post = box(0.14, 0.9, 0.14, 0x2a2238);
  post.position.set(screen.x, 0.45, screen.z);
  const label = labelSprite(screen.text, '#ffffff', cssColor(screen.color));
  label.position.set(screen.x, 2.75, screen.z);
  const bars = [];
  for (let index = 0; index < 6; index += 1) {
    const bar = box(0.3, 1, 0.04, screen.color, { emissive: screen.color, emissiveIntensity: 1 });
    bar.position.set(screen.x - 1.1 + index * 0.44, 1.1, screen.z + 0.08);
    bar.userData.phase = index * 0.9 + screen.x;
    bars.push(bar);
  }
  scene.add(panel, post, label, ...bars);
  colliders.push({ minX: screen.x - 1.5, maxX: screen.x + 1.5, minZ: screen.z - 0.15, maxZ: screen.z + 0.15 });
  return bars;
}

// Every glowing marker a task can show, tagged with when it should be visible.
function buildMarkers(scene, floor) {
  const markers = [];
  const colorOf = (task) => floor.layout.zones.find((zone) => zone.task === task.id)?.color ?? COLORS.marker;
  const add = (task, point, isVisible) => {
    const marker = buildMarker(colorOf(task), point);
    marker.userData.isVisible = isVisible;
    scene.add(marker);
    markers.push(marker);
  };
  for (const task of floor.tasks) {
    const progress = (state) => state.tasks[task.id];
    if (task.kind === 'fetch') {
      add(task, task.pick, (state) => progress(state).stage === 'fetch');
      add(task, task.drop, (state) => progress(state).stage === 'carry');
    }
    const spots = task.kind === 'collect' ? task.points : task.kind === 'decide' ? task.cases : [];
    spots.forEach((point, index) => {
      add(task, point, (state) => progress(state).stage === task.kind && !progress(state).items.includes(index));
    });
  }
  return markers;
}

export async function buildWorld(scene, floor) {
  const { layout, room, theme } = floor;
  const random = seededRandom(floor.id * 7919);
  scene.background = new THREE.Color(theme.sky);
  scene.add(new THREE.HemisphereLight(theme.skyLight, theme.groundLight, theme.ambient));
  const sun = new THREE.DirectionalLight(theme.sun, 1.6);
  sun.position.set(...SUN_POSITION);
  scene.add(sun);

  const colliders = [];
  // Everything that belongs to a task's mess, so it can be tidied away when the task is automated.
  const messByTask = {};
  const screensByTask = {};
  const remember = (registry, task, item) => {
    if (!task) return;
    registry[task] = [...(registry[task] ?? []), item];
  };
  buildRoom(scene, floor);

  async function placeDesk(x, z, { messy = true, turn = 0, height = DESK_HEIGHT, task = null } = {}) {
    const desk = await buildDesk(messy, height, random);
    desk.group.position.set(x, 0, z);
    desk.group.rotation.y = turn;
    scene.add(desk.group);
    colliders.push(colliderFor(desk.size, x, z, Math.abs(Math.sin(turn)) > 0.7));
    remember(messByTask, task, desk.mess);
    remember(screensByTask, task, desk.screen);
    return desk;
  }

  async function placeProp(prop) {
    const model = await loadModel(prop.file, prop.height);
    const turn = prop.turn ?? 0;
    model.position.set(prop.x, 0, prop.z);
    model.rotation.y = turn;
    scene.add(model);
    colliders.push(colliderFor(model.userData.size, prop.x, prop.z, Math.abs(Math.sin(turn)) > 0.7));
    if (prop.sign) {
      const sign = labelSprite(prop.sign);
      sign.position.set(prop.x, prop.height + 0.6, prop.z);
      scene.add(sign);
    }
  }

  // Loose paper and stray parcels on the floor around a team. Walkable, so no colliders.
  async function scatterClutter(clutter) {
    const group = new THREE.Group();
    const radius = clutter.radius ?? 3;
    const place = () => [clutter.x + (random() * 2 - 1) * radius, clutter.z + (random() * 2 - 1) * radius];
    for (let index = 0; index < (clutter.papers ?? 12); index += 1) {
      const sheet = box(0.21, 0.012, 0.3, COLORS.paper);
      const [x, z] = place();
      sheet.position.set(x, 0.02 + index * 0.0005, z);
      sheet.rotation.y = random() * Math.PI;
      group.add(sheet);
    }
    for (let index = 0; index < (clutter.boxes ?? 2); index += 1) {
      const parcels = await loadModel('prop_boxes.glb', 0.3 + random() * 0.25);
      const [x, z] = place();
      parcels.position.set(x, 0, z);
      parcels.rotation.set(0, random() * Math.PI, 0);
      group.add(parcels);
    }
    scene.add(group);
    remember(messByTask, clutter.task, group);
  }

  const particles = {};
  for (const zone of layout.zones) {
    for (const offsetX of [-DESK_OFFSET, DESK_OFFSET]) {
      await placeDesk(zone.x + offsetX, zone.z, { task: zone.task });
    }
    const sign = labelSprite(zone.label, '#ffffff', cssColor(zone.color));
    sign.position.set(zone.x, 2.4, zone.z);
    scene.add(sign);
    particles[zone.task] = [];
    for (let index = 0; index < 8; index += 1) {
      const particle = box(0.16, 0.11, 0.02, zone.color, {
        emissive: zone.color, emissiveIntensity: 0.9, transparent: true,
      });
      particle.visible = false;
      particle.userData = { offset: index / 8, x: zone.x - 1.6 + random() * 3.2, z: zone.z };
      scene.add(particle);
      particles[zone.task].push(particle);
    }
  }
  for (const [x, z, turn, task] of layout.desks) await placeDesk(x, z, { turn, task });
  if (layout.frontDesk) {
    await placeDesk(layout.frontDesk.x, layout.frontDesk.z, { messy: false, turn: Math.PI / 2 });
  }
  if (layout.bossDesk) {
    await placeDesk(layout.bossDesk.x, layout.bossDesk.z, { messy: false, height: 0.85 });
  }
  for (const prop of layout.props) await placeProp(prop);
  for (const clutter of layout.clutter ?? []) await scatterClutter(clutter);
  const bars = layout.screens.flatMap((screen) => buildScreen(scene, colliders, screen));
  const gags = await buildGags(scene, layout.gags ?? [], { colliders, placeDesk, deskHeight: DESK_HEIGHT });

  const markers = buildMarkers(scene, floor);
  const elevator = layout.elevator ? buildElevator(scene, room, layout.elevator) : null;
  const tidying = [];
  let lastTime = 0;

  function automate(taskId) {
    tidying.push(...(messByTask[taskId] ?? []));
    for (const screen of screensByTask[taskId] ?? []) screen.material.emissive.setHex(COLORS.screenCalm);
    for (const particle of particles[taskId] ?? []) particle.visible = true;
    gags.automate(taskId);
  }

  function update(time, state, actors) {
    const dt = Math.min(time - lastTime, 0.1);
    lastTime = time;
    for (const marker of markers) {
      marker.visible = marker.userData.isVisible(state);
      marker.userData.spin.rotation.y = time * 2;
      marker.userData.spin.position.y = MARKER_HEIGHT + Math.sin(time * 3) * 0.08;
    }
    // The mess shrinks away instead of blinking out, so the room visibly tidies itself.
    for (const item of tidying) {
      if (!item.visible) continue;
      item.scale.multiplyScalar(Math.max(0, 1 - TIDY_SPEED * dt));
      if (item.scale.x < 0.03) item.visible = false;
    }
    for (const group of Object.values(particles)) {
      for (const particle of group) {
        const progress = (time * 0.35 + particle.userData.offset) % 1;
        particle.position.set(particle.userData.x, 0.9 + progress * 2.2, particle.userData.z + Math.sin(progress * 6) * 0.3);
        particle.rotation.y = time * 2 + particle.userData.offset * 6;
        particle.material.opacity = 1 - progress;
      }
    }
    for (const bar of bars) {
      const level = 0.35 + (Math.sin(time * 2 + bar.userData.phase) + 1) * 0.3;
      bar.scale.y = level;
      bar.position.y = 0.85 + level * 0.5;
    }
    if (elevator) {
      const target = elevator.open ? 1 : 0;
      for (const door of elevator.doors) {
        const goal = door.userData.side * (0.525 + target * 0.95);
        door.position.x += (goal - door.position.x) * 0.06;
      }
    }
    gags.update(time, dt, actors);
  }

  return {
    colliders,
    cats: gags.cats,
    automate,
    update,
    openElevator: () => { if (elevator) elevator.open = true; },
  };
}
