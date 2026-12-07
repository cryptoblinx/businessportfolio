// Pantallas y letreros: inicio, marcador, tus cartas, la hoja de "Cantar" y el resumen de la mano.
import { cardElement } from './carddom.js';
import { PEOPLE, TEAM_NAMES, CALL_TEXT, ANSWER_TEXT } from '../content/gente.js';
import { faltaOf, pintanOf, TARGET } from '../rules/hand.js';
import { SIGNS, SIGN_INFO } from '../rules/signs.js';

export const LEVEL_NAMES = { facil: 'Fácil', medio: 'Medio', master: 'Máster' };

const $ = (id) => document.getElementById(id);
const MALOS = TARGET / 2;

// Texto de un canto o respuesta tal como se dice en la mesa.
export function moveText(move, hand) {
  if (move.type === 'mazo') return 'Me voy al mazo';
  if (move.type === 'noclaim') return 'No reclamo';
  if (move.type === 'claim') return `Reclamo la flor a ${PEOPLE[move.target].name}`;
  if (move.type === 'call') {
    if (move.call === 'envidoN') return CALL_TEXT.envidoN(move.amount);
    if (move.call === 'falta') return `${CALL_TEXT.falta}${hand ? ` (${faltaOf(hand)})` : ''}`;
    if (move.call === 'igualar') return `${CALL_TEXT.igualar}${hand ? ` (${Math.max(2, Math.abs(hand.scores[0] - hand.scores[1]))})` : ''}`;
    if (move.call === 'pintan') return `${CALL_TEXT.pintan}${hand ? ` (${pintanOf(hand)})` : ''}`;
    return CALL_TEXT[move.call];
  }
  // Respuestas que dicen si se lleva flor.
  if (move.ley) return `${move.ley === 'con' ? 'Con ley' : 'Sin ley'} ${move.answer === 'quiero' ? 'quiero' : 'no quiero'}`;
  if (move.flor) return `Con flor ${move.answer === 'quiero' ? 'quiero' : 'no quiero'}`;
  if (move.answer === 'quieroN') return ANSWER_TEXT.quieroN(move.amount);
  if (move.answer === 'raise') return ANSWER_TEXT.raise(move.call);
  return ANSWER_TEXT[move.answer];
}

