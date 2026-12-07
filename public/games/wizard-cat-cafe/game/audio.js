// All the sound in the game. Recorded clips for the cats and the mug, small synthesised
// blips for the interface, and a lo-fi loop that is played by the browser, not downloaded.
// Nothing starts until `start()` is called from a click, because browsers require that.

const SAMPLE_PATH = './assets/sounds/';
const SAMPLES = {
  clink: 'clink.mp3',
  yowl: 'yowl.mp3',
  sparkle: 'sparkle.mp3',
};
const SAMPLE_VOLUME = { clink: 0.7, yowl: 0.5, sparkle: 0.45 };

const MASTER_VOLUME = 0.9;
const MUSIC_VOLUME = 0.13;
const EFFECT_VOLUME = 0.8;
const HEARING_DISTANCE = 11;
const STEP_SECONDS = 0.29;

// Synthesised interface sounds: [wave, start Hz, end Hz, seconds, volume, delay].
const TONES = {
  blip: [['sine', 620, 860, 0.07, 0.35, 0]],
  pop: [['triangle', 380, 760, 0.1, 0.5, 0]],
  ding: [['sine', 1320, 1320, 0.5, 0.35, 0], ['sine', 1760, 1760, 0.6, 0.25, 0.09]],
  buzz: [['sawtooth', 170, 110, 0.26, 0.3, 0]],
  swish: [['triangle', 500, 1500, 0.2, 0.3, 0], ['sine', 1500, 2400, 0.25, 0.2, 0.12]],
  jump: [['sine', 300, 640, 0.16, 0.3, 0]],
};

// Talking: every cat babbles in its own pitch, one short note per letter.
const VOICE_LOWEST_HZ = 300;
const VOICE_RANGE_HZ = 260;
const VOICE_SCALE = [0, 2, 4, 7, 9, 12];
const VOICE_SECONDS = 0.07;
const VOICE_VOLUME = 0.2;
const SPEAKABLE = /[a-z0-9]/i;

function hash(text) {
  let total = 0;
  for (const letter of text) total = (total * 31 + letter.codePointAt(0)) % 9973;
  return total;
}

const BEATS_PER_BAR = 4;
const BEAT_SECONDS = 60 / 74;
const SWING = 0.14;
const LOOKAHEAD_SECONDS = 0.3;
const SCHEDULER_MS = 90;
// Fmaj7, Em7, Dm7, Cmaj7: the walk-down every lo-fi tape uses. Notes in Hz.
const CHORDS = [
  { bass: 87.31, notes: [174.61, 220.0, 261.63, 329.63] },
  { bass: 82.41, notes: [164.81, 196.0, 246.94, 293.66] },
  { bass: 73.42, notes: [146.83, 174.61, 220.0, 261.63] },
  { bass: 65.41, notes: [130.81, 164.81, 196.0, 246.94] },
];
// A sparse tune over the chords: [beat inside the bar, Hz], one list per bar.
const MELODY = [
  [[0.5, 523.25], [2, 440.0], [3.5, 392.0]],
  [[1, 493.88], [2.5, 392.0]],
  [[0.5, 440.0], [1.5, 349.23], [3, 293.66]],
  [[1, 392.0], [3, 329.63], [3.5, 392.0]],
];

function noiseBuffer(context, seconds, shape) {
  const buffer = context.createBuffer(1, Math.ceil(context.sampleRate * seconds), context.sampleRate);
  const data = buffer.getChannelData(0);
  for (let index = 0; index < data.length; index += 1) data[index] = shape(index);
  return buffer;
}

