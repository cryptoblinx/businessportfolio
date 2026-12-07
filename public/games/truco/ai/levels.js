// La computadora, en tres niveles. Recibe solo lo que ve su silla (viewFor):
// sus cartas, lo jugado, los cantos, la carta que le vio a su compañero y las señas de su pareja.
import { deck, trucoRank, handEnvido, same, id } from '../rules/cards.js';
import { teamOf } from '../rules/hand.js';
import { signCard } from '../rules/signs.js';
import { trucoOdds, envidoOdds } from './montecarlo.js';
import { hasFlor, isReservada } from '../rules/flor.js';
import { TRUCO_VALUE, TRUCO_CALLS, TARGET } from '../rules/hand.js';

export const LEVELS = ['facil', 'medio', 'master'];

const GOOD_RANK = 10; // un tres o mejor
const HIGH_RANK = 11; // siete de oros o mejor
const STRONG_RANK = 13; // bastillo o mejor
const TOP_RANK = 14; // espadilla o mejor
const LOW_RANK = 6;

// Qué tan atrevido es cada nivel.
const STYLE = {
  facil: { envidoCall: 31, envidoWant: 29, envidoSmall: 28, envidoRaise: 99, envidoBig: 33, trucoChance: 0.25, bluff: 0, loose: 0.45, signs: false, count: false },
  medio: { envidoCall: 28, envidoWant: 27, envidoSmall: 25, envidoRaise: 31, envidoBig: 32, trucoChance: 0.7, bluff: 0, loose: 0, signs: true, count: false },
  master: { envidoCall: 27, envidoWant: 27, envidoSmall: 25, envidoRaise: 31, envidoBig: 31, trucoChance: 0.85, bluff: 0.08, loose: 0, signs: true, count: true, odds: true, hideFlor: 0.06, fakeFlor: 0.01 },
};

const find = (legal, type, key, value) => legal.find((m) => m.type === type && (key === undefined || m[key] === value));
const partnerOf = (seat) => (seat + 2) % 4;
const wasPlayed = (view, seat, card) => view.rounds.some((round) => round.some((p) => p.seat === seat && p.card && same(p.card, card)));
// Valor en la mesa de una carta jugada, tal como la ve este jugador: una pasada no vale nada
// y de una tapada que "mata" hay que suponer que es buena.
const seenRank = (view, play) => (play.down ? 0 : play.card ? trucoRank(play.card, view.vira) : STRONG_RANK);

// Cartas fuertes que se le conocen al compañero y aún no ha jugado: la que se le vio al picar
// y las que anunció por señas.
function partnerRanks(view, style) {
  const partner = partnerOf(view.seat);
  const known = new Map();
  if (view.partnerCard && !wasPlayed(view, partner, view.partnerCard.card)) {
    known.set(id(view.partnerCard.card), trucoRank(view.partnerCard.card, view.vira));
  }
  if (style.signs) {
    for (const entry of view.signs) {
      if (entry.seat !== partner) continue;
      const card = signCard(entry.sign, view.vira);
      if (card && !wasPlayed(view, partner, card)) known.set(id(card), trucoRank(card, view.vira));
      if (entry.sign === 'ven' && entry.round === view.rounds.length) known.set('ven', HIGH_RANK);
    }
  }
  return [...known.values()];
}

// La carta más alta que un rival anunció por señas y todavía no ha jugado.
// Las señas de los contrarios ya no se ven, así que no llega ninguna: queda por si la regla cambia.
function rivalThreat(view, style) {
  if (!style.signs) return 0;
  let top = 0;
  for (const entry of view.signs) {
    if (teamOf(entry.seat) === teamOf(view.seat)) continue;
    const card = signCard(entry.sign, view.vira);
    if (card && !wasPlayed(view, entry.seat, card) && !view.myDealt.some((c) => same(c, card))) top = Math.max(top, trucoRank(card, view.vira));
  }
  return top;
}

