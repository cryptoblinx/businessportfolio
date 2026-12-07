// La gente de la mesa y lo que dice. Los cantos van con las palabras del libro.

export const PEOPLE = [
  { name: 'Tú', color: '#f3b23a', pitch: 1 },
  { name: 'La Catira', color: '#e4573d', pitch: 1.5 },
  { name: 'El Compa', color: '#f3c83a', pitch: 0.8 },
  { name: 'Don Cheo', color: '#3fae7a', pitch: 0.6 },
];

// En red: los nombres de quienes están sentados, ya girados (la silla 0 eres tú).
export function setNames(names) {
  names.forEach((name, seat) => { if (PEOPLE[seat] && name) PEOPLE[seat].name = name; });
}

export const TEAM_NAMES = ['Nosotros', 'Ellos'];

export const CALL_TEXT = {
  envido: 'Envido',
  envidoN: (n) => `Envido ${n} piedras`,
  falta: 'Envido la falta',
  igualar: 'Envido hasta igualar',
  pintan: 'Envido las que pintan',
  envidoSinLey: 'Sin ley envido',
  envidoALey: 'A ley juego y envido',
  flor: 'Flor',
  aLey: 'A ley',
  florEnvido: 'Con flor envido',
  florEnvida: 'Mi flor envida',
  florChica: 'Mi flor es chica',
  privo: 'Privo y truco',
  noPrivo: 'No privo',
  pidoFlor: 'Pido flor',
  truco: 'Truco',
  retruco: 'Retruco',
  vale9: 'Vale nueve',
  valejuego: 'Vale juego',
};

export const ANSWER_TEXT = {
  quiero: 'Quiero',
  noquiero: 'No quiero',
  quieroEnvido: 'Quiero y envido',
  quieroN: (n) => `Quiero y ${n} ${n === 1 ? 'piedra' : 'piedras'} más`,
  quieroFalta: 'Quiero y la falta',
  raise: (call) => `Quiero y ${CALL_TEXT[call].toLowerCase()}`,
};

export const LINES = {
  winHand: ['¡Así es que es!', 'Anota esas piedras.', 'Eso es escuela.'],
  loseHand: ["Na' guará...", 'Pura suerte.', 'Baraja bien, pues.'],
  winChico: ['¡Chico nuestro!', 'Paga el café.'],
  loseChico: ['Dame la revancha.', 'El bonito lo gano yo.'],
  idle: ["¿Pa' hoy?", 'Se enfría el café.', 'Juega, vale.'],
  mazo: ['Me voy al mazo.', 'Al mazo, no llevo nada.'],
  claim: ['¡Enséñame esa flor!', 'A ver esas cartas.', 'Esa flor la quiero ver.'],
};

export const pick = (list, rng = Math.random) => list[Math.floor(rng() * list.length)];
