// Sonido hecho en el navegador con tonos puros. Sin archivos y sin ruido de fondo.

const MUTE_KEY = 'domino.muted';

function readMuted() {
  try { return localStorage.getItem(MUTE_KEY) === '1'; } catch { return false; }
}

export function createAudio() {
  let ctx = null;
  let master = null;
  let muted = readMuted();

  function ensure() {
    if (ctx) return ctx;
    const Ctor = window.AudioContext || window.webkitAudioContext;
    if (!Ctor) return null;
    ctx = new Ctor();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.5;
    master.connect(ctx.destination);
    return ctx;
  }

  function unlock() {
    const audio = ensure();
    if (audio && audio.state === 'suspended') audio.resume().catch(() => {});
  }

  // Un tono corto con ataque y caída suaves, para que no chasquee.
  function tone({ freq, to = freq, start = 0, length = 0.12, level = 0.3, type = 'sine' }) {
    const audio = ensure();
    if (!audio || muted) return;
    const at = audio.currentTime + start;
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, at);
    if (to !== freq) osc.frequency.exponentialRampToValueAtTime(to, at + length);
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(level, at + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
    osc.connect(gain).connect(master);
    osc.start(at);
    osc.stop(at + length + 0.02);
  }

  // Golpe de ficha contra la mesa: un toque agudo y seco más un fondo grave.
  function clack(start = 0, level = 1) {
    tone({ freq: 1500, to: 700, start, length: 0.045, level: 0.28 * level, type: 'triangle' });
    tone({ freq: 2600, to: 1800, start, length: 0.02, level: 0.12 * level });
    tone({ freq: 170, to: 90, start, length: 0.09, level: 0.35 * level });
  }

  return {
    unlock,
    clack: () => clack(),
    shuffle() { for (let i = 0; i < 9; i++) clack(i * 0.055 + Math.random() * 0.02, 0.35 + Math.random() * 0.3); },
    draw() { tone({ freq: 420, to: 620, length: 0.09, level: 0.18, type: 'triangle' }); },
    pass() {
      tone({ freq: 330, to: 250, length: 0.14, level: 0.2, type: 'triangle' });
      tone({ freq: 250, to: 190, start: 0.13, length: 0.18, level: 0.2, type: 'triangle' });
    },
    nope() { tone({ freq: 180, to: 140, length: 0.12, level: 0.2, type: 'triangle' }); },
    select() { tone({ freq: 660, length: 0.05, level: 0.12 }); },
    winHand() { [523, 659, 784].forEach((f, i) => tone({ freq: f, start: i * 0.09, length: 0.18, level: 0.22, type: 'triangle' })); },
    loseHand() { [392, 330, 262].forEach((f, i) => tone({ freq: f, start: i * 0.11, length: 0.2, level: 0.2, type: 'triangle' })); },
    winMatch() { [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone({ freq: f, start: i * 0.12, length: 0.24, level: 0.24, type: 'triangle' })); },
    loseMatch() { [392, 349, 311, 262, 196].forEach((f, i) => tone({ freq: f, start: i * 0.16, length: 0.3, level: 0.2, type: 'triangle' })); },
    // Balbuceo: un tonito por letra, con el tono propio de cada personaje.
    babble(text, pitch = 1) {
      const letters = text.replace(/[^a-záéíóúñ]/gi, '').slice(0, 14);
      [...letters].forEach((letter, i) => {
        const step = letter.toLowerCase().charCodeAt(0) % 7;
        tone({ freq: (300 + step * 28) * pitch, start: i * 0.055, length: 0.05, level: 0.1, type: 'triangle' });
      });
    },
    isMuted: () => muted,
    setMuted(value) {
      muted = value;
      try { localStorage.setItem(MUTE_KEY, value ? '1' : '0'); } catch { /* sin almacenamiento, sigue sin guardar */ }
      if (master) master.gain.value = value ? 0 : 0.5;
    },
  };
}
