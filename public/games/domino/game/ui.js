// Pantallas y letreros: inicio, marcador, botones de pasar y robar, y la tarjeta de fin de mano.
import { tileElement } from './tiledom.js';
import { PEOPLE, TEAM_NAMES, LEVEL_NAMES } from '../content/gente.js';

const $ = (id) => document.getElementById(id);

function choiceGroup(root, attribute, initial) {
  let value = initial;
  const buttons = [...root.querySelectorAll('button')];
  const paint = () => buttons.forEach((b) => {
    const on = b.dataset[attribute] === String(value);
    b.classList.toggle('is-on', on);
    b.setAttribute('aria-pressed', String(on));
  });
  root.addEventListener('click', (event) => {
    const button = event.target.closest('button');
    if (!button) return;
    value = button.dataset[attribute];
    paint();
  });
  paint();
  return () => value;
}

export function createUi({ onPlay, onResume, onPass, onDraw, onTarget, onMute }) {
  const el = {
    start: $('start'), summary: $('summary'), resume: $('resume'),
    us: $('score-us'), them: $('score-them'), label: $('hand-label'),
    pass: $('pass'), draw: $('draw'), stock: $('stock'), notice: $('notice'),
    targets: $('targets'), mute: $('mute'),
  };
  const mode = choiceGroup($('choice-mode'), 'mode', '4');
  const level = choiceGroup($('choice-level'), 'level', 'medio');
  const target = choiceGroup($('choice-target'), 'target', '100');
  let summaryNext = () => {};
  let summaryExit = () => {};
  let noticeTimer = null;

  $('play').addEventListener('click', () => onPlay({ mode: Number(mode()), level: level(), target: Number(target()) }));
  el.resume.addEventListener('click', () => onResume());
  el.pass.addEventListener('click', () => onPass());
  el.draw.addEventListener('click', () => onDraw());
  el.mute.addEventListener('click', () => onMute());
  $('summary-next').addEventListener('click', () => summaryNext());
  $('summary-exit').addEventListener('click', () => summaryExit());

  const targetButtons = {};
  for (const side of ['L', 'R']) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'target';
    button.hidden = true;
    button.textContent = 'Aquí';
    button.addEventListener('click', () => onTarget(side));
    el.targets.append(button);
    targetButtons[side] = button;
  }

  return {
    showStart({ hasSaved }) {
      el.resume.hidden = !hasSaved;
      el.start.hidden = false;
      el.summary.hidden = true;
    },
    hideStart() { el.start.hidden = true; },
    setScores(match) {
      const names = TEAM_NAMES[match.mode];
      el.us.textContent = `${names[0]} ${match.scores[0]}`;
      el.them.textContent = `${names[1]} ${match.scores[1]}`;
      el.label.textContent = `Mano ${match.handNo + 1} · ${LEVEL_NAMES[match.level]} · a ${match.target ?? 100}`;
    },
    setActions({ pass = false, draw = false }) {
      el.pass.hidden = !pass;
      el.draw.hidden = !draw;
    },
    setStock(count) {
      el.stock.hidden = count === null;
      if (count !== null) el.stock.textContent = `Pozo: ${count}`;
    },
    notice(text, { hold = 0 } = {}) {
      clearTimeout(noticeTimer);
      el.notice.textContent = text;
      if (hold) noticeTimer = setTimeout(() => { el.notice.textContent = ''; }, hold);
    },
    setTargets(points) {
      for (const side of ['L', 'R']) {
        const button = targetButtons[side];
        const point = points && points[side];
        button.hidden = !point;
        if (point) button.style.transform = `translate(${point.x}px, ${point.y}px) translate(-50%, -50%)`;
      }
    },
    setMuted(muted) {
      el.mute.setAttribute('aria-pressed', String(muted));
      el.mute.classList.toggle('is-off', muted);
    },
    showSummary({ title, detail, match, onNext, onExit }) {
      const people = PEOPLE[match.mode];
      const { pipsBySeat } = match.hand.result;
      $('summary-badge').hidden = !match.zapato;
      $('summary-title').textContent = title;
      $('summary-detail').textContent = detail;
      const rows = match.hand.hands.map((tiles, seat) => {
        const row = document.createElement('li');
        const name = document.createElement('strong');
        name.textContent = people[seat].name;
        const left = document.createElement('span');
        left.className = 'summary-tiles';
        left.append(...tiles.map((t) => tileElement(t, { small: true })));
        const total = document.createElement('em');
        total.textContent = tiles.length ? `${pipsBySeat[seat]} pintas` : 'sin fichas';
        row.append(name, left, total);
        return row;
      });
      $('summary-hands').replaceChildren(...rows);
      const names = TEAM_NAMES[match.mode];
      $('summary-score').textContent = `${names[0]} ${match.scores[0]} · ${names[1]} ${match.scores[1]}`;
      $('summary-next').textContent = match.status === 'done' ? 'Jugar otra' : 'Siguiente mano';
      summaryNext = onNext;
      summaryExit = onExit;
      el.summary.hidden = false;
    },
    hideSummary() { el.summary.hidden = true; },
  };
}
