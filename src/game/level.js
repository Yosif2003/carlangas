import { BOSSES } from './bosses.js'

// El recorrido avanza hacia -z. Medidas en metros. Las cajas van en el orden en que se pisan.
// Referencias: un salto cubre unos 5 m; saltando y trepando se suben unos 3,5 m.
const box = (kind, x, z, width, depth, bottom, top) => ({
  kind,
  min: { x: x - width / 2, y: bottom, z: z - depth / 2 },
  max: { x: x + width / 2, y: top, z: z + depth / 2 },
})
const mesa = (x, z, width, depth, top) => box('mesa', x, z, width, depth, -40, top)
const rock = (x, z, size, base) => box('rock', x, z, size, size, base, base + size)
const beam = (x, z, depth, top, width = 1.2) => box('beam', x, z, width, depth, top - 0.5, top)

// Un corazón en cada esquina del campo de un jefe.
const corners = (x, z, width, depth, top) => [1, -1].flatMap((end) => [-1, 1].map((side) => (
  { x: x + side * (width / 2 - 3), y: top, z: z + end * (depth / 2 - 4) })))
const bossHint = (id) => ({ until: -Infinity, text: BOSSES[id].tip })

const CUMBRES = {
  id: 'cumbres',
  name: 'Cumbres',
  detail: 'Para aprender',
  theme: 'meadow',
  boxes: [
    // Saltos sencillos
    mesa(0, 0, 12, 16, 0),
    mesa(0, -17, 10, 12, 0),
    rock(-2.6, -16, 1.2, 0),
    rock(2.8, -19, 1.2, 0),
    mesa(0, -33.5, 10, 12, 1),
    // Trepar
    mesa(0, -46.5, 12, 14, 4),
    // Columnas en zigzag
    mesa(1.5, -58, 3, 3, 4.6),
    mesa(-1.5, -64, 3, 3, 5.2),
    mesa(0, -72.75, 10, 9.5, 4),
    // Viga estrecha y columna alta
    beam(0, -84.5, 8, 4),
    mesa(0, -92.3, 3, 3, 6.5),
    mesa(0, -102.5, 10, 12, 2.5),
    // Columnas pequeñas
    mesa(0, -113, 2.6, 2.6, 3),
    mesa(2, -118.5, 2.6, 2.6, 3.7),
    mesa(-1, -124, 2.6, 2.6, 4.5),
    // Cumbre
    mesa(0, -135, 12, 13, 7.5),
  ],
  // Banderas en las que reapareces. La primera es la salida.
  checkpoints: [
    { x: 0, y: 0, z: 4 },
    { x: 0, y: 4, z: -46 },
    { x: 0, y: 4, z: -72 },
    { x: 0, y: 2.5, z: -101 },
  ],
  goal: { x: 0, y: 7.5, z: -137 },
  // Enanos vikingos: cada uno guarda la plataforma en la que está.
  // Con bow llevan arco y disparan desde lejos.
  enemies: [
    { x: 0.5, z: -20.5 }, { x: 2.5, z: -32 }, { x: -2.5, z: -36 }, { x: 3.5, z: -51, bow: true },
    { x: 3, z: -75.5 }, { x: 0, z: -106.5 }, { x: -3, z: -106 },
    { x: -3, z: -132.5 }, { x: 3, z: -133.5 }, { x: -4.5, z: -139, bow: true },
  ],
  // Una pista por tramo: se muestra hasta pasar su z.
  hints: [
    { until: -24, text: 'Salta de roca en roca. Mantén pulsado el salto para llegar más lejos.' },
    { until: -40, text: 'Salta contra el borde de piedra clara para trepar.' },
    { until: -52, text: 'Cuidado con el enano del arco: muévete para esquivar las flechas.' },
    { until: -66, text: 'Columnas en zigzag: mira a la siguiente antes de saltar.' },
    { until: -97, text: 'Cruza la viga sin salirte y trepa a la columna.' },
    { until: -128, text: 'Último esfuerzo: tres columnas y trepa a la cumbre.' },
    { until: -Infinity, text: '¡Ya casi! Llega a la bandera.' },
  ],
}

const GLACIAR = {
  id: 'glaciar',
  name: 'Glaciar',
  detail: 'Difícil',
  theme: 'snow',
  boxes: [
    // Columnas pequeñas y separadas
    mesa(0, 0, 10, 12, 0),
    mesa(-2, -12.5, 2.6, 2.6, 0.6),
    mesa(2, -19, 2.6, 2.6, 1.4),
    mesa(-1.5, -25.5, 2.6, 2.6, 2.2),
    mesa(0, -37, 9, 11, 3),
    // Escalada: cada borde queda 3 m más arriba
    mesa(0, -47.5, 3, 3, 6),
    mesa(3.5, -53, 2.6, 2.6, 9),
    mesa(0, -63, 8, 9, 12),
    // Vigas muy estrechas y desalineadas
    beam(0, -75, 7, 12, 0.7),
    beam(-2.5, -86, 6, 12.5, 0.7),
    beam(2, -96, 6, 13, 0.7),
    mesa(0, -108.5, 8, 9, 11),
    // Caída larga y subida final sin más banderas
    mesa(-3, -121, 3, 3, 6),
    mesa(3, -130, 3, 3, 2.5),
    mesa(0, -136.5, 2.4, 2.4, 4),
    mesa(-3, -143, 2.2, 2.2, 6.5),
    mesa(1.5, -149, 2.2, 2.2, 9),
    mesa(0, -161, 11, 14, 12),
  ],
  checkpoints: [
    { x: 0, y: 0, z: 3 },
    { x: 0, y: 3, z: -36 },
    { x: 0, y: 12, z: -62 },
    { x: 0, y: 11, z: -107 },
  ],
  goal: { x: 0, y: 12, z: -163 },
  enemies: [
    { x: 2, z: -40.5 }, { x: -2.5, z: -40.8 }, { x: 0, z: -66.2 }, { x: 2.6, z: -66.5, bow: true },
    { x: -1.5, z: -111.5 }, { x: 2, z: -111.8, bow: true },
    { x: -3, z: -157.5 }, { x: 3, z: -158.5 }, { x: 0, z: -160 }, { x: -4, z: -166, bow: true }, { x: 4, z: -166, bow: true },
  ],
  hints: [
    { until: -31, text: 'Saltos largos: apura el borde y mantén pulsado el salto.' },
    { until: -58, text: 'Trepa de columna en columna.' },
    { until: -104, text: 'Vigas estrechas: frena antes de saltar a la siguiente.' },
    { until: -132, text: 'Déjate caer lejos: abajo hay dos columnas.' },
    { until: -154, text: 'Sin más banderas hasta la cima. ¡No falles!' },
    { until: -Infinity, text: '¡Ya casi! Llega a la bandera.' },
  ],
}

