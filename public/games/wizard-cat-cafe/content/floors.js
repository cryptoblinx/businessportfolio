// Layout and script for the three floors. Positions are in metres; the cats are about 1 m tall.
// Each floor has its own room size, colours, elevator wall, cast and jokes.

export const SHOP_NAME = 'Paw & Parcel';
export const HERO = { model: 'hero_orange_anim.glb', height: 1.05 };

const GOLD = 0xe6b422;
const PINK = 0xff6fa8;
const TEAL = 0x2bb7a8;
const BLUE = 0x4d8dff;
const PURPLE = 0x8a5cf6;
const PLANT = 'prop_plant.glb';
const BOXES = 'prop_boxes.glb';
const RACK = 'prop_rack.glb';
const CAT_TREE = 'prop_cattree.glb';

// Hat and tie repaints, so no two cats in the building dress alike.
// Each rule moves one range of hues (degrees) to a new hue; fur is left alone.
const recolour = (id, ...rules) => ({ id, rules });
const hue = (from, to, minSaturation) => ({ from, to, ...(minSaturation ? { minSaturation } : {}) });
const OUTFITS = {
  purpleCap: recolour('purpleCap', hue([90, 160], 280), hue([200, 250], 50)),
  pinkHat: recolour('pinkHat', hue([255, 300], 330)),
  blueWizard: recolour('blueWizard', hue([340, 12], 215, 0.7), hue([42, 62], 130, 0.7)),
  plumWizard: recolour('plumWizard', hue([340, 12], 285, 0.7), hue([42, 62], 185, 0.7)),
  redTie: recolour('redTie', hue([90, 160], 0)),
};

const WARM = {
  floor: '#d9c8a9', floorLine: '#c4b08c', wall: 0xf1e7d6, trim: 0x5b3a8c, glass: 0x9fd8ff,
  sky: 0xbfe3ff, skyLight: 0xffffff, groundLight: 0xb59a78, sun: 0xfff1d6, ambient: 1.5,
  windows: ['north'],
};
const COOL = {
  floor: '#c5ccd8', floorLine: '#a9b3c4', wall: 0xe4e9f2, trim: 0x1f7f78, glass: 0x8fb8ff,
  sky: 0xa9c4ea, skyLight: 0xe8f0ff, groundLight: 0x8a93a8, sun: 0xdfe9ff, ambient: 1.35,
  windows: ['north', 'east'],
};
const PENTHOUSE = {
  floor: '#8a5a40', floorLine: '#6f4530', wall: 0xf7efe0, trim: 0xc9a23a, glass: 0xffc98a,
  sky: 0xffd9b0, skyLight: 0xfff3e0, groundLight: 0xa87850, sun: 0xffd9a0, ambient: 1.6,
  windows: ['north', 'east', 'west'],
};

