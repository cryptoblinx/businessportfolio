// La caída: pantallas, turnos y avisos. Contra la computadora se juega aquí mismo;
// con amigos ("?mesa=CODIGO"), el servidor lleva la partida y aquí solo se pinta y se envían jugadas.
import { createScene } from './game/scene.js';
import { createAvatars } from './game/avatars.js';
import { createAudio } from './game/audio.js';
import { newMatch, applyMove, legalMoves, actorOf, captureOf, sideOf, sideCount } from './rules/game.js';
import { id, cantoText, cardPoints } from './rules/cantos.js';
import { viewFor, chooseMove } from './ai/levels.js';
import { makeRng } from './rules/rng.js';
import { PEOPLE, LEVEL_NAMES, LINES, pick } from './content/gente.js';

const $ = (name) => document.getElementById(name);
const SAVE_KEY = 'caida.partida';
const HUMAN = 0;
const THINK_MS = [750, 1300];
const AFTER_MS = 650;
const TOAST_MS = 1700;
const NUMBER_NAMES = { 1: 'as', 10: 'sota', 11: 'caballo', 12: 'rey' };
const SUIT_NAMES = { o: 'oros', c: 'copas', e: 'espadas', b: 'bastos' };
const cardName = (card) => `${NUMBER_NAMES[card.n] || card.n} de ${SUIT_NAMES[card.s]}`;
const points = (n) => `${n} ${n === 1 ? 'punto' : 'puntos'}`;

const audio = createAudio();
const scene = createScene($('table'), { onLand: () => audio.clack() });
const avatars = createAvatars($('avatars'));
const pace = new URLSearchParams(location.search).has('rapido') ? 0.04 : 1;

let match = null;
// En red: la conexión con la mesa y la última foto que mandó el servidor.
const mesaCode = new URLSearchParams(location.search).get('mesa');
let net = null;
let snap = null;
let summaryFor = '';
let level = 'medio';
let rng = makeRng(Date.now());
let timer = null;
let busy = false;
let seenEvents = 0;
const toasts = [];
let toastTimer = null;

const later = (fn, ms) => { clearTimeout(timer); timer = setTimeout(fn, ms * pace); };
const people = () => (net ? net.people : PEOPLE[match.players]);
const nameOf = (seat) => people()[seat].name;
// Nombre de un bando: de 4 son parejas; de 2 y de 3, cada jugador.
const sideName = (side) => (match.players === 4 ? ['Nosotros', 'Ellos'][side] : nameOf(side));
const mine = (seat) => sideOf(match.players, seat) === sideOf(match.players, HUMAN);

function save() {
  if (net) return;
  try {
    if (match && match.status !== 'over') localStorage.setItem(SAVE_KEY, JSON.stringify({ match, level }));
    else localStorage.removeItem(SAVE_KEY);
  } catch { /* sin almacenamiento la partida sigue, solo que no se guarda */ }
}
function loadSaved() {
  try {
    const saved = JSON.parse(localStorage.getItem(SAVE_KEY));
    return saved && saved.match && Array.isArray(saved.match.hands) && saved.match.status !== 'over' ? saved : null;
  } catch { return null; }
}

// ---------- Avisos ----------
function toast(text, detail = '', tone = '') {
  toasts.push({ text, detail, tone });
  if (!toastTimer) nextToast();
}
function nextToast() {
  const item = toasts.shift();
  const el = $('toast');
  if (!item) { el.hidden = true; toastTimer = null; return; }
  el.className = `toast${item.tone ? ` is-${item.tone}` : ''}`;
  el.replaceChildren(item.text);
  if (item.detail) { const small = document.createElement('small'); small.textContent = item.detail; el.append(small); }
  el.hidden = false;
  toastTimer = setTimeout(nextToast, TOAST_MS * Math.max(pace, 0.25));
}

