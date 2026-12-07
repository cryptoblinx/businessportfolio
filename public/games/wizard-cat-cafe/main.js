import * as THREE from 'three';
import { buildWorld } from './game/world.js';
import { loadCat, animateCat, faceTowards, createWanderer } from './game/characters.js';
import { createPlayer } from './game/player.js';
import { createUI } from './game/ui.js';
import {
  createFloorState, reduce, objective, moneyRate, allTasksDone, isTaskDone, goalCount,
} from './game/quests.js';
import { FLOORS, HERO, GADGET_LINES } from './content/floors.js';
import { elevatorTrigger } from './game/geometry.js';
import { isTouchDevice, createTouchControls } from './game/touch.js';
import { createAudio } from './game/audio.js';

const INTERACT_RANGE = 2.2;
const WALK_OVER_RANGE = 1.0;
const ELEVATOR_REACH = 1.0;
const MAX_FRAME_SECONDS = 0.05;
const ELEVATOR_TOAST_DELAY_MS = 3600;
const GADGETS = new Set(Object.keys(GADGET_LINES));
const DECISIONS = [
  { label: 'Approve', value: 'approve' },
  { label: 'Reject', value: 'reject' },
];

function distance(a, b) {
  return Math.hypot(a.x - b.x, a.z - b.z);
}

async function loadLevel(index, hero, carried) {
  const floor = FLOORS[index];
  const scene = new THREE.Scene();
  const world = await buildWorld(scene, floor);

  const npcs = await Promise.all(floor.npcs.map(async (config) => {
    const cat = await loadCat(config.model, config.height, config.outfit);
    cat.root.position.set(config.x, 0, config.z);
    faceTowards(cat, floor.spawn.x, floor.spawn.z);
    cat.badge.visible = Boolean(config.stressed);
    return { config, cat };
  }));
  const wanderers = await Promise.all(floor.wanderers.map(async (config) => {
    const cat = await loadCat(config.model, undefined, config.outfit);
    return { config, ...createWanderer(cat, config.path) };
  }));

  hero.root.position.set(floor.spawn.x, 0, floor.spawn.z);
  hero.root.rotation.y = Math.PI;
  const cats = [hero, ...npcs.map((npc) => npc.cat), ...wanderers.map((wanderer) => wanderer.cat), ...world.cats];
  for (const cat of cats) scene.add(cat.root);

  return { index, floor, scene, world, npcs, wanderers, cats, state: createFloorState(floor, carried) };
}