// Floor 1: a wide, warm warehouse. Elevator in the middle of the back wall.
const FLOOR_ONE = {
  id: 1,
  heading: 'Floor 1 · Orders & Marketing',
  room: { halfWidth: 14, halfDepth: 9, wallHeight: 4.5 },
  theme: WARM,
  spawn: { x: 0, z: 5.2 },
  startObjective: 'Talk to Pip at the front desk.',
  exitObjective: 'Take the elevator at the back of the office.',
  doneObjective: 'Floor 1 runs itself.',
  npcs: [
    {
      id: 'pip', role: 'greeter', model: 'hooded_prototype_anim.glb', height: 0.95,
      name: 'Pip · Front desk', label: 'Pip', x: 1.8, z: 2.6,
      lines: {
        intro: [
          "You're the new wizard? Oh thank meow.",
          'Welcome to Paw & Parcel. We sell yarn, catnip and very good boxes, all online.',
          'Business is great. That is the problem. Every order gets typed, packed and answered by paw.',
          'Orders is on the left, Marketing on the right. Help them and the elevator opens.',
        ],
        again: ['Orders on the left, Marketing on the right.', 'The elevator opens once both are sorted. No pressure. Okay, some pressure.'],
        done: ['Listen to that. Quiet. I can hear myself purr again.', 'Go on up, wizard. The elevator is open.'],
      },
    },
    {
      id: 'duke', model: 'sales_white_anim.glb', height: 1.05,
      name: 'Duke · Orders', label: 'Duke', x: -7.5, z: -0.4, stressed: true,
      lines: {
        idle: [
          'Two hundred orders came in today. I have typed nine. NINE.',
          'Every one I copy by paw from the inbox into the sheet. My toe beans are done.',
          "There's a printed order stuck on the printer by the entrance.",
          'Carry it to the packing counter on the back wall, would you? Right meow, if possible.',
        ],
        fetch: ['The printer is by the entrance, on your left as you came in.'],
        carry: ['Packing counter. Back wall, left of the elevator. Go go go.'],
        return: [
          "It shipped? And I didn't have to chase it down the hallway?",
          'Here. The Wand of Follow-ups. Point it at my desk.',
          '...It just read the order, updated the stock and emailed the customer. While I blinked.',
        ],
        done: ["Orders type themselves now. I only check the weird ones. It's pawsome."],
      },
    },
    {
      id: 'mona', model: 'marketing_black_anim.glb', height: 1.05,
      name: 'Mona · Marketing', label: 'Mona', x: 7.5, z: -0.4, stressed: true,
      lines: {
        idle: [
          'I have to post a new product every day and I ran out of ideas in March.',
          'Yesterday I posted a photo of a box. Just a box. It did numbers, but still.',
          "I dropped three good ideas around the office. They glow. You can't miss them.",
        ],
        collect: (found, total) => [`${found} of ${total}. Keep looking, they glow like laser pointers.`],
        return: ['All three! Into the cauldron they go.', 'The Idea Cauldron is yours now. It drafts the posts, I pick the ones I like.'],
        done: ["It drafts ten posts and I keep two. That's the whole job now. Meow that's what I call marketing."],
      },
    },
  ],
  wanderers: [
    {
      id: 'blue', model: 'npc_siamese_anim.glb', name: 'Blue',
      path: [[-5, 4.2], [-11.8, 4.2], [-11.8, -4.2], [-11.8, 4.2]],
      lines: ["I've been carrying this parcel since Tuesday.", 'No idea whose it is. Could be meown.'],
      calmLines: ['The parcel found its own label. I miss it a little, not gonna lie.'],
    },
    {
      id: 'luna', model: 'npc_calico_anim.glb', name: 'Luna',
      path: [[5, 4.2], [11.8, 4.2], [11.8, -4.2], [11.8, 4.2]],
      lines: ['Forty orders came in while I was napping. Forty!'],
      calmLines: ['Nobody asked me to copy and paste anything today. Suspicious. Purrfect, but suspicious.'],
    },
    {
      id: 'rusty', model: 'npc_tabby_anim.glb', name: 'Rusty',
      path: [[-6, 7.6], [6, 7.6]],
      lines: ["Is it tuna o'clock? It feels like tuna o'clock.", 'Also, who keeps leaving that cucumber there?'],
      calmLines: ["It IS tuna o'clock. I checked. Twice.", 'The cucumber is still there. I do not trust it.'],
    },
  ],
  tasks: [
    {
      id: 'orders', npc: 'duke', kind: 'fetch', rate: 35,
      item: 'Printed order', reward: 'Wand of Follow-ups',
      pick: { x: -12, z: 6.2, label: 'Take the printed order', toast: 'Picked up the printed order.' },
      drop: { x: -3.5, z: -7.6, label: 'Pack and ship the order', toast: 'Order packed and shipped. Go tell Duke.' },
      doneToast: 'Orders are automated. Income +$35 a second.',
      objectives: {
        idle: 'Talk to Duke in Orders.',
        fetch: 'Orders: grab the printed order from the printer by the entrance.',
        carry: 'Orders: take it to the packing counter on the back wall.',
        return: 'Orders: tell Duke the order shipped.',
      },
    },
    {
      id: 'marketing', npc: 'mona', kind: 'collect', rate: 50, reward: 'Idea Cauldron',
      points: [{ x: 11.5, z: 5.5 }, { x: 3.8, z: -7.4 }, { x: -11.6, z: -6.6 }],
      foundToast: (found, total) => `Idea found (${found}/${total}).`,
      doneToast: 'Marketing is automated. Income +$50 a second.',
      objectives: {
        idle: 'Talk to Mona in Marketing.',
        collect: (found, total) => `Marketing: find the glowing ideas (${found}/${total}).`,
        return: 'Marketing: bring the ideas back to Mona.',
      },
    },
  ],
  layout: {
    elevator: { wall: 'north', at: 0 },
    zones: [
      { task: 'orders', x: -7.5, z: -2, label: 'ORDERS', color: GOLD },
      { task: 'marketing', x: 7.5, z: -2, label: 'MARKETING', color: PINK },
    ],
    desks: [[-10.5, 2.6, 0.2, 'orders'], [4.5, -5.2, -0.2, 'marketing']],
    frontDesk: { x: 3.2, z: 2.6 },
    clutter: [
      { task: 'orders', x: -7.5, z: 1.2, radius: 3.4, papers: 16, boxes: 4 },
      { task: 'marketing', x: 7.5, z: 1.2, radius: 3.4, papers: 16, boxes: 2 },
    ],
    props: [
      { file: PLANT, height: 0.95, x: -13, z: -8 },
      { file: PLANT, height: 0.95, x: 13, z: -8 },
      { file: PLANT, height: 0.95, x: 13, z: 8 },
      { file: PLANT, height: 0.95, x: -2.3, z: -8.2 },
      { file: PLANT, height: 0.95, x: 2.3, z: -8.2 },
      { file: CAT_TREE, height: 1.9, x: -12.6, z: 8.1, turn: 0.4 },
      { file: CAT_TREE, height: 1.9, x: 6.5, z: 8.3, turn: -0.6 },
      { file: 'prop_printer.glb', height: 0.75, x: -13, z: 6.2, turn: Math.PI / 2, sign: 'PRINTER' },
      { file: 'prop_counter.glb', height: 0.72, x: -3.5, z: -8.5, sign: 'PACKING' },
      { file: BOXES, height: 0.85, x: -4.7, z: -8.5, turn: 0.3 },
      { file: BOXES, height: 0.6, x: -2.4, z: -8.6, turn: -0.5 },
      { file: RACK, height: 2.2, x: 12.7, z: -7.8 },
      { file: RACK, height: 2.2, x: 11.7, z: -7.8, sign: 'AGENTS' },
    ],
    gags: [
      {
        kind: 'mugCat', x: -4.5, z: -5.2, turn: 0.2, model: 'sit_mug.glb',
        toast: 'Clink. "It was like that when I got here."',
      },
      { kind: 'keyboardNap', x: 10.5, z: 2.6, turn: -0.2, task: 'marketing', model: 'nap_keyboard.glb' },
      { kind: 'boxCat', x: -8.6, z: 6.7, turn: 0.3, sign: 'INBOX', model: 'admin_grey_web.glb', outfit: OUTFITS.purpleCap },
      { kind: 'cucumber', x: 1.5, z: 7.6 },
      { kind: 'yarn', x: 11.6, z: -6.5, sign: 'CABLES', balls: [[-0.5, 0, PINK], [0.1, 0.25, TEAL], [0.6, -0.05, GOLD]] },
    ],
    screens: [],
  },
  ending: {
    eyebrow: 'Floor cleared',
    title: 'Floor 1 runs itself.',
    body: [
      'Orders get read, packed and answered on their own. Posts get drafted on their own.',
      'The cats still decide what goes out. They just stopped doing it all by paw.',
    ],
    next: 'Next stop: Floor 2 · Operations.',
    button: 'Ride the elevator',
  },
};