// Cuenta lo que acaba de pasar: mesa contada, caídas, mesa limpia, cantos.
function tellEvents() {
  for (const event of match.events.slice(seenEvents)) {
    const who = event.seat === undefined ? '' : (event.seat === HUMAN ? 'Tú' : nameOf(event.seat));
    const tone = event.seat === undefined ? '' : mine(event.seat) ? 'good' : 'bad';
    if (event.type === 'mesa') toast(`Mesa contada: +${event.points}`, `${nameOf(match.dealer)} acertó ${event.hits.filter(Boolean).join(' y ')}`, tone);
    if (event.type === 'mesaFallada') toast('Mesa fallada', `${sideName(event.side)}: +1`, tone);
    if (event.type === 'caida') {
      toast(`¡Caída! +${event.points}`, `${who} con ${cardName(event.card)}`, tone);
      if (event.seat !== HUMAN) { avatars.say(event.seat, pick(LINES.caida)); avatars.setMood(event.seat, 'feliz'); }
      audio.winHand();
    }
    if (event.type === 'limpia') {
      toast('¡Mesa limpia! +4', who, tone);
      if (event.seat !== HUMAN) avatars.say(event.seat, pick(LINES.limpia));
    }
    if (event.type === 'canto') toast(`${cantoText(event.canto)} +${event.points}`, `Canto de ${who === 'Tú' ? 'tu mano' : who}`, tone);
    if (event.type === 'cantoEmpate') toast('Cantos empatados', 'Nadie cobra');
    if (event.type === 'levante') toast(`${who}: ${event.count === 1 ? 'se lleva la carta' : `se lleva las ${event.count} cartas`} que sobraban`, '', tone);
  }
  seenEvents = match.events.length;
}

// ---------- Pantalla ----------
function renderScores() {
  const us = $('score-us');
  const them = $('score-them');
  const label = $('hand-label');
  if (match.players === 3) {
    us.hidden = true;
    them.hidden = true;
    label.className = 'three-scores';
    label.replaceChildren(...match.scores.map((score, seat) => {
      const span = document.createElement('span');
      if (seat === HUMAN) span.className = 'me';
      span.textContent = `${seat === HUMAN ? 'Tú' : nameOf(seat).split(' ').pop()} ${score}`;
      return span;
    }));
    return;
  }
  us.hidden = false;
  them.hidden = false;
  label.className = 'hand-label';
  us.textContent = `${match.players === 4 ? 'Nosotros' : 'Tú'} ${match.scores[0]}`;
  them.textContent = `${match.players === 4 ? 'Ellos' : nameOf(1)} ${match.scores[1]}`;
  label.textContent = `Mano ${match.handNo + 1} · ${net ? `a ${match.target}` : LEVEL_NAMES[level]}`;
}

function renderHand() {
  const myTurn = match.phase === 'play' && match.turn === HUMAN && !busy && match.status !== 'over';
  const hand = $('hand');
  hand.classList.toggle('is-active', myTurn);
  hand.replaceChildren(...match.hands[HUMAN].map((card) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'pcard';
    button.dataset.id = id(card);
    button.setAttribute('aria-label', cardName(card));
    const img = document.createElement('img');
    img.className = 'pix';
    img.alt = '';
    img.src = `./assets/cartas/${id(card)}.png`;
    button.append(img);
    const taken = captureOf(match.table, card);
    if (taken.length) {
      // Aviso de lo que hace esa carta: recoge, y si además es caída.
      const falls = match.candidate && match.candidate.card.n === card.n && !mine(match.candidate.by);
      button.classList.add('takes');
      if (falls) button.classList.add('falls');
      const tag = document.createElement('small');
      tag.textContent = falls ? `¡caída! +${cardPoints(card.n)}` : `recoge ${taken.length}`;
      button.append(tag);
    }
    return button;
  }));
  const canto = match.phase === 'play' ? match.cantos[HUMAN] : null;
  $('my-canto').textContent = canto ? `Tienes ${cantoText(canto).toLowerCase()}: ${points(canto.points)} si es el mejor canto de la ronda` : '';
}