// Máster lleva la cuenta: ¿cuántas cartas que no ha visto le ganan a esta?
function unseenAbove(view, card) {
  const seen = new Set([id(view.vira), ...view.myDealt.map(id)]);
  view.rounds.forEach((round) => round.forEach((p) => { if (p.card) seen.add(id(p.card)); }));
  if (view.partnerCard) seen.add(id(view.partnerCard.card));
  const rank = trucoRank(card, view.vira);
  return deck().filter((c) => !seen.has(id(c)) && trucoRank(c, view.vira) > rank).length;
}

function strength(view, style) {
  const own = view.myCards.map((c) => trucoRank(c, view.vira));
  const ranks = [...own, ...partnerRanks(view, style)].sort((a, b) => b - a);
  const team = teamOf(view.seat);
  let best = ranks[0] ?? 0;
  // Si no queda fuera ninguna carta que gane a mi mejor, es como llevar el perico.
  if (style.count && view.myCards.length) {
    const top = view.myCards.slice().sort((a, b) => trucoRank(b, view.vira) - trucoRank(a, view.vira))[0];
    if (unseenAbove(view, top) === 0) best = 16;
  }
  // Si un rival señaló una carta que gana a mi mejor, mi mano vale menos de lo que parece.
  if (rivalThreat(view, style) > best) best = Math.min(best, 8);
  return {
    best,
    good: ranks.filter((r) => r >= GOOD_RANK).length,
    wonFirst: view.roundWinners[0] === team,
    lostFirst: view.roundWinners[0] === 1 - team,
  };
}

function answerEnvido(view, legal, style) {
  const mine = handEnvido(view.myDealt, view.vira);
  const { stake, falta } = view.envido;
  if (mine >= style.envidoRaise && find(legal, 'answer', 'answer', 'quieroEnvido')) return { type: 'answer', answer: 'quieroEnvido' };
  const need = falta || stake > 4 ? style.envidoBig : stake <= 2 ? style.envidoSmall : style.envidoWant;
  return { type: 'answer', answer: mine >= need ? 'quiero' : 'noquiero' };
}

function answerTruco(view, legal, style) {
  const s = strength(view, style);
  const level = view.truco.pending.level;
  const envido = find(legal, 'call', 'call', 'envido');
  if (envido && handEnvido(view.myDealt, view.vira) >= style.envidoCall) return { type: 'call', call: 'envido' };
  const solid = s.wonFirst ? s.best >= 9 : (s.good >= 2 || s.best >= TOP_RANK);
  const great = s.wonFirst ? s.best >= STRONG_RANK : (s.good >= 2 && s.best >= TOP_RANK);
  const raise = find(legal, 'answer', 'answer', 'raise');
  if (great && raise && level < 3 && style !== STYLE.facil) return { type: 'answer', answer: 'raise', call: raise.call };
  const want = level === 1 ? solid : great;
  return { type: 'answer', answer: want ? 'quiero' : 'noquiero' };
}

function chooseCard(view, style, rng) {
  const rank = (c) => trucoRank(c, view.vira);
  const mine = view.myCards.slice().sort((a, b) => rank(a) - rank(b)); // de menor a mayor
  if (style.loose && rng() < style.loose) return mine[Math.floor(rng() * mine.length)];
  const plays = view.rounds[view.rounds.length - 1];
  const team = teamOf(view.seat);
  const partner = partnerOf(view.seat);
  const partnerPending = !plays.some((p) => p.seat === partner);
  const called = style.signs && view.signs.some((e) => e.seat === partner && e.sign === 'ven' && e.round === view.rounds.length);
  // "Ven a mí": mi compañero aún no juega y dice que la gana él. Juego bajito.
  if (called && partnerPending) return mine[0];
  if (!plays.length) {
    if (view.rounds.length === 1) return mine[Math.min(1, mine.length - 1)];
    return mine[mine.length - 1];
  }
  const top = Math.max(...plays.map((p) => seenRank(view, p)));
  const leaders = plays.filter((p) => seenRank(view, p) === top);
  if (leaders.every((p) => teamOf(p.seat) === team)) return mine[0];
  return mine.find((c) => rank(c) > top) || mine[0];
}