const BOSQUE = {
  id: 'bosque',
  name: 'Bosque',
  detail: 'Medio',
  theme: 'autumn',
  boxes: [
    mesa(0, 0, 12, 14, 0),
    // Troncos caídos
    beam(0, -13, 10, 0.4, 1.6),
    mesa(0, -26, 12, 12, 0.5),
    rock(3.4, -23.5, 1.3, 0.5),
    mesa(-3, -36.5, 3, 3, 1.5),
    mesa(2, -42.5, 3, 3, 2.5),
    mesa(0, -53, 12, 12, 3.5),
    // Trepar
    mesa(0, -64, 4, 3, 6.5),
    mesa(0, -75.5, 13, 13, 7),
    rock(-3.6, -74, 1.3, 7),
    // Dos troncos altos, uno a cada lado
    beam(-1.5, -89, 9, 7, 1),
    beam(1.5, -100.5, 9, 7.5, 1),
    mesa(0, -115, 12, 13, 7),
    mesa(2.5, -127, 2.8, 2.8, 8),
    mesa(-1.5, -133, 2.8, 2.8, 9),
    mesa(0, -139.3, 3, 3, 12),
    mesa(0, -151.5, 13, 14, 12.5),
  ],
  checkpoints: [
    { x: 0, y: 0, z: 4 },
    { x: 0, y: 3.5, z: -49 },
    { x: 0, y: 7, z: -71.5 },
    { x: 0, y: 7, z: -111 },
  ],
  goal: { x: 0, y: 12.5, z: -155 },
  enemies: [
    { x: -2.5, z: -28 }, { x: 2.5, z: -29 }, { x: 0, z: -30.5, bow: true },
    { x: -3.5, z: -56 }, { x: 3.5, z: -56.5, bow: true },
    { x: 0, z: -79 }, { x: 3.5, z: -79.5 }, { x: -4, z: -80, bow: true },
    { x: -3, z: -118.5 }, { x: 3, z: -118 }, { x: 0, z: -119.5, bow: true },
    { x: -3.5, z: -149 }, { x: 3.5, z: -149 }, { x: 0, z: -151 },
  ],
  hearts: [{ x: 0, y: 6.5, z: -64 }],
  hints: [
    { until: -20, text: 'Cruza el tronco y aterriza con el cuchillo listo.' },
    { until: -46, text: 'Más enanos que antes: si te rodean, sigue corriendo.' },
    { until: -68, text: 'Trepa al pilar: arriba hay un corazón.' },
    { until: -106, text: 'Dos troncos estrechos: el segundo queda a la derecha.' },
    { until: -144, text: 'Tres columnas y arriba.' },
    { until: -Infinity, text: '¡Ya casi! Llega a la bandera.' },
  ],
}

const CANON = {
  id: 'canon',
  name: 'Cañón',
  detail: 'Medio alto',
  theme: 'desert',
  boxes: [
    mesa(0, 0, 11, 12, 0),
    // Mesetas que bajan
    mesa(-3, -13, 4, 5, -1),
    mesa(3, -21.5, 4, 5, -2.5),
    mesa(-2, -30, 4, 5, -4),
    mesa(0, -42.5, 13, 12, -4.5),
    // Agujas de roca
    mesa(3, -54, 2.6, 2.6, -3.5),
    mesa(-1, -60, 2.6, 2.6, -2.5),
    mesa(3, -66, 2.6, 2.6, -1.5),
    mesa(0, -76.5, 12, 11, -0.5),
    // Puente de tablones
    beam(0, -87.5, 5, -0.5, 1.1),
    beam(1, -96.5, 5, 0.2, 1.1),
    beam(-1, -105.5, 5, 0.8, 1.1),
    mesa(0, -118, 13, 12, 1),
    // Escalera de gigantes
    mesa(0, -128.5, 5, 3.5, 4),
    mesa(0, -135.5, 5, 3.5, 7),
    mesa(0, -142.5, 5, 3.5, 10),
    mesa(0, -155, 13, 14, 10.5),
  ],
  checkpoints: [
    { x: 0, y: 0, z: 3 },
    { x: 0, y: -4.5, z: -38.5 },
    { x: 0, y: -0.5, z: -73 },
    { x: 0, y: 1, z: -114 },
  ],
  goal: { x: 0, y: 10.5, z: -158.5 },
  enemies: [
    { x: -3.5, z: -45 }, { x: 3.5, z: -45.5 }, { x: 0, z: -46.5 }, { x: -5, z: -47, bow: true },
    { x: 3, z: -79.5 }, { x: -3, z: -79.5 }, { x: 0, z: -80.5, bow: true },
    { x: -4, z: -121 }, { x: 4, z: -121 }, { x: 0, z: -122 }, { x: 5, z: -122.5, bow: true },
    { x: -3.5, z: -152 }, { x: 3.5, z: -152 }, { x: -5, z: -159, bow: true }, { x: 5, z: -159, bow: true },
  ],
  hearts: [{ x: 3, y: -1.5, z: -66 }, { x: 0, y: 7, z: -135.5 }],
  hints: [
    { until: -36, text: 'Déjate caer de meseta en meseta sin pasarte.' },
    { until: -50, text: 'Los arqueros disparan de lejos: ve a por ellos en zigzag.' },
    { until: -70, text: 'Agujas de roca: saltos largos y al centro.' },
    { until: -111, text: 'El puente está roto: salta de tablón en tablón.' },
    { until: -147, text: 'Escalera de gigantes: salta y trepa.' },
    { until: -Infinity, text: '¡Ya casi! Llega a la bandera.' },
  ],
}