function render() {
  renderScores();
  renderHand();
  avatars.setCounts(match.hands.map((hand) => hand.length));
  avatars.setTurn(match.phase === 'play' ? match.turn : -1);
  const stakes = $('stakes');
  stakes.hidden = match.phase !== 'play';
  stakes.textContent = `Mazo: ${match.deck.length}${match.deck.length === 0 ? ' · última ronda' : ''} · Tus cartas: ${match.players === 4 ? match.captured[0] + match.captured[2] : match.captured[HUMAN]}`;
}

// En red: segundos que quedan para jugar, contados desde que llegó la foto del servidor.
function secondsLeft() {
  if (!snap || !snap.deadline) return null;
  return Math.max(0, Math.ceil((snap.deadline - snap.now - (Date.now() - snap.receivedAt)) / 1000));
}

function notice() {
  let text = '';
  if (match.phase === 'play') text = match.turn === HUMAN ? 'Te toca. Toca una carta.' : `Juega ${nameOf(match.turn)}`;
  if (net && match.phase === 'direction' && match.dealer !== HUMAN) text = `Reparte ${nameOf(match.dealer)} y cuenta la mesa.`;
  const left = secondsLeft();
  if (net && text && snap.waitingFor === 'turn' && left !== null && left <= 15) text += ` · ${left} s`;
  $('notice').textContent = text;
}

// ---------- Turnos ----------
function commit(move) {
  if (net) { busy = true; net.send({ type: 'move', move }); renderHand(); return; }
  const before = match.events.length;
  match = applyMove(match, move);
  save();
  showChange(match.events.slice(before), move.type === 'direction');
}

// Anima en la mesa lo que acaba de pasar y lo cuenta.
function showChange(fresh, dealt) {
  const played = fresh.find((e) => e.type === 'play') || null;
  const lifted = fresh.find((e) => e.type === 'levante') || null;
  scene.setMatch(match, dealt ? { type: 'deal' } : lifted && !played ? lifted : played);
  if (lifted && played) later(() => scene.setMatch(match, lifted), 0);
  tellEvents();
}

function next() {
  render();
  notice();
  if (match.status === 'over' || match.phase === 'handEnd') { later(showSummary, 1500); return; }
  if (match.phase === 'direction') {
    avatars.setRoles(match.dealer, match.mano);
    if (match.dealer === HUMAN) { $('direction').hidden = false; return; }
    if (net) return;
    $('notice').textContent = `Reparte ${nameOf(match.dealer)} y cuenta la mesa.`;
    later(computerTurn, 1100);
    return;
  }
  if (match.turn === HUMAN || net) return;
  const [min, max] = THINK_MS;
  later(computerTurn, min + rng() * (max - min));
}

function computerTurn() {
  const seat = actorOf(match);
  if (seat === null || (seat === HUMAN && match.phase === 'play')) return;
  commit(chooseMove(viewFor(match, seat), level, rng));
  render();
  later(next, match.phase === 'play' && match.round === 1 && match.playsInRound === 0 ? 1500 : AFTER_MS);
}

function humanPlay(cardId) {
  if (!match || busy || match.phase !== 'play' || match.turn !== HUMAN || match.status === 'over') return;
  const move = legalMoves(match).find((m) => id(m.card) === cardId);
  if (!move) return;
  busy = true;
  commit(move);
  if (net) return;
  render();
  later(() => { busy = false; next(); }, AFTER_MS);
}

