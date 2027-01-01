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
  ],
  checkpoints: [
    { x: 0, y: 0, z: 3 },
    { x: 0, y: 4, z: -32.5 },
    { x: 0, y: 12.5, z: -59 },
    { x: 0, y: 12, z: -102.5 },
  ],
  goal: { x: 0, y: 12, z: -160 },
  enemies: [
    { x: -3, z: -38 }, { x: 3, z: -38.5 }, { x: 0, z: -39.5 }, { x: 4.5, z: -40, bow: true },
    { x: -3, z: -64.5 }, { x: 3, z: -64.5, bow: true }, { x: 0, z: -65 },
    { x: -4, z: -108.5 }, { x: 4, z: -108.5 }, { x: 0, z: -109.5 }, { x: -5, z: -110.5, bow: true }, { x: 5, z: -110.5, bow: true },
    { x: -3.5, z: -153 }, { x: 3.5, z: -153 }, { x: 0, z: -154.5 }, { x: -5, z: -161, bow: true }, { x: 5, z: -161, bow: true },
  ],
  hearts: [{ x: -1.5, y: 10, z: -51.3 }, { x: -2, y: 5, z: -126 }],
  hints: [
    { until: -30, text: 'Columnas de lava fría: no te entretengas.' },
    { until: -56, text: 'Trepa por el cráter: cada borde queda 3 m más arriba.' },
    { until: -100, text: 'El puente está partido en tres: frena antes de cada salto.' },
    { until: -128, text: 'Déjate caer a las dos columnas de abajo.' },
    { until: -149, text: 'Sin más banderas hasta la cima.' },
    { until: -Infinity, text: '¡Ya casi! Llega a la bandera.' },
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
  ],
  checkpoints: [
    { x: 0, y: 0, z: 3 },
    { x: 0, y: 5, z: -40.5 },
    { x: 0, y: 16.5, z: -70 },
    { x: 0, y: 16, z: -113 },
  ],
  goal: { x: 0, y: 17, z: -168.5 },
  enemies: [
    { x: -3, z: -46 }, { x: 3, z: -46 }, { x: 0, z: -47.5 }, { x: -4.5, z: -48, bow: true }, { x: 4.5, z: -48, bow: true },
    { x: -3, z: -75.5 }, { x: 3, z: -75.5 }, { x: 0, z: -77, bow: true }, { x: 4, z: -77.5, bow: true },
    { x: -4, z: -119 }, { x: 4, z: -119 }, { x: 0, z: -120 }, { x: -5, z: -121, bow: true }, { x: 5, z: -121, bow: true },
    { x: -4, z: -161 }, { x: 4, z: -161 }, { x: 0, z: -162 }, { x: -2, z: -163.5 }, { x: -5, z: -170, bow: true }, { x: 5, z: -170, bow: true },
  ],
  hearts: [{ x: -1.5, y: 11, z: -58 }, { x: 2, y: 8.5, z: -136 }],
  hints: [
    { until: -36, text: 'Columnas pequeñas en la oscuridad: mira antes de saltar.' },
    { until: -67, text: 'Sube la torre en espiral.' },
    { until: -111, text: 'Las vigas más estrechas del juego: paso a paso.' },
    { until: -138, text: 'Dos caídas largas: apunta al centro.' },
    { until: -157, text: 'Cuatro columnas sin red. ¡No falles!' },
    { until: -Infinity, text: 'La última guardia antes del Bicho.' },
  ],
}

const ESTADIO = {
  id: 'estadio',
  name: 'Estadio',
  detail: 'Jefe final: el Bicho',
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
  boss: { x: 0, z: -82 },
  hearts: [-64, -94].flatMap((z) => [-14, 14].map((x) => ({ x, y: 5.5, z }))),
  hints: [
    { until: -24, text: 'Se oye a la grada. El Bicho te espera en el campo.' },
    { until: -57, text: 'Cruza el túnel de vestuarios hasta el césped.' },
    { until: -Infinity, text: '¡Vence al Bicho! Salta la onda de su «¡Siuuu!» y ataca cuando descanse.' },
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

export const LEVELS = [CUMBRES, GLACIAR, BOSQUE, CANON, VOLCAN, AURORA, ESTADIO].map((level) => ({
  hearts: [], ...level, coins: coinsOf(level),
}))

/** Sitio de salida en un punto de control: los jugadores, uno al lado del otro. */
export const startOf = (point, player, players) => {
  const gap = players === 4 ? 1.35 : 1.6
  return { ...point, x: point.x + (player - (players - 1) / 2) * gap }
}