const VOLCAN = {
  id: 'volcan',
  name: 'Volcán',
  detail: 'Difícil',
  theme: 'volcano',
  boxes: [
    mesa(0, 0, 10, 12, 0),
    mesa(2.5, -12.5, 2.6, 2.6, 1),
    mesa(-2, -18.5, 2.6, 2.6, 2),
    mesa(2, -24.5, 2.4, 2.4, 3),
    mesa(0, -35.5, 11, 11, 4),
    // Subida por el cráter
    mesa(-3.5, -46, 3, 3, 7),
    mesa(-1.5, -51.3, 3, 3, 10),
    mesa(0, -61.5, 11, 10, 12.5),
    // Puente de roca partido
    beam(0, -73, 7, 12.5, 0.8),
    beam(3, -84, 6, 13, 0.8),
    beam(-1, -94, 6, 13.5, 0.8),
    mesa(0, -106, 12, 11, 12),
    // Caída a la lava y vuelta arriba
    mesa(3, -118, 3.2, 3.2, 8),
    mesa(-2, -126, 3, 3, 5),
    mesa(1, -132.5, 2.6, 2.6, 6.5),
    mesa(-2, -138.5, 2.4, 2.4, 8),
    mesa(1, -144.5, 2.4, 2.4, 10.5),
    mesa(0, -156.5, 13, 14, 12),
    // La pista de baile
    mesa(0, -182, 28, 30, 12.5),
  ],
  checkpoints: [
    { x: 0, y: 0, z: 3 },
    { x: 0, y: 4, z: -32.5 },
    { x: 0, y: 12.5, z: -59 },
    { x: 0, y: 12, z: -102.5 },
    { x: 0, y: 12.5, z: -170 },
  ],
  goal: { x: 0, y: 12.5, z: -194 },
  boss: { id: 'abelito', x: 0, z: -186 },
  enemies: [
    { x: -3, z: -38 }, { x: 3, z: -38.5 }, { x: 0, z: -39.5 }, { x: 4.5, z: -40, bow: true },
    { x: -3, z: -64.5 }, { x: 3, z: -64.5, bow: true }, { x: 0, z: -65 },
    { x: -4, z: -108.5 }, { x: 4, z: -108.5 }, { x: 0, z: -109.5 }, { x: -5, z: -110.5, bow: true }, { x: 5, z: -110.5, bow: true },
    { x: -3.5, z: -153 }, { x: 3.5, z: -153 }, { x: 0, z: -154.5 }, { x: -5, z: -161, bow: true }, { x: 5, z: -161, bow: true },
  ],
  hearts: [{ x: -1.5, y: 10, z: -51.3 }, { x: -2, y: 5, z: -126 }, ...corners(0, -182, 28, 30, 12.5)],
  hints: [
    { until: -30, text: 'Columnas de lava fría: no te entretengas.' },
    { until: -56, text: 'Trepa por el cráter: cada borde queda 3 m más arriba.' },
    { until: -100, text: 'El puente está partido en tres: frena antes de cada salto.' },
    { until: -128, text: 'Déjate caer a las dos columnas de abajo.' },
    { until: -149, text: 'Sin más banderas hasta la cima.' },
    { until: -165, text: 'Se oye música arriba: hay fiesta en el cráter.' },
    bossHint('abelito'),
  ],
}

const AURORA = {
  id: 'aurora',
  name: 'Aurora',
  detail: 'Muy difícil',
  theme: 'night',
  boxes: [
    mesa(0, 0, 10, 11, 0),
    beam(0, -11.5, 6, 0.3, 0.7),
    mesa(-2.5, -20.5, 2.4, 2.4, 1.3),
    mesa(1.5, -26.5, 2.4, 2.4, 2.4),
    mesa(-2, -32.5, 2.4, 2.4, 3.5),
    mesa(0, -43.5, 11, 11, 5),
    // Torre: se sube en espiral
    mesa(3.5, -54, 2.6, 2.6, 8),
    mesa(-1.5, -58, 2.6, 2.6, 11),
    mesa(2.5, -62.5, 2.6, 2.6, 14),
    mesa(0, -73, 11, 11, 16.5),
    // Vigas muy estrechas
    beam(-2, -84.5, 6, 16.5, 0.6),
    beam(2, -94.5, 6, 17, 0.6),
    beam(-1.5, -104.5, 6, 17.5, 0.6),
    mesa(0, -116.5, 12, 11, 16),
    mesa(-3, -128, 2.6, 2.6, 12),
    mesa(2, -136, 2.6, 2.6, 8.5),
    mesa(-1, -142, 2.2, 2.2, 10),
    mesa(2, -147.5, 2.2, 2.2, 12.5),
    mesa(-1, -153, 2.2, 2.2, 15),
    mesa(0, -165, 13, 14, 17),
    // El círculo de los tambores
    mesa(0, -190.5, 28, 30, 17.5),
  ],
  checkpoints: [
    { x: 0, y: 0, z: 3 },
    { x: 0, y: 5, z: -40.5 },
    { x: 0, y: 16.5, z: -70 },
    { x: 0, y: 16, z: -113 },
    { x: 0, y: 17.5, z: -178.5 },
  ],
  goal: { x: 0, y: 17.5, z: -202.5 },
  boss: { id: 'tengue', x: 0, z: -194.5 },
  enemies: [
    { x: -3, z: -46 }, { x: 3, z: -46 }, { x: 0, z: -47.5 }, { x: -4.5, z: -48, bow: true }, { x: 4.5, z: -48, bow: true },
    { x: -3, z: -75.5 }, { x: 3, z: -75.5 }, { x: 0, z: -77, bow: true }, { x: 4, z: -77.5, bow: true },
    { x: -4, z: -119 }, { x: 4, z: -119 }, { x: 0, z: -120 }, { x: -5, z: -121, bow: true }, { x: 5, z: -121, bow: true },
    { x: -4, z: -161 }, { x: 4, z: -161 }, { x: 0, z: -162 }, { x: -2, z: -163.5 }, { x: -5, z: -170, bow: true }, { x: 5, z: -170, bow: true },
  ],
  hearts: [{ x: -1.5, y: 11, z: -58 }, { x: 2, y: 8.5, z: -136 }, ...corners(0, -190.5, 28, 30, 17.5)],
  hints: [
    { until: -36, text: 'Columnas pequeñas en la oscuridad: mira antes de saltar.' },
    { until: -67, text: 'Sube la torre en espiral.' },
    { until: -111, text: 'Las vigas más estrechas del juego: paso a paso.' },
    { until: -138, text: 'Dos caídas largas: apunta al centro.' },
    { until: -157, text: 'Cuatro columnas sin red. ¡No falles!' },
    { until: -173.5, text: 'Suenan tambores al otro lado: pasa la guardia.' },
    bossHint('tengue'),
  ],
}