function showSummary() {
  const over = match.status === 'over';
  const won = over && match.winner === sideOf(match.players, HUMAN);
  const pairs = match.players === 4;
  // Solo hay ganador cuando la partida terminó: al acabar un mazo todavía no lo hay.
  const lostTitle = !over ? '' : pairs ? 'Ganaron ellos' : `Ganó ${sideName(match.winner)}`;
  $('summary-title').textContent = over ? (won ? (pairs ? '¡Ganamos la partida!' : '¡Ganaste la partida!') : lostTitle) : 'Fin del mazo';
  const lines = [];
  for (const item of match.bonus || []) lines.push(`${sideName(sideOf(match.players, item.seat))}: ${item.cards} cartas, ${points(item.points)}.`);
  if (!over && !(match.bonus || []).length) lines.push('Nadie pasó de las cartas justas: no hay puntos por cartas.');
  $('summary-lines').replaceChildren(...lines.map((text) => { const li = document.createElement('li'); li.textContent = text; return li; }));
  const bySide = match.scores.map((_, side) => match.captured.reduce((sum, c, seat) => (sideOf(match.players, seat) === side ? sum + c : sum), 0));
  $('summary-rows').replaceChildren(...bySide.map((cards, side) => {
    const row = document.createElement('tr');
    const bonus = (match.bonus || []).filter((b) => sideOf(match.players, b.seat) === side).reduce((sum, b) => sum + b.points, 0);
    for (const text of [sideName(side) === 'Tú' ? 'Tú' : sideName(side), String(cards), bonus ? `+${bonus}` : '—']) {
      const cell = document.createElement('td');
      cell.textContent = text;
      row.append(cell);
    }
    return row;
  }));
  $('summary-score').textContent = match.scores.map((score, side) => `${sideName(side)} ${score}`).join(' · ');
  $('summary-next').textContent = over ? 'Jugar otra' : 'Siguiente mano';
  paintSummaryWait();
  $('summary').hidden = false;
  if (over) (won ? audio.winMatch : audio.loseMatch)();
  const talker = 1 + Math.floor(Math.random() * (match.players - 1));
  if (over) avatars.say(talker, pick(mine(talker) === won ? LINES.winMatch : LINES.loseMatch));
}

function begin() {
  $('start').hidden = true;
  $('summary').hidden = true;
  $('direction').hidden = true;
  avatars.build(match.players, people());
  scene.clear();
  scene.setMatch(match);
  seenEvents = match.events.length;
  busy = false;
  audio.shuffle();
  next();
}

function start(players) {
  rng = makeRng(Date.now());
  match = newMatch({ players, seed: (Date.now() ^ Math.floor(Math.random() * 0xffffffff)) >>> 0 });
  save();
  begin();
}

// ---------- Botones ----------
function choice(name) {
  const buttons = [...$(name).querySelectorAll('button')];
  let value = buttons.find((b) => b.classList.contains('is-on')).dataset.value;
  buttons.forEach((b) => b.addEventListener('click', () => {
    value = b.dataset.value;
    buttons.forEach((x) => { x.classList.toggle('is-on', x === b); x.setAttribute('aria-pressed', String(x === b)); });
  }));
  return () => value;
}
const playersChoice = choice('choice-players');
const levelChoice = choice('choice-level');

$('play').addEventListener('click', () => { level = levelChoice(); start(Number(playersChoice())); });
$('resume').addEventListener('click', () => {
  const saved = loadSaved();
  if (!saved) return;
  match = saved.match;
  level = saved.level || 'medio';
  begin();
});
$('hand').addEventListener('click', (event) => {
  const card = event.target.closest('.pcard');
  if (card) humanPlay(card.dataset.id);
});
$('direction').addEventListener('click', (event) => {
  const button = event.target.closest('[data-direction]');
  if (!button || !match || match.phase !== 'direction' || match.dealer !== HUMAN) return;
  $('direction').hidden = true;
  commit({ type: 'direction', direction: button.dataset.direction });
  if (net) return;
  render();
  later(next, 1500);
});
$('summary-next').addEventListener('click', () => {
  if (net && snap.public) { if (match.status === 'over') location.href = '/caida'; return; }
  if (net) { net.send({ type: match.status === 'over' ? 'again' : 'next' }); return; }
  $('summary').hidden = true;
  if (match.status === 'over') { start(match.players); return; }
  commit({ type: 'next' });
  scene.clear();
  scene.setMatch(match);
  people().forEach((_, seat) => avatars.setMood(seat, 'neutro'));
  audio.shuffle();
  next();
});
$('summary-exit').addEventListener('click', () => {
  if (net) { location.href = '/caida'; return; }
  clearTimeout(timer);
  $('summary').hidden = true;
  $('resume').hidden = !loadSaved();
  $('start').hidden = false;
});
$('mute').addEventListener('click', () => { audio.setMuted(!audio.isMuted()); paintMute(); });
function paintMute() { $('mute').setAttribute('aria-pressed', String(audio.isMuted())); $('mute').classList.toggle('is-off', audio.isMuted()); }