export function createUi({ onPlay, onResume, onCard, onMove, onMute, onSign }) {
  const el = {
    start: $('start'), summary: $('summary'), resume: $('resume'), sheet: $('sheet'),
    us: $('score-us'), them: $('score-them'), label: $('hand-label'),
    sing: $('sing'), fold: $('fold'), signs: $('signs'), stakes: $('stakes'), notice: $('notice'),
    hand: $('hand'), myEnvido: $('my-envido'), mute: $('mute'), partnerCard: $('partner-card'),
    sheetTitle: $('sheet-title'), sheetOptions: $('sheet-options'), sheetClose: $('sheet-close'),
  };
  let summaryNext = () => {};
  let summaryExit = () => {};
  let noticeTimer = null;
  let foldArmed = null;
  let sheetState = null;
  // Cómo se juega la próxima carta: normal, pasada boca abajo o matando tapado.
  const modes = { down: $('mode-down'), tapado: $('mode-tapado') };
  let mode = null;
  const paintModes = () => Object.entries(modes).forEach(([name, button]) => {
    button.setAttribute('aria-pressed', String(mode === name));
    button.classList.toggle('is-on', mode === name);
  });
  Object.entries(modes).forEach(([name, button]) => button.addEventListener('click', () => {
    mode = mode === name ? null : name;
    paintModes();
  }));

  let level = 'medio';
  const levelButtons = [...$('choice-level').querySelectorAll('button')];
  const paintLevel = () => levelButtons.forEach((b) => {
    b.classList.toggle('is-on', b.dataset.level === level);
    b.setAttribute('aria-pressed', String(b.dataset.level === level));
  });
  levelButtons.forEach((b) => b.addEventListener('click', () => { level = b.dataset.level; paintLevel(); }));
  paintLevel();
  $('play').addEventListener('click', () => onPlay({ level }));
  el.signs.addEventListener('click', () => {
    el.sheetTitle.textContent = 'Tu seña (solo la ve tu compañero)';
    el.sheetOptions.replaceChildren(...SIGNS.map((sign) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'option option-sign';
      const gesture = document.createElement('strong');
      gesture.textContent = SIGN_INFO[sign].gesture;
      const means = document.createElement('span');
      means.textContent = SIGN_INFO[sign].means;
      button.append(gesture, means);
      button.addEventListener('click', () => { el.sheet.hidden = true; onSign(sign); });
      return button;
    }));
    el.sheetClose.textContent = 'Ninguna';
    el.sheetClose.hidden = false;
    el.sheet.hidden = false;
  });
  el.resume.addEventListener('click', () => onResume());
  el.mute.addEventListener('click', () => onMute());
  $('summary-next').addEventListener('click', () => summaryNext());
  $('summary-exit').addEventListener('click', () => summaryExit());
  el.hand.addEventListener('click', (event) => {
    const card = event.target.closest('.card-face');
    if (card) onCard(card.dataset.id);
  });
  el.sing.addEventListener('click', () => { if (sheetState) openSheet(sheetState, { forced: false }); });
  el.sheetClose.addEventListener('click', () => { el.sheet.hidden = true; });
  el.fold.addEventListener('click', () => {
    // Dos toques para irse al mazo, para no hacerlo sin querer.
    if (foldArmed) { clearTimeout(foldArmed); foldArmed = null; el.fold.textContent = 'Mazo'; onMove({ type: 'mazo' }); return; }
    el.fold.textContent = '¿Seguro?';
    foldArmed = setTimeout(() => { foldArmed = null; el.fold.textContent = 'Mazo'; }, 2500);
  });

  function optionButton(move, hand, hot, hint) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = `option${hot ? ' is-hot' : ''}`;
    button.textContent = moveText(move, hand);
    // Aviso discreto para no mentir sin querer: "no la tienes" o "la escondes".
    const warn = hint ? hint(move) : '';
    if (warn) {
      const note = document.createElement('small');
      note.textContent = warn;
      button.append(note);
    }
    button.addEventListener('click', () => { el.sheet.hidden = true; onMove(move); });
    return button;
  }

  // Un canto con cantidad: menos, más y el botón que lo canta.
  function amountRow(legal, hand) {
    const row = document.createElement('div');
    row.className = 'option-amount';
    let amount = legal.type === 'call' ? Math.max(legal.min, 3) : Math.max(legal.min, 2);
    const build = () => ({ type: legal.type, ...(legal.call ? { call: legal.call } : { answer: legal.answer }), amount });
    const go = document.createElement('button');
    go.type = 'button';
    go.className = 'option';
    const step = (delta, text, label) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'stepper';
      b.textContent = text;
      b.setAttribute('aria-label', label);
      b.addEventListener('click', () => {
        amount = Math.min(legal.max, Math.max(legal.min, amount + delta));
        go.textContent = moveText(build(), hand);
      });
      return b;
    };
    go.textContent = moveText(build(), hand);
    go.addEventListener('click', () => { el.sheet.hidden = true; onMove(build()); });
    row.append(step(-1, '−', 'Una piedra menos'), go, step(1, '+', 'Una piedra más'));
    return row;
  }

  function openSheet({ title, moves, hand, hint }, { forced }) {
    el.sheetTitle.textContent = title;
    const items = moves.map((legal, index) => (legal.min !== undefined
      ? amountRow(legal, hand)
      : optionButton(legal, hand, forced && index === 0, hint)));
    el.sheetOptions.replaceChildren(...items);
    el.sheetClose.textContent = 'Seguir sin cantar';
    el.sheetClose.hidden = forced;
    el.sheet.hidden = false;
  }

  return {
    showStart({ hasSaved }) {
      el.resume.hidden = !hasSaved;
      el.start.hidden = false;
      el.summary.hidden = true;
      el.sheet.hidden = true;
    },
    hideStart() { el.start.hidden = true; },
    setScores(match) {
      const tag = (n) => (n < MALOS ? 'malos' : 'buenos');
      el.us.textContent = `${TEAM_NAMES[0]} ${match.scores[0]}`;
      el.us.title = tag(match.scores[0]);
      el.them.textContent = `${TEAM_NAMES[1]} ${match.scores[1]}`;
      el.label.textContent = `Mano ${match.handNo + 1} · ${LEVEL_NAMES[match.level] || 'a 24'}`;
      el.them.title = tag(match.scores[1]);
    },
    setStakes(text) {
      el.stakes.hidden = !text;
      el.stakes.textContent = text || '';
    },
    notice(text, { hold = 0 } = {}) {
      clearTimeout(noticeTimer);
      el.notice.textContent = text;
      if (hold) noticeTimer = setTimeout(() => { el.notice.textContent = ''; }, hold);
    },
    // La carta que le viste a tu compañero al picar o repartir, mientras no la haya jugado.
    // Lo que sabes de tu compañero: la carta que le viste al picar o repartir (mientras no la juegue)
    // y las señas que te ha hecho en esta mano.
    // Caja pequeña a un lado: la carta que le viste a tu compañero y las señas de la mesa, una línea por jugador.
    setPartnerInfo({ card, vira, name, signs }) {
      el.partnerCard.hidden = !card && !signs.length;
      const parts = [];
      if (card) {
        const row = document.createElement('p');
        const text = document.createElement('span');
        text.textContent = `le viste a ${name}`;
        row.append(cardElement(card, vira, { small: true }), text);
        parts.push(row);
      }
      if (signs.length) {
        const title = document.createElement('h3');
        title.textContent = 'Señas';
        parts.push(title);
      }
      for (const { who, list } of signs) {
        const row = document.createElement('p');
        const label = document.createElement('strong');
        label.textContent = who;
        const text = document.createElement('span');
        text.textContent = list.map((sign) => SIGN_INFO[sign].short).join(', ');
        row.append(label, text);
        parts.push(row);
      }
      el.partnerCard.replaceChildren(...parts);
    },
    setSignsEnabled(on) { el.signs.disabled = !on; },
    // Qué maneras especiales de jugar la carta hay ahora mismo.
    setModes({ down, tapado }) {
      modes.down.hidden = !down;
      modes.tapado.hidden = !tapado;
      if ((mode === 'down' && !down) || (mode === 'tapado' && !tapado)) mode = null;
      paintModes();
    },
    playMode: () => mode,
    clearMode() { mode = null; paintModes(); },
    renderHand(cards, vira, { active, envido, flor, seenId, seenBy }) {
      el.hand.classList.toggle('is-active', active);
      el.hand.replaceChildren(...cards.map((c) => {
        const node = cardElement(c, vira, { tag: 'button' });
        if (seenId === `${c.n}${c.s}`) {
          node.classList.add('is-seen');
          node.dataset.seen = `La vio ${seenBy}`;
        }
        return node;
      }));
      el.myEnvido.textContent = flor ? flor : envido === null ? '' : `Tu envido: ${envido}`;
    },
    // moves: lo que se puede cantar ahora. forced: te cantaron y hay que responder.
    setCalls({ title, moves, hand, forced, canFold, hint }) {
      sheetState = moves.length ? { title, moves, hand, hint } : null;
      el.sing.disabled = !sheetState;
      el.sing.classList.toggle('is-calling', Boolean(sheetState) && forced);
      el.fold.disabled = !canFold;
      if (sheetState && forced) openSheet(sheetState, { forced: true });
      else if (!sheetState) el.sheet.hidden = true;
    },
    setMuted(muted) {
      el.mute.setAttribute('aria-pressed', String(muted));
      el.mute.classList.toggle('is-off', muted);
    },
    showSummary({ title, lines, match, shown, scores, nextLabel, claims = [], onNext, onExit }) {
      $('summary-title').textContent = title;
      $('summary-lines').replaceChildren(...lines.map((text) => {
        const li = document.createElement('li');
        li.textContent = text;
        return li;
      }));
      // Solo se enseñan las cartas que hay que mostrar: las de quien cobra el envido querido.
      $('summary-hands').replaceChildren(...shown.map(({ seat, cards, note }) => {
        const row = document.createElement('li');
        const name = document.createElement('strong');
        name.textContent = PEOPLE[seat].name;
        const box = document.createElement('span');
        box.className = 'summary-tiles';
        box.append(...cards.map((c) => cardElement(c, match.hand.vira, { small: true })));
        const info = document.createElement('em');
        info.textContent = note;
        row.append(name, box, info);
        return row;
      }));
      $('summary-score').textContent = `${TEAM_NAMES[0]} ${scores[0]} · ${TEAM_NAMES[1]} ${scores[1]}`;
      $('summary-next').textContent = nextLabel;
      $('summary-claims').replaceChildren(...claims.map(({ label, onPick }) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'claim';
        button.textContent = label;
        button.addEventListener('click', onPick);
        return button;
      }));
      $('summary-claims').hidden = !claims.length;
      summaryNext = onNext;
      summaryExit = onExit;
      el.sheet.hidden = true;
      el.summary.hidden = false;
    },
    hideSummary() { el.summary.hidden = true; },
  };
}
