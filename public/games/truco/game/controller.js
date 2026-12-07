// El hilo del chico: de quién es el turno, cuándo juega la computadora y qué se enseña.
import { handEnvido, same } from '../rules/cards.js';
import { legalMoves, actorOf, teamOf, TRUCO_CALLS, TRUCO_VALUE, TARGET } from '../rules/hand.js';
import { hasFlor, florValue, isReservada } from '../rules/flor.js';
import { newMatch, playMove, startNextHand, scoreHand } from '../rules/match.js';
import { makeRng } from '../rules/rng.js';
import { viewFor } from '../ai/view.js';
import { chooseMove } from '../ai/levels.js';
import { autoSigns } from '../ai/arena.js';
import { applySign, SIGN_INFO } from '../rules/signs.js';
import { PEOPLE, TEAM_NAMES, LINES, CALL_TEXT, pick, setNames } from '../content/gente.js';
import { moveText } from './ui.js';

const SAVE_KEY = 'truco.match';
const HUMAN = 0;
const PARTNER = 2;
const THINK_MS = [800, 1400];
const AFTER_PLAY_MS = 560;
const AFTER_TALK_MS = 950;
const SUMMARY_MS = 1200;
const REASONS = {
  dosVueltas: 'hizo dos vueltas',
  porPrimera: 'ganó por primera',
  desempate: 'ganó el desempate',
  deMano: 'ganó de mano',
  noQuerido: 'no le quisieron el truco',
  mazo: 'el contrario se fue al mazo',
  florFalsa: 'por la flor falsa del contrario',
  florEscondida: 'por la flor escondida del contrario',
  cantando: 'nadie privó',
  privoNoQuerido: 'no quisieron el truco de quien privó',
  privoFalso: 'privaron sin llevar más',
};
// Cantos y respuestas con los que se afirma llevar flor.
const SAYS_FLOR = (move) => ['flor', 'florEnvido'].includes(move.call) || move.ley === 'con' || Boolean(move.flor);
const stones = (n) => `${n} ${n === 1 ? 'piedra' : 'piedras'}`;

export function loadSaved() {
  try {
    const saved = JSON.parse(localStorage.getItem(SAVE_KEY));
    const ok = saved && saved.hand && Array.isArray(saved.hand.hands) && saved.hand.flor && Array.isArray(saved.scores) && saved.status === 'playing';
    return ok ? saved : null;
  } catch {
    return null;
  }
}

function store(match) {
  try {
    if (match && match.status === 'playing') localStorage.setItem(SAVE_KEY, JSON.stringify(match));
    else localStorage.removeItem(SAVE_KEY);
  } catch { /* sin almacenamiento el chico sigue, solo que no se guarda */ }
}

