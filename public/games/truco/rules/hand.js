// Una mano de truco venezolano de 4: vueltas, truco, envido, flor con su Ley y reclamación.
// Todo es puro. Cantar, responder, jugar carta y reclamar pasan por applyMove.
import { deck, id, same, trucoRank, handEnvido, isPerico } from './cards.js';
import { makeRng, shuffle } from './rng.js';
import { newFlorState, settleFlor, reservadaEnvido, applyClaim, hasFlor, florValue } from './flor.js';

export const SEATS = 4;
export const TARGET = 24;
export const TRUCO_CALLS = ['truco', 'retruco', 'vale9', 'valejuego'];
// Lo que vale el truco en cada escalón: sin cantar, truco, retruco, vale nueve.
export const TRUCO_VALUE = [1, 3, 6, 9];
export const MIN_ENVIDO = 2;
// Con 23 piedras una pareja "está cantando" (p.18).
export const SINGING_AT = TARGET - 1;
export const ASK_FLOR_AT = 20;
// Formas de abrir un envido. Las de Ley dicen si quien envida lleva flor.
export const ENVIDO_CALLS = ['envido', 'envidoN', 'falta', 'igualar', 'pintan', 'envidoSinLey', 'envidoALey'];

export const teamOf = (seat) => seat % 2;
export const nextSeat = (seat) => (seat + 1) % SEATS;
// Cuánto de "mano" es un jugador: 0 el mano, 3 el pie. Menor gana los empates.
export const manoOrder = (hand, seat) => (seat - hand.mano + SEATS) % SEATS;

const emptyEnvite = () => ({ status: 'open', stake: 0, prev: 0, by: null, pendingBy: null, raises: 0, falta: false, ley: null });

// speakers: en red, qué sillas son de personas (ellas responden por su pareja antes que la computadora).
export function dealHand({ seed, pie, scores = [0, 0], speakers = null }) {
  const cards = shuffle(deck(), makeRng(seed));
  const hands = [0, 1, 2, 3].map((seat) => cards.slice(seat * 3, seat * 3 + 3));
  const mano = nextSeat(pie);
  // Truco abierto (p.3): el antepié pica, mira la primera carta de su compañero (el mano) y se la pasa;
  // el pie mira la primera de su compañero (el trasmano). Cada pareja conoce así una carta del otro.
  const antepie = (pie + 3) % SEATS;
  const trasmano = (pie + 2) % SEATS;
  const seen = [null, null, null, null];
  seen[antepie] = { seat: mano, card: hands[mano][0] };
  seen[pie] = { seat: trasmano, card: hands[trasmano][0] };
  const base = {
    pie, mano, seen, speakers, signs: [], vira: cards[12], hands, dealt: hands.map((h) => h.slice()),
    rounds: [[]], roundWinners: [], turn: mano, showdown: false,
    played: [false, false, false, false],
    truco: { level: 0, voice: null, pending: null, firstCaller: null, dead: false, askedFlor: false },
    envido: emptyEnvite(), flor: newFlorState(),
    passAll: [false, false, false, false], // pasó la primera carta: tiene que pasar las tres (p.17)
    preplayed: [null, null, null, null], // tercera carta ya puesta, tapando un "matar tapado"
    cantando: null, // una pareja empezó la mano con 23 piedras (p.18)
    review: null, // tras el truco: cada pareja puede reclamar una flor, una sola vez
    scores: scores.slice(), log: [], status: 'playing', result: null,
  };
  return { ...base, cantando: startSinging(base) };
}

// Lo mejor que lleva una pareja para el envite: una flor gana a cualquier envido. El empate, al más mano.
function teamBest(hand, team) {
  return [0, 1, 2, 3].filter((seat) => teamOf(seat) === team).map((seat) => {
    const flor = hasFlor(hand.dealt[seat], hand.vira);
    return { seat, flor, value: flor ? florValue(hand.dealt[seat], hand.vira) : handEnvido(hand.dealt[seat], hand.vira) };
  }).sort((a, b) => Number(b.flor) - Number(a.flor) || b.value - a.value || manoOrder(hand, a.seat) - manoOrder(hand, b.seat))[0];
}

function beats(hand, a, b) {
  if (a.flor !== b.flor) return a.flor;
  if (a.value !== b.value) return a.value > b.value;
  return manoOrder(hand, a.seat) < manoOrder(hand, b.seat);
}

