// El hilo de la partida: de quién es el turno, cuándo juega la computadora y qué se enseña.
import { key } from '../rules/tiles.js';
import { legalMoves, teamOf, endsOf } from '../rules/hand.js';
import { newMatch, playMove, startNextHand } from '../rules/match.js';
import { makeRng } from '../rules/rng.js';
import { viewFor } from '../ai/view.js';
import { chooseMove } from '../ai/levels.js';
import { PEOPLE, TEAM_NAMES, LINES, pick } from '../content/gente.js';

const SAVE_KEY = 'domino.match';
const HUMAN = 0;
const THINK_MS = [750, 1250];
const DRAW_MS = 420;
const AFTER_PLAY_MS = 520;
const SUMMARY_MS = 1100;
const IDLE_MS = 14000;

export function loadSaved() {
  try {
    const saved = JSON.parse(localStorage.getItem(SAVE_KEY));
    const ok = saved && [2, 4].includes(saved.mode) && saved.hand && Array.isArray(saved.hand.hands)
      && Array.isArray(saved.scores) && saved.status === 'playing';
    return ok ? saved : null;
  } catch {
    return null;
  }
}

function store(match) {
  try {
    if (match && match.status === 'playing') localStorage.setItem(SAVE_KEY, JSON.stringify(match));
    else localStorage.removeItem(SAVE_KEY);
  } catch { /* sin almacenamiento la partida sigue, solo que no se guarda */ }
}

