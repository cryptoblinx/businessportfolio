// Cálculo de probabilidades para el nivel Máster: imagina muchos repartos posibles de las cartas
// que no ha visto y juega cada uno hasta el final. No usa ninguna carta que no vea su silla.
import { deck, id, same, handEnvido } from '../rules/cards.js';
import { applyMove, teamOf, manoOrder } from '../rules/hand.js';
import { shuffle } from '../rules/rng.js';
import { signCard } from '../rules/signs.js';
import { newFlorState } from '../rules/flor.js';

// Cartas que se le conocen a cada jugador y aún no ha jugado: la que le vi a mi compañero al picar
// y las que mi compañero anunció por señas (las de los contrarios no se ven).
function knownCards(view) {
  const known = view.counts.map(() => []);
  const played = (seat, card) => view.rounds.some((r) => r.some((p) => p.seat === seat && p.card && same(p.card, card)));
  const add = (seat, card) => {
    if (seat === view.seat || played(seat, card) || view.myDealt.some((c) => same(c, card))) return;
    if (known.some((cards) => cards.some((c) => same(c, card)))) return;
    if (known[seat].length < view.counts[seat]) known[seat].push(card);
  };
  if (view.partnerCard) add(view.partnerCard.seat, view.partnerCard.card);
  for (const entry of view.signs) {
    const card = signCard(entry.sign, view.vira);
    if (card) add(entry.seat, card);
  }
  return known;
}

// Un reparto imaginado, coherente con lo que se ve: devuelve una mano completa lista para seguir jugando.
export function sampleWorld(view, rng) {
  const seen = new Set([id(view.vira), ...view.myDealt.map(id)]);
  view.rounds.forEach((round) => round.forEach((p) => { if (p.card) seen.add(id(p.card)); }));
  const fixed = knownCards(view).map((cards) => cards.filter((c) => !seen.has(id(c))));
  fixed.forEach((cards) => cards.forEach((c) => seen.add(id(c))));
  const pool = shuffle(deck().filter((c) => !seen.has(id(c))), rng);
  const hands = view.counts.map((count, seat) => {
    if (seat === view.seat) return view.myCards.slice();
    const mine = fixed[seat].slice();
    while (mine.length < count) mine.push(pool.pop());
    return mine;
  });
  // Las cartas que no se ven (pasadas, tapadas) se imaginan también.
  const rounds = view.rounds.map((round) => round.map((p) => {
    const play = { seat: p.seat, card: p.card || pool.pop() };
    if (p.hasUnder) play.under = pool.pop();
    for (const flag of ['down', 'tapado', 'hidden']) if (p[flag]) play[flag] = true;
    return play;
  }));
  // Quien mató tapado tiene una tercera carta ya puesta que nadie ha visto.
  const preplayed = view.counts.map((count, seat) => {
    const tapado = rounds.flat().some((p) => p.seat === seat && p.tapado);
    const third = rounds.flat().some((p) => p.seat === seat && p.hidden);
    return tapado && !third && seat !== view.seat ? pool.pop() : null;
  });
  // Cartas con las que cada uno empezó, para el envido: las que jugó más las que le quedan.
  const dealt = hands.map((cards, seat) => {
    if (seat === view.seat) return view.myDealt.slice();
    const out = cards.slice();
    rounds.forEach((round) => round.forEach((p) => { if (p.seat === seat) { out.push(p.card); if (p.under) out.push(p.under); } }));
    return out;
  });
  return {
    pie: view.pie, mano: view.mano, vira: view.vira, hands, dealt, rounds,
    roundWinners: view.roundWinners.slice(), turn: view.turn, showdown: view.showdown,
    played: view.played.slice(), seen: [null, null, null, null], signs: [], flor: newFlorState(), review: null,
    passAll: view.passAll.slice(), preplayed, cantando: null,
    truco: { ...view.truco, pending: null }, envido: { status: 'closed', stake: 0, prev: 0, by: null, pendingBy: null, raises: 0, falta: false },
    scores: view.scores.slice(), log: [], status: 'playing', result: null,
  };
}

// Juega una mano imaginada hasta el final, sin cantos, eligiendo cartas con el criterio dado.
function playOut(world, pickCard) {
  let hand = world;
  while (hand.status === 'playing') {
    const seat = hand.turn;
    hand = applyMove(hand, hand.showdown ? { type: 'playBoth' } : { type: 'play', card: pickCard(hand, seat) });
  }
  return hand.result.truco.team;
}

// Probabilidad de que mi pareja gane el truco de esta mano. Si se da "cards", una por cada carta que puedo jugar ahora.
export function trucoOdds(view, rng, pickCard, { samples = 40, cards = null } = {}) {
  const team = teamOf(view.seat);
  const options = cards || [null];
  const wins = options.map(() => 0);
  for (let i = 0; i < samples; i++) {
    const world = sampleWorld(view, rng);
    options.forEach((card, index) => {
      const start = card ? applyMove(world, world.showdown ? { type: 'playBoth' } : { type: 'play', card }) : world;
      const winner = start.status !== 'playing' ? start.result.truco.team : playOut(start, pickCard);
      if (winner === team) wins[index] += 1;
    });
  }
  return wins.map((w) => w / samples);
}

// Probabilidad de que mi pareja tenga el mejor envido. Si los contrarios ya envidaron, se descartan
// los repartos en que no llevarían al menos "floor" puntos: quien envida suele llevar algo.
export function envidoOdds(view, rng, { samples = 120, floor = 0 } = {}) {
  const team = teamOf(view.seat);
  let wins = 0;
  let counted = 0;
  for (let i = 0; i < samples; i++) {
    const world = sampleWorld(view, rng);
    const values = world.dealt.map((cards) => handEnvido(cards.slice(0, 3), view.vira));
    const best = [0, 1].map((t) => Math.max(...values.filter((_, seat) => teamOf(seat) === t)));
    if (best[1 - team] < floor) continue;
    counted += 1;
    if (best[team] > best[1 - team]) wins += 1;
    else if (best[team] === best[1 - team]) {
      const holder = (t) => values.map((v, seat) => ({ v, seat })).filter((x) => teamOf(x.seat) === t && x.v === best[t])
        .sort((a, b) => manoOrder(world, a.seat) - manoOrder(world, b.seat))[0].seat;
      if (manoOrder(world, holder(team)) < manoOrder(world, holder(1 - team))) wins += 1;
    }
  }
  return counted ? wins / counted : 0;
}