// Estar cantando: la pareja con 23 canta su envite más alto; si las dos tienen 23, canta la del mano.
function startSinging(hand) {
  const at = [0, 1].filter((team) => hand.scores[team] === SINGING_AT);
  if (!at.length) return null;
  const team = at.includes(teamOf(hand.mano)) ? teamOf(hand.mano) : at[0];
  const best = teamBest(hand, team);
  const rivals = [0, 1, 2, 3].filter((seat) => teamOf(seat) !== team).sort((a, b) => manoOrder(hand, a) - manoOrder(hand, b));
  return { team, flor: best.flor, value: best.value, seat: best.seat, stage: 'privar', queue: rivals, by: null };
}

// Quien responde por una pareja. Contra la computadora, por la pareja 0 habla siempre el asiento 0 (la persona).
// En red responde el contrario que sigue a quien cantó; si esa silla es de la computadora y su compañero
// es una persona, responde la persona.
function responder(hand, team, caller) {
  const near = teamOf(nextSeat(caller)) === team ? nextSeat(caller) : (caller + 3) % SEATS;
  if (!hand.speakers) return team === 0 ? 0 : near;
  const partner = (near + 2) % SEATS;
  return !hand.speakers[near] && hand.speakers[partner] ? partner : near;
}

// Quién decide por cada pareja si reclama una flor. Reclama primero la pareja 1.
// En red decide una persona de la pareja si la hay; si hay dos, la más mano.
function reviewOrder(hand) {
  if (!hand.speakers) return [1, 0];
  return [1, 0].map((team) => {
    const seats = [0, 1, 2, 3].filter((s) => teamOf(s) === team).sort((a, b) => manoOrder(hand, a) - manoOrder(hand, b));
    return seats.find((s) => hand.speakers[s]) ?? seats[0];
  });
}

// De su flor responde su dueño: el más mano de los que la cantaron en esa pareja.
function florOwner(hand, team) {
  return [0, 1, 2, 3].filter((s) => teamOf(s) === team && hand.flor.said[s])
    .sort((a, b) => manoOrder(hand, a) - manoOrder(hand, b))[0];
}

export function actorOf(hand) {
  if (hand.status === 'review') return hand.review.order[hand.review.index];
  if (hand.status !== 'playing') return null;
  if (hand.cantando && hand.cantando.stage === 'privar') return hand.cantando.queue[0];
  if (hand.cantando && hand.cantando.stage === 'respond') return responder(hand, hand.cantando.team, hand.cantando.by);
  const { envido, flor, truco } = hand;
  if (envido.status === 'pending') return responder(hand, 1 - envido.by, envido.pendingBy);
  if (flor.envite && flor.envite.status === 'pending') {
    // "Con flor envido" va a toda la pareja contraria; el envite entre flores, al dueño de la otra flor.
    return florOwner(hand, 1 - flor.envite.by) ?? responder(hand, 1 - flor.envite.by, flor.envite.pendingBy);
  }
  if (flor.talk) return flor.talk.speaker;
  if (truco.pending) return responder(hand, 1 - teamOf(truco.pending.by), truco.pending.by);
  return hand.turn;
}

export const faltaOf = (hand) => TARGET - Math.max(...hand.scores);
const florOnTable = (hand) => hand.flor.said.some(Boolean);

// "Las que pintan": el número de la última carta puesta en la mesa; as y figuras valen 2 (reglas 18 y 26).
export function pintanOf(hand) {
  const plays = hand.rounds.flat();
  if (!plays.length) return null;
  const n = plays[plays.length - 1].card.n;
  return n > 7 || n < MIN_ENVIDO ? MIN_ENVIDO : n;
}

function envidoCalls(hand, seat) {
  if (hand.cantando) return [];
  const team = teamOf(seat);
  const open = hand.rounds.length === 1 && hand.envido.status === 'open' && !florOnTable(hand);
  if (!open || hand.truco.firstCaller === seat) return [];
  // Hace falta que alguien de la pareja aún no haya jugado su primera carta.
  const fresh = [0, 1, 2, 3].some((s) => teamOf(s) === team && !hand.played[s]);
  const mine = hand.truco.pending ? fresh : !hand.played[seat];
  if (!mine) return [];
  const calls = [
    { type: 'call', call: 'envido' },
    { type: 'call', call: 'envidoN', min: MIN_ENVIDO, max: 2 * TARGET },
    { type: 'call', call: 'falta' },
    { type: 'call', call: 'igualar' },
    { type: 'call', call: 'envidoSinLey' },
    { type: 'call', call: 'envidoALey' },
  ];
  if (pintanOf(hand) !== null) calls.push({ type: 'call', call: 'pintan' });
  return calls;
}