async function boot() {
  const ui = createUI();
  const audio = createAudio();
  const LETTERS_PER_SYLLABLE = 2;
  ui.onLetter((letter, speaker, count) => {
    if (count % LETTERS_PER_SYLLABLE === 1) audio.babble(letter, speaker);
  });
  const canvas = document.getElementById('game');
  const params = new URLSearchParams(window.location.search);
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  const camera = new THREE.PerspectiveCamera(60, 1, 0.1, 100);

  function resize() {
    renderer.setSize(window.innerWidth, window.innerHeight, false);
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
  }
  window.addEventListener('resize', resize);
  resize();

  ui.setLoading('Waking up the cats…');
  const hero = await loadCat(params.get('hero') ?? HERO.model, HERO.height);
  const firstFloor = Math.min(Math.max(Number(params.get('floor') ?? 1), 1), FLOORS.length) - 1;
  ui.setLoading('Moving the furniture in…');
  let level = await loadLevel(firstFloor, hero);
  let paused = false;
  let fixedView = null;
  let gadgetTurn = 0;

  const player = createPlayer({
    cat: hero,
    camera,
    canvas,
    getRoom: () => level.floor.room,
    getColliders: () => level.world.colliders,
    getNpcPositions: () => level.cats.slice(1).map((cat) => cat.root.position),
    onJump: () => audio.play('jump'),
  });

  const touch = isTouchDevice(params) ? createTouchControls({ player, canvas, onUse: () => interact() }) : null;
  if (touch) ui.setTouchMode();
  const promptFor = (label) => (touch ? label : `E · ${label}`);

  function refreshUI() {
    ui.setHeading(level.floor.heading);
    ui.setObjective(objective(level.floor, level.state));
    ui.setInventory(level.state.inventory, GADGETS, useGadget);
  }

  // Q waves the next gadget in the bag; clicking a gadget waves that one.
  function useGadget(item) {
    if (paused || ui.isDialogueOpen() || ui.isChoiceOpen()) return;
    const owned = level.state.inventory.filter((entry) => GADGETS.has(entry));
    if (owned.length === 0) return;
    const chosen = item ?? owned[gadgetTurn % owned.length];
    if (!item) gadgetTurn += 1;
    audio.play('swish');
    ui.toast(GADGET_LINES[chosen]);
  }

  function dispatch(event) {
    const { floor, world } = level;
    const previous = level.state;
    level.state = reduce(floor, previous, event);
    if (event.type === 'TICK' || level.state === previous) return;

    for (const task of floor.tasks) {
      if (isTaskDone(previous, task.id) || !isTaskDone(level.state, task.id)) continue;
      world.automate(task.id);
      audio.play('sparkle');
      const owner = level.npcs.find((npc) => npc.config.id === task.npc);
      if (owner) owner.cat.badge.visible = false;
      ui.toast(task.doneToast);
    }
    const justOpened = !allTasksDone(floor, previous) && allTasksDone(floor, level.state);
    if (justOpened && floor.layout.elevator) {
      world.openElevator();
      audio.play('ding');
      const openedOn = level.index;
      setTimeout(() => {
        if (level.index === openedOn && !level.state.floorDone) ui.toast('The elevator is open.');
      }, ELEVATOR_TOAST_DELAY_MS);
    }
    if (!previous.floorDone && level.state.floorDone) finishFloor();
    refreshUI();
  }

  function finishFloor() {
    paused = true;
    player.setFrozen(true);
    document.exitPointerLock?.();
    ui.setPrompt(null);
    ui.showCard(level.floor.ending, goUp);
  }

  async function goUp() {
    const carried = { money: level.state.money, rate: moneyRate(level.floor, level.state) };
    audio.play('ding');
    level = await loadLevel(level.index + 1, hero, carried);
    refreshUI();
    ui.hideCard();
    paused = false;
    player.setFrozen(false);
    player.lock();
  }

  function talk(cat, speaker, lines, event) {
    faceTowards(cat, player.position.x, player.position.z);
    player.setFrozen(true);
    ui.setPrompt(null);
    ui.showDialogue(speaker, lines, () => {
      player.setFrozen(false);
      if (event) dispatch(event);
    });
  }

  function linesFor(config) {
    const { floor, state } = level;
    if (config.chatter) return { lines: config.chatter, event: null };
    if (config.role === 'greeter') {
      const key = allTasksDone(floor, state) ? 'done' : state.metGreeter ? 'again' : 'intro';
      return { lines: config.lines[key], event: { type: 'TALK_GREETER' } };
    }
    const task = floor.tasks.find((entry) => entry.npc === config.id);
    const progress = state.tasks[task.id];
    const entry = config.lines[progress.stage];
    const lines = typeof entry === 'function' ? entry(progress.items.length, goalCount(task)) : entry;
    return { lines, event: { type: 'TALK', npc: config.id } };
  }

  function askDecision(task, index) {
    const entry = task.cases[index];
    player.setFrozen(true);
    ui.setPrompt(null);
    ui.showChoice(entry.agent, entry.text, DECISIONS, (value) => {
      if (value === entry.answer) {
        player.setFrozen(false);
        dispatch({ type: 'ANSWER', task: task.id, index, choice: value });
        audio.play('ding');
        ui.toast(entry.right);
        return;
      }
      audio.play('buzz');
      ui.showDialogue(entry.agent, [entry.wrong], () => player.setFrozen(false));
    });
  }

  function listInteractables() {
    const { floor, state } = level;
    const anyAutomated = floor.tasks.some((task) => isTaskDone(state, task.id));
    const list = level.npcs.map(({ config, cat }) => ({
      position: cat.root.position,
      label: `Talk to ${config.label}`,
      act: () => {
        const { lines, event } = linesFor(config);
        talk(cat, config.name, lines, event);
      },
    }));
    for (const { config, cat } of level.wanderers) {
      list.push({
        position: cat.root.position,
        label: `Talk to ${config.name}`,
        act: () => talk(cat, config.name, anyAutomated ? config.calmLines : config.lines, null),
      });
    }
    for (const task of floor.tasks) {
      const progress = state.tasks[task.id];
      if (task.kind === 'fetch' && progress.stage === 'fetch') {
        list.push({
          position: task.pick,
          label: task.pick.label,
          act: () => { dispatch({ type: 'PICK', task: task.id }); audio.play('pop'); ui.toast(task.pick.toast); },
        });
      }
      if (task.kind === 'fetch' && progress.stage === 'carry') {
        list.push({
          position: task.drop,
          label: task.drop.label,
          act: () => { dispatch({ type: 'DROP', task: task.id }); audio.play('pop'); ui.toast(task.drop.toast); },
        });
      }
      if (task.kind === 'decide' && progress.stage === 'decide') {
        task.cases.forEach((entry, index) => {
          if (progress.items.includes(index)) return;
          list.push({ position: entry, label: 'Read the request', act: () => askDecision(task, index) });
        });
      }
    }
    return list;
  }

  function nearestInteractable() {
    let best = null;
    let bestDistance = INTERACT_RANGE;
    for (const item of listInteractables()) {
      const gap = distance(item.position, player.position);
      if (gap < bestDistance) {
        best = item;
        bestDistance = gap;
      }
    }
    return best;
  }

  function interact() {
    if (paused) return;
    if (ui.advanceDialogue()) {
      audio.play('blip');
      return;
    }
    nearestInteractable()?.act();
  }

  function checkWalkOvers() {
    const { floor } = level;
    for (const task of floor.tasks) {
      if (task.kind !== 'collect' || level.state.tasks[task.id].stage !== 'collect') continue;
      task.points.forEach((point, index) => {
        if (level.state.tasks[task.id].items.includes(index)) return;
        if (distance(point, player.position) > WALK_OVER_RANGE) return;
        dispatch({ type: 'COLLECT', task: task.id, index });
        audio.play('pop');
        const found = level.state.tasks[task.id].items.length;
        ui.toast(point.toast ?? task.foundToast(found, goalCount(task)));
      });
    }
    if (!floor.layout.elevator || !allTasksDone(floor, level.state)) return;
    if (distance(elevatorTrigger(floor.room, floor.layout.elevator), player.position) < ELEVATOR_REACH) {
      dispatch({ type: 'ENTER_ELEVATOR' });
    }
  }

  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    if (event.code === 'Digit1' || event.code === 'Digit2') {
      ui.pickChoice(event.code === 'Digit1' ? 0 : 1);
      return;
    }
    if (event.code === 'KeyE' || event.code === 'Enter') interact();
    if (event.code === 'KeyQ') useGadget();
    if (event.code === 'KeyM') ui.setMuted(audio.toggleMute());
    if (event.code === 'Space' && ui.isDialogueOpen()) ui.advanceDialogue();
  });
  canvas.addEventListener('click', () => {
    if (paused) return;
    if (!player.isLocked() && !ui.isChoiceOpen()) {
      player.lock();
      if (!ui.isDialogueOpen()) return;
    }
    interact();
  });
  document.getElementById('dialogue').addEventListener('click', interact);

  refreshUI();
  ui.setLoading('Ready.');
  ui.onMuteClick(() => ui.setMuted(audio.toggleMute()));
  ui.onStart(() => {
    audio.start();
    player.setFrozen(false);
    player.lock();
  });

  if (params.has('debug')) {
    window.__game = {
      getState: () => level.state,
      getFloor: () => level.floor.id,
      interact,
      pick: (index) => ui.pickChoice(index),
      teleport: (x, z) => hero.root.position.set(x, 0, z),
      turn: (angle) => { hero.root.rotation.y = angle; },
      cats: () => level.cats,
      // Park the camera somewhere fixed to inspect a floor: view(x, y, z, lookX, lookZ); view() releases it.
      view: (...spot) => { fixedView = spot.length ? spot : null; },
    };
  }

  const clock = new THREE.Clock();
  renderer.setAnimationLoop(() => {
    const dt = Math.min(clock.getDelta(), MAX_FRAME_SECONDS);
    const time = clock.elapsedTime;
    if (!paused) {
      dispatch({ type: 'TICK', dt });
      player.update(dt);
      checkWalkOvers();
      for (const wanderer of level.wanderers) wanderer.update(dt, player.position, ui.isDialogueOpen());
      const target = ui.isDialogueOpen() ? null : nearestInteractable();
      ui.setPrompt(target ? promptFor(target.label) : null);
    }
    touch?.setVisible(!paused && !ui.isDialogueOpen());
    audio.setWalking(!paused && player.isWalking());
    for (const cat of level.cats) animateCat(cat, time);
    level.world.update(time, level.state, {
      player: player.position,
      wanderers: level.wanderers.map((wanderer) => wanderer.cat),
      paused: paused || ui.isDialogueOpen(),
      toast: ui.toast,
      sound: (name, source) => audio.playAt(name, source, player.position),
    });
    ui.setMoney(level.state.money, moneyRate(level.floor, level.state));
    if (fixedView) {
      camera.position.set(fixedView[0], fixedView[1], fixedView[2]);
      camera.lookAt(fixedView[3] ?? 0, 0.5, fixedView[4] ?? 0);
    }
    renderer.render(level.scene, camera);
  });
}

boot().catch((error) => {
  console.error(error);
  const loading = document.getElementById('loading');
  if (loading) loading.textContent = 'The office failed to load. Refresh to try again.';
});
