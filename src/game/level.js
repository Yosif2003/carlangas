// El recorrido avanza hacia -z. Medidas en metros.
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
  enemies: [
    { x: 0.5, z: -20.5 }, { x: 2.5, z: -32 }, { x: -2.5, z: -36 }, { x: 0, z: -106.5 },
    { x: -3, z: -132.5 }, { x: 3, z: -133.5 },
  ],
  // Una pista por tramo: se muestra hasta pasar su z.
  hints: [
    { until: -24, text: 'Salta de roca en roca. Mantén pulsado el salto para llegar más lejos.' },
    { until: -40, text: 'Salta contra el borde de piedra clara para trepar.' },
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
    { x: 2, z: -40.5 }, { x: 0, z: -66.2 }, { x: -1.5, z: -111.5 },
    { x: -3, z: -157.5 }, { x: 3, z: -158.5 }, { x: 0, z: -160 },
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

export const LEVELS = [CUMBRES, GLACIAR]

/** Sitio de salida en un punto de control: los jugadores, uno al lado del otro. */
export const startOf = (point, player, players) => ({ ...point, x: point.x + (player - (players - 1) / 2) * 1.6 })