// Cantar flor: al jugar la primera carta, o antes de la segunda si se jugó "a ley" (reglas 49-50, 76).
function florCalls(hand, seat) {
  if (hand.cantando) return [];
  const { said, ley, burnt } = hand.flor;
  if (said[seat] || burnt[seat]) return [];
  const first = hand.rounds.length === 1 && !hand.played[seat];
  const second = ley[seat] && hand.dealt[seat].length - hand.hands[seat].length === 1;
  if (!first && !second) return [];
  const calls = [{ type: 'call', call: 'flor' }];
  if (first) {
    if (!hand.flor.envite) calls.push({ type: 'call', call: 'florEnvido' });
    if (!ley[seat] && seat !== hand.pie) calls.push({ type: 'call', call: 'aLey' });
  }
  return calls;
}

const raises = (envite) => {
  const moves = [];
  // "Quiero y envido" solo vale justo después de un envido de dos (regla 10).
  if (envite.raises === 0 && envite.stake === MIN_ENVIDO && !envite.falta) moves.push({ type: 'answer', answer: 'quieroEnvido' });
  if (!envite.falta) {
    moves.push({ type: 'answer', answer: 'quieroN', min: 1, max: 2 * TARGET });
    moves.push({ type: 'answer', answer: 'quieroFalta' });
  }
  return moves;
};

// Cartas que se pueden jugar: boca arriba, pasadas boca abajo o matando tapado.
function cardMoves(hand, seat) {
  const cards = hand.hands[seat];
  const down = cards.map((card) => ({ type: 'play', card, down: true }));
  // Quien pasó su primera carta tiene que pasar las tres (p.17).
  if (hand.passAll[seat]) return down;
  const moves = [...cards.map((card) => ({ type: 'play', card })), ...down];
  // Matar tapado (p.26): el último de la segunda vuelta, contra una carta de un contrario,
  // juega juntas la segunda y la tercera, tapando con la tercera la que mata.
  const plays = hand.rounds[hand.rounds.length - 1];
  if (hand.rounds.length === 2 && plays.length === SEATS - 1 && cards.length === 2) {
    const top = Math.max(...plays.map((p) => playRank(p, hand.vira)));
    const rivalLeads = plays.some((p) => playRank(p, hand.vira) === top && teamOf(p.seat) !== teamOf(seat));
    if (rivalLeads) moves.push(...cards.map((card) => ({ type: 'tapado', card })));
  }
  return moves;
}

export function legalMoves(hand) {
  if (hand.status === 'review') {
    const seat = actorOf(hand);
    const rivals = [0, 1, 2, 3].filter((s) => teamOf(s) !== teamOf(seat));
    return [...rivals.map((target) => ({ type: 'claim', target })), { type: 'noclaim' }];
  }
  if (hand.status !== 'playing') return [];
  const seat = actorOf(hand);
  const { envido, truco, flor } = hand;
  // Estar cantando: primero los contrarios dicen si privan; después, si privaron, se quiere o no el truco.
  if (hand.cantando && hand.cantando.stage === 'privar') return [{ type: 'call', call: 'privo' }, { type: 'call', call: 'noPrivo' }];
  if (hand.cantando && hand.cantando.stage === 'respond') return [{ type: 'answer', answer: 'quiero' }, { type: 'answer', answer: 'noquiero' }];

  if (envido.status === 'pending') {
    if (envido.ley === 'a') {
      // A un envite "a ley" se responde diciendo si se lleva flor: "con ley" o "sin ley" (regla 79).
      return [
        { type: 'answer', answer: 'quiero', ley: 'sin' }, { type: 'answer', answer: 'noquiero', ley: 'sin' },
        { type: 'answer', answer: 'quiero', ley: 'con' }, { type: 'answer', answer: 'noquiero', ley: 'con' },
      ];
    }
    return [{ type: 'answer', answer: 'quiero' }, { type: 'answer', answer: 'noquiero' }, ...raises(envido)];
  }

  if (flor.envite && flor.envite.status === 'pending') {
    // Querer un envite de flores es decir que se lleva flor.
    return [{ type: 'answer', answer: 'quiero' }, { type: 'answer', answer: 'noquiero' }, ...raises(flor.envite)];
  }

  if (flor.talk) return [{ type: 'call', call: 'florEnvida' }, { type: 'call', call: 'florChica' }];

  if (truco.pending) {
    const moves = [{ type: 'answer', answer: 'quiero' }, { type: 'answer', answer: 'noquiero' }];
    if (truco.pending.level < TRUCO_CALLS.length) {
      moves.push({ type: 'answer', answer: 'raise', call: TRUCO_CALLS[truco.pending.level] });
    }
    // Con flor sin cantar, al truco se responde "con flor quiero" o "con flor no quiero" (regla 57).
    if (hand.rounds.length === 1 && !flor.said[seat] && !flor.burnt[seat]) {
      moves.push({ type: 'answer', answer: 'quiero', flor: true }, { type: 'answer', answer: 'noquiero', flor: true });
    }
    // Pedir flor (regla 45): si la pareja que pega el truco tiene 20 o más, antes de responder
    // se le puede exigir que aclare si lleva flor.
    const callers = teamOf(truco.pending.by);
    if (!hand.cantando && hand.rounds.length === 1 && !truco.askedFlor && hand.scores[callers] >= ASK_FLOR_AT) {
      moves.push({ type: 'call', call: 'pidoFlor' });
    }
    // El envido va primero: se puede envidar antes de responder al truco.
    return [...moves, ...envidoCalls(hand, seat), { type: 'mazo' }];
  }

  const moves = hand.showdown ? [{ type: 'playBoth' }] : cardMoves(hand, seat);
  // Regla 34: cuando quien ya hizo una vuelta juega el perico, el truco "muere" y ya no se sube.
  const mayRaise = !truco.dead && !hand.cantando && truco.level < TRUCO_CALLS.length && (truco.voice === null || truco.voice === teamOf(seat));
  if (mayRaise) moves.push({ type: 'call', call: TRUCO_CALLS[truco.level] });
  return [...moves, ...florCalls(hand, seat), ...envidoCalls(hand, seat), { type: 'mazo' }];
}

