// La partida tal como la ve una silla cuando se juega en red: girada para que quien mira quede en la
// silla 0, y sin nada que no le toque ver (las cartas de los demás, el orden del mazo, la semilla).
import { sideCount } from './game.js';

const HIDDEN = Object.freeze({ n: 0, s: 'x' });

export function seatView(match, me) {
  const n = match.players;
  const sides = sideCount(n);
  // De 4 los bandos son silla par e impar; de 2 y de 3, cada silla es un bando.
  const sideShift = n === 4 ? me % 2 : me;
  const seat = (s) => (s === null || s === undefined ? s : (s - me + n) % n);
  const side = (t) => (t === null || t === undefined ? t : (t - sideShift + sides) % sides);
  const bySeat = (list) => list.map((_, i) => list[(i + me) % n]);
  const bySide = (list) => list.map((_, i) => list[(i + sideShift) % sides]);

  const turnEvent = (event) => {
    const out = { ...event };
    if ('seat' in out) out.seat = seat(out.seat);
    if ('side' in out) out.side = side(out.side);
    if ('from' in out) out.from = seat(out.from);
    if (out.seats) out.seats = out.seats.map(seat);
    if (out.others) out.others = out.others.map((o) => ({ ...o, seat: seat(o.seat) }));
    return out;
  };

  const { seed, ...open } = match;
  return {
    ...open,
    dealer: seat(match.dealer), mano: seat(match.mano), turn: seat(match.turn),
    lastCapturer: seat(match.lastCapturer), winner: side(match.winner),
    scores: bySide(match.scores),
    captured: bySeat(match.captured),
    hands: bySeat(match.hands).map((hand, s) => (s === 0 ? hand : hand.map(() => HIDDEN))),
    // Los cantos de los demás no se saben hasta que se cobran al acabar la ronda.
    cantos: bySeat(match.cantos).map((canto, s) => (s === 0 ? canto : null)),
    deck: match.deck.map(() => HIDDEN),
    candidate: match.candidate ? { ...match.candidate, by: seat(match.candidate.by) } : null,
    bonus: match.bonus ? match.bonus.map((b) => ({ ...b, seat: seat(b.seat) })) : match.bonus,
    events: match.events.map(turnEvent),
  };
}
