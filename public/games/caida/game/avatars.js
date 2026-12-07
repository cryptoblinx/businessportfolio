// Caras redondas de los otros jugadores: cambian de gesto, muestran cuántas fichas les quedan y hablan.
import { PEOPLE } from '../content/gente.js';

const BUBBLE_MS = 1900;
const MOOD_MS = 2600;
const INK = '#2a1b12';

// Gestos de las señas. "Derecho" e "izquierdo" son los del personaje, que te mira de frente.
const SIGN_FACES = {
  perico: `<path d="M17 28 Q22 24 27 28" fill="none" stroke-width="3.5"/><circle cx="42" cy="27" r="3.4"/>
    <path d="M24 42 Q33 48 43 40" fill="none" stroke-width="3"/>`,
  perica: `<circle cx="22" cy="27" r="3.4"/><path d="M37 28 Q42 24 47 28" fill="none" stroke-width="3.5"/>
    <path d="M21 40 Q31 48 40 42" fill="none" stroke-width="3"/>`,
  espadilla: `<circle cx="22" cy="27" r="3.2"/><circle cx="42" cy="27" r="3.2"/>
    <circle cx="14" cy="40" r="8" fill="#fff" fill-opacity="0.45" stroke-width="2"/><path d="M26 43 H40" fill="none" stroke-width="3"/>`,
  bastillo: `<circle cx="22" cy="27" r="3.2"/><circle cx="42" cy="27" r="3.2"/>
    <circle cx="50" cy="40" r="8" fill="#fff" fill-opacity="0.45" stroke-width="2"/><path d="M24 43 H38" fill="none" stroke-width="3"/>`,
  ven: `<path d="M15 19 Q22 14 28 19" fill="none" stroke-width="3"/><path d="M36 19 Q42 14 49 19" fill="none" stroke-width="3"/>
    <circle cx="22" cy="28" r="3.4"/><circle cx="42" cy="28" r="3.4"/><path d="M24 42 Q32 49 40 42" fill="none" stroke-width="3"/>`,
  voy: `<path d="M17 27 Q22 31 27 27" fill="none" stroke-width="3"/><path d="M37 27 Q42 31 47 27" fill="none" stroke-width="3"/>
    <path d="M25 44 H39" fill="none" stroke-width="3"/>`,
};

const FACES = {
  neutro: `<circle cx="22" cy="27" r="3.2"/><circle cx="42" cy="27" r="3.2"/>
    <path d="M22 41 Q32 47 42 41" fill="none" stroke-width="3"/>`,
  feliz: `<path d="M17 28 Q22 21 27 28" fill="none" stroke-width="3"/><path d="M37 28 Q42 21 47 28" fill="none" stroke-width="3"/>
    <path d="M19 38 Q32 54 45 38 Z"/>`,
  sudando: `<circle cx="22" cy="27" r="4.6" fill="#fff" stroke-width="2"/><circle cx="42" cy="27" r="4.6" fill="#fff" stroke-width="2"/>
    <circle cx="22" cy="28" r="1.8"/><circle cx="42" cy="28" r="1.8"/>
    <path d="M21 43 Q26 39 32 43 T43 43" fill="none" stroke-width="3"/>
    <path d="M52 12 Q57 21 52 24 Q47 21 52 12 Z" fill="#7fd3ff" stroke="none"/>`,
  molesto: `<path d="M15 21 L27 25" fill="none" stroke-width="3"/><path d="M49 21 L37 25" fill="none" stroke-width="3"/>
    <circle cx="22" cy="29" r="3"/><circle cx="42" cy="29" r="3"/>
    <path d="M22 45 Q32 37 42 45" fill="none" stroke-width="3"/>`,
  dormido: `<path d="M17 28 H27" fill="none" stroke-width="3"/><path d="M37 28 H47" fill="none" stroke-width="3"/>
    <ellipse cx="32" cy="43" rx="4" ry="5"/>
    <text x="49" y="16" font-size="13" font-weight="700" stroke="none">z</text>`,
};

function faceSvg(mood, color) {
  return `<svg viewBox="0 0 64 64" aria-hidden="true">
    <circle cx="32" cy="32" r="29" fill="${color}" stroke="${INK}" stroke-width="3"/>
    <g fill="${INK}" stroke="${INK}" stroke-linecap="round" stroke-linejoin="round">${FACES[mood] || SIGN_FACES[mood]}</g>
  </svg>`;
}

export function createAvatars(root) {
  let seats = [];
  const timers = new Map();

  // players: 2, 3 o 4. Los asientos van hacia la derecha: 1 a tu derecha, y así.
  // people: quién ocupa cada silla (nombre y color). Contra la computadora, los personajes de siempre.
  function build(players, people = PEOPLE[players]) {
    root.replaceChildren();
    timers.forEach(clearTimeout);
    timers.clear();
    root.dataset.mode = String(players);
    seats = people.map((person, seat) => {
      if (seat === 0) return null;
      const figure = document.createElement('figure');
      figure.className = `avatar seat-${seat}`;
      const face = document.createElement('div');
      face.className = 'face';
      // Dibujo fijo hecho aquí mismo: no entra texto de fuera.
      face.innerHTML = faceSvg('neutro', person.color);
      const caption = document.createElement('figcaption');
      const name = document.createElement('span');
      name.className = 'avatar-name';
      name.textContent = person.name;
      const count = document.createElement('span');
      count.className = 'avatar-count';
      caption.append(name, count);
      const bubble = document.createElement('p');
      bubble.className = 'bubble';
      bubble.hidden = true;
      figure.append(face, caption, bubble);
      root.append(figure);
      return { figure, face, count, bubble, person, mood: 'neutro' };
    });
  }

  function setMood(seat, mood, hold = MOOD_MS) {
    const entry = seats[seat];
    if (!entry) return;
    entry.face.innerHTML = faceSvg(mood, entry.person.color);
    clearTimeout(timers.get(`mood${seat}`));
    if (mood !== 'neutro' && hold) timers.set(`mood${seat}`, setTimeout(() => setMood(seat, 'neutro'), hold));
  }

  function say(seat, text) {
    const entry = seats[seat];
    if (!entry) return;
    entry.bubble.textContent = text;
    entry.bubble.hidden = false;
    clearTimeout(timers.get(`say${seat}`));
    timers.set(`say${seat}`, setTimeout(() => { entry.bubble.hidden = true; }, BUBBLE_MS));
  }

  return {
    build,
    setMood,
    say,
    setCounts(counts) {
      seats.forEach((entry, seat) => {
        if (!entry) return;
        entry.count.textContent = `${counts[seat]} ${counts[seat] === 1 ? 'carta' : 'cartas'}`;
      });
    },
    setTurn(turn) {
      seats.forEach((entry, seat) => entry && entry.figure.classList.toggle('is-turn', seat === turn));
    },
    // Marca quién reparte (pie) y quién sale (mano) en esta mano.
    setRoles(pie, mano) {
      seats.forEach((entry, seat) => {
        if (!entry) return;
        entry.figure.dataset.role = seat === mano ? 'Sale' : seat === pie ? 'Reparte' : '';
      });
    },
    // En red: marca a quien se le cayó la conexión.
    setAway(away) {
      seats.forEach((entry, seat) => entry && entry.figure.classList.toggle('is-away', Boolean(away[seat])));
    },
    pitchOf: (seat) => (seats[seat] ? seats[seat].person.pitch : 1),
  };
}
