// Dibujo propio de la baraja, al estilo de la española clásica: los palos repetidos según el número,
// el marco con sus "pintas" cortadas y las tres figuras (sota, caballo y rey) de cuerpo entero.
// Devuelve SVG en texto: lo usan las cartas de tu mano y, pintado en un lienzo, las de la mesa 3D.

export const CARD_BOX = { w: 100, h: 156 };
export const SUIT_INK = { o: '#9a6a08', c: '#b3261a', e: '#1f4f96', b: '#1f6b3a' };
const LINE = '#3a2a14';
const GOLD = '#f6c21c';
const RED = '#d8341f';
const BLUE = '#2f7fd6';
const GREEN = '#2f9e52';
const SKIN = '#f3c9a0';

// Cada palo dibujado en una caja de 24 x 24, centrada en (12, 12).
const SUITS = {
  o: `<circle cx="12" cy="12" r="10.4" fill="${GOLD}" stroke="${LINE}" stroke-width="1.2"/>
      <circle cx="12" cy="12" r="7.4" fill="none" stroke="${RED}" stroke-width="1.4"/>
      <circle cx="12" cy="12" r="4.4" fill="#fff3b8" stroke="${LINE}" stroke-width="0.9"/>
      <path d="M12 8.6l1 2.2 2.4.3-1.8 1.6.5 2.4-2.1-1.2-2.1 1.2.5-2.4-1.8-1.6 2.4-.3z" fill="${RED}"/>`,
  c: `<path d="M5.4 3.2h13.2c0 5.4-2.2 8.6-5.2 9.6v4h3.4v3H7.2v-3h3.4v-4c-3-1-5.2-4.2-5.2-9.6z" fill="${GOLD}" stroke="${LINE}" stroke-width="1.2" stroke-linejoin="round"/>
      <path d="M6 6.4h12" stroke="${RED}" stroke-width="2.2"/><path d="M6.8 9.6h10.4" stroke="${BLUE}" stroke-width="1.6"/>
      <rect x="7.2" y="18.6" width="9.6" height="2.4" rx="0.8" fill="${RED}" stroke="${LINE}" stroke-width="0.9"/>`,
  e: `<path d="M12 0.8c1.5 3.4 2 9.4 1.5 14.6h-3C10 10.2 10.5 4.2 12 .8z" fill="${BLUE}" stroke="${LINE}" stroke-width="1.1" stroke-linejoin="round"/>
      <path d="M12 2.6v12" stroke="#bfe0ff" stroke-width="0.9"/>
      <path d="M6 15c2.4 1.5 9.6 1.5 12 0v2.2c-2.4 1.3-9.6 1.3-12 0z" fill="${GOLD}" stroke="${LINE}" stroke-width="1"/>
      <rect x="10.8" y="17.2" width="2.4" height="3.6" fill="${RED}" stroke="${LINE}" stroke-width="0.8"/>
      <circle cx="12" cy="21.8" r="1.7" fill="${GOLD}" stroke="${LINE}" stroke-width="0.9"/>`,
  b: `<path d="M9.4 22.6c-.4-4.4.6-8.4-.8-12.2C7.2 6.6 8.6 1.6 12.4 1.6c3.6 0 5 4 3.8 7.6-1.4 4.2-.4 8.6-1 13.4z" fill="${GREEN}" stroke="${LINE}" stroke-width="1.2" stroke-linejoin="round"/>
      <path d="M9.6 20.4h5.4v2.4H9.4z" fill="${RED}" stroke="${LINE}" stroke-width="0.9"/>
      <ellipse cx="11.4" cy="6" rx="1.7" ry="1.1" fill="${GOLD}" stroke="${LINE}" stroke-width="0.7"/>
      <ellipse cx="13.6" cy="11" rx="1.3" ry="0.9" fill="${GOLD}" stroke="${LINE}" stroke-width="0.7"/>
      <ellipse cx="11.4" cy="15.6" rx="1.2" ry="0.8" fill="${GOLD}" stroke="${LINE}" stroke-width="0.7"/>`,
};

const sym = (suit, x, y, size, turn = 0) => `<g transform="translate(${x} ${y}) rotate(${turn}) scale(${size / 24}) translate(-12 -12)">${SUITS[suit]}</g>`;

// Dónde va cada figura del palo según el número, como en la baraja de siempre.
const PIPS = {
  2: [[50, 46], [50, 110]],
  3: [[50, 40], [32, 108], [68, 108]],
  4: [[32, 46], [68, 46], [32, 110], [68, 110]],
  5: [[32, 42], [68, 42], [50, 78], [32, 114], [68, 114]],
  6: [[32, 40], [68, 40], [32, 78], [68, 78], [32, 116], [68, 116]],
  7: [[32, 38], [68, 38], [50, 58], [32, 80], [68, 80], [32, 118], [68, 118]],
};
const PIP_SIZE = { 2: 38, 3: 34, 4: 32, 5: 30, 6: 28, 7: 26 };