function ownTurn(view, legal, style, rng) {
  const envido = find(legal, 'call', 'call', 'envido');
  if (envido && handEnvido(view.myDealt, view.vira) >= style.envidoCall) return { type: 'call', call: 'envido' };
  const s = strength(view, style);
  const truco = legal.find((m) => m.type === 'call' && TRUCO_CALLS.includes(m.call));
  const worth = s.wonFirst ? s.best >= 12 : (!s.lostFirst && s.good >= 2 && s.best >= STRONG_RANK);
  if (truco && view.truco.level < 2) {
    if (worth && rng() < style.trucoChance) return { type: 'call', call: truco.call };
    // Máster, de vez en cuando, pega un truco con mano floja cuando ya hizo la primera.
    if (!worth && style.bluff && view.truco.level === 0 && s.wonFirst && rng() < style.bluff) return { type: 'call', call: truco.call };
  }
  if (view.showdown) return { type: 'playBoth' };
  return { type: 'play', card: chooseCard(view, style, rng) };
}

// ---- Máster: decide por probabilidades ----

// Carta que jugaría un jugador corriente en una mano imaginada (para terminar las simulaciones).
function simCard(hand, seat) {
  const view = {
    seat, vira: hand.vira, myCards: hand.hands[seat], rounds: hand.rounds, signs: [], passAll: hand.passAll,
  };
  return chooseCard(view, STYLE.medio, () => 1);
}

// Lo que se juega al aceptar un escalón del truco y lo que se pierde al no quererlo.
function trucoStakes(level, view) {
  const want = level >= TRUCO_VALUE.length ? TARGET - Math.min(...view.scores) : TRUCO_VALUE[level];
  return { want, decline: TRUCO_VALUE[level - 1] };
}

function masterEnvidoAnswer(view, legal, rng) {
  const { stake, prev } = view.envido;
  const p = envidoOdds(view, rng, { floor: 25 });
  // Querer arriesga "stake" para no perder "prev".
  const need = (stake - prev) / (2 * stake);
  if (p > 0.72 && find(legal, 'answer', 'answer', 'quieroEnvido')) return { type: 'answer', answer: 'quieroEnvido' };
  return { type: 'answer', answer: p > need + 0.05 ? 'quiero' : 'noquiero' };
}

function masterTrucoAnswer(view, legal, rng) {
  const envido = find(legal, 'call', 'call', 'envido');
  if (envido && envidoOdds(view, rng) > 0.55) return { type: 'call', call: 'envido' };
  const level = view.truco.pending.level;
  const [p] = trucoOdds(view, rng, simCard);
  const { want, decline } = trucoStakes(level, view);
  const need = (want - decline) / (2 * want);
  const raise = find(legal, 'answer', 'answer', 'raise');
  if (raise && p > 0.75 && level < 3) return { type: 'answer', answer: 'raise', call: raise.call };
  // Quien canta suele llevar juego: se pide un margen sobre la cuenta fría.
  return { type: 'answer', answer: p > need + 0.12 ? 'quiero' : 'noquiero' };
}

