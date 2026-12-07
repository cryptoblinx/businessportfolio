// Pure layout maths shared by the world builder and the game loop. No three.js in here.

const WALLS = {
  north: { axis: 'x', normal: [0, 1], turn: 0 },
  south: { axis: 'x', normal: [0, -1], turn: Math.PI },
  west: { axis: 'z', normal: [1, 0], turn: Math.PI / 2 },
  east: { axis: 'z', normal: [-1, 0], turn: -Math.PI / 2 },
};

export const ELEVATOR_STEP_IN = 0.9;

// A point on a wall, `at` metres along it, pushed `inset` metres into the room.
// `turn` is the rotation that makes something face the room from that wall.
export function wallSpot(room, wall, at, inset = 0) {
  const side = WALLS[wall];
  if (!side) throw new Error(`Unknown wall: ${wall}`);
  const [normalX, normalZ] = side.normal;
  const edgeX = -normalX * room.halfWidth;
  const edgeZ = -normalZ * room.halfDepth;
  return {
    x: (side.axis === 'x' ? at : edgeX) + normalX * inset,
    z: (side.axis === 'z' ? at : edgeZ) + normalZ * inset,
    turn: side.turn,
  };
}

export function wallLength(room, wall) {
  if (!WALLS[wall]) throw new Error(`Unknown wall: ${wall}`);
  return (WALLS[wall].axis === 'x' ? room.halfWidth : room.halfDepth) * 2;
}

// Where the hero has to stand to ride the elevator.
export function elevatorTrigger(room, elevator) {
  return wallSpot(room, elevator.wall, elevator.at, ELEVATOR_STEP_IN);
}

// Small repeatable random source, so a floor's mess lands in the same place every visit.
export function seededRandom(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
}
