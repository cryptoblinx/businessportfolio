// Lo que ve un jugador desde su silla. La computadora solo recibe esto: nunca las fichas de otros.
import { endsOf, legalMovesFor } from '../rules/hand.js';

export function viewFor(hand, seat, scores = [0, 0]) {
  return {
    seat,
    mode: hand.mode,
    turn: hand.turn,
    starter: hand.starter,
    myTiles: hand.hands[seat].slice(),
    line: hand.line.slice(),
    origin: hand.origin,
    ends: endsOf(hand.line),
    log: hand.log.slice(),
    counts: hand.hands.map((tiles) => tiles.length),
    stockCount: hand.stock.length,
    mustOpen: hand.turn === seat ? hand.mustOpen : null,
    scores: scores.slice(),
  };
}

export function legalFromView(view) {
  return legalMovesFor({
    tiles: view.myTiles, line: view.line, mustOpen: view.mustOpen,
    mode: view.mode, stockCount: view.stockCount,
  });
}
