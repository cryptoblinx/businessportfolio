// La gente de la mesa según cuántos juegan. Los asientos van hacia la derecha.

const YOU = { name: 'Tú', color: '#f3b23a', pitch: 1 };
const CATIRA = { name: 'La Catira', color: '#e4573d', pitch: 1.5 };
const COMPA = { name: 'El Compa', color: '#f3c83a', pitch: 0.8 };
const CHEO = { name: 'Don Cheo', color: '#3fae7a', pitch: 0.6 };

export const PEOPLE = {
  2: [YOU, CHEO],
  3: [YOU, CATIRA, CHEO],
  4: [YOU, CATIRA, COMPA, CHEO],
};

export const LEVEL_NAMES = { facil: 'Fácil', medio: 'Medio', master: 'Máster' };

export const LINES = {
  caida: ['¡Caída!', '¡Te caíste!', '¡Esa era mía!'],
  limpia: ['¡Mesa limpia!', '¡Limpiecita!'],
  winHand: ['Cuenta ahí.', '¡Así es que es!', 'Eso es escuela.'],
  loseHand: ["Na' guará...", 'Pura suerte.', 'Baraja bien, pues.'],
  winMatch: ['¡Paga el café!', '¿Otra? Para que aprendas.'],
  loseMatch: ['Dame la revancha.', 'Hoy no desayuné, por eso.'],
};

export const pick = (list, rng = Math.random) => list[Math.floor(rng() * list.length)];