function matches(legal, move) {
  if (legal.type !== move.type) return false;
  if (move.type === 'play') return same(legal.card, move.card) && Boolean(legal.down) === Boolean(move.down);
  if (move.type === 'tapado') return same(legal.card, move.card);
  if (move.type === 'call') return legal.call === move.call;
  if (move.type === 'claim') return legal.target === move.target;
  if (move.type === 'answer') {
    return legal.answer === move.answer && (legal.call === undefined || legal.call === move.call)
      && (legal.ley || null) === (move.ley || null) && Boolean(legal.flor) === Boolean(move.flor);
  }
  return true;
}

function checkAmount(legal, move) {
  if (legal.min === undefined) return;
  if (!Number.isInteger(move.amount) || move.amount < legal.min || move.amount > legal.max) {
    throw new Error(`Cantidad no válida: ${move.amount}`);
  }
}

// Mejor envido de cada pareja con las cartas repartidas; el empate lo gana el más mano.
function envidoWinner(hand) {
  let best = null;
  hand.dealt.forEach((cards, seat) => {
    const value = handEnvido(cards, hand.vira);
    const better = !best || value > best.value || (value === best.value && manoOrder(hand, seat) < manoOrder(hand, best.seat));
    if (better) best = { seat, value };
  });
  const values = hand.dealt.map((cards) => handEnvido(cards, hand.vira));
  return { team: teamOf(best.seat), seat: best.seat, values };
}

function settleEnvido(hand) {
  const { envido } = hand;
  if (envido.status === 'accepted') {
    const winner = envidoWinner(hand);
    return { team: winner.team, points: envido.stake, wanted: true, seat: winner.seat, values: winner.values };
  }
  if (envido.status === 'declined') return { team: envido.by, points: envido.prev, wanted: false };
  return null;
}

// El truco ya está decidido: se calcula lo ganado y se abre la reclamación de flor.
// Fin directo de una mano que no llegó a jugarse (nadie privó, o no quisieron el truco del que privó).
function settle(hand, result) {
  return { ...hand, status: 'review', review: { order: reviewOrder(hand), index: 0 }, result: { claims: [], flor: null, envido: null, ...result } };
}

// Mano jugada con una pareja cantando: el ganador del truco se lleva también el punto de envite.
// Si ganan los que privaron, hay que comprobar que de verdad llevaban más (p.18).
function finishSinging(hand, trucoTeam, points, reason) {
  const { cantando } = hand;
  const truco = { team: trucoTeam, points, juego: false, reason };
  if (trucoTeam === cantando.team) return settle(hand, { truco, envido: { team: trucoTeam, points: 1, wanted: true, cantando: true } });
  const mine = teamBest(hand, trucoTeam);
  const theirs = { seat: cantando.seat, flor: cantando.flor, value: cantando.value };
  if (!beats(hand, mine, theirs)) {
    // Privaron sin llevar más: gana el chico la pareja que estaba cantando.
    return settle(hand, { truco: { team: cantando.team, points: TARGET, juego: true, reason: 'privoFalso' } });
  }
  // Privar con flor: no hay punto de envite, se cobra la flor (regla 88).
  if (mine.flor) return settle(hand, { truco, flor: { team: trucoTeam, points: 3, envite: 0, shown: [{ seat: mine.seat, value: mine.value }], reason: 'privo' } });
  return settle(hand, { truco, envido: { team: trucoTeam, points: 1, wanted: true, cantando: true } });
}

