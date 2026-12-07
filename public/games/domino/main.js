import { createScene } from './game/scene.js';
import { createHandBar } from './game/handbar.js';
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
  onResume: () => { const saved = loadSaved(); if (saved) game.resume(saved); },
  onPass: () => game.pass(),
  onDraw: () => game.draw(),
  onTarget: (side) => game.target(side),
  onMute: () => { audio.setMuted(!audio.isMuted()); ui.setMuted(audio.isMuted()); },
});
const handBar = createHandBar(document.getElementById('hand'), {
  onPick: (id) => game.pickTile(id),
  onDrop: (id, x, y) => game.dropTile(id, x, y, stage.getBoundingClientRect()),
});
game = createGame({ scene, handBar, avatars, audio, ui });

ui.setMuted(audio.isMuted());
ui.showStart({ hasSaved: Boolean(loadSaved()) });

window.addEventListener('pointerdown', () => audio.unlock(), { passive: true });
new ResizeObserver(() => scene.resize()).observe(stage);

function loop(now) {
  scene.frame(now);
  ui.setTargets(game.targetPoints());
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);

if (new URLSearchParams(location.search).has('debug')) window.__domino = { game, scene };