export function createAudio() {
  let context = null;
  let master = null;
  let music = null;
  let effects = null;
  let noise = null;
  let muted = false;
  let walking = false;
  let nextStep = 0;
  let nextBar = 0;
  let barIndex = 0;
  const buffers = new Map();

  function envelope(target, start, peak, seconds, attack = 0.008) {
    const gain = context.createGain();
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(peak, start + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
    gain.connect(target);
    return gain;
  }

  function tone(target, [wave, from, to, seconds, volume, delay], start = context.currentTime) {
    const begin = start + delay;
    const oscillator = context.createOscillator();
    oscillator.type = wave;
    oscillator.frequency.setValueAtTime(from, begin);
    oscillator.frequency.exponentialRampToValueAtTime(to, begin + seconds);
    oscillator.connect(envelope(target, begin, volume, seconds));
    oscillator.start(begin);
    oscillator.stop(begin + seconds + 0.05);
  }

  function burst(target, start, seconds, volume, filterType, frequency) {
    const source = context.createBufferSource();
    source.buffer = noise;
    const filter = context.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.value = frequency;
    source.connect(filter).connect(envelope(target, start, volume, seconds, 0.003));
    source.start(start, Math.random() * 0.5, seconds + 0.05);
  }

  function chord(start, { bass, notes }) {
    const seconds = BEAT_SECONDS * BEATS_PER_BAR;
    const filter = context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 900;
    filter.connect(music);
    for (const [index, frequency] of notes.entries()) {
      const oscillator = context.createOscillator();
      oscillator.type = 'triangle';
      oscillator.frequency.value = frequency;
      // A little drift per note is what makes it sound like a worn tape.
      oscillator.detune.value = (index - 1.5) * 5;
      oscillator.connect(envelope(filter, start + index * 0.03, 0.13, seconds * 0.98, 0.12));
      oscillator.start(start);
      oscillator.stop(start + seconds + 0.1);
    }
    for (const beat of [0, 2.5]) tone(music, ['sine', bass, bass, BEAT_SECONDS * 1.4, 0.4, beat * BEAT_SECONDS], start);
  }

  function drums(start) {
    for (let half = 0; half < BEATS_PER_BAR * 2; half += 1) {
      const swung = half % 2 === 1 ? SWING * BEAT_SECONDS : 0;
      const when = start + (half / 2) * BEAT_SECONDS + swung;
      burst(music, when, 0.04, half % 2 === 0 ? 0.1 : 0.06, 'highpass', 6500);
      if (half === 0 || half === 5) tone(music, ['sine', 120, 45, 0.2, 0.75, 0], when);
      if (half === 2 || half === 6) burst(music, when, 0.14, 0.3, 'bandpass', 1700);
    }
  }

  function scheduleBar(start) {
    const slot = barIndex % CHORDS.length;
    chord(start, CHORDS[slot]);
    drums(start);
    // The tune sits out every other pass so the loop does not nag.
    if (Math.floor(barIndex / CHORDS.length) % 2 === 0) {
      for (const [beat, frequency] of MELODY[slot]) {
        tone(music, ['sine', frequency, frequency, BEAT_SECONDS * 1.1, 0.16, beat * BEAT_SECONDS], start);
      }
    }
    barIndex += 1;
  }

  function schedule() {
    if (!context || context.state !== 'running') return;
    const now = context.currentTime;
    while (nextBar < now + LOOKAHEAD_SECONDS) {
      scheduleBar(Math.max(nextBar, now + 0.02));
      nextBar = Math.max(nextBar, now) + BEAT_SECONDS * BEATS_PER_BAR;
    }
    if (walking && now >= nextStep) {
      burst(effects, now, 0.05, 0.16, 'lowpass', 520);
      nextStep = now + STEP_SECONDS;
    }
  }

  async function loadSample(name, file) {
    try {
      const response = await fetch(SAMPLE_PATH + file);
      if (!response.ok) throw new Error(`${response.status} for ${file}`);
      buffers.set(name, await context.decodeAudioData(await response.arrayBuffer()));
    } catch (error) {
      // The game plays fine without a clip; say which one is missing and carry on.
      console.warn(`Sound "${name}" did not load:`, error);
    }
  }

  function playSample(name, volume) {
    const buffer = buffers.get(name);
    if (!buffer) return;
    const source = context.createBufferSource();
    source.buffer = buffer;
    const gain = context.createGain();
    gain.gain.value = SAMPLE_VOLUME[name] * volume;
    source.connect(gain).connect(effects);
    source.start();
  }

  return {
    // Call from a click or a tap. Safe to call more than once.
    start() {
      if (context) {
        context.resume();
        return;
      }
      const AudioContext = window.AudioContext ?? window.webkitAudioContext;
      if (!AudioContext) return;
      context = new AudioContext();
      master = context.createGain();
      master.gain.value = muted ? 0 : MASTER_VOLUME;
      master.connect(context.destination);
      music = context.createGain();
      music.gain.value = MUSIC_VOLUME;
      music.connect(master);
      effects = context.createGain();
      effects.gain.value = EFFECT_VOLUME;
      effects.connect(master);
      noise = noiseBuffer(context, 1, () => Math.random() * 2 - 1);
      for (const [name, file] of Object.entries(SAMPLES)) loadSample(name, file);
      nextBar = context.currentTime + 0.3;
      setInterval(schedule, SCHEDULER_MS);
    },

    // `volume` is 0 to 1. Unknown names are ignored so a typo can never stop the game.
    play(name, volume = 1) {
      if (!context || muted || volume <= 0) return;
      if (SAMPLES[name]) playSample(name, volume);
      else for (const part of TONES[name] ?? []) tone(effects, [...part.slice(0, 4), part[4] * volume, part[5]]);
    },

    // One syllable of cat talk. The speaker's name picks the voice, the letter picks the note.
    babble(letter, speaker) {
      if (!context || muted || !SPEAKABLE.test(letter)) return;
      const base = VOICE_LOWEST_HZ + (hash(speaker) % VOICE_RANGE_HZ);
      const step = VOICE_SCALE[letter.toLowerCase().codePointAt(0) % VOICE_SCALE.length];
      const pitch = base * 2 ** (step / 12);
      tone(effects, ['triangle', pitch * 1.06, pitch * 0.94, VOICE_SECONDS, VOICE_VOLUME, 0]);
      tone(effects, ['sine', pitch * 2, pitch * 1.9, VOICE_SECONDS * 0.7, VOICE_VOLUME * 0.35, 0]);
    },

    // The same sound, quieter the further it happens from the listener.
    playAt(name, source, listener) {
      const distance = Math.hypot(source.x - listener.x, source.z - listener.z);
      this.play(name, Math.max(0, 1 - distance / HEARING_DISTANCE));
    },

    setWalking(value) { walking = value; },

    toggleMute() {
      muted = !muted;
      if (master) master.gain.setTargetAtTime(muted ? 0 : MASTER_VOLUME, context.currentTime, 0.03);
      return muted;
    },

    isMuted: () => muted,
  };
}