const ESTADIO = {
  id: 'estadio',
  name: 'Estadio',
  detail: 'Medio',
  theme: 'stadium',
  boxes: [
    mesa(0, 0, 11, 13, 0),
    mesa(-2, -12.5, 3, 3, 1),
    mesa(2, -18.5, 3, 3, 2),
    mesa(0, -29.5, 12, 11, 4.6),
    // Túnel de vestuarios: dos vigas hasta el césped
    beam(-1.5, -41.5, 7, 5, 1),
    beam(1.5, -52.5, 7, 5.5, 1),
    // El campo
    mesa(0, -79, 34, 38, 5.5),
  ],
  checkpoints: [
    { x: 0, y: 0, z: 3.5 },
    { x: 0, y: 4.6, z: -26.5 },
    { x: 0, y: 5.5, z: -63 },
  ],
  goal: { x: 0, y: 5.5, z: -95 },
  enemies: [
    { x: -3, z: -32 }, { x: 3, z: -32 }, { x: 0, z: -33 }, { x: -4.5, z: -33.5, bow: true }, { x: 4.5, z: -33.5, bow: true },
  ],
  // El jefe espera en el centro del campo; la bandera no cuenta hasta vencerlo.
  boss: { id: 'bicho', x: 0, z: -82 },
  hearts: corners(0, -79, 34, 38, 5.5),
  hints: [
    { until: -24, text: 'Se oye a la grada. El Bicho te espera en el campo.' },
    { until: -57, text: 'Cruza el túnel de vestuarios hasta el césped.' },
    bossHint('bicho'),
  ],
}

const AMANECER = {
  id: 'amanecer',
  name: 'Amanecer',
  detail: 'Medio alto',
  theme: 'dawn',
  boxes: [
    mesa(0, 0, 11, 12, 0),
    // Zancadas: plataformas largas y estrechas para cogerle el ritmo
    mesa(-2, -13, 2.4, 7, 0.5),
    mesa(2, -24, 2.4, 7, 1.2),
    mesa(-2, -35, 2.4, 7, 2),
    mesa(0, -48.5, 12, 11, 2.5),
    // Salto de altura
    mesa(0, -58.5, 4, 2.6, 5.5),
    mesa(-3, -64, 2.6, 2.6, 8),
    mesa(1, -69.5, 2.6, 2.6, 10.5),
    mesa(0, -80, 12, 11, 11),
    beam(-2.5, -91.5, 6, 11, 0.9),
    beam(2, -101.5, 6, 11.6, 0.9),
    mesa(-1, -110.5, 2.6, 2.6, 12.4),
    mesa(2, -116.5, 2.4, 2.4, 13.4),
    mesa(0, -127, 11, 11, 12),
    mesa(0, -155, 32, 36, 12.5),
  ],
  checkpoints: [
    { x: 0, y: 0, z: 3 },
    { x: 0, y: 2.5, z: -45 },
    { x: 0, y: 11, z: -77 },
    { x: 0, y: 12.5, z: -140 },
  ],
  goal: { x: 0, y: 12.5, z: -170 },
  boss: { id: 'mbappe', x: 0, z: -158 },
  enemies: [
    { x: -3, z: -50.5 }, { x: 3, z: -50.5 }, { x: 0, z: -52, bow: true },
    { x: -3, z: -82.5 }, { x: 3, z: -82.5 }, { x: -4.5, z: -84, bow: true }, { x: 4.5, z: -84, bow: true },
    { x: -3, z: -129 }, { x: 3, z: -129 }, { x: 0, z: -131 }, { x: -4, z: -131, bow: true },
  ],
  hearts: [{ x: -3, y: 8, z: -64 }, ...corners(0, -155, 32, 36, 12.5)],
  hints: [
    { until: -41, text: 'Tres pasarelas: coge carrerilla y salta al final de cada una.' },
    { until: -74, text: 'Salto de altura: trepa tres veces seguidas.' },
    { until: -121, text: 'Dos vigas y dos columnas: mide bien cada salto.' },
    { until: -134, text: 'El sol sale sobre el campo. Alguien calienta a toda velocidad.' },
    bossHint('mbappe'),
  ],
}