// net: null contra la computadora. Con amigos, la conexión con la mesa: el servidor lleva el chico
// y aquí solo se pinta lo que manda y se envían las jugadas.
export function createGame({ scene, avatars, audio, ui, net = null }) {
  let match = null;
  let snap = null;
  let summaryFor = '';
  const actor = () => (net ? match.actor : actorOf(match.hand));
  const legalNow = () => (net ? match.legal : legalMoves(match.hand));
  let rng = makeRng(Date.now());
  let timer = null;
  let busy = false;
  let signedRound = '';
  // "?rapido" acelera las esperas para poder probar chicos enteros.
  const pace = new URLSearchParams(location.search).has('rapido') ? 0.04 : 1;
  const later = (fn, ms) => { clearTimeout(timer); timer = setTimeout(fn, ms * pace); };
  const myMove = () => match && match.hand.status === 'playing' && actor() === HUMAN && !busy;

  function stakesText(hand) {
    const parts = [];
    const { truco, envido, flor } = hand;
    if (hand.cantando) parts.push(singingText(hand.cantando));
    if (truco.level > 0) parts.push(`${CALL_TEXT[TRUCO_CALLS[truco.level - 1]]}: vale ${truco.level === 4 ? 'el chico' : TRUCO_VALUE[truco.level]}`);
    if (envido.status === 'accepted') parts.push(`Envido querido: ${envido.stake}`);
    const sung = flor.said.map((v, seat) => (v ? PEOPLE[seat].name : null)).filter(Boolean);
    if (sung.length) parts.push(`Flor: ${sung.join(', ')}`);
    if (flor.envite && flor.envite.status === 'accepted') parts.push(`Envite de flores: ${flor.envite.stake}`);
    return parts.join(' · ');
  }

  // Qué te están preguntando, con las palabras de quien cantó.
  const singingText = (c) => `${TEAM_NAMES[c.team]} ${c.team === 0 ? 'cantamos' : 'cantan'} ${c.flor ? 'flor' : `${c.value} de envido`}`;

  function questionTitle(hand) {
    const c = hand.cantando;
    if (c && c.stage === 'privar') return `${singingText(c)}. ¿Privas?`;
    if (c && c.stage === 'respond') return `${PEOPLE[c.by].name}: «Privo y truco». ¿Quieres el truco?`;
    if (hand.flor.talk) return 'Hay flor en los dos bandos. ¿Envidas la tuya o es chica?';
    const last = [...hand.log].reverse().find((e) => e.type === 'call' || (e.type === 'answer' && e.answer !== 'quiero'));
    const said = last.type === 'call'
      ? { type: 'call', call: last.call, amount: last.amount }
      : { type: 'answer', answer: last.answer, call: last.call, amount: last.amount };
    return `${PEOPLE[last.seat].name}: «${moveText(said)}». ¿Qué dices?`;
  }

  function render() {
    const hand = match.hand;
    const mine = myMove();
    const legal = mine ? legalNow() : [];
    const { envido, flor, truco } = hand;
    const singing = Boolean(hand.cantando && hand.cantando.stage !== 'play');
    const answering = mine && (singing || envido.status === 'pending' || Boolean(flor.talk)
      || Boolean(flor.envite && flor.envite.status === 'pending') || Boolean(truco.pending));
    const talk = legal.filter((m) => m.type === 'call' || m.type === 'answer');
    const myCards = hand.dealt[HUMAN];
    const realFlor = hasFlor(myCards, hand.vira);
    const seen = hand.seen || [];
    const known = seen[HUMAN];
    const stillHeld = known && hand.hands[known.seat].some((c) => same(c, known.card));
    ui.setPartnerInfo({
      card: stillHeld ? known.card : null, vira: hand.vira, name: PEOPLE[PARTNER].name,
      // Solo se ven las señas de tu compañero; las de los contrarios, nunca.
      signs: [PARTNER].map((seat) => ({
        who: PEOPLE[seat].name.split(' ').pop(),
        list: [...new Set((hand.signs || []).filter((e) => e.seat === seat).map((e) => e.sign))],
      })).filter((entry) => entry.list.length),
    });
    ui.setSignsEnabled(hand.status === 'playing');
    const watcher = seen.findIndex((entry) => entry && entry.seat === HUMAN);
    let florTag = null;
    if (realFlor) {
      const state = flor.said[HUMAN] ? 'cantada' : flor.burnt[HUMAN] ? 'quemada' : 'sin cantar';
      florTag = isReservada(myCards, hand.vira) ? `Flor reservada (${state})` : `Tienes flor: ${florValue(myCards, hand.vira)} (${state})`;
    }
    ui.renderHand(hand.hands[HUMAN], hand.vira, {
      seenId: watcher >= 0 ? `${seen[watcher].card.n}${seen[watcher].card.s}` : null,
      seenBy: watcher >= 0 ? PEOPLE[watcher].name : '',
      active: mine && !answering,
      flor: florTag,
      envido: hand.rounds.length === 1 ? handEnvido(myCards, hand.vira) : null,
    });
    ui.setCalls({
      title: answering ? questionTitle(hand) : '¿Qué cantas?',
      moves: talk, hand, forced: answering, canFold: mine && legal.some((m) => m.type === 'mazo'),
      // Aviso para no mentir sin querer. Mentir se puede: solo se castiga si te lo reclaman.
      hint: (move) => {
        if (SAYS_FLOR(move) && !realFlor) return 'no la tienes';
        if (move.type === 'answer' && flor.envite && flor.envite.status === 'pending' && move.answer !== 'noquiero' && !realFlor) return 'no tienes flor';
        if (realFlor && !flor.said[HUMAN] && (move.ley === 'sin' || move.call === 'envidoSinLey')) return 'escondes tu flor';
        return '';
      },
    });
    ui.setModes({
      down: mine && !answering && legal.some((m) => m.type === 'play' && m.down),
      tapado: mine && !answering && legal.some((m) => m.type === 'tapado'),
    });
    ui.setScores(match);
    ui.setStakes(stakesText(hand));
    avatars.setCounts(hand.hands.map((cards) => cards.length));
    avatars.setTurn(hand.status === 'playing' ? actorOf(hand) : -1);
  }

  function announce() {
    const hand = match.hand;
    const { envido, flor, truco } = hand;
    if (hand.cantando && hand.cantando.stage !== 'play') ui.notice('Están cantando. Te toca decidir.');
    else if (flor.talk) ui.notice('Te toca hablar de tu flor.');
    else if (envido.status === 'pending' || truco.pending || (flor.envite && flor.envite.status === 'pending')) ui.notice('Te cantaron. Responde.');
    else if (hand.showdown) ui.notice('Primera parda: toca una carta y bajas las dos.');
    else ui.notice(`Te toca. Vuelta ${hand.rounds.length}.`);
  }

  // Al empezar cada vuelta los jugadores de computadora hacen sus señas. Tú solo ves la de tu compañero.
  function computerSigns() {
    if (net) return;
    const hand = match.hand;
    const key = `${match.handNo}:${hand.rounds.length}`;
    if (hand.status !== 'playing' || key === signedRound) return;
    signedRound = key;
    const before = (hand.signs || []).length;
    const signed = autoSigns(hand, () => match.level, [HUMAN]);
    match = { ...match, hand: signed };
    store(match);
    signed.signs.slice(before).filter((entry) => entry.seat === PARTNER).forEach((entry) => {
      avatars.setMood(entry.seat, entry.sign, 3200);
      avatars.say(entry.seat, SIGN_INFO[entry.sign].short);
    });
  }

  function next() {
    computerSigns();
    render();
    const hand = match.hand;
    if (hand.status !== 'playing') scene.setHand(hand, { animate: false });
    if (hand.status === 'done') { later(() => showSummary(true), SUMMARY_MS); return; }
    if (hand.status === 'review') {
      // Reclama primero la pareja de la computadora; tú, la última y con el resumen delante.
      if (actorOf(hand) === HUMAN) later(() => showSummary(false), SUMMARY_MS);
      else later(computerTurn, 500);
      return;
    }
    if (actorOf(hand) === HUMAN) { announce(); return; }
    ui.notice('');
    const [min, max] = THINK_MS;
    later(computerTurn, min + rng() * (max - min));
  }

  // Aplica una jugada, la cuenta en la mesa y devuelve cuánto esperar antes de seguir.
  function commit(move, seat) {
    match = playMove(match, move);
    store(match);
    if (move.type === 'play' || move.type === 'playBoth' || move.type === 'tapado') {
      scene.setHand(match.hand);
      if (move.type === 'tapado' && seat !== HUMAN) avatars.say(seat, '¡La mato tapada!');
      return AFTER_PLAY_MS;
    }
    if (move.type === 'noclaim') return 0;
    const text = moveText(move, match.hand);
    if (seat === HUMAN) {
      ui.notice(`Tú: «${text}»`, { hold: 1600 });
    } else {
      const line = move.type === 'mazo' ? pick(LINES.mazo) : move.type === 'claim' ? pick(LINES.claim) : `¡${text}!`;
      avatars.say(seat, line);
      avatars.setMood(seat, move.answer === 'noquiero' || move.type === 'mazo' ? 'molesto' : 'feliz');
      audio.babble(text, avatars.pitchOf(seat));
    }
    return AFTER_TALK_MS;
  }

  function computerTurn() {
    const hand = match.hand;
    const seat = actorOf(hand);
    if (seat === null || seat === HUMAN) return;
    const wait = commit(chooseMove(viewFor(hand, seat), match.level, rng), seat);
    render();
    later(next, wait);
  }

  function humanMove(move) {
    if (!myMove()) return;
    busy = true;
    if (net) { net.send({ type: 'move', move }); render(); return; }
    const wait = commit(move, HUMAN);
    render();
    later(() => { busy = false; next(); }, wait);
  }

  function advance() {
    if (net && snap.public) { if (match.status === 'done') location.href = '/truco'; return; }
    if (net) { net.send({ type: match.status === 'done' ? 'again' : 'next' }); return; }
    ui.hideSummary();
    if (match.status === 'done') { start({ level: match.level }); return; }
    match = startNextHand(match);
    store(match);
    beginHand();
  }

  // Tu decisión al final de la mano: reclamar una flor o no.
  function humanReview(move) {
    if (match.hand.status !== 'review' || actor() !== HUMAN) return;
    if (net) { ui.hideSummary(); ui.notice('Esperando a la otra pareja…'); net.send({ type: 'move', move }); return; }
    match = playMove(match, move);
    store(match);
    if (move.type === 'claim') showSummary(true);
    else advance();
  }

  // Resumen de la mano. final = false: aún puedes reclamar, y las piedras son las que quedarían si no reclamas.
  function showSummary(final) {
    const hand = match.hand;
    const { result } = hand;
    const { truco, envido, flor, claims } = result;
    const { scores, awarded } = final ? { scores: match.scores, awarded: match.awarded } : scoreHand(match.scores, result);
    const done = Math.max(...scores) >= TARGET;
    const winner = scores[0] >= TARGET ? 0 : 1;
    const mine = (team) => team === teamOf(HUMAN);
    const lines = [];
    const shown = [];
    const reveal = (seat, note) => { if (!shown.some((s) => s.seat === seat)) shown.push({ seat, cards: hand.dealt[seat], note }); };

    for (const claim of claims) {
      const who = `${claim.by === teamOf(HUMAN) ? 'Reclamaste' : 'Te reclamaron'} la flor de ${PEOPLE[claim.target].name}`.replace('Te reclamaron la flor de Tú', 'Te reclamaron tu flor').replace('Te reclamaron la flor de El Compa', 'Le reclamaron la flor a El Compa');
      if (claim.kind === 'falsa') lines.push(`${who}: era falsa. Esa pareja no cobra nada.`);
      else if (claim.kind === 'escondida') lines.push(`${who}: estaba escondida. Esa pareja pierde el envido y el truco.`);
      else lines.push(`${who}: no había nada que castigar.`);
      reveal(claim.target, claim.kind === 'falsa' ? 'no era flor' : claim.kind === 'escondida' ? 'flor escondida' : 'sus cartas');
    }
    hand.rounds.flat().filter((p) => p.tapado).forEach((p) => {
      lines.push(p.seat === HUMAN ? 'Mataste tapado.' : `${PEOPLE[p.seat].name} mató tapado.`);
      reveal(p.seat, 'mató tapado');
    });
    if (flor) {
      const why = { sola: '', mayor: ' (la flor más alta)', querida: ' (envite de flores querido)', noQuerida: ' (no le quisieron el envite)', privo: ' (privó con flor)' }[flor.reason];
      lines.push(`${TEAM_NAMES[flor.team]}: ${stones(flor.points)} de flor${why}.`);
      // Las flores solo se enseñan cuando hay que compararlas.
      if (flor.reason !== 'sola') flor.shown.forEach((f) => reveal(f.seat, f.value > 100 ? 'flor reservada' : f.value ? `flor de ${f.value}` : 'no era flor'));
      else flor.shown.filter((f) => f.silent).forEach((f) => reveal(f.seat, 'flor reservada'));
    }
    if (envido) {
      const what = envido.cantando ? 'de envite, por estar cantando' : envido.reservada ? 'de envido por la reservada' : envido.deFlores ? 'del envite de flores'
        : envido.mazo ? 'por el envido no jugado' : envido.wanted ? 'de envido querido' : 'de envido no querido';
      lines.push(`${TEAM_NAMES[envido.team]}: ${stones(envido.points)} ${what}.`);
      if (envido.wanted && envido.values && !envido.claimed) reveal(envido.seat, `${envido.values[envido.seat]} de envido`);
    }
    if (awarded.truco > 0) {
      const amount = truco.juego ? 'el chico entero por el vale juego' : `${stones(truco.points)} de truco`;
      lines.push(`${TEAM_NAMES[truco.team]}: ${amount} (${REASONS[truco.reason]}).`);
    } else if (truco.reason === 'cantando') {
      lines.push('Nadie privó.');
    } else {
      lines.push('Con la flor y el envido se llegó a 24: el truco ya no cuenta.');
    }

    let title;
    if (done) title = mine(winner) ? '¡Ganaste el chico!' : 'Perdiste el chico';
    else title = mine(truco.team) ? 'Mano nuestra' : 'Mano de ellos';
    if (!final || !claims.some((c) => teamOf(c.by) === teamOf(HUMAN))) {
      PEOPLE.forEach((_, seat) => {
        if (seat !== HUMAN) avatars.setMood(seat, teamOf(seat) === truco.team ? 'feliz' : 'molesto', 0);
      });
      const talker = pick([1, 2, 3]);
      const happy = teamOf(talker) === (done ? winner : truco.team);
      avatars.say(talker, pick(done ? (happy ? LINES.winChico : LINES.loseChico) : (happy ? LINES.winHand : LINES.loseHand)));
      if (done) (mine(winner) ? audio.winMatch : audio.loseMatch)();
      else (mine(truco.team) ? audio.winHand : audio.loseHand)();
    }
    if (net && final && snap.rating) lines.push(`Ranking: ${snap.rating.delta >= 0 ? '+' : ''}${snap.rating.delta}. Ahora tienes ${snap.rating.points} puntos.`);
    ui.notice('');
    const rivals = [1, 3];
    ui.showSummary({
      title, lines, match, shown, scores,
      nextLabel: net && final && snap.public && !done ? 'La mano siguiente empieza sola' : net && final && !snap.isHost && !snap.public ? `Esperando a ${snap.hostName}` : done ? 'Jugar otro chico' : 'Siguiente mano',
      claims: final ? [] : rivals.map((target) => ({
        label: `Reclamar la flor a ${PEOPLE[target].name}`,
        onPick: () => humanReview({ type: 'claim', target }),
      })),
      onNext: () => (final ? advance() : humanReview({ type: 'noclaim' })),
      onExit: quit,
    });
  }

  function beginHand() {
    scene.clear();
    scene.setHand(match.hand, { animate: false });
    PEOPLE.forEach((_, seat) => avatars.setMood(seat, 'neutro'));
    audio.shuffle();
    busy = false;
    const { pie, mano } = match.hand;
    const antepie = (pie + 3) % 4;
    const cuts = antepie === HUMAN ? 'Picas tú' : `Pica ${PEOPLE[antepie].name}`;
    const deals = `${cuts}. ${pie === HUMAN ? 'Repartes tú' : `Reparte ${PEOPLE[pie].name}`}`;
    const leads = mano === HUMAN ? 'sales tú' : `sale ${PEOPLE[mano].name}`;
    avatars.setRoles(pie, mano);
    render();
    ui.notice(match.hand.cantando ? `${singingText(match.hand.cantando)}.` : `${deals}, ${leads}.`);
    later(net ? flow : next, 1300);
  }

  function start({ level = 'medio' } = {}) {
    rng = makeRng(Date.now());
    match = newMatch({ level, seed: (Date.now() ^ Math.floor(Math.random() * 0xffffffff)) >>> 0 });
    store(match);
    avatars.build();
    ui.hideStart();
    ui.hideSummary();
    beginHand();
  }

  function resume(saved) {
    match = saved;
    avatars.build();
    ui.hideStart();
    scene.clear();
    scene.setHand(match.hand, { animate: false });
    avatars.setRoles(match.hand.pie, match.hand.mano);
    busy = false;
    next();
  }

  // ---------- Con amigos, en red ----------
  // Qué toca ahora, según la foto que mandó el servidor.
  function flow() {
    const hand = match.hand;
    if (hand.status === 'playing') { summaryFor = ''; if (actor() === HUMAN) announce(); else ui.notice(''); return; }
    const mineToClaim = hand.status === 'review' && actor() === HUMAN;
    if (hand.status === 'review' && !mineToClaim) { ui.notice('Esperando por si reclaman una flor…'); return; }
    const key = `${match.handNo}:${hand.status}`;
    if (summaryFor === key) return;
    summaryFor = key;
    later(() => showSummary(hand.status === 'done'), SUMMARY_MS);
  }

  // Cuenta en la mesa lo que pasó entre la foto anterior y esta.
  function tell(before, hand) {
    const entries = hand.log.slice(before.log.length);
    if (entries.some((e) => e.type === 'play')) scene.setHand(hand);
    for (const entry of entries) {
      if (entry.type === 'play') { if (entry.tapado && entry.seat !== HUMAN) avatars.say(entry.seat, '¡La mato tapada!'); continue; }
      if (entry.type === 'noclaim') continue;
      const text = moveText(entry, hand);
      if (entry.seat === HUMAN) { ui.notice(`Tú: «${text}»`, { hold: 1600 }); continue; }
      avatars.say(entry.seat, entry.type === 'mazo' ? pick(LINES.mazo) : entry.type === 'claim' ? pick(LINES.claim) : `¡${text}!`);
      avatars.setMood(entry.seat, entry.answer === 'noquiero' || entry.type === 'mazo' ? 'molesto' : 'feliz');
      audio.babble(text, avatars.pitchOf(entry.seat));
    }
    // De las señas solo llegan las de tu pareja.
    (hand.signs || []).slice((before.signs || []).length).filter((e) => e.seat === PARTNER).forEach((e) => {
      avatars.setMood(e.seat, e.sign, 3200);
      avatars.say(e.seat, SIGN_INFO[e.sign].short);
    });
    if (hand.status !== 'playing') scene.setHand(hand, { animate: false });
  }

  function adopt(next) {
    const before = match;
    snap = { ...next, receivedAt: Date.now() };
    setNames(snap.seats.map((seat, i) => (i === HUMAN ? 'Tú' : seat.name)));
    match = snap.chico;
    busy = false;
    const fresh = !before || before.handNo !== match.handNo || match.hand.log.length < before.hand.log.length;
    if (!before) { avatars.build(); ui.hideStart(); }
    if (fresh) { summaryFor = ''; ui.hideSummary(); beginHand(); } else { tell(before.hand, match.hand); render(); flow(); }
    avatars.setAway(snap.seats.map((seat) => seat.kind === 'human' && !seat.connected));
  }

  function quit() {
    if (net) { location.href = '/truco'; return; }
    clearTimeout(timer);
    ui.hideSummary();
    ui.showStart({ hasSaved: Boolean(loadSaved()) });
  }

  return {
    start,
    resume,
    move: humanMove,
    card(cardId) {
      if (!myMove()) return;
      const legal = legalNow();
      if (legal.some((m) => m.type === 'playBoth')) { humanMove({ type: 'playBoth' }); return; }
      const mode = ui.playMode();
      const wanted = (m) => `${m.card.n}${m.card.s}` === cardId;
      let move;
      if (mode === 'tapado') move = legal.find((m) => m.type === 'tapado' && wanted(m));
      else move = legal.find((m) => m.type === 'play' && wanted(m) && Boolean(m.down) === (mode === 'down'))
        // Si solo se puede pasar (pasó la primera), la carta va boca abajo aunque no se marque.
        || legal.find((m) => m.type === 'play' && wanted(m));
      ui.clearMode();
      if (!move) { audio.nope(); return; }
      humanMove(move.type === 'tapado' ? { type: 'tapado', card: move.card } : { type: 'play', card: move.card, ...(move.down ? { down: true } : {}) });
    },
    // Tu seña. No gasta turno; solo la ve tu compañero, que la cree sea verdad o no.
    sign(sign) {
      if (!match || match.hand.status !== 'playing') return;
      if (net) {
        net.send({ type: 'sign', sign });
        ui.notice(`Tu seña, solo para tu compañero: ${SIGN_INFO[sign].short.toLowerCase()}`, { hold: 2200 });
        return;
      }
      match = { ...match, hand: applySign(match.hand, HUMAN, sign) };
      store(match);
      ui.notice(`Tu seña, solo para tu compañero: ${SIGN_INFO[sign].short.toLowerCase()}`, { hold: 2200 });
      avatars.say(PARTNER, 'Te vi.');
      render();
    },
    adopt,
    // Una jugada rechazada (llegó tarde, por ejemplo): se vuelve a dejar jugar.
    rejected() { busy = false; if (match) render(); },
    debug: () => match,
  };
}