const TUNIC = { o: RED, c: BLUE, e: GREEN, b: GOLD };
const HOSE = { o: BLUE, c: GOLD, e: RED, b: GREEN };

const face = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${SKIN}" stroke="${LINE}" stroke-width="1.1"/>
  <circle cx="${x - r * 0.35}" cy="${y - r * 0.1}" r="0.9" fill="${LINE}"/><circle cx="${x + r * 0.35}" cy="${y - r * 0.1}" r="0.9" fill="${LINE}"/>
  <path d="M${x - r * 0.3} ${y + r * 0.45}q${r * 0.3} ${r * 0.25} ${r * 0.6} 0" fill="none" stroke="${LINE}" stroke-width="0.9" stroke-linecap="round"/>`;

// Sota: paje de pie, con gorro de pluma, sosteniendo su palo en alto.
function sota(suit) {
  const tunic = TUNIC[suit];
  const hose = HOSE[suit];
  return `<path d="M42 104h7v30h-9zM52 104h7l2 30h-9z" fill="${hose}" stroke="${LINE}" stroke-width="1.1"/>
    <path d="M36 134h14v5H34zM52 134h14l2 5H52z" fill="${LINE}"/>
    <path d="M36 70q14-8 28 0l5 38H31z" fill="${tunic}" stroke="${LINE}" stroke-width="1.2" stroke-linejoin="round"/>
    <path d="M33 92h34" stroke="${GOLD}" stroke-width="3"/>
    <path d="M64 74l12-16 5 4-11 18z" fill="${tunic}" stroke="${LINE}" stroke-width="1.1"/>
    <path d="M36 74l-9 20 5 3 9-17z" fill="${tunic}" stroke="${LINE}" stroke-width="1.1"/>
    ${face(50, 58, 9)}
    <path d="M40 54q10-12 21-3l-2 4q-9-5-18 1z" fill="${hose}" stroke="${LINE}" stroke-width="1.1"/>
    <path d="M58 48q8-9 16-6-4 7-13 9z" fill="${GOLD}" stroke="${LINE}" stroke-width="0.9"/>
    ${sym(suit, 80, 42, 26)}`;
}

// Caballo: jinete sobre un caballo de perfil.
function caballo(suit) {
  const tunic = TUNIC[suit];
  const hose = HOSE[suit];
  return `<path d="M26 126v-22M38 128v-20M62 128v-20M74 126v-22" stroke="#8a5a2c" stroke-width="5" stroke-linecap="round"/>
    <path d="M26 126h-5M38 128h-5M62 128h5M74 126h5" stroke="${LINE}" stroke-width="4" stroke-linecap="round"/>
    <path d="M20 96q4-14 22-14h26q10 0 12 12l-2 14H24z" fill="#c98a4b" stroke="${LINE}" stroke-width="1.2" stroke-linejoin="round"/>
    <path d="M20 96q-8 4-8 16" fill="none" stroke="${LINE}" stroke-width="3" stroke-linecap="round"/>
    <path d="M70 86l8-24 10 4 4 16-8 2-4-6-2 14z" fill="#c98a4b" stroke="${LINE}" stroke-width="1.2" stroke-linejoin="round"/>
    <path d="M78 62l-2-7 5 5z" fill="#8a5a2c" stroke="${LINE}" stroke-width="0.9"/>
    <circle cx="84" cy="70" r="1.3" fill="${LINE}"/>
    <path d="M72 66q-5 8-4 18" fill="none" stroke="${LINE}" stroke-width="2.4" stroke-linecap="round"/>
    <path d="M34 86h30v14H34z" fill="${hose}" stroke="${LINE}" stroke-width="1.1"/>
    <path d="M40 62q9-6 18 0l3 26H37z" fill="${tunic}" stroke="${LINE}" stroke-width="1.2" stroke-linejoin="round"/>
    <path d="M50 88l4 18h8l-4-18z" fill="${hose}" stroke="${LINE}" stroke-width="1.1"/>
    <path d="M40 66l-12-10 3-4 13 8z" fill="${tunic}" stroke="${LINE}" stroke-width="1.1"/>
    ${face(49, 52, 8)}
    <path d="M40 48q9-11 19-2l-2 4q-8-5-16 1z" fill="${hose}" stroke="${LINE}" stroke-width="1.1"/>
    ${sym(suit, 22, 44, 24)}`;
}

// Rey: de pie, con corona, barba y manto.
function rey(suit) {
  const tunic = TUNIC[suit];
  const hose = HOSE[suit];
  return `<path d="M26 136l8-64q16-10 32 0l8 64z" fill="${tunic}" stroke="${LINE}" stroke-width="1.2" stroke-linejoin="round"/>
    <path d="M44 72h12l6 64H38z" fill="${hose}" stroke="${LINE}" stroke-width="1.1"/>
    <path d="M27 128h46" stroke="${GOLD}" stroke-width="4"/>
    <path d="M34 72l-8 26 6 3 9-22z" fill="${tunic}" stroke="${LINE}" stroke-width="1.1"/>
    <path d="M66 72l12-12 4 5-10 14z" fill="${tunic}" stroke="${LINE}" stroke-width="1.1"/>
    ${face(50, 58, 9)}
    <path d="M42 60q8 16 16 0v8q-8 9-16 0z" fill="#fff" stroke="${LINE}" stroke-width="1"/>
    <path d="M39 50l-2-14 7 6 6-9 6 9 7-6-2 14z" fill="${GOLD}" stroke="${LINE}" stroke-width="1.1" stroke-linejoin="round"/>
    <circle cx="50" cy="45" r="1.6" fill="${RED}"/>
    ${sym(suit, 82, 44, 26)}`;
}

const FIGURES = { 10: sota, 11: caballo, 12: rey };

// El marco: los cortes de arriba y de abajo ("pintas") dicen el palo: oros ninguno, copas uno, espadas dos, bastos tres.
function frame(suit) {
  const cuts = { o: 0, c: 1, e: 2, b: 3 }[suit];
  const left = 8;
  const right = 92;
  const parts = cuts + 1;
  const gap = 5;
  const length = (right - left - gap * cuts) / parts;
  let lines = '';
  for (let i = 0; i < parts; i++) {
    const x = left + i * (length + gap);
    lines += `<path d="M${x} 8h${length}M${x} 148h${length}"/>`;
  }
  return `<g fill="none" stroke="${SUIT_INK[suit]}" stroke-width="1.5">${lines}<path d="M8 8v140M92 8v140"/></g>`;
}

function index(card) {
  const ink = SUIT_INK[card.s];
  const text = `<text x="13" y="24" font-size="14" font-weight="800" fill="${ink}" font-family="Georgia, 'Times New Roman', serif">${card.n}</text>`;
  return `${text}<g transform="rotate(180 50 78)">${text}</g>`;
}

function banner(label) {
  return `<rect x="22" y="135" width="56" height="15" rx="7.5" fill="${GOLD}" stroke="${LINE}" stroke-width="1"/>
    <text x="50" y="146" text-anchor="middle" font-size="9.5" font-weight="800" fill="${LINE}" font-family="'Segoe UI', Arial, sans-serif">${label}</text>`;
}

// La carta entera. label: texto corto para la cinta de abajo (Perico, Perica...), o nada.
export function cardSvg(card, { label = '', gold = false } = {}) {
  const { n, s } = card;
  let art;
  if (FIGURES[n]) art = FIGURES[n](s);
  else if (n === 1) art = sym(s, 50, 76, s === 'o' ? 66 : 84) + (s === 'o' ? '' : `<path d="M24 118q26 12 52 0" fill="none" stroke="${SUIT_INK[s]}" stroke-width="1.6"/>`);
  else {
    // Espadas y bastos son figuras estrechas: se dibujan algo más grandes para que llenen la carta.
    const grow = s === 'e' || s === 'b' ? (n <= 5 ? 1.34 : 1.2) : 1;
    art = PIPS[n].map(([x, y]) => sym(s, x, y, PIP_SIZE[n] * grow)).join('');
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${CARD_BOX.w} ${CARD_BOX.h}">
    <rect x="1.5" y="1.5" width="97" height="153" rx="8" fill="#fffdf5" stroke="${gold ? GOLD : '#cfc3a4'}" stroke-width="${gold ? 4 : 1.5}"/>
    ${frame(s)}${index(card)}${art}${label ? banner(label) : ''}
  </svg>`;
}

export function backSvg() {
  let stripes = '';
  for (let i = -160; i < 260; i += 13) stripes += `<path d="M${i} 0l156 156" stroke="#c4574b" stroke-width="5"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${CARD_BOX.w} ${CARD_BOX.h}">
    <rect x="1.5" y="1.5" width="97" height="153" rx="8" fill="#fff8e7" stroke="#cfc3a4" stroke-width="1.5"/>
    <clipPath id="in"><rect x="8" y="8" width="84" height="140" rx="5"/></clipPath>
    <g clip-path="url(#in)"><rect x="8" y="8" width="84" height="140" fill="#9c2f25"/>${stripes}</g>
  </svg>`;
}