function masterTurn(view, legal, rng) {
  const envido = find(legal, 'call', 'call', 'envido');
  if (envido && envidoOdds(view, rng) > 0.55) return { type: 'call', call: 'envido' };
  const cards = view.showdown ? [view.myCards[0]] : view.myCards;
  const odds = trucoOdds(view, rng, simCard, { cards });
  let bestIndex = 0;
  odds.forEach((p, index) => {
    const better = p > odds[bestIndex] + 1e-9
      // A igual probabilidad, se guarda la carta más alta.
      || (Math.abs(p - odds[bestIndex]) < 1e-9 && trucoRank(cards[index], view.vira) < trucoRank(cards[bestIndex], view.vira));
    if (better) bestIndex = index;
  });
  const p = odds[bestIndex];
  const truco = legal.find((m) => m.type === 'call' && TRUCO_CALLS.includes(m.call));
  // En la primera vuelta no pega truco hasta que su compañero haya jugado: si no se lo quieren,
  // la mano se acaba ahí y su compañero se queda sin cantar su flor o su envido.
  const partnerWaiting = view.rounds.length === 1 && !view.played[partnerOf(view.seat)];
  if (truco && view.truco.level < 3 && !partnerWaiting) {
    const sure = view.truco.level === 0 ? 0.62 : 0.72;
    if (p > sure && rng() < 0.85) return { type: 'call', call: truco.call };
    const wonFirst = view.roundWinners[0] === teamOf(view.seat);
    if (view.truco.level === 0 && wonFirst && p < 0.45 && rng() < STYLE.master.bluff) return { type: 'call', call: truco.call };
  }
  if (view.showdown) return { type: 'playBoth' };
  const card = cards[bestIndex];
  const plays = view.rounds[view.rounds.length - 1];
  const top = plays.length ? Math.max(...plays.map((x) => seenRank(view, x))) : -1;
  const rivalLeads = plays.some((x) => seenRank(view, x) === top && teamOf(x.seat) !== teamOf(view.seat));
  const mine = trucoRank(card, view.vira);
  // Si puede matar tapado, a veces lo hace para no enseñar con qué mata ni qué le queda.
  if (rivalLeads && mine > top && legal.some((m) => m.type === 'tapado' && same(m.card, card)) && rng() < 0.35) return { type: 'tapado', card };
  // Carta que no puede ganar la vuelta: a veces la pasa boca abajo para no dar información.
  const lost = view.rounds.length > 1 && plays.length && mine <= top && rivalLeads;
  if (lost && legal.some((m) => m.type === 'play' && m.down && same(m.card, card)) && rng() < 0.5) return { type: 'play', card, down: true };
  return { type: 'play', card };
}

// Juega al azar entre lo válido: sirve de rival de referencia en las pruebas.
function azar(legal, rng) {
  const move = legal[Math.floor(rng() * legal.length)];
  const out = { type: move.type };
  for (const key of ['card', 'call', 'answer', 'ley', 'flor', 'target', 'down']) if (move[key] !== undefined) out[key] = move[key];
  if (move.min !== undefined) out.amount = move.min;
  return out;
}

// ---- Flor ----
const FLOR_ENVIDA = 34;
const FLOR_QUIERE = 33;

// Lo que toca decir cuando el asunto es la flor. Devuelve null si no hay nada de flor que decidir.
function florMove(view, legal, style, rng, decide) {
  const mine = view.myFlor;
  const { flor, envido, truco } = view;
  if (flor.envite && flor.envite.status === 'pending') {
    return { type: 'answer', answer: mine >= FLOR_QUIERE ? 'quiero' : 'noquiero' };
  }
  if (flor.talk) return { type: 'call', call: mine >= FLOR_ENVIDA ? 'florEnvida' : 'florChica' };
  if (envido.status === 'pending' && envido.ley === 'a') {
    // "A ley": se responde diciendo la verdad sobre la flor.
    if (mine) return { type: 'answer', answer: 'quiero', ley: 'con' };
    return { ...decide(), ley: 'sin' };
  }
  if (envido.status === 'pending') return null;
  if (truco.pending) {
    // Con flor sin cantar, al truco se responde "con flor".
    const canSay = legal.some((m) => m.type === 'answer' && m.flor);
    if (!mine || !canSay) return null;
    const plain = decide();
    return plain.type === 'answer' && plain.answer !== 'raise' ? { ...plain, flor: true } : plain;
  }
  const canSing = find(legal, 'call', 'call', 'flor');
  if (!canSing) return null;
  if (mine) {
    // Máster, alguna vez, se la calla.
    if (style.hideFlor && rng() < style.hideFlor) return null;
    return { type: 'call', call: 'flor' };
  }
  const rivalsQuiet = flor.said.every((v, s) => !v || teamOf(s) === teamOf(view.seat));
  if (style.fakeFlor && rivalsQuiet && view.rounds.length === 1 && rng() < style.fakeFlor) return { type: 'call', call: 'flor' };
  return null;
}

