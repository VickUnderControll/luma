// Dónde se pelea: calle o plaza, un dato del sitio y desde dónde se toma su foto [x, z, mira x, mira z, altura mirada, altura ojo].
export const PLACES = {
  farolero: { sub: 'La primera plaza', fact: 'Cuatro hileras de naranjos, bancos de hierro y casas encaladas alrededor.', cam: [-13, 17.5, 3, -6, 2.4, 2.1] },
  vareador: { sub: 'Parque Municipal', fact: 'El parque abrió en 1987 y reúne más de cien variedades de plantas.', cam: [55.5, 487, 44.2, 498.4, 1.9, 1.9] },
  feriante: { sub: 'Recinto Ferial', fact: 'El albero donde se levanta la feria, con la portada al fondo.', cam: [-207.5, 334, -227, 315, 4.6, 1.8] },
  almazarero: { sub: 'Calle Alfonso X El Sabio', fact: 'De 1705. Era el contrapeso de la viga de un molino de aceite.', cam: [327.2, 569.5, 324.4, 546, 4.9, 1.8] },
  sereno: { sub: 'Plaza de Belén', fact: 'Cuatro palmeras delante de la ermita, cuyo camarín ocupa una antigua qubba.', cam: [449.6, 606.8, 470, 625, 4.4, 1.9] },
  campanero: { sub: 'Plaza Aviador Francisco Medina', fact: 'La parroquia y el Ayuntamiento, uno enfrente del otro.', cam: [366.2, 791, 349, 815.5, 10.2, 1.9] },
  aguador: { sub: 'Calle Aguas, Barrio Nuevo', fact: 'Se construyó entre 1958 y 1960. Mide catorce metros de alto.', cam: [-98.6, 661.2, -114, 655.2, 6.6, 1.8] },
  barrero: { sub: 'El corro de albero', fact: 'Un corro cerrado por setos, detrás de la valla verde de la entrada.', cam: [-443.5, 170, -424, 179, 2.0, 2.2] },
  calero: { sub: 'Plaza Mayor', fact: 'Mármol de Antonio Castillo Lastrucci, de 1943.', cam: [483.5, 819, 488.6, 803, 3.3, 1.8] },
  rejero: { sub: 'Plaza de España', fact: 'La cruz se trajo aquí en 1927 desde la salida del pueblo.', cam: [887.8, 853.2, 897.6, 833.4, 3.2, 1.8] },
  segador: { sub: 'Setos recortados y kiosco', fact: 'Una explanada abierta con setos redondos, kiosco azul y mástil.', cam: [-43.4, 1031.5, -63, 1023.5, 3.0, 1.9] },
  portero: { sub: 'La portería de poniente', fact: 'El campo de fútbol del pueblo, con sus gradas blancas.', cam: [629.5, 1952.5, 619, 1934, 2.4, 1.7] },
  cohetero: { sub: 'Junto a la Calle Feria', fact: 'Una explanada larga entre casas bajas, con bancos y arbolado.', cam: [1188, 744, 1204, 731, 2.4, 1.8] },
  espantajo: { sub: 'Avenida Al Ándalus', fact: 'Césped y acera ancha a los dos lados de la avenida, entre casas de dos plantas.', cam: [651, 1126, 668, 1112, 2.4, 1.8] },
  aprendiz: { sub: 'Barriada Blanca Paloma', fact: 'Una plaza tranquila, cerrada por casas de dos plantas.', cam: [-181, 887, -166, 875, 2.4, 1.8] },
  toro: { sub: 'El albero del Merendero', fact: 'Un claro de albero en las afueras, camino del campo.', cam: [-588, 1303, -570, 1289, 2.4, 1.8] },
  pocero: { sub: 'Bajo tierra', fact: 'Doce pilares y agua hasta la rodilla. No sale en ningún plano del pueblo.', cam: [0, 0, 1, 1, 1, 1] },
  tonelero: { sub: 'Bajo tierra', fact: 'Tinajas más altas que una persona y una cuesta por la que no conviene bajar distraído.', cam: [0, 0, 1, 1, 1, 1] },
  husillo: { sub: 'Bajo tierra', fact: 'Prensas, ruedas y capachos. Lleva siglos sin aceituna y sigue apretando.', cam: [0, 0, 1, 1, 1, 1] },
  muerta: { sub: 'Las siete menos uno', fact: 'Lo que hay detrás de los números.', cam: [0, 0, 1, 1, 1, 1] },
};
export const place = (id) => PLACES[id], photo = (id) => `town/sitio/${id}.webp`, aerial = (id) => `town/aire/${id}.webp`, AERIAL_M = 110;