// ---------- Con amigos, en red ----------
function paintSummaryWait() {
  if (!net) return;
  // Al acabar una partida de "Jugar ya": lo que subiste o bajaste en el ranking.
  const { rating } = snap;
  const line = $('summary-rating');
  line.hidden = !rating;
  if (rating) {
    line.className = `rating-change ${rating.delta >= 0 ? 'is-up' : 'is-down'}`;
    line.textContent = `Ranking: ${rating.delta >= 0 ? '+' : ''}${rating.delta} · ahora tienes ${rating.points}`;
  }
  const over = match.status === 'over';
  const left = secondsLeft();
  const auto = !over && snap.waitingFor === 'next' && left !== null ? `La mano siguiente empieza sola en ${left} s.` : '';
  $('summary-next').disabled = snap.public ? !over : !snap.isHost;
  $('summary-wait').textContent = snap.isHost || snap.public ? auto : `Esperando a ${snap.hostName}. ${auto}`.trim();
}

// Llega una foto de la mesa: se compara con la anterior para animar y contar solo lo nuevo.
function adopt(next) {
  const first = !match;
  const sameHand = !first && match.handNo === next.partida.handNo;
  snap = { ...next, receivedAt: Date.now() };
  match = next.partida;
  net.people = snap.seats.map((seat, i) => ({ ...PEOPLE[match.players][i], name: i === HUMAN ? 'Tú' : seat.name }));
  busy = false;
  if (first) begin();
  else {
    const fresh = match.events.slice(seenEvents);
    const plays = fresh.filter((e) => e.type === 'play').length;
    // Tras una reconexión pueden llegar varias jugadas juntas: se pone la mesa al día sin animarlas.
    if (plays > 1 || !sameHand) { scene.setMatch(match, sameHand ? null : { type: 'deal' }); seenEvents = match.events.length; }
    else if (fresh.length) showChange(fresh, fresh.some((e) => e.type === 'mesa' || e.type === 'mesaFallada'));
    render();
    notice();
  }
  avatars.setRoles(match.dealer, match.mano);
  avatars.setAway(snap.seats.map((seat) => seat.kind === 'human' && !seat.connected));
  $('direction').hidden = !(match.phase === 'direction' && match.dealer === HUMAN);
  const ended = match.status === 'over' || match.phase === 'handEnd';
  if (!ended) { summaryFor = ''; $('summary').hidden = true; return; }
  const key = `${match.handNo}:${match.status}`;
  if (summaryFor === key) { paintSummaryWait(); return; }
  summaryFor = key;
  later(showSummary, 1500);
}

async function playOnline() {
  $('start').hidden = true;
  const { openMesa } = await import('/red.js');
  net = { people: [], send: () => {} };
  net.send = openMesa(mesaCode, { game: 'caida', onState: adopt, onReject: () => { busy = false; if (match) renderHand(); } }).send;
  setInterval(() => { if (match) { notice(); if (!$('summary').hidden) paintSummaryWait(); } }, 500);
}

paintMute();
if (mesaCode) playOnline();
$('resume').hidden = !loadSaved();
window.addEventListener('pointerdown', () => audio.unlock(), { passive: true });
new ResizeObserver(() => scene.resize()).observe($('stage'));
function loop(now) { scene.frame(now); requestAnimationFrame(loop); }
requestAnimationFrame(loop);
if (new URLSearchParams(location.search).has('debug')) window.__caida = { match: () => match, play: humanPlay };
