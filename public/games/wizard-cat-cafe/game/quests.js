// Pure quest engine shared by every floor. No rendering code here so it can be tested in Node.
//
// A floor lists tasks. Each task belongs to one cat and has one of three shapes:
//   fetch   talk -> pick something up -> drop it off -> talk
//   collect talk -> walk over every point -> talk
//   decide  talk -> answer every case correctly -> talk

export const START_MONEY = 120;
export const BASE_RATE = 1;

const FIRST_ACTIVE_STAGE = { fetch: 'fetch', collect: 'collect', decide: 'decide' };

export function createFloorState(floor, carried = { money: START_MONEY, rate: BASE_RATE }) {
  return {
    money: carried.money,
    baseRate: carried.rate,
    metGreeter: false,
    inventory: [],
    floorDone: false,
    tasks: Object.fromEntries(floor.tasks.map((task) => [task.id, { stage: 'idle', items: [] }])),
  };
}

export function isTaskDone(state, taskId) {
  return state.tasks[taskId].stage === 'done';
}

export function allTasksDone(floor, state) {
  return floor.tasks.every((task) => isTaskDone(state, task.id));
}

export function moneyRate(floor, state) {
  return floor.tasks.reduce(
    (rate, task) => rate + (isTaskDone(state, task.id) ? task.rate : 0),
    state.baseRate,
  );
}

export function goalCount(task) {
  return task.kind === 'decide' ? task.cases.length : task.points?.length ?? 0;
}

function findTask(floor, taskId) {
  const task = floor.tasks.find((entry) => entry.id === taskId);
  if (!task) throw new Error(`Unknown task: ${taskId}`);
  return task;
}

function withTask(state, taskId, patch) {
  return { ...state, tasks: { ...state.tasks, [taskId]: { ...state.tasks[taskId], ...patch } } };
}

function addItem(inventory, item) {
  return !item || inventory.includes(item) ? inventory : [...inventory, item];
}

function talk(floor, state, npc) {
  const task = floor.tasks.find((entry) => entry.npc === npc);
  if (!task) return state;
  const { stage } = state.tasks[task.id];
  if (stage === 'idle') return withTask(state, task.id, { stage: FIRST_ACTIVE_STAGE[task.kind] });
  if (stage !== 'return') return state;
  const finished = withTask(state, task.id, { stage: 'done' });
  const rewarded = { ...finished, inventory: addItem(finished.inventory, task.reward) };
  const endsFloor = floor.endOnComplete && allTasksDone(floor, rewarded);
  return endsFloor ? { ...rewarded, floorDone: true } : rewarded;
}

function tick(floor, state, event) {
  return { ...state, money: state.money + moneyRate(floor, state) * event.dt };
}

function pick(floor, state, event) {
  const task = findTask(floor, event.task);
  if (state.tasks[task.id].stage !== 'fetch') return state;
  const carrying = withTask(state, task.id, { stage: 'carry' });
  return { ...carrying, inventory: addItem(carrying.inventory, task.item) };
}

function drop(floor, state, event) {
  const task = findTask(floor, event.task);
  if (state.tasks[task.id].stage !== 'carry') return state;
  const dropped = withTask(state, task.id, { stage: 'return' });
  return { ...dropped, inventory: dropped.inventory.filter((item) => item !== task.item) };
}

function markItem(floor, state, event, activeStage) {
  const task = findTask(floor, event.task);
  const progress = state.tasks[task.id];
  if (progress.stage !== activeStage || progress.items.includes(event.index)) return state;
  const items = [...progress.items, event.index];
  return withTask(state, task.id, {
    items,
    stage: items.length >= goalCount(task) ? 'return' : activeStage,
  });
}

function answer(floor, state, event) {
  const task = findTask(floor, event.task);
  if (task.cases[event.index]?.answer !== event.choice) return state;
  return markItem(floor, state, event, 'decide');
}

const HANDLERS = {
  TICK: tick,
  TALK_GREETER: (floor, state) => ({ ...state, metGreeter: true }),
  TALK: (floor, state, event) => talk(floor, state, event.npc),
  PICK: pick,
  DROP: drop,
  COLLECT: (floor, state, event) => markItem(floor, state, event, 'collect'),
  ANSWER: answer,
  ENTER_ELEVATOR: (floor, state) => (allTasksDone(floor, state) ? { ...state, floorDone: true } : state),
};

export function reduce(floor, state, event) {
  const handler = HANDLERS[event.type];
  if (!handler) throw new Error(`Unknown quest event: ${event.type}`);
  return handler(floor, state, event);
}

export function objective(floor, state) {
  if (state.floorDone) return floor.doneObjective;
  if (allTasksDone(floor, state)) return floor.exitObjective;
  const untouched = floor.tasks.every((task) => state.tasks[task.id].stage === 'idle');
  if (untouched && !state.metGreeter && floor.startObjective) return floor.startObjective;

  return floor.tasks
    .filter((task) => !isTaskDone(state, task.id))
    .map((task) => {
      const progress = state.tasks[task.id];
      const text = task.objectives[progress.stage];
      return typeof text === 'function' ? text(progress.items.length, goalCount(task)) : text;
    })
    .join('\n');
}
