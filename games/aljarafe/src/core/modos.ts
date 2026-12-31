// Las modalidades de la comarca: qué son, cuándo se practican, cómo se puntúan y qué pagan. Sin gráficos, para poder probarlas.
export type ModoId = 'red' | 'palomos' | 'reclamo' | 'huron' | 'galgos' | 'zorzales' | 'cabresto' | 'monteria' | 'aguardo';
export interface Modo {
  id: ModoId; n: string; icon: string; /** primera era en la que es cosa del pueblo; antes se practica a medias con aparejo prestado */ de: number; /** estaciones en que está en su tiempo */ temp: number[]; /** hora a la que empieza y ventana en la que no hace falta esperar */ hora: number; vent: [number, number]; /** minutos de reloj que dura */ dura: number; /** minutos de caza que paga una jornada decente */ min: number; /** puntos de bronce, plata, oro y diamante */ cortes: [number, number, number, number];
  txt: string; como: [string, string][]; /** armas propias que sirven; vacío si no se usa ninguna */ armas: string[]; presta: string; grupo: 'menor' | 'pluma' | 'mayor' | 'agua'; hoy?: string; pieza: [string, string];
}
const ESC = ['chispa', 'piston', 'paralela', 'superpuesta'];
export const MODOS: Modo[] = [
  { id: 'red', n: 'Red de pájaros', icon: 'jilguero', de: 0, temp: [2], hora: 8.2, vent: [7, 11.5], dura: 5, min: 11, cortes: [18, 40, 68, 100], grupo: 'pluma', pieza: ['pájaro', 'pájaros'], armas: [], presta: '',
    txt: 'Dos paños de red tendidos en el suelo, un arbolillo, pájaros de reclamo en sus jaulas y cardos de cebo. El pajarero espera escondido con el tiro en la mano y cierra la red de un tirón cuando el bando está comiendo.', hoy: 'Hoy la red es para anillar: cada pájaro se mide, se anilla y se suelta.',
    como: [['Q', 'Haz cantar al reclamo cuando un bando pase cerca'], ['Clic derecho', 'Tira del cimbel, a compás, para que lo vean aletear'], ['Clic izquierdo', 'Da el tirón cuando estén dentro de la red'], ['E', 'Recoge y vuelve a armar']] },
  { id: 'palomos', n: 'Palomos de muestra', icon: 'paloma', de: 0, temp: [2, 3], hora: 7.6, vent: [6.8, 11.5], dura: 5.5, min: 12, cortes: [30, 70, 120, 180], grupo: 'pluma', pieza: ['torcaz', 'torcaces'], armas: [...ESC, 'arco', 'compuesto', 'arcus', 'ballesta', 'honda'], presta: 'paralela',
    txt: 'Tres palomos en sus cimbeleras delante del puesto, atados a una cuerda. Cuando asoma un bando, se tira de la cuerda para que aleteen como si se posaran, y las torcaces entran a la encina.',
    como: [['Q', 'Tira de la cuerda, con cadencia, mientras el bando esté lejos'], ['Quieto', 'Déjalos cuando ya vengan: de cerca ven la cuerda'], ['Clic', 'Tira al llegar a la encina, al vuelo o paradas']] },
  { id: 'reclamo', n: 'Perdiz con reclamo', icon: 'perdiz', de: 2, temp: [3, 0], hora: 8, vent: [7, 17.5], dura: 6, min: 13, cortes: [20, 45, 75, 110], grupo: 'pluma', pieza: ['perdiz', 'perdices'], armas: [...ESC, 'arco', 'honda', 'compuesto', 'arcus', 'ballesta'], presta: 'paralela',
    txt: 'Un macho enjaulado sobre el tanto, tapado con monte, y tú a veinte pasos en el aguardo. Canta, el campo contesta y el par viene a echarlo. Solo se tira cuando el pájaro recibe: si te adelantas, se calla.',
    como: [['Escucha', 'El canto dice en qué punto está el pájaro'], ['Q', 'Chuchéale para animarlo cuando se calle'], ['Clic', 'Tira solo cuando reciba, con la campera en la plaza']] },
  { id: 'huron', n: 'Conejos con hurón', icon: 'huron', de: 2, temp: [1, 2], hora: 9.5, vent: [7.5, 18], dura: 4.5, min: 11, cortes: [24, 48, 72, 96], grupo: 'menor', pieza: ['conejo', 'conejos'], armas: [], presta: '',
    txt: 'Se tapan las bocas del vivar con capillos y se suelta el hurón. Los conejos salen a escape y se enredan en la redecilla, pero el nudo aguanta poco: hay que llegar antes de que se suelten.',
    como: [['E', 'Pon los cinco capillos en las bocas más pisadas'], ['E', 'Suelta el hurón por una boca libre'], ['Corre', 'Oye retumbar la tierra y llega antes de que el conejo se suelte']] },
  { id: 'galgos', n: 'Liebres con galgos', icon: 'galgo', de: 2, temp: [2, 3], hora: 9, vent: [7.5, 17], dura: 6, min: 12, cortes: [22, 45, 72, 100], grupo: 'menor', pieza: ['liebre', 'liebres'], armas: [], presta: '',
    txt: 'Campo abierto, una collera de galgos en la traílla y ninguna arma. Se anda la mano hasta que salta la liebre, se le da ley y se sueltan los perros a la vez. Cuentan los quiebros más que la captura.',
    como: [['Anda', 'Sigue la franja verde de la brújula, que es hacia donde ventean los galgos, hasta que salte la liebre'], ['Clic izquierdo', 'Suelta a los galgos cuando te lo pida: con la liebre a entre 24 y 52 metros'], ['Q', 'Jalea a los galgos cuando aflojen']] },
  { id: 'zorzales', n: 'Zorzales al paso', icon: 'zorzal', de: 5, temp: [3], hora: 8, vent: [7, 11], dura: 4, min: 11, cortes: [22, 48, 80, 120], grupo: 'pluma', pieza: ['zorzal', 'zorzales'], armas: ESC, presta: 'paralela',
    txt: 'Postura fija en el olivar, al entrar y al salir del dormidero. Pasan altos, sueltos y muy ligeros, y el que no adelanta no toca pluma. Veinticinco cartuchos.',
    como: [['Clic derecho', 'Encara y corre la mano por delante del pájaro'], ['Q', 'El chifle dobla a alguno hacia ti']] },
  { id: 'cabresto', n: 'Patos con cabresto', icon: 'jaca', de: 2, temp: [3], hora: 7.8, vent: [6.8, 17.5], dura: 5.5, min: 14, cortes: [22, 45, 75, 115], grupo: 'agua', pieza: ['pato', 'patos'], armas: [...ESC, 'arco', 'compuesto', 'arcus', 'ballesta'], presta: 'paralela',
    txt: 'La vieja maña de la marisma: una jaca mansa enseñada a pastar hacia el agua y el cazador pegado a su costado. Los patos no temen a una bestia que come. Se entra de lado, sin prisa, haciendo eses.',
    como: [['Anda', 'Acércate cruzado, nunca derecho a los patos'], ['Párate', 'La jaca pasta y el recelo baja'], ['Clic', 'Asómate y tira a menos de treinta metros']] },
  { id: 'monteria', n: 'Montería', icon: 'macareno', de: 4, temp: [2, 3], hora: 11, vent: [9, 15.5], dura: 5.5, min: 18, cortes: [35, 85, 150, 240], grupo: 'mayor', pieza: ['res', 'reses'], armas: ['azcona', 'ballesta', 'chispa', 'piston', 'paralela', 'superpuesta', 'rifle'], presta: 'rifle',
    txt: 'Suena la caracola y las rehalas entran en la mancha. Tú guardas una postura con vecinos a los dos lados: la caza rompe donde quiere, y solo se tira dentro de tu tiradero.',
    como: [['Oye', 'Las ladras dicen por dónde viene la res'], ['Clic', 'Tira dentro de tu sector, nunca hacia los vecinos'], ['Mira', 'Las hembras con cría no cuentan: restan']] },
  { id: 'aguardo', n: 'Aguardo de jabalí', icon: 'jabali', de: 0, temp: [1, 2], hora: 22, vent: [21.5, 24], dura: 6, min: 18, cortes: [25, 50, 80, 120], grupo: 'mayor', pieza: ['jabalí', 'jabalíes'], armas: ['azagaya', 'arco', 'jabalina', 'compuesto', 'venablo', 'arcus', 'azcona', 'ballesta', 'chispa', 'piston', 'paralela', 'superpuesta', 'rifle'], presta: 'rifle',
    txt: 'Noche de luna junto a la baña, con el aire en la cara y sin mover un dedo. Primero entran las guarras con los rayones, luego los jóvenes. El macareno llega el último, si no ha oído nada.',
    como: [['Quieto', 'Cualquier ruido espanta la noche'], ['B', 'Hazte sombra con la mano para distinguirlos'], ['Clic', 'Deja pasar a la guarra con crías y espera al grande']] },
];
export const MB2 = Object.fromEntries(MODOS.map(m => [m.id, m])) as Record<ModoId, Modo>;
export interface MarcaModo { n: number; best: number; med: number; /** último día cobrado entero */ dia: number; tot: number; /** confianza del pájaro de reclamo */ temple?: number }
export interface Jornada { id: ModoId; puntos: number; /** piezas por especie, para la cuenta del cuaderno */ piezas: Record<string, number>; total: number; /** apuntes de la jornada: concepto y puntos */ notas: { n: string; p: number; k: number }[]; prestada: boolean }
export interface PagaJornada { v: number; piel: number; saber: number; duros: number; med: number; record: boolean; partes: { n: string; x: number }[]; min: number; sig: number }
export const medModo = (m: Modo, p: number) => m.cortes.filter(c => p >= c).length;
/** tiempo de la modalidad: 'su tiempo' o fuera de él */
export const enSuTiempo = (m: Modo, est: number) => m.temp.includes(Math.floor(est));