const RANCHO = {
  id: 'rancho',
  name: 'Rancho',
  detail: 'Medio alto',
  theme: 'ranch',
  boxes: [
    mesa(0, 0, 12, 13, 0),
    // La cerca rota
    beam(1.5, -12, 7, 0.3, 1),
    beam(-1.5, -22.5, 7, 1, 1),
    mesa(0, -35, 13, 12, 0.5),
    rock(-3.5, -33, 1.4, 0.5),
    rock(3.5, -36, 1.4, 0.5),
    // Terrazas del agave
    mesa(-3, -46.5, 6, 4, 3.5),
    mesa(3, -53.5, 6, 4, 6.5),
    mesa(-3, -60.5, 6, 4, 9.5),
    mesa(0, -72, 13, 12, 10),
    // Barranco
    mesa(3, -84, 2.6, 2.6, 8),
    mesa(-2, -91.5, 2.6, 2.6, 5.5),
    mesa(2, -98.5, 2.6, 2.6, 4.5),
    mesa(-2, -104.5, 2.4, 2.4, 6),
    mesa(0, -110.5, 2.4, 2.4, 8.6),
    mesa(0, -121, 12, 11, 9),
    mesa(0, -146, 28, 30, 9.5),
  ],
  checkpoints: [
    { x: 0, y: 0, z: 3.5 },
    { x: 0, y: 0.5, z: -31 },
    { x: 0, y: 10, z: -68 },
    { x: 0, y: 9.5, z: -134 },
  ],
  goal: { x: 0, y: 9.5, z: -158 },
  boss: { id: 'angela', x: 0, z: -150 },
  enemies: [
    { x: -3, z: -38 }, { x: 3, z: -38.5 }, { x: 0, z: -39 }, { x: -5, z: -39.5, bow: true },
    { x: 3, z: -53.5 }, { x: -3, z: -60.5, bow: true },
    { x: -3.5, z: -75 }, { x: 3.5, z: -75 }, { x: 0, z: -76 }, { x: 5, z: -76.5, bow: true },
    { x: -3, z: -123.5 }, { x: 3, z: -123.5 }, { x: 0, z: -125, bow: true },
  ],
  hearts: [{ x: 3, y: 6.5, z: -53.5 }, { x: 2, y: 4.5, z: -98.5 }, ...corners(0, -146, 28, 30, 9.5)],
  hints: [
    { until: -28, text: 'La cerca está rota: salta de tablón en tablón.' },
    { until: -65, text: 'Sube por las terrazas del agave, de lado a lado.' },
    { until: -101, text: 'Déjate caer por el barranco sin pasarte.' },
    { until: -127, text: 'Ya se oye la voz: es ella calentando.' },
    bossHint('angela'),
  ],
}

const CEREZOS = {
  id: 'cerezos',
  name: 'Cerezos',
  detail: 'Difícil',
  theme: 'sakura',
  boxes: [
    mesa(0, 0, 10, 11, 0),
    // Piedras del estanque
    mesa(-2, -11.5, 2.2, 2.2, 0.3),
    mesa(1, -17, 2.2, 2.2, 0.6),
    mesa(-1.5, -22.5, 2.2, 2.2, 1),
    mesa(2, -28, 2.2, 2.2, 1.6),
    mesa(0, -38.5, 11, 11, 2),
    // La pagoda: cinco tejados
    mesa(0, -48.5, 5, 3, 5),
    mesa(3.5, -54, 3, 3, 8),
    mesa(0.5, -58.5, 3, 3, 11),
    mesa(-2.5, -63.5, 3, 3, 14),
    mesa(0, -74, 11, 10, 15.5),
    // Puentes rojos
    beam(3, -85, 6, 15.5, 0.8),
    beam(-1, -95, 6, 16, 0.8),
    beam(2.5, -105, 6, 16.5, 0.8),
    mesa(0, -117, 11, 11, 15),
    mesa(-2.5, -128, 2.4, 2.4, 12),
    mesa(2, -134, 2.2, 2.2, 13),
    mesa(-1, -139.5, 2.2, 2.2, 15),
    mesa(0, -159, 28, 30, 15.5),
  ],
  checkpoints: [
    { x: 0, y: 0, z: 3 },
    { x: 0, y: 2, z: -35 },
    { x: 0, y: 15.5, z: -71 },
    { x: 0, y: 15, z: -113.5 },
    { x: 0, y: 15.5, z: -147 },
  ],
  goal: { x: 0, y: 15.5, z: -171 },
  boss: { id: 'cheems', x: 0, z: -163 },
  enemies: [
    { x: -3, z: -41 }, { x: 3, z: -41 }, { x: 0, z: -42 }, { x: 4.5, z: -43, bow: true },
    { x: -3, z: -76.5 }, { x: 3, z: -76.5 }, { x: -4.5, z: -78, bow: true }, { x: 4.5, z: -78, bow: true },
    { x: -3, z: -119 }, { x: 3, z: -119 }, { x: 0, z: -120 }, { x: -4.5, z: -121.5, bow: true }, { x: 4.5, z: -121.5, bow: true },
  ],
  hearts: [{ x: 0.5, y: 11, z: -58.5 }, { x: -2.5, y: 12, z: -128 }, ...corners(0, -159, 28, 30, 15.5)],
  hints: [
    { until: -33, text: 'Piedras del estanque: saltos cortos y seguidos.' },
    { until: -68, text: 'Trepa por los tejados de la pagoda.' },
    { until: -111, text: 'Tres puentes, cada uno a un lado: frena antes de saltar.' },
    { until: -143, text: 'Columnas pequeñas. Huele a hamburguesa.' },
    bossHint('cheems'),
  ],
}

const MEDIANOCHE = {
  id: 'medianoche',
  name: 'Medianoche',
  detail: 'Difícil',
  theme: 'jungle',
  boxes: [
    mesa(0, 0, 10, 11, 0),
    // Troncos colgantes
    beam(-2, -11, 6, 0.5, 0.9),
    beam(2, -20.5, 6, 1.2, 0.9),
    mesa(-1, -29.5, 2.4, 2.4, 2.2),
    mesa(2, -35.5, 2.4, 2.4, 3.4),
    mesa(0, -46, 12, 11, 4),
    // Subida entre la niebla
    mesa(-3.5, -56.5, 2.8, 2.8, 7),
    mesa(1, -60.5, 2.8, 2.8, 10),
    mesa(-2, -65.5, 2.8, 2.8, 13),
    mesa(2.5, -70.5, 2.8, 2.8, 15.5),
    mesa(0, -81.5, 12, 11, 16),
    // Bajada a oscuras
    mesa(-3, -93, 2.8, 2.8, 12.5),
    mesa(2, -101, 2.8, 2.8, 9),
    mesa(-2, -109, 2.8, 2.8, 6),
    beam(0, -118.5, 6, 6.5, 0.7),
    beam(-2.5, -128.5, 6, 7, 0.7),
    mesa(1, -137, 2.2, 2.2, 8.5),
    mesa(-1.5, -142.5, 2.2, 2.2, 11),
    mesa(0, -152.5, 11, 10, 12),
    mesa(0, -177, 28, 30, 12.5),
  ],
  checkpoints: [
    { x: 0, y: 0, z: 3 },
    { x: 0, y: 4, z: -42.5 },
    { x: 0, y: 16, z: -78 },
    { x: 0, y: 12, z: -149.5 },
    { x: 0, y: 12.5, z: -165 },
  ],
  goal: { x: 0, y: 12.5, z: -189 },
  boss: { id: 'tung', x: 0, z: -181 },
  enemies: [
    { x: -3, z: -48.5 }, { x: 3, z: -48.5 }, { x: 0, z: -50 }, { x: -5, z: -50.5, bow: true }, { x: 5, z: -50.5, bow: true },
    { x: -3, z: -84 }, { x: 3, z: -84 }, { x: 0, z: -85.5 }, { x: -5, z: -86, bow: true }, { x: 5, z: -86, bow: true },
    { x: -3, z: -155 }, { x: 3, z: -155 }, { x: 0, z: -156.5, bow: true },
  ],
  hearts: [{ x: -2, y: 13, z: -65.5 }, { x: -2, y: 6, z: -109 }, ...corners(0, -177, 28, 30, 12.5)],
  hints: [
    { until: -40, text: 'Troncos colgantes: cruza sin salirte.' },
    { until: -75, text: 'Trepa entre la niebla, de lado a lado.' },
    { until: -113, text: 'Tres caídas a oscuras: busca la columna antes de saltar.' },
    { until: -147, text: 'Dos vigas muy finas y dos columnas, sin banderas.' },
    { until: -160, text: 'Tung… tung… tung… Ya sabe que estás aquí.' },
    bossHint('tung'),
  ],
}