// Floor 2: a long, cool corridor. Agent terminals line the left wall, Operations sits at the
// far end and the elevator is on the right-hand wall.
const FLOOR_TWO = {
  id: 2,
  heading: 'Floor 2 · Operations & Support',
  room: { halfWidth: 8, halfDepth: 13, wallHeight: 4.5 },
  theme: COOL,
  spawn: { x: 0, z: 11 },
  startObjective: 'Talk to Nyx in Support, halfway down, and Otis in Operations at the far end.',
  exitObjective: 'Take the elevator on the right-hand wall, near the far end.',
  doneObjective: 'Floor 2 runs itself.',
  npcs: [
    {
      id: 'otis', model: 'admin_grey_anim.glb', height: 1.05,
      name: 'Otis · Operations', label: 'Otis', x: -2.4, z: -8.6, stressed: true,
      lines: {
        idle: [
          'So the agents downstairs work now. Wonderful. Guess where their questions land. On my desk.',
          'Three of them are waiting at the agent terminals along the left wall. I am one cat with two paws.',
          'Go read each request and make the call: approve or reject. Use your whiskers.',
        ],
        decide: (found, total) => [`${found} of ${total} handled. The terminals are the tall blinking ones on the left wall.`],
        return: [
          'You approved the sensible ones and stopped the silly one. That is the whole trick.',
          "Agents do the work. A cat signs off on anything that costs money or can't be undone.",
          'Take the Stamp of Approval. Now they only ping me for the big calls.',
        ],
        done: ['I check three things a day now instead of three hundred. I had a nap. A real one.'],
      },
    },
    {
      id: 'nyx', model: 'npc_sailor_anim.glb', height: 1.05,
      name: 'Nyx · Support', label: 'Nyx', x: 3.6, z: 3.4, stressed: true,
      lines: {
        idle: [
          'Every return shows up as a mystery box with no note. I open them all by paw.',
          "There's one in the returns bin by the entrance right now.",
          'Take it to the restock shelf on the far wall so I can see how long that walk really is.',
        ],
        fetch: ['Returns bin. By the entrance, on your right as you came in.'],
        carry: ['Restock shelf. Far wall, all the way down. Mind the laser cat.'],
        return: [
          'That took you a whole minute. I do that eighty times a day.',
          'Here, the Returns Compass. It reads the label, refunds the customer and tells the shelf.',
          'I only step in when a customer is upset. Those ones deserve a real cat.',
        ],
        done: ['Returns sort themselves. I just talk to the hissy customers. I am good at hissy.'],
      },
    },
  ],
  wanderers: [
    {
      id: 'earl', model: 'npc_bowler_anim.glb', name: 'Earl',
      path: [[-4.4, 9.5], [-4.4, -4.5]],
      lines: ['They say downstairs went quiet. Up here we still do everything by paw.'],
      calmLines: ["Now it's quiet up here too. I'm running out of things to look busy with."],
    },
    {
      id: 'sage', model: 'npc_straw_anim.glb', name: 'Sage',
      path: [[6.6, 9], [6.6, -1.2], [1, -6], [6.6, -1.2]],
      lines: ['An agent asked me a question earlier. I panicked and said "meow".'],
      calmLines: ['The agent asked Otis instead. Good. Otis knows things.'],
    },
  ],
  tasks: [
    {
      id: 'approvals', npc: 'otis', kind: 'decide', rate: 120, reward: 'Stamp of Approval',
      cases: [
        {
          x: -5.9, z: 7, agent: 'Agent · Refunds', answer: 'approve',
          text: 'A customer got blue yarn instead of red. I drafted a $12 refund and an apology. Send it?',
          right: 'Refund sent. Small, fair and easy to undo.',
          wrong: 'That one was fine to send: small amount, clear mistake. Try again.',
        },
        {
          x: -5.9, z: 1, agent: 'Agent · Promotions', answer: 'reject',
          text: 'Morale seems low. I want to email all 40,000 customers a 90% off code today. Send it?',
          right: 'Stopped. An agent can draft that, but a cat has to say no.',
          wrong: "That would empty the shop by lunch and you can't unsend it. Try again.",
        },
        {
          x: -5.9, z: -5, agent: 'Agent · Stock', answer: 'approve',
          text: 'Catnip is down to 14 bags. I prepared the usual reorder of 200 from the usual supplier. Place it?',
          right: 'Reorder placed. Routine, expected, same supplier as always.',
          wrong: 'This is the routine reorder from the usual supplier. Safe to approve. Try again.',
        },
      ],
      doneToast: 'Operations is automated. Income +$120 a second.',
      objectives: {
        idle: 'Talk to Otis in Operations, at the far end.',
        decide: (found, total) => `Operations: answer the agents at the terminals on the left wall (${found}/${total}).`,
        return: 'Operations: report back to Otis.',
      },
    },
    {
      id: 'returns', npc: 'nyx', kind: 'fetch', rate: 80,
      item: 'Returned parcel', reward: 'Returns Compass',
      pick: { x: 5.9, z: 11.4, label: 'Take the returned parcel', toast: 'Picked up the returned parcel.' },
      drop: { x: 3.2, z: -11.5, label: 'Put it on the restock shelf', toast: 'Parcel restocked. Go tell Nyx.' },
      doneToast: 'Support is automated. Income +$80 a second.',
      objectives: {
        idle: 'Talk to Nyx in Support.',
        fetch: 'Support: grab the parcel from the returns bin by the entrance.',
        carry: 'Support: take it to the restock shelf on the far wall.',
        return: 'Support: tell Nyx it is done.',
      },
    },
  ],
  layout: {
    elevator: { wall: 'east', at: -9 },
    zones: [
      { task: 'approvals', x: -2.4, z: -10.2, label: 'OPERATIONS', color: TEAL },
      { task: 'returns', x: 3.6, z: 1.8, label: 'SUPPORT', color: BLUE },
    ],
    desks: [[-2.6, 5.4, 0.3, 'approvals'], [5.4, -4.6, -0.2, 'returns']],
    clutter: [
      { task: 'approvals', x: -2.4, z: -7.4, radius: 2.6, papers: 18, boxes: 1 },
      { task: 'returns', x: 3.8, z: 5.2, radius: 2.6, papers: 8, boxes: 5 },
    ],
    props: [
      { file: RACK, height: 2.2, x: -7.3, z: 7, turn: Math.PI / 2, sign: 'REFUNDS AGENT' },
      { file: RACK, height: 2.2, x: -7.3, z: 1, turn: Math.PI / 2, sign: 'PROMO AGENT' },
      { file: RACK, height: 2.2, x: -7.3, z: -5, turn: Math.PI / 2, sign: 'STOCK AGENT' },
      { file: BOXES, height: 0.9, x: 7.1, z: 11.8, turn: 0.4, sign: 'RETURNS' },
      { file: BOXES, height: 0.6, x: 7.2, z: 10.6, turn: 1.2 },
      { file: 'prop_counter.glb', height: 0.72, x: 3.2, z: -12.5, sign: 'RESTOCK' },
      { file: BOXES, height: 0.7, x: 4.5, z: -12.5, turn: -0.3 },
      { file: CAT_TREE, height: 1.9, x: -6.9, z: 10.2, turn: 0.5 },
      { file: PLANT, height: 0.95, x: -7.2, z: -12.2 },
      { file: PLANT, height: 0.95, x: 7.2, z: -12.2 },
      { file: PLANT, height: 0.95, x: 7.2, z: 4.6 },
    ],
    gags: [
      { kind: 'laserChase', x: 0.4, z: 7.4, reachX: 1.6, reachZ: 2.2, model: 'npc_calico_anim.glb', outfit: OUTFITS.pinkHat },
      { kind: 'litterBox', x: -7.1, z: 12.3, sign: 'COMPLAINTS DEPT' },
      {
        kind: 'boxCat', x: 7, z: -3, turn: -0.9, sign: 'IF I FITS, I SHIPS',
        model: 'npc_tabby_web.glb', outfit: OUTFITS.plumWizard,
      },
      { kind: 'yarn', x: -7.1, z: -2, balls: [[0, 0, BLUE], [0.15, 0.5, PINK]] },
      { kind: 'bedNap', x: -6.9, z: -8.8, turn: 0.6, sign: 'ON A CALL', model: 'nap_basket.glb' },
    ],
    screens: [],
  },
  ending: {
    eyebrow: 'Floor cleared',
    title: 'Floor 2 runs itself.',
    body: [
      'Agents handle the routine. Anything costly or impossible to undo waits for a cat.',
      'That is how the shop stays fast without doing anything silly.',
    ],
    next: 'Last stop: Floor 3 · The Boss.',
    button: 'Ride the elevator',
  },
};