function finish(hand, trucoTeam, points, reason, extra = {}) {
  if (hand.cantando && hand.cantando.stage === 'play') return finishSinging(hand, trucoTeam, points, reason);
  const juego = points === 'chico';
  const flor = settleFlor(hand);
  let envido = extra.envido !== undefined ? extra.envido : settleEnvido(hand);
  if (flor && flor.envite > 0) envido = { team: flor.team, points: flor.envite, wanted: flor.reason === 'querida', deFlores: true };
  else envido = reservadaEnvido(hand, flor) || envido;
  return {
    ...hand, status: 'review',
    // Reclama primero la pareja 1 y después la pareja 0, por la que decide siempre la persona:
    // así ella lo hace con el resumen de la mano delante.
    review: { order: reviewOrder(hand), index: 0 },
    result: { truco: { team: trucoTeam, points: juego ? TARGET : points, juego, reason }, envido, flor, claims: [] },
  };
}

function review(hand, seat, move) {
  let result = hand.result;
  if (move.type === 'claim') result = applyClaim(hand, result, { by: teamOf(seat), target: move.target });
  const index = hand.review.index + 1;
  const done = index >= hand.review.order.length;
  return {
    ...hand, result, review: { ...hand.review, index },
    status: done ? 'done' : 'review',
    log: [...hand.log, { seat, type: move.type, target: move.target }],
  };
}

const trucoStake = (hand) => (hand.truco.level === TRUCO_CALLS.length ? 'chico' : TRUCO_VALUE[hand.truco.level]);

// Una carta pasada (boca abajo) no vale nada para el truco (regla 4).
export const playRank = (play, vira) => (play.down ? 0 : trucoRank(play.card, vira));

function winnersOf(plays, hand) {
  const top = Math.max(...plays.map((p) => playRank(p, hand.vira)));
  return plays.filter((p) => playRank(p, hand.vira) === top);
}

// Cierra una vuelta normal: quién la hizo y quién sale después.
function closeRound(hand) {
  const plays = hand.rounds[hand.rounds.length - 1];
  const winners = winnersOf(plays, hand);
  const teams = new Set(winners.map((p) => teamOf(p.seat)));
  const team = teams.size === 1 ? teamOf(winners[0].seat) : null;
  const roundWinners = [...hand.roundWinners, team];
  const closedEnvido = hand.envido.status === 'open' ? { ...hand.envido, status: 'closed' } : hand.envido;
  const next = { ...hand, roundWinners, envido: closedEnvido };
  const [first, second, third] = roundWinners;
  const stake = trucoStake(hand);
  if (roundWinners.length === 1 && first === null) {
    // Primera parda: se decide en una sola vuelta con las dos cartas juntas.
    return { ...next, showdown: true, turn: hand.mano, rounds: [...hand.rounds, []] };
  }
  if (roundWinners.length === 2) {
    if (second === first || second === null) return finish(next, first, stake, second === null ? 'porPrimera' : 'dosVueltas');
  }
  if (roundWinners.length === 3) {
    return finish(next, third === null ? first : third, stake, third === null ? 'porPrimera' : 'dosVueltas');
  }
  // Sale quien hizo la vuelta; si la hicieron dos compañeros, el que jugó antes.
  return { ...next, turn: team === null ? hand.mano : winners[0].seat, rounds: [...hand.rounds, []] };
}

// Primera parda: gana la carta de arriba más alta; si empatan, la de abajo; si no, el más mano.
function closeShowdown(hand) {
  const plays = hand.rounds[hand.rounds.length - 1];
  const stake = trucoStake(hand);
  const winners = winnersOf(plays, hand);
  const teams = new Set(winners.map((p) => teamOf(p.seat)));
  const base = { ...hand, roundWinners: [...hand.roundWinners, teams.size === 1 ? teamOf(winners[0].seat) : null] };
  if (teams.size === 1) return finish(base, teamOf(winners[0].seat), stake, 'desempate');
  const byMano = (a, b) => manoOrder(hand, a.seat) - manoOrder(hand, b.seat);
  const duel = [0, 1].map((team) => winners.filter((p) => teamOf(p.seat) === team).sort(byMano)[0]);
  const [a, b] = duel.map((p) => trucoRank(p.under, hand.vira));
  let team;
  if (a !== b) team = a > b ? 0 : 1;
  else team = teamOf(duel.slice().sort(byMano)[0].seat);
  return finish({ ...base, roundWinners: [...base.roundWinners, a === b ? null : team] }, team, stake, a === b ? 'deMano' : 'desempate');
}