const ARRECIFE = {
  id: 'arrecife',
  name: 'Arrecife',
  detail: 'Muy difícil',
  theme: 'reef',
  boxes: [
    mesa(0, 0, 11, 12, 0),
    // El muelle hundido
    beam(0, -11.5, 6, 0.2, 1),
    beam(2.5, -21, 5, 0.6, 1),
    beam(-1.5, -30, 5, 1, 1),
    mesa(2, -38.5, 2.6, 2.6, 2),
    mesa(0, -49, 12, 11, 2.5),
    // Corales: agujas altas
    mesa(-2, -59.5, 2.4, 2.4, 5),
    mesa(1.5, -65, 2.4, 2.4, 7.5),
    mesa(-1.5, -70.5, 2.4, 2.4, 10),
    mesa(1.5, -76, 2.4, 2.4, 12.5),
    mesa(0, -86.5, 11, 11, 13),
    // Trampolín: un salto de siete metros hacia abajo
    beam(0, -97, 5, 13, 1),
    mesa(1, -108, 3, 3, 6),
    mesa(-3, -114.5, 2.4, 2.4, 7),
    mesa(1, -120.5, 2.4, 2.4, 8.5),
    beam(3, -129.5, 6, 9, 0.7),
    beam(-1, -139.5, 6, 9.5, 0.7),
    mesa(0, -151, 12, 10, 9),
    mesa(0, -175.5, 30, 30, 9.5),
  ],
  checkpoints: [
    { x: 0, y: 0, z: 3 },
    { x: 0, y: 2.5, z: -45.5 },
    { x: 0, y: 13, z: -83 },
    { x: 0, y: 9, z: -148 },
    { x: 0, y: 9.5, z: -163.5 },
  ],
  goal: { x: 0, y: 9.5, z: -187.5 },
  boss: { id: 'tralalero', x: 0, z: -179.5 },
  enemies: [
    { x: -3, z: -51.5 }, { x: 3, z: -51.5 }, { x: 0, z: -53 }, { x: -5, z: -53.5, bow: true }, { x: 5, z: -53.5, bow: true },
    { x: -3, z: -89 }, { x: 3, z: -89 }, { x: 0, z: -90 }, { x: -4.5, z: -91, bow: true }, { x: 4.5, z: -91, bow: true },
    { x: -4, z: -153.5 }, { x: 4, z: -153.5 }, { x: 0, z: -154.5 }, { x: -2, z: -155, bow: true }, { x: 2, z: -155, bow: true },
  ],
  hearts: [{ x: -1.5, y: 10, z: -70.5 }, { x: -3, y: 7, z: -114.5 }, ...corners(0, -175.5, 30, 30, 9.5)],
  hints: [
    { until: -43, text: 'El muelle está hecho pedazos: un tablón cada vez.' },
    { until: -80, text: 'Agujas de coral: salta y trepa sin parar.' },
    { until: -111, text: 'Corre por el trampolín y déjate caer muy lejos.' },
    { until: -145, text: 'Columnas, dos vigas y a tierra firme.' },
    { until: -159, text: 'Esa aleta lleva zapatillas.' },
    bossHint('tralalero'),
  ],
}

const NEON = {
  id: 'neon',
  name: 'Neón',
  detail: 'Muy difícil',
  theme: 'neon',
  boxes: [
    mesa(0, 0, 10, 11, 0),
    // Azoteas separadas
    mesa(-2.5, -13.5, 4, 5, 1),
    mesa(2.5, -23, 4, 5, 2.5),
    mesa(-2.5, -32.5, 4, 5, 4),
    mesa(0, -44.5, 12, 11, 4.5),
    // Antenas
    mesa(2.5, -54.5, 2.4, 2.4, 7.5),
    mesa(-0.5, -59, 2.4, 2.4, 10.5),
    mesa(2.5, -63.8, 2.4, 2.4, 13.5),
    mesa(-0.5, -68.7, 2.4, 2.4, 16),
    mesa(0, -79.5, 11, 11, 17),
    // Cables
    beam(0, -91, 6, 17, 0.55),
    beam(3, -101, 6, 17.4, 0.55),
    beam(-1, -111, 6, 17.8, 0.55),
    beam(2.5, -121, 6, 18.2, 0.55),
    mesa(0, -133, 12, 11, 17),
    mesa(-3, -144.5, 2.4, 2.4, 13),
    mesa(2, -151, 2.2, 2.2, 14),
    mesa(-1.5, -157, 2.2, 2.2, 16.5),
    mesa(0, -176.5, 30, 30, 17),
  ],
  checkpoints: [
    { x: 0, y: 0, z: 3 },
    { x: 0, y: 4.5, z: -41 },
    { x: 0, y: 17, z: -76 },
    { x: 0, y: 17, z: -129.5 },
    { x: 0, y: 17, z: -164.5 },
  ],
  goal: { x: 0, y: 17, z: -188.5 },
  boss: { id: 'bunny', x: 0, z: -180.5 },
  enemies: [
    { x: 2.5, z: -23 }, { x: -2.5, z: -33, bow: true },
    { x: -3, z: -47 }, { x: 3, z: -47 }, { x: 0, z: -48.5 }, { x: -5, z: -49, bow: true }, { x: 5, z: -49, bow: true },
    { x: -3, z: -82 }, { x: 3, z: -82 }, { x: 0, z: -83 }, { x: -4.5, z: -84, bow: true }, { x: 4.5, z: -84, bow: true },
    { x: -4, z: -135.5 }, { x: 4, z: -135.5 }, { x: 0, z: -136.5 }, { x: -2, z: -137, bow: true }, { x: 2, z: -137, bow: true },
  ],
  hearts: [{ x: -0.5, y: 10.5, z: -59 }, { x: -3, y: 13, z: -144.5 }, ...corners(0, -176.5, 30, 30, 17)],
  hints: [
    { until: -39, text: 'De azotea en azotea, con guardia en casi todas.' },
    { until: -74, text: 'Trepa por las antenas.' },
    { until: -127, text: 'Cuatro cables seguidos: sin prisa.' },
    { until: -161, text: 'Una caída, dos columnas y al concierto.' },
    bossHint('bunny'),
  ],
}