export function createGame({ scene, handBar, avatars, audio, ui }) {
  let match = null;
  let rng = makeRng(Date.now());
  let timer = null;
  let idleTimer = null;
  let selected = null;
  let busy = false;

  // "?rapido" acelera las esperas para poder probar partidas enteras.
  const pace = new URLSearchParams(location.search).has('rapido') ? 0.04 : 1;
  const later = (fn, ms) => { clearTimeout(timer); timer = setTimeout(fn, ms * pace); };
  const myTurn = () => match && match.hand.status === 'playing' && match.hand.turn === HUMAN && !busy;
  const movesOf = (id) => legalMoves(match.hand).filter((m) => m.type === 'play' && key(m.tile) === id);

  function speak(seat, list, mood) {
    if (seat === HUMAN) return;
    const text = pick(list);
    avatars.say(seat, text);
    if (mood) avatars.setMood(seat, mood);
    audio.babble(text, avatars.pitchOf(seat));
  }

  function render() {
    const hand = match.hand;
    const moves = myTurn() ? legalMoves(hand) : [];
    const playable = new Set(moves.filter((m) => m.type === 'play').map((m) => key(m.tile)));
    handBar.render(hand.hands[HUMAN], { playable, selected, active: myTurn() });
    avatars.setCounts(hand.hands.map((tiles) => tiles.length));
    avatars.setTurn(hand.status === 'playing' ? hand.turn : -1);
    ui.setScores(match);
    ui.setStock(match.mode === 2 ? hand.stock.length : null);
    ui.setActions({
      pass: moves.length === 1 && moves[0].type === 'pass',
      draw: moves.length === 1 && moves[0].type === 'draw',
    });
    if (!selected) ui.setTargets(null);
  }

  function announceTurn() {
    const moves = legalMoves(match.hand);
    if (moves[0].type === 'pass') ui.notice('No llevas ficha. Te toca pasar.');
    else if (moves[0].type === 'draw') ui.notice('No llevas ficha. Roba del pozo.');
    else if (match.hand.mustOpen === '6-6') ui.notice('Sales tú, con la cochina.');
    else if (match.hand.mustOpen) ui.notice('Sales tú, con tu ficha más alta.');
    else ui.notice('Te toca.');
    clearTimeout(idleTimer);
    idleTimer = setTimeout(() => {
      if (!myTurn()) return;
      const rival = match.mode === 4 ? pick([1, 3]) : 1;
      speak(rival, LINES.idle, 'dormido');
    }, IDLE_MS);
  }

  function next() {
    selected = null;
    render();
    if (match.hand.status === 'done') { later(endHand, SUMMARY_MS); return; }
    if (match.hand.turn === HUMAN) { announceTurn(); return; }
    ui.notice('');
    const [min, max] = THINK_MS;
    later(computerTurn, min + rng() * (max - min));
  }

  function commit(move) {
    const seat = match.hand.turn;
    const before = match.hand;
    match = playMove(match, move);
    store(match);
    clearTimeout(idleTimer);
    const hand = match.hand;
    if (move.type === 'play') {
      scene.setLine(hand);
      const left = hand.hands[seat].length;
      if (hand.status === 'done') {
        speak(hand.result.closer, hand.result.reason === 'domino' ? LINES.domino : LINES.tranca, 'feliz');
      } else if (before.mustOpen === '6-6') {
        speak(seat, LINES.cochina, 'feliz');
      } else if (left === 1) {
        speak(seat, LINES.oneLeft, 'feliz');
      }
    } else if (move.type === 'pass') {
      audio.pass();
      speak(seat, LINES.pass, 'sudando');
      if (seat === HUMAN) ui.notice('Pasaste.', { hold: 1200 });
    } else {
      audio.draw();
      if (seat !== HUMAN && rng() < 0.35) speak(seat, LINES.draw, 'sudando');
    }
    return move.type === 'play' ? AFTER_PLAY_MS : move.type === 'draw' ? DRAW_MS : 700;
  }

  function computerTurn() {
    const hand = match.hand;
    if (hand.status !== 'playing' || hand.turn === HUMAN) return;
    const view = viewFor(hand, hand.turn, match.scores);
    const wait = commit(chooseMove(view, match.level, rng));
    render();
    later(next, wait);
  }

  function humanMove(move) {
    if (!myTurn()) return;
    busy = true;
    selected = null;
    ui.setTargets(null);
    const wait = commit(move);
    render();
    later(() => { busy = false; next(); }, wait);
  }

  // Robar: una tras otra hasta que salga una ficha que sirva o se acabe el pozo.
  function humanDraw() {
    if (!myTurn()) return;
    const moves = legalMoves(match.hand);
    if (moves[0].type !== 'draw') return;
    busy = true;
    const step = () => {
      commit({ type: 'draw' });
      render();
      const again = match.hand.status === 'playing' && legalMoves(match.hand)[0].type === 'draw';
      later(again ? step : () => { busy = false; next(); }, DRAW_MS);
    };
    step();
  }

  function endHand() {
    const { result } = match.hand;
    const people = PEOPLE[match.mode];
    const names = TEAM_NAMES[match.mode];
    const iWon = result.winnerTeam === teamOf(match.mode, HUMAN);
    const done = match.status === 'done';
    let title;
    if (done && match.zapato) title = match.winnerTeam === teamOf(match.mode, HUMAN) ? '¡Ganaste, y con zapato!' : 'Te dieron zapato';
    else if (done) title = match.winnerTeam === teamOf(match.mode, HUMAN) ? '¡Ganaste la partida!' : 'Perdiste la partida';
    else if (result.reason === 'tranca') title = result.winnerTeam === null ? 'Tranca empatada' : '¡Tranca!';
    else title = result.closer === HUMAN ? '¡Dominaste!' : `Dominó ${people[result.closer].name}`;
    let detail;
    if (result.winnerTeam === null) detail = 'Las dos sumas quedaron iguales. Nadie anota.';
    else {
      const who = names[result.winnerTeam];
      const verb = match.mode === 4 ? (result.winnerTeam === 0 ? 'anotamos' : 'anotan') : (result.winnerTeam === 0 ? 'anotas' : 'anota');
      detail = `${who}: ${verb} ${result.points} ${result.points === 1 ? 'punto' : 'puntos'}.`;
    }
    people.forEach((_, seat) => {
      if (seat === HUMAN || result.winnerTeam === null) return;
      avatars.setMood(seat, teamOf(match.mode, seat) === result.winnerTeam ? 'feliz' : 'molesto', 0);
    });
    if (result.winnerTeam !== null) {
      const talker = people.map((_, s) => s).filter((s) => s !== HUMAN && s !== result.closer);
      if (talker.length) {
        const seat = pick(talker);
        const happy = teamOf(match.mode, seat) === result.winnerTeam;
        const lines = done && match.zapato && happy ? LINES.zapato : done ? (happy ? LINES.winMatch : LINES.loseMatch) : (happy ? LINES.winHand : LINES.loseHand);
        avatars.say(seat, pick(lines));
      }
    }
    if (done) (iWon ? audio.winMatch : audio.loseMatch)();
    else if (result.winnerTeam !== null) (iWon ? audio.winHand : audio.loseHand)();
    ui.notice('');
    ui.showSummary({
      title, detail, match,
      onNext: () => {
        ui.hideSummary();
        if (match.status === 'done') { start({ mode: match.mode, level: match.level, target: match.target }); return; }
        match = startNextHand(match);
        store(match);
        beginHand();
      },
      onExit: () => { quit(); },
    });
  }

  function beginHand() {
    scene.clear();
    scene.setMode(match.mode);
    scene.setLine(match.hand, { animate: false });
    PEOPLE[match.mode].forEach((_, seat) => avatars.setMood(seat, 'neutro'));
    audio.shuffle();
    busy = false;
    next();
  }

  function start({ mode, level, target = 100 }) {
    rng = makeRng(Date.now());
    match = newMatch({ mode, level, target, seed: (Date.now() ^ Math.floor(Math.random() * 0xffffffff)) >>> 0 });
    store(match);
    avatars.build(mode);
    ui.hideStart();
    ui.hideSummary();
    beginHand();
  }

  function resume(saved) {
    match = saved;
    avatars.build(match.mode);
    ui.hideStart();
    scene.clear();
    scene.setMode(match.mode);
    scene.setLine(match.hand, { animate: false });
    busy = false;
    next();
  }

  function quit() {
    clearTimeout(timer);
    clearTimeout(idleTimer);
    ui.hideSummary();
    ui.showStart({ hasSaved: Boolean(loadSaved()) });
  }

  function pickTile(id) {
    if (!myTurn()) return;
    const moves = movesOf(id);
    if (!moves.length) { audio.nope(); handBar.shake(id); return; }
    const ends = endsOf(match.hand.line);
    const sameEnds = ends && ends[0] === ends[1];
    if (moves.length === 1 || sameEnds) { humanMove(moves[0]); return; }
    selected = selected === id ? null : id;
    audio.select();
    if (selected) ui.notice('¿En qué punta? Toca "Aquí".');
    render();
  }

  function dropTile(id, clientX, clientY, stageBox) {
    if (!myTurn()) return;
    const moves = movesOf(id);
    if (!moves.length) { audio.nope(); handBar.shake(id); return; }
    if (moves.length === 1) { humanMove(moves[0]); return; }
    const distance = (side) => {
      const p = scene.anchorOnScreen(side);
      return Math.hypot(p.x - (clientX - stageBox.left), p.y - (clientY - stageBox.top));
    };
    humanMove(distance('L') < distance('R') ? moves.find((m) => m.side === 'L') : moves.find((m) => m.side === 'R'));
  }

  return {
    start,
    resume,
    pickTile,
    dropTile,
    pass: () => { if (myTurn() && legalMoves(match.hand)[0].type === 'pass') humanMove({ type: 'pass' }); },
    draw: humanDraw,
    target: (side) => {
      if (!selected) return;
      const move = movesOf(selected).find((m) => m.side === side);
      if (move) humanMove(move);
    },
    // Puntos en pantalla de las dos puntas mientras hay una ficha elegida.
    targetPoints: () => (selected && myTurn() ? { L: scene.anchorOnScreen('L'), R: scene.anchorOnScreen('R') } : null),
    debug: () => match,
  };
}
