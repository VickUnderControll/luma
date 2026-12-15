// El oficio de la Herrera: materiales, piezas de los guardianes, moldes, y lo que cuesta forjar, templar y reparar.
export const MATS = {
  olivo: { n: 'Madera de olivo', d: 'La sueltan las cepas y lo que anda por los parques.' }, cuero: { n: 'Tira de cuero', d: 'De los podencos y de los que siegan.' },
  cristal: { n: 'Cristal de farol', d: 'De candiles, polillas y lampareros.' }, escoria: { n: 'Escoria de piedra', d: 'De los empedrados, los toneles y los ahogados.' },
  brasa: { n: 'Brasa viva', d: 'De apagados, chuceros y honderos.' }, acero: { n: 'Acero viejo', d: 'Solo lo llevan los que tienen nombre propio.' },
};
// qué suelta cada sombra
export const SUELTA = { apagado: 'brasa', chucero: 'brasa', hondero: 'brasa', hoz: 'cuero', podenco: 'cuero', espantajo: 'cuero', cepa: 'olivo', candil: 'cristal', polilla: 'cristal', lamparero: 'cristal', empedrado: 'escoria', tonel: 'escoria', ahogado: 'escoria' };
// lo que deja cada guardián en vez del arma hecha: [pieza, materiales, hierro, lumbre]
export const PIEZAS = {
  hocino: ['Hoja mellada de hocino', { cuero: 1 }, 1, 120], tijeras: ['Tijeras sin eje', { cuero: 1 }, 1, 120],
  farola: ['Casquillo de la farola', { brasa: 2 }, 1, 200], vara: ['Nudo de acebuche', { olivo: 2 }, 1, 220], mastil: ['Bola del mástil', { olivo: 1, cristal: 1 }, 1, 260], muela: ['Ojo de la muela', { escoria: 2, olivo: 1 }, 2, 300],
  chuzo: ['Punta del chuzo', { olivo: 1, brasa: 2 }, 2, 260], campana: ['Badajo chico', { cuero: 1, brasa: 2 }, 2, 320], cantaros: ['Asas de los cántaros', { escoria: 1, cuero: 2 }, 1, 300], pala: ['Hoja de la pala', { olivo: 1, escoria: 2 }, 2, 320],
  brocha: ['Cerdas de la brocha', { cuero: 2, olivo: 1 }, 1, 300], reja: ['Barrote al rojo', { brasa: 4 }, 3, 380], guadana: ['Filo de la era', { cuero: 2, olivo: 2 }, 2, 380], larguero: ['Escuadra del larguero', { olivo: 2, cuero: 2 }, 3, 420],
  garfio: ['Uña del garfio', { escoria: 3, cuero: 1 }, 3, 520], maza: ['Aro de la maza', { escoria: 2, olivo: 3 }, 3, 560], husillo: ['Rosca del husillo', { olivo: 3, brasa: 3 }, 4, 620], cohetera: ['Eje de la rueda', { cristal: 3, brasa: 2 }, 2, 480], horca: ['Púa de almez', { olivo: 3, cuero: 1 }, 2, 460],
  pertiga: ['Cabo quemado de pértiga', { olivo: 2, cristal: 3, acero: 1 }, 3, 900], asta: ['Pitón quemado', { cuero: 4, brasa: 3, acero: 1 }, 3, 900], minutera: ['Aguja partida', { cristal: 4, brasa: 4, acero: 3 }, 6, 2500],
  // con molde: no los lleva ningún guardián
  hacha: ['Molde del hacha', { olivo: 2, escoria: 1, acero: 1 }, 3, 420], honda: ['Molde de la honda', { cuero: 4 }, 0, 260], estoque: ['Molde del estoque', { brasa: 3, cristal: 2, acero: 1 }, 4, 620], faca: ['Molde de la faca', { cuero: 3, brasa: 2 }, 3, 480], martillo: ['Molde del martillo', { escoria: 4, brasa: 3, acero: 1 }, 5, 800], cadena: ['Molde de la cadena', { escoria: 3, cuero: 2, acero: 2 }, 6, 1100],
};
// cómo dar con los moldes
export const PISTA = {
  hacha: 'Lo lleva encima la Cepa del Camino, que anda suelta por el parque de la Circunvalación.', honda: 'El del Trompo tiene uno y no sabe para qué sirve. Gánale.', estoque: 'Está en el fondo de una calle inundada. La Aparejadora sabe cuál.', faca: 'La Barquillera lo vende cuando te coge confianza.', martillo: 'Es de la Herrera. Primero tendrás que ayudarla con el agua del temple.', cadena: 'Lo guarda la Aparejadora hasta que vuelva a haber feria.',
  hocino: 'El Alguacil paga con él su primer encargo.', tijeras: 'De la Costurera, si le encuentras los ovillos.',
};
export const TOPE = 8, HIERRO = [0, 1, 1, 2, 3, 4, 5, 6, 8]; // hierro para pasar al temple n
export const TEMPLE = [{}, {}, {}, { cuero: 1 }, { olivo: 1, brasa: 1 }, { cristal: 1, brasa: 2 }, { escoria: 3, cuero: 2 }, { acero: 1, olivo: 3 }, { acero: 2, brasa: 4, cristal: 3 }];
export const MELLA = 35; // por debajo, el filo está mellado