const LUNA = {
  id: 'luna',
  name: 'Luna llena',
  detail: 'Extremo',
  theme: 'moon',
  boxes: [
    mesa(0, 0, 10, 11, 0),
    mesa(1.5, -11.5, 2.2, 2.2, 1),
    mesa(-1.5, -17.5, 2.2, 2.2, 2.2),
    mesa(1.5, -23.5, 2.2, 2.2, 3.4),
    mesa(-1.5, -29.5, 2.2, 2.2, 4.6),
    mesa(0, -40, 11, 11, 5),
    // Colmillos
    mesa(-3.5, -50, 2.4, 2.4, 8),
    mesa(0.5, -54, 2.4, 2.4, 11),
    mesa(4, -58.5, 2.4, 2.4, 14),
    mesa(0, -63, 2.4, 2.4, 17),
    mesa(0, -74, 11, 11, 18),
    // Crestas
    beam(-3, -85.5, 6, 18, 0.6),
    beam(1, -95.5, 6, 18.5, 0.6),
    mesa(-2, -104.5, 2.2, 2.2, 19.5),
    beam(1.5, -113, 6, 20, 0.6),
    mesa(0, -125, 11, 11, 19),
    // El salto del lobo
    mesa(3, -137, 2.8, 2.8, 14),
    mesa(-2, -145.5, 2.6, 2.6, 9.5),
    mesa(2, -152, 2.2, 2.2, 10.5),
    mesa(-1.5, -157.5, 2.2, 2.2, 12.5),
    mesa(1.5, -163, 2.2, 2.2, 15),
    mesa(0, -173, 11, 10, 16),
    mesa(0, -197.5, 30, 30, 16.5),
  ],
  checkpoints: [
    { x: 0, y: 0, z: 3 },
    { x: 0, y: 5, z: -36.5 },
    { x: 0, y: 18, z: -70.5 },
    { x: 0, y: 19, z: -121.5 },
    { x: 0, y: 16, z: -170 },
    { x: 0, y: 16.5, z: -185.5 },
  ],
  goal: { x: 0, y: 16.5, z: -209.5 },
  boss: { id: 'shakira', x: 0, z: -201.5 },
  enemies: [
    { x: -3, z: -42.5 }, { x: 3, z: -42.5 }, { x: 0, z: -43.5 }, { x: -4.5, z: -44.5, bow: true }, { x: 4.5, z: -44.5, bow: true },
    { x: -3, z: -76.5 }, { x: 3, z: -76.5 }, { x: 0, z: -77.5 }, { x: -4.5, z: -78.5, bow: true }, { x: 4.5, z: -78.5, bow: true },
    { x: -3, z: -127.5 }, { x: 3, z: -127.5 }, { x: 0, z: -128.5 }, { x: -4.5, z: -129.5, bow: true }, { x: 4.5, z: -129.5, bow: true },
    { x: -3, z: -175.5 }, { x: 3, z: -175.5 }, { x: 0, z: -177, bow: true },
  ],
  hearts: [{ x: 0.5, y: 11, z: -54 }, { x: -2, y: 9.5, z: -145.5 }, ...corners(0, -197.5, 30, 30, 16.5)],
  hints: [
    { until: -35, text: 'Cuatro columnas en zigzag, cada vez más altas.' },
    { until: -68, text: 'Trepa por los colmillos.' },
    { until: -119, text: 'Crestas muy finas a la luz de la luna.' },
    { until: -148, text: 'El salto del lobo: dos caídas larguísimas.' },
    { until: -182, text: 'Un aullido. No es un lobo.' },
    bossHint('shakira'),
  ],
}

