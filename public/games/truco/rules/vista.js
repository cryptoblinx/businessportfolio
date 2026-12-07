// El chico tal como lo ve una silla cuando se juega en red: girado para que quien mira quede en la
// silla 0 (y su pareja sea la 0), y sin nada que no le toque ver: las cartas de los demás, las señas
// de los contrarios, la carta que se pasó la otra pareja ni la semilla.
import { same } from './cards.js';
import { actorOf, legalMoves, teamOf } from './hand.js';

const SEATS = 4;
export const HIDDEN = Object.freeze({ n: 0, s: 'x' });

// Las mismas reglas que en la mesa: una carta pasada no la ve nadie más; las de un "matar tapado"
// se destapan al acabar la mano.
function canSee(hand, me, play) {
  if (play.seat === me) return true;
  if (play.down) return false;
  if (play.tapado || play.hidden) return hand.status !== 'playing';
  return true;
}

// Sillas cuyas cartas se enseñan al acabar la mano: las reclamadas, quien mató tapado,
// las flores que hay que comparar y quien cobra el envido querido.
function exposed(hand) {
  const seats = new Set();
  if (hand.status === 'playing' || !hand.result) return seats;
  const { claims = [], flor, envido } = hand.result;
  claims.forEach((claim) => seats.add(claim.target));
  hand.rounds.flat().filter((p) => p.tapado).forEach((p) => seats.add(p.seat));
  if (flor) flor.shown.filter((f) => flor.reason !== 'sola' || f.silent).forEach((f) => seats.add(f.seat));
  if (envido && envido.wanted && envido.values && !envido.claimed) seats.add(envido.seat);
  return seats;
}

export function seatView(match, me) {
  const { hand } = match;
  const teamShift = me % 2;
  const seat = (s) => (s === null || s === undefined ? s : (s - me + SEATS) % SEATS);
  const team = (t) => (t === null || t === undefined ? t : (t - teamShift + 2) % 2);
  const bySeat = (list) => list.map((_, i) => list[(i + me) % SEATS]);
  const byTeam = (list) => list.map((_, i) => list[(i + teamShift) % 2]);
  const envite = (e) => (e ? { ...e, by: team(e.by), pendingBy: seat(e.pendingBy) } : e);
  const open = exposed(hand);
  // La carta que vi de mi compañero al picar o al repartir.
  const known = hand.seen[me];

  const seen = bySeat(hand.seen.map((entry, watcher) => {
    if (!entry) return null;
    // Solo la pareja sabe de esa carta: quien la miró y su dueño.
    if (watcher !== me && entry.seat !== me) return null;
    return { seat: seat(entry.seat), card: entry.card };
  }));

  let result = hand.result;
  if (result) {
    result = {
      ...result,
      truco: { ...result.truco, team: team(result.truco.team) },
      claims: (result.claims || []).map((c) => ({ ...c, by: team(c.by), target: seat(c.target) })),
      envido: result.envido ? {
        ...result.envido, team: team(result.envido.team),
        ...(result.envido.seat === undefined ? {} : { seat: seat(result.envido.seat) }),
        // Del envido solo se enseña el de quien lo cobra.
        ...(result.envido.values ? { values: bySeat(result.envido.values.map((v, s) => (s === result.envido.seat ? v : null))) } : {}),
      } : result.envido,
      flor: result.flor ? {
        ...result.flor, team: team(result.flor.team),
        // Una flor que cobra sola no se enseña: su valor diría si era falsa antes de reclamar.
        shown: result.flor.shown.map((f) => ({ ...f, seat: seat(f.seat), value: result.flor.reason !== 'sola' || f.silent || f.seat === me ? f.value : null })),
      } : result.flor,
    };
  }

  const view = {
    ...hand,
    pie: seat(hand.pie), mano: seat(hand.mano), turn: seat(hand.turn),
    seen,
    speakers: hand.speakers ? bySeat(hand.speakers) : hand.speakers,
    signs: hand.signs.filter((e) => teamOf(e.seat) === teamOf(me)).map((e) => ({ ...e, seat: seat(e.seat) })),
    hands: bySeat(hand.hands.map((cards, s) => (s === me ? cards
      : cards.map((card) => (known && known.seat === s && same(card, known.card) ? card : HIDDEN))))),
    dealt: bySeat(hand.dealt.map((cards, s) => (s === me || open.has(s) ? cards : cards.map(() => HIDDEN)))),
    rounds: hand.rounds.map((round) => round.map((p) => ({
      ...p, seat: seat(p.seat),
      card: canSee(hand, me, p) ? p.card : HIDDEN,
      ...(p.under ? { under: p.seat === me || hand.status !== 'playing' ? p.under : HIDDEN } : {}),
    }))),
    roundWinners: hand.roundWinners.map(team),
    played: bySeat(hand.played), passAll: bySeat(hand.passAll),
    preplayed: bySeat(hand.preplayed.map((card, s) => (card && s !== me ? HIDDEN : card))),
    truco: {
      ...hand.truco, voice: team(hand.truco.voice), firstCaller: seat(hand.truco.firstCaller),
      pending: hand.truco.pending ? { ...hand.truco.pending, by: seat(hand.truco.pending.by) } : null,
    },
    envido: envite(hand.envido),
    flor: {
      ...hand.flor,
      said: bySeat(hand.flor.said), ley: bySeat(hand.flor.ley), burnt: bySeat(hand.flor.burnt),
      talk: hand.flor.talk ? { speaker: seat(hand.flor.talk.speaker), chicaBy: team(hand.flor.talk.chicaBy) } : null,
      envite: envite(hand.flor.envite),
    },
    cantando: hand.cantando ? {
      ...hand.cantando, team: team(hand.cantando.team), seat: seat(hand.cantando.seat),
      queue: hand.cantando.queue.map(seat), by: seat(hand.cantando.by),
    } : null,
    review: hand.review ? { ...hand.review, order: hand.review.order.map(seat) } : null,
    scores: byTeam(hand.scores),
    log: hand.log.map((entry) => ({
      ...entry, seat: seat(entry.seat),
      ...(entry.target === undefined ? {} : { target: seat(entry.target) }),
      ...(entry.type === 'play' && !canSee(hand, me, entry) ? { card: HIDDEN } : {}),
    })),
    result,
  };

  const actor = actorOf(hand);
  const legal = actor === me ? legalMoves(hand).map((m) => (m.type === 'claim' ? { ...m, target: seat(m.target) } : m)) : [];
  return {
    handNo: match.handNo, pie: seat(match.pie), scores: byTeam(match.scores),
    status: match.status, winnerTeam: team(match.winnerTeam), awarded: match.awarded,
    hand: view, actor: seat(actor), legal,
  };
}

// Una jugada que llega de una silla, puesta de vuelta en las sillas de verdad.
export function unturnMove(move, me) {
  if (!move || move.type !== 'claim' || !Number.isInteger(move.target)) return move;
  return { ...move, target: (move.target + me) % SEATS };
}