// Fin de la mano: ¿reclama una flor? Solo cuando las cartas vistas lo dejan claro.
export function chooseClaim(view, level) {
  if (level !== 'medio' && level !== 'master') return { type: 'noclaim' };
  const team = teamOf(view.seat);
  const mineQuiet = view.flor.said.every((v, s) => !v || teamOf(s) !== team) && view.flor.ley.every((v, s) => !v || teamOf(s) !== team);
  for (let rival = 0; rival < 4; rival++) {
    if (teamOf(rival) === team) continue;
    const cards = view.rounds.flat().filter((p) => p.seat === rival && p.card).map((p) => p.card);
    const said = view.flor.said[rival];
    if (said) {
      // Cantó flor: se le reclama salvo que haya jugado las tres cartas y de verdad lo sean.
      // Reclamar en falso no cuesta puntos, así que quien canta flor tiene que poder enseñarla.
      const proven = cards.length === 3 && hasFlor(cards, view.vira);
      if (!proven) return { type: 'claim', target: rival };
    } else if (cards.length === 3 && hasFlor(cards, view.vira) && !view.flor.burnt[rival]) {
      // Jugó una flor entera sin cantarla. La reservada puede callarse si nadie del otro bando habló de flor.
      if (!(isReservada(cards, view.vira) && mineQuiet)) return { type: 'claim', target: rival };
    }
  }
  return { type: 'noclaim' };
}

function plainMove(view, legal, style, rng) {
  if (style.odds) {
    if (view.envido.status === 'pending') return masterEnvidoAnswer(view, legal, rng);
    if (view.truco.pending) return masterTrucoAnswer(view, legal, rng);
    return masterTurn(view, legal, rng);
  }
  if (view.envido.status === 'pending') return answerEnvido(view, legal, style);
  if (view.truco.pending) return answerTruco(view, legal, style);
  const move = ownTurn(view, legal, style, rng);
  // Por seguridad: nunca devolver una carta que no esté en la mano.
  if (move.type === 'play' && !view.myCards.some((c) => same(c, move.card))) return { type: 'play', card: view.myCards[0] };
  return move;
}

// Estar cantando: privar solo si de verdad lleva más que lo cantado; querer el truco si la mano acompaña.
function singingMove(view, style) {
  const c = view.cantando;
  if (!c || c.stage === 'play') return null;
  if (c.stage === 'privar') {
    const mine = { flor: view.myFlor > 0, value: view.myFlor || handEnvido(view.myDealt, view.vira) };
    const order = (seat) => (seat - view.mano + 4) % 4;
    let more;
    if (mine.flor !== c.flor) more = mine.flor;
    else if (mine.value !== c.value) more = mine.value > c.value;
    else more = order(view.seat) < order(c.seat);
    return { type: 'call', call: more ? 'privo' : 'noPrivo' };
  }
  const s = strength(view, style);
  return { type: 'answer', answer: s.good >= 2 || s.best >= TOP_RANK ? 'quiero' : 'noquiero' };
}

export function chooseMove(view, level, rng) {
  const legal = view.legal;
  if (view.status === 'review') return chooseClaim(view, level);
  if (level === 'azar') return azar(legal, rng);
  const style = STYLE[level] || STYLE.medio;
  const singing = singingMove(view, style);
  if (singing) return singing;
  const decide = () => plainMove(view, legal, style, rng);
  return florMove(view, legal, style, rng, decide) || decide();
}

// La seña que hace un jugador de computadora en esta vuelta, o null.
// Siempre dice la verdad: primero las piezas y las matas, después "ven a mí" o "voy a ti".
export function chooseSign(view, level = 'medio') {
  if (!view.myCards.length) return null;
  const round = view.rounds.length;
  const mine = view.signs.filter((e) => e.seat === view.seat);
  if (mine.some((e) => e.round === round)) return null;
  const said = new Set(mine.map((e) => e.sign));
  for (const sign of ['perico', 'perica', 'espadilla', 'bastillo']) {
    const card = signCard(sign, view.vira);
    if (!said.has(sign) && view.myCards.some((c) => same(c, card))) return sign;
  }
  const best = Math.max(...view.myCards.map((c) => trucoRank(c, view.vira)));
  if (best >= HIGH_RANK) return 'ven';
  if (best <= LOW_RANK) return 'voy';
  return null;
}