const OLIMPO = {
  id: 'olimpo',
  name: 'Olimpo',
  detail: 'Extremo',
  theme: 'heaven',
  boxes: [
    mesa(0, 0, 11, 12, 0),
    // Escalinata
    mesa(0, -11, 5, 3, 3),
    mesa(0, -17.5, 5, 3, 6),
    mesa(0, -24, 5, 3, 9),
    mesa(0, -37, 12, 15, 9.5),
    // Columnas del templo
    mesa(-2.5, -50, 2.2, 2.2, 10.5),
    mesa(1.5, -55.5, 2.2, 2.2, 11.8),
    mesa(-1.5, -61, 2.2, 2.2, 13.2),
    mesa(1.5, -66.5, 2.2, 2.2, 14.8),
    mesa(-1, -72, 2.2, 2.2, 16.8),
    mesa(0, -82.5, 12, 11, 17),
    // La balanza
    beam(2, -94, 6, 17, 0.55),
    beam(-1.5, -104, 6, 17.5, 0.55),
    beam(1.5, -114, 6, 18, 0.55),
    beam(-1.5, -124, 6, 18.5, 0.55),
    mesa(0, -136, 12, 11, 18),
    // Del cielo al suelo y vuelta a subir
    mesa(-3, -148, 2.8, 2.8, 13),
    mesa(2, -156.5, 2.6, 2.6, 8.5),
    mesa(-1, -162, 2.4, 2.4, 11.5),
    mesa(2.5, -167, 2.4, 2.4, 14.5),
    mesa(-1, -172, 2.4, 2.4, 17.5),
    mesa(0, -182.5, 12, 11, 19),
    mesa(0, -213, 36, 42, 19.5),
  ],
  checkpoints: [
    { x: 0, y: 0, z: 3 },
    { x: 0, y: 9.5, z: -35.5 },
    { x: 0, y: 17, z: -79 },
    { x: 0, y: 18, z: -132.5 },
    { x: 0, y: 19, z: -179 },
    { x: 0, y: 19.5, z: -195.5 },
  ],
  goal: { x: 0, y: 19.5, z: -231 },
  boss: { id: 'messi', x: 0, z: -216 },
  enemies: [
    { x: -3, z: -41.5 }, { x: 3, z: -41.5 }, { x: 0, z: -43 }, { x: -5, z: -43.5, bow: true }, { x: 5, z: -43.5, bow: true },
    { x: -4, z: -85 }, { x: 4, z: -85 }, { x: 0, z: -86 }, { x: -2, z: -86.5 }, { x: -5, z: -87, bow: true }, { x: 5, z: -87, bow: true },
    { x: -4, z: -138.5 }, { x: 4, z: -138.5 }, { x: 0, z: -139.5 }, { x: 2, z: -140 }, { x: -5, z: -140.5, bow: true }, { x: 5, z: -140.5, bow: true },
    { x: -4, z: -185 }, { x: 4, z: -185 }, { x: 0, z: -186 }, { x: -5, z: -187, bow: true }, { x: 5, z: -187, bow: true },
  ],
  hearts: [{ x: -1.5, y: 13.2, z: -61 }, { x: 2, y: 8.5, z: -156.5 }, ...corners(0, -213, 36, 42, 19.5)],
  hints: [
    { until: -29, text: 'Sube la escalinata: salta y trepa.' },
    { until: -77, text: 'Cinco columnas del templo, sin descanso.' },
    { until: -130, text: 'Cuatro vigas finísimas: es la prueba de la balanza.' },
    { until: -158, text: 'Déjate caer del cielo.' },
    { until: -176, text: 'Y vuelve a subir. No falles ahora.' },
    { until: -190, text: 'La última guardia antes del último jefe.' },
    bossHint('messi'),
  ],
}

const inside = ({ min, max }, { x, z }) => x > min.x && x < max.x && z > min.z && z < max.z

// Monedas: una en lo alto de cada salto y unas cuantas a lo largo de cada plataforma grande,
// en zigzag para que haya que moverse.
function coinsOf({ boxes, goal }) {
  const path = boxes.filter(({ kind }) => kind !== 'rock')
  const rocks = boxes.filter(({ kind }) => kind === 'rock')
  const coins = []
  path.forEach((box, i) => {
    const { min, max } = box
    const [x, depth] = [(min.x + max.x) / 2, max.z - min.z]
    const wide = Math.min((max.x - min.x) / 2 - 1, 2.5)
    const count = depth > 8 && wide > 1 ? 3 : 1
    for (let n = 0; n < count; n++) {
      const coin = {
        x: count > 1 ? x + (n % 2 ? 1 : -1) * wide * 0.5 : x,
        y: max.y + 0.9,
        z: max.z - depth * ((n + 1) / (count + 1)),
      }
      const taken = rocks.some((rock) => inside(rock, coin)) || Math.hypot(coin.x - goal.x, coin.z - goal.z) < 1.5
      if (!taken) coins.push(coin)
    }
    const next = path[i + 1]
    if (!next) return
    coins.push({
      x: (x + (next.min.x + next.max.x) / 2) / 2,
      y: Math.max(max.y + 1.9, next.max.y + (next.max.y > max.y + 1.5 ? 0.2 : 1)),
      z: (min.z + next.max.z) / 2,
    })
  })
  return coins
}

// Cajas de munición: una junto a cada bandera, menos la salida, y otra al otro lado si ahí
// espera un jefe.
function ammoOf({ boxes, checkpoints, hearts, boss }) {
  const rocks = boxes.filter(({ kind }) => kind === 'rock')
  const clear = (spot) => boxes.some((box) => box.kind !== 'rock' && Math.abs(box.max.y - spot.y) < 0.01
    && spot.x > box.min.x + 0.7 && spot.x < box.max.x - 0.7 && spot.z > box.min.z + 0.7 && spot.z < box.max.z - 0.7)
    && !rocks.some((rock) => inside(rock, spot)) && !hearts.some((heart) => Math.hypot(heart.x - spot.x, heart.z - spot.z) < 1.5)
  const beside = ({ x, y, z }, side) => [3, 2.4, 1.8]
    .flatMap((far) => [1, 0, -1].map((ahead) => ({ x: x + side * far, y, z: z - ahead }))).find(clear)
  return checkpoints.slice(1).flatMap((point, i) => {
    const arena = boss && i === checkpoints.length - 2
    const side = i % 2 ? 1 : -1
    return (arena ? [side, -side] : [side]).map((one) => beside(point, one) ?? beside(point, -one))
  }).filter(Boolean)
}

export const LEVELS = [
  CUMBRES, GLACIAR, BOSQUE, CANON, VOLCAN, AURORA, ESTADIO,
  AMANECER, RANCHO, CEREZOS, MEDIANOCHE, ARRECIFE, NEON, LUNA, OLIMPO,
].map((level) => ({ hearts: [], ...level })).map((level) => ({
  ...level, coins: coinsOf(level), ammo: ammoOf(level),
}))

/** Sitio de salida en un punto de control: los jugadores, uno al lado del otro y de cuatro en cuatro. */
export const startOf = (point, player, players) => {
  const row = Math.floor(player / 4)
  const inRow = Math.min(players - row * 4, 4)
  const gap = players > 3 ? 1.35 : 1.6
  return { ...point, x: point.x + ((player % 4) - (inRow - 1) / 2) * gap, z: point.z + row * 1.5 }
}
