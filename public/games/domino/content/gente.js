// La gente de la mesa: apodos, colores y lo que sueltan según lo que pasa.

export const PEOPLE = {
  4: [
    { name: 'Tú', color: '#f3b23a', pitch: 1 },
    { name: 'La Catira', color: '#e4573d', pitch: 1.5 },
    { name: 'El Compa', color: '#f3c83a', pitch: 0.8 },
    { name: 'Don Cheo', color: '#3fae7a', pitch: 0.6 },
  ],
  2: [
    { name: 'Tú', color: '#f3b23a', pitch: 1 },
    { name: 'Don Cheo', color: '#3fae7a', pitch: 0.6 },
  ],
};

export const TEAM_NAMES = { 4: ['Nosotros', 'Ellos'], 2: ['Tú', 'Don Cheo'] };

export const LINES = {
  cochina: ['¡Sale la cochina!', 'Con la cochina, pues.'],
  pass: ['¡Paso!', 'Paso, chamo.', '¡Agua!', 'No llevo. Sigue.'],
  draw: ['A robar...', 'Otra más.', 'Este pozo no me quiere.'],
  oneLeft: ['Me queda una.', 'Una y me voy.', 'Ojo, que me voy.'],
  tranca: ['¡Tranca!', '¡Trancao!', 'Se trancó esto.'],
  domino: ['¡Dominó!', '¡Me fui!', '¡Se acabó lo que se daba!'],
  winHand: ['¡Así es que es!', 'Anota ahí.', '¡Qué molleja!', 'Eso es escuela.'],
  loseHand: ["Na' guará...", 'Eso fue suerte.', 'Barajea bien, pues.', 'Esa mano no cuenta.'],
  idle: ["¿Pa' hoy?", 'Se enfría el café.', 'Juega, vale.', 'Mi abuela piensa más rápido.'],
  zapato: ['¡Zapato! Ni un puntico.', '¡Descalzo te vas!', 'Cero. Redondito.'],
  winMatch: ['¡Paga el café!', '¿Otra? Para que aprendas.'],
  loseMatch: ['Dame la revancha.', 'Hoy no desayuné, por eso.'],
};

export const LEVEL_NAMES = { facil: 'Fácil', medio: 'Medio', master: 'Máster' };

export const pick = (list, rng = Math.random) => list[Math.floor(rng() * list.length)];