function playCard(hand, seat, move) {
  const hands = hand.hands.map((cards, s) => (s === seat
    ? (move.type === 'playBoth' ? [] : cards.filter((c) => !same(c, move.card)))
    : cards));
  let play;
  if (move.type === 'playBoth') {
    const [top, under] = hand.hands[seat].slice().sort((x, y) => trucoRank(y, hand.vira) - trucoRank(x, hand.vira));
    play = { seat, card: top, under };
  } else {
    play = { seat, card: move.card };
    if (move.down) play.down = true;
    if (move.tapado) play.tapado = true;
    if (move.hidden) play.hidden = true;
  }
  const rounds = hand.rounds.map((r, i) => (i === hand.rounds.length - 1 ? [...r, play] : r));
  const played = hand.played.map((p, s) => p || s === seat);
  // Jugó "a ley" y pone la segunda carta sin haber cantado flor: la quema (regla 50).
  const burns = hand.played[seat] && hand.flor.ley[seat] && !hand.flor.said[seat];
  const flor = burns ? { ...hand.flor, burnt: hand.flor.burnt.map((b, s) => b || s === seat) } : hand.flor;
  const secret = Boolean(play.down || play.tapado || play.hidden);
  const passAll = move.down && !hand.played[seat] ? hand.passAll.map((v, s) => v || s === seat) : hand.passAll;
  const killsTruco = !secret && isPerico(play.card, hand.vira) && hand.roundWinners.includes(teamOf(seat));
  const next = {
    ...hand, hands, rounds, played, flor, passAll, turn: nextSeat(seat),
    truco: killsTruco ? { ...hand.truco, dead: true } : hand.truco,
    log: [...hand.log, { seat, type: 'play', card: play.card, both: move.type === 'playBoth', down: play.down, tapado: play.tapado, hidden: play.hidden }],
  };
  if (rounds[rounds.length - 1].length < SEATS) return autoPreplayed(next);
  return autoPreplayed(hand.showdown ? closeShowdown(next) : closeRound(next));
}

// Quien mató tapado ya tiene puesta su tercera carta: se juega sola cuando le llega el turno.
function autoPreplayed(hand) {
  let next = hand;
  while (next.status === 'playing' && !next.truco.pending && next.preplayed[next.turn]) {
    const seat = next.turn;
    const card = next.preplayed[seat];
    const cleared = { ...next, preplayed: next.preplayed.map((c, s) => (s === seat ? null : c)), hands: next.hands.map((h, s) => (s === seat ? [card] : h)) };
    next = playCard(cleared, seat, { type: 'play', card, hidden: true });
  }
  return next;
}

// Matar tapado: la carta que mata va tapada y la tercera se queda encima, también tapada, hasta el final.
function playTapado(hand, seat, move) {
  const other = hand.hands[seat].find((c) => !same(c, move.card));
  const withOne = { ...hand, hands: hand.hands.map((h, s) => (s === seat ? [move.card] : h)) };
  const afterKill = playCard({ ...withOne, preplayed: hand.preplayed.map((c, s) => (s === seat ? other : c)) }, seat, { type: 'play', card: move.card, tapado: true });
  return afterKill;
}

// Alguien acaba de afirmar que lleva flor: el envido normal queda anulado (regla 51) y,
// si hay flores cantadas en los dos bandos, habla primero el más mano (regla 60).
function declareFlor(hand, seat) {
  const said = hand.flor.said.map((v, s) => v || s === seat);
  const status = ['closed', 'open'].includes(hand.envido.status) ? 'closed' : 'annulled';
  let flor = { ...hand.flor, said };
  const both = [0, 1].every((team) => said.some((v, s) => v && teamOf(s) === team));
  if (both && !flor.talk && !flor.envite && !flor.chica) {
    const speaker = [0, 1, 2, 3].filter((s) => said[s]).sort((a, b) => manoOrder(hand, a) - manoOrder(hand, b))[0];
    flor = { ...flor, talk: { speaker, chicaBy: null } };
  }
  return { ...hand, flor, envido: { ...hand.envido, status } };
}

function callFlor(hand, seat, move) {
  const log = [...hand.log, { seat, type: 'call', call: move.call }];
  if (move.call === 'aLey') {
    return { ...hand, log, flor: { ...hand.flor, ley: hand.flor.ley.map((v, s) => v || s === seat) } };
  }
  if (move.call === 'florChica') {
    const team = teamOf(seat);
    const { talk } = hand.flor;
    // Si los dos se achican, al final cobra la flor más alta y no hay envite (regla 53).
    if (talk.chicaBy !== null) return { ...hand, log, flor: { ...hand.flor, talk: null, chica: true } };
    return { ...hand, log, flor: { ...hand.flor, talk: { speaker: florOwner(hand, 1 - team), chicaBy: team } } };
  }
  if (move.call === 'florEnvida') {
    const envite = { ...emptyEnvite(), status: 'pending', stake: MIN_ENVIDO, prev: 1, by: teamOf(seat), pendingBy: seat };
    return { ...hand, log, flor: { ...hand.flor, talk: null, envite } };
  }
  const declaredHand = declareFlor({ ...hand, log }, seat);
  if (move.call !== 'florEnvido') return declaredHand;
  // "Con flor envido": canta la flor y la envida de una vez. Solo lo puede querer quien lleve flor.
  const envite = { ...emptyEnvite(), status: 'pending', stake: MIN_ENVIDO, prev: 1, by: teamOf(seat), pendingBy: seat };
  return { ...declaredHand, flor: { ...declaredHand.flor, talk: null, envite } };
}

