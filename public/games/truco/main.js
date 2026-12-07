import { createScene } from './game/scene.js';
import { createAvatars } from './game/avatars.js';
import { createAudio } from './game/audio.js';
import { createUi } from './game/ui.js';
import { createGame, loadSaved } from './game/controller.js';

const stage = document.getElementById('stage');
const audio = createAudio();
const scene = createScene(document.getElementById('table'), { onLand: () => audio.clack() });
const avatars = createAvatars(document.getElementById('avatars'));

let game = null;
const ui = createUi({
  onPlay: (options) => game.start(options),
  onSign: (sign) => game.sign(sign),
  onResume: () => { const saved = loadSaved(); if (saved) game.resume(saved); },
  onCard: (id) => game.card(id),
  onMove: (move) => game.move(move),
  onMute: () => { audio.setMuted(!audio.isMuted()); ui.setMuted(audio.isMuted()); },
});
// "?mesa=CODIGO": se juega con amigos; el servidor lleva el chico.
const mesaCode = new URLSearchParams(location.search).get('mesa');
if (mesaCode) {
  const { openMesa } = await import('/red.js');
  const net = { send: () => {} };
  game = createGame({ scene, avatars, audio, ui, net });
  ui.hideStart();
  net.send = openMesa(mesaCode, { game: 'truco', onState: (state) => game.adopt(state), onReject: () => game.rejected() }).send;
} else {
  game = createGame({ scene, avatars, audio, ui });
  ui.showStart({ hasSaved: Boolean(loadSaved()) });
}

ui.setMuted(audio.isMuted());

window.addEventListener('pointerdown', () => audio.unlock(), { passive: true });
new ResizeObserver(() => scene.resize()).observe(stage);

function loop(now) {
  scene.frame(now);
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);

if (new URLSearchParams(location.search).has('debug')) window.__truco = { game, scene };