// Floor 3: a small penthouse at sunset. One big desk, a rug, three live boards. No way up from here.
const FLOOR_THREE = {
  id: 3,
  heading: 'Floor 3 · The Boss',
  room: { halfWidth: 9, halfDepth: 7, wallHeight: 4.5 },
  theme: PENTHOUSE,
  spawn: { x: 0, z: 4.2 },
  endOnComplete: true,
  startObjective: 'Talk to Baron, the boss, at the back of the room.',
  exitObjective: 'The shop is yours.',
  doneObjective: 'The whole building runs itself.',
  npcs: [
    {
      id: 'baron', model: 'boss_tuxedo_anim.glb', height: 1.35,
      name: 'Baron · The Boss', label: 'Baron', x: 0, z: -2.4,
      lines: {
        idle: [
          'So you are the wizard who made two floors go quiet.',
          'I built Paw & Parcel with these paws. I have not had a holiday in nine lives.',
          'Before I hand you the hat, prove it. Walk to the three live boards and read them.',
          'Touch nothing. If it truly runs itself, you will not need to.',
        ],
        collect: (found, total) => [`${found} of ${total} boards read. Keep your paws in your pockets.`],
        return: [
          'Orders, marketing, operations. All moving. And you did not lift a paw.',
          'That is what I wanted: a shop that works while the cats decide the big things.',
          'The hat is yours, boss. I am going fishing.',
        ],
        done: ['Gone fishing.'],
      },
    },
    {
      id: 'biscuit', model: 'npc_visor_anim.glb', height: 1.05,
      name: 'Biscuit · Accounts', label: 'Biscuit', x: -6.4, z: 2.8,
      chatter: [
        'I count the money. It used to take me until Friday.',
        "Now it counts itself and I only check the big numbers. I am done by tuna o'clock.",
      ],
    },
    {
      id: 'skye', model: 'npc_party_anim.glb', height: 1.05,
      name: 'Skye · Assistant', label: 'Skye', x: -2.6, z: 1.8,
      chatter: ["Baron's calendar used to look like a ball of yarn. Now it untangles itself.", 'I kept one knot in it. For old times.'],
    },
  ],
  wanderers: [
    {
      id: 'pepper', model: 'npc_tabby_anim.glb', outfit: OUTFITS.blueWizard, name: 'Pepper',
      path: [[-7.5, 6.1], [7.5, 6.1]],
      lines: ['Is this the floor with the good snacks?'],
      calmLines: ['It IS the floor with the good snacks. Also a cucumber. Nobody warned me.'],
    },
  ],
  tasks: [
    {
      id: 'tour', npc: 'baron', kind: 'collect', rate: 500, reward: "The Boss's Top Hat",
      points: [
        { x: -6, z: -2.9, toast: 'Orders: 212 shipped today. 0 typed by paw.' },
        { x: 6, z: -2.9, toast: 'Marketing: 10 posts drafted. Mona kept 2.' },
        { x: 5.6, z: 3.9, toast: 'Operations: 97 requests handled. 3 waited for a cat.' },
      ],
      doneToast: 'You run the shop. Income +$500 a second.',
      objectives: {
        idle: 'Talk to Baron, the boss.',
        collect: (found, total) => `Read the three live boards without touching anything (${found}/${total}).`,
        return: 'Go back to Baron.',
      },
    },
  ],
  layout: {
    elevator: null,
    zones: [],
    desks: [],
    bossDesk: { x: 0, z: -4.6 },
    rugs: [{ x: 0, z: -2.6, width: 7, depth: 5.6, color: 0x5b3a8c }, { x: 0, z: -2.6, width: 6.2, depth: 4.8, color: 0x6f4aa6 }],
    props: [
      { file: PLANT, height: 0.95, x: -8.2, z: -6.2 },
      { file: PLANT, height: 0.95, x: 8.2, z: -6.2 },
      { file: PLANT, height: 0.95, x: 8.2, z: 6.2 },
      { file: PLANT, height: 1.3, x: -2.4, z: -6 },
      { file: PLANT, height: 1.3, x: 2.4, z: -6 },
      { file: CAT_TREE, height: 2.4, x: -8, z: 5.9, turn: 0.5 },
    ],
    gags: [
      { kind: 'bedNap', x: -7.6, z: -0.4, turn: 0.5, sun: true, sign: 'IN A MEETING', model: 'nap_bed.glb', height: 0.85 },
      { kind: 'boxCat', x: 8, z: 0.6, turn: -1.2, sign: 'CORNER OFFICE', model: 'npc_siamese_web.glb', outfit: OUTFITS.redTie },
      { kind: 'cucumber', x: 3.6, z: 6.1 },
    ],
    screens: [
      { x: -6, z: -4.7, text: 'ORDERS · LIVE', color: GOLD },
      { x: 6, z: -4.7, text: 'MARKETING · LIVE', color: PINK },
      { x: 5.6, z: 2.1, text: 'OPERATIONS · LIVE', color: TEAL },
    ],
  },
  ending: {
    eyebrow: 'You made it to the top',
    title: 'The whole building runs itself.',
    body: [
      'Three floors, one wizard, zero orders typed by paw.',
      'The agents do the routine work and hand it to each other. The cats approve what matters and nothing that cannot be undone goes out without one.',
      'This is a game. The real version is what we build for companies.',
    ],
    next: 'Want an office that runs like this? Talk to Aura.',
    button: null,
    link: { label: 'Book 30 minutes', url: 'https://cal.com/jose-zancudo-4ah9kh/assessment' },
  },
};

export const FLOORS = [FLOOR_ONE, FLOOR_TWO, FLOOR_THREE];
export const ACCENT = PURPLE;

// What each gadget does when the player waves it around with Q.
export const GADGET_LINES = {
  'Wand of Follow-ups': 'Swish. Three follow-ups sent. Nobody had to chase anyone.',
  'Idea Cauldron': 'Bloop. The cauldron drafted a post about a box. It will do numbers.',
  'Stamp of Approval': 'Thunk. Approved. The boring ones never reach a desk now.',
  'Returns Compass': 'The needle spins, then points at the right shelf. Every time.',
  "The Boss's Top Hat": 'You tip the hat. Somewhere, a report writes itself.',
};