function callEnvido(hand, seat, move) {
  const stakes = {
    envido: MIN_ENVIDO, envidoSinLey: MIN_ENVIDO, envidoALey: MIN_ENVIDO,
    envidoN: move.amount,
    falta: faltaOf(hand),
    igualar: Math.max(MIN_ENVIDO, Math.abs(hand.scores[0] - hand.scores[1])),
    pintan: pintanOf(hand),
  };
  return {
    ...hand,
    envido: {
      ...emptyEnvite(), status: 'pending', stake: stakes[move.call], prev: 1, by: teamOf(seat), pendingBy: seat,
      falta: move.call === 'falta', ley: move.call === 'envidoALey' ? 'a' : null,
    },
    log: [...hand.log, { seat, type: 'call', call: move.call, amount: stakes[move.call] }],
  };
}

function raised(envite, hand, seat, move) {
  const stake = move.answer === 'quieroFalta' ? faltaOf(hand)
    : envite.stake + (move.answer === 'quieroEnvido' ? MIN_ENVIDO : move.amount);
  return {
    ...envite, prev: envite.stake, stake, by: teamOf(seat), pendingBy: seat,
    raises: envite.raises + 1, falta: move.answer === 'quieroFalta', ley: null,
  };
}

function answerEnvido(hand, seat, move) {
  const { envido } = hand;
  const log = [...hand.log, { seat, type: 'answer', about: 'envido', answer: move.answer, amount: move.amount, ley: move.ley }];
  // "Con ley": quien responde lleva flor. El envido normal se anula y queda su flor en la mesa.
  if (move.ley === 'con') return declareFlor({ ...hand, log, envido: { ...envido, status: 'accepted' } }, seat);
  if (move.answer === 'quiero') return { ...hand, log, envido: { ...envido, status: 'accepted' } };
  if (move.answer === 'noquiero') return { ...hand, log, envido: { ...envido, status: 'declined' } };
  return { ...hand, log, envido: raised(envido, hand, seat, move) };
}

function answerFlorEnvite(hand, seat, move) {
  const { envite } = hand.flor;
  const log = [...hand.log, { seat, type: 'answer', about: 'flor', answer: move.answer, amount: move.amount }];
  if (move.answer === 'noquiero') return { ...hand, log, flor: { ...hand.flor, envite: { ...envite, status: 'declined' } } };
  // Quien quiere o sube un envite de flores está diciendo que lleva flor.
  const withFlor = hand.flor.said[seat] ? { ...hand, log } : declareFlor({ ...hand, log }, seat);
  const next = move.answer === 'quiero' ? { ...envite, status: 'accepted' } : raised(envite, hand, seat, move);
  return { ...withFlor, flor: { ...withFlor.flor, talk: null, envite: next } };
}

function answerTruco(hand, seat, move) {
  const log = [...hand.log, { seat, type: 'answer', about: 'truco', answer: move.answer, call: move.call, flor: move.flor }];
  // "Con flor quiero / no quiero": canta su flor al responder.
  const base = move.flor ? declareFlor({ ...hand, log }, seat) : { ...hand, log };
  const { truco } = base;
  if (move.answer === 'noquiero') {
    return finish(base, teamOf(truco.pending.by), TRUCO_VALUE[truco.pending.level - 1], 'noQuerido');
  }
  const accepted = { ...truco, level: truco.pending.level, voice: teamOf(seat), pending: null };
  if (move.answer === 'quiero') return { ...base, truco: accepted };
  // "Quiero y retruco": acepta y sube en el mismo momento.
  return { ...base, truco: { ...accepted, pending: { level: accepted.level + 1, by: seat } } };
}

function fold(hand, seat) {
  const other = 1 - teamOf(seat);
  const log = [...hand.log, { seat, type: 'mazo' }];
  const { truco, envido } = hand;
  const points = truco.pending ? TRUCO_VALUE[truco.pending.level - 1] : trucoStake(hand);
  let settled;
  if (envido.status === 'pending') settled = { team: envido.by, points: envido.prev, wanted: false };
  else if (envido.status === 'open' && hand.rounds.length === 1 && !florOnTable(hand)) settled = { team: other, points: 1, wanted: false, mazo: true };
  return finish({ ...hand, log }, other, points, 'mazo', settled ? { envido: settled } : {});
}

function singingCall(hand, seat, move) {
  const { cantando } = hand;
  const log = [...hand.log, { seat, type: 'call', call: move.call }];
  if (move.call === 'privo') return { ...hand, log, cantando: { ...cantando, stage: 'respond', by: seat, queue: [] } };
  const queue = cantando.queue.slice(1);
  if (queue.length) return { ...hand, log, cantando: { ...cantando, queue } };
  // Nadie priva: la pareja que cantaba cobra 1 de envite, y con eso gana el chico (regla 84).
  return settle({ ...hand, log }, {
    truco: { team: cantando.team, points: 0, juego: false, reason: 'cantando' },
    envido: { team: cantando.team, points: 1, wanted: true, cantando: true },
  });
}

function singingAnswer(hand, seat, move) {
  const { cantando } = hand;
  const log = [...hand.log, { seat, type: 'answer', about: 'privo', answer: move.answer }];
  const rivals = 1 - cantando.team;
  if (move.answer === 'quiero') {
    // Se juega el truco por 3 piedras, sin envido, sin flor y sin más subidas.
    return {
      ...hand, log, cantando: { ...cantando, stage: 'play' },
      truco: { ...hand.truco, level: 1, voice: cantando.team, pending: null },
      envido: { ...hand.envido, status: 'closed' },
    };
  }
  // No quiero: los que privaron cobran 1 de envite y 1 de truco; con flor, 3 de flor y 1 de truco (regla 88).
  const truco = { team: rivals, points: 1, juego: false, reason: 'privoNoQuerido' };
  const best = teamBest(hand, rivals);
  if (best.flor) return settle({ ...hand, log }, { truco, flor: { team: rivals, points: 3, envite: 0, shown: [], reason: 'privo' } });
  return settle({ ...hand, log }, { truco, envido: { team: rivals, points: 1, wanted: false, cantando: true } });
}

// "Pido flor": la pareja que pegó el truco con 20 o más tiene que decir la verdad sobre su flor.
function askFlor(hand, seat) {
  const callers = teamOf(hand.truco.pending.by);
  let next = { ...hand, truco: { ...hand.truco, askedFlor: true }, log: [...hand.log, { seat, type: 'call', call: 'pidoFlor' }] };
  for (let s = 0; s < SEATS; s++) {
    const owes = teamOf(s) === callers && hasFlor(hand.dealt[s], hand.vira) && !next.flor.said[s] && !next.flor.burnt[s];
    if (owes) next = declareFlor({ ...next, log: [...next.log, { seat: s, type: 'call', call: 'flor', forced: true }] }, s);
  }
  return next;
}

// Aplica una jugada y, si toca, pone sola la carta que quedó tapada de un "matar tapado".
export function applyMove(hand, move) {
  return autoPreplayed(step(hand, move));
}

function step(hand, move) {
  const legal = legalMoves(hand).find((m) => matches(m, move));
  if (!legal) throw new Error(`Jugada no válida: ${JSON.stringify(move)}`);
  checkAmount(legal, move);
  const seat = actorOf(hand);
  if (move.type === 'claim' || move.type === 'noclaim') return review(hand, seat, move);
  if (move.type === 'play' || move.type === 'playBoth') return playCard(hand, seat, move);
  if (move.type === 'tapado') return playTapado(hand, seat, move);
  if (move.type === 'mazo') return fold(hand, seat);
  if (move.type === 'answer') {
    if (hand.cantando && hand.cantando.stage === 'respond') return singingAnswer(hand, seat, move);
    if (hand.envido.status === 'pending') return answerEnvido(hand, seat, move);
    if (hand.flor.envite && hand.flor.envite.status === 'pending') return answerFlorEnvite(hand, seat, move);
    return answerTruco(hand, seat, move);
  }
  if (move.call === 'privo' || move.call === 'noPrivo') return singingCall(hand, seat, move);
  if (move.call === 'pidoFlor') return askFlor(hand, seat);
  if (TRUCO_CALLS.includes(move.call)) {
    return {
      ...hand,
      truco: { ...hand.truco, pending: { level: hand.truco.level + 1, by: seat }, firstCaller: hand.truco.firstCaller ?? seat },
      log: [...hand.log, { seat, type: 'call', call: move.call }],
    };
  }
  if (ENVIDO_CALLS.includes(move.call)) return callEnvido(hand, seat, move);
  return callFlor(hand, seat, move);
}

export { id };
