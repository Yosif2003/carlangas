import { getFaces, withFace } from './faces.js'

const KEY = 'carlangas:bodies'
const FACES_KEY = 'carlangas:faces'

// Personajes. Para añadir otro basta con una entrada más:
// - camo: cuatro colores del uniforme; vest (o null), gear y hard: chaleco, correajes y piezas duras.
// - pattern: estampado del uniforme: 'camo' si no se dice, 'plain', 'stripes', 'tiger', 'grid',
//   'flowers', 'steps' o 'charro'; pants: color del pantalón, si es liso.
// - vest.kind: 'plate' (placas) o 'rig' (arnés ligero); back: 'pack', 'radio', 'water', 'swords',
//   'cape' o null.
// - head: 'helmet', 'cap', 'boonie', 'beanie', 'sombrero', 'straw', 'horns', 'headband', 'plumes',
//   'ears' o null; face: 'glasses', 'balaclava', 'paint', 'mask' o null;
//   hairStyle: 'short', 'quiff', 'curtains', 'curls', 'ponytail', 'braid' o 'bun'. goggles, headset y beard: sí o no.
export const BODY_SKINS = [
  {
    id: 'bisonte', label: 'Bisonte', detail: 'Hombre, bosque', build: 'male',
    camo: ['#55603a', '#7d7347', '#33401f', '#20241a'], vest: { kind: 'plate', color: '#5a6240' },
    gear: '#4b5236', hard: '#4a5138', boots: '#4a3a29', skin: '#d39a72', hair: '#5a3520', hairStyle: 'short',
    beard: true, head: 'helmet', face: null, goggles: true, headset: true, back: 'pack',
  },
  {
    id: 'coyote', label: 'Coyote', detail: 'Hombre, desierto', build: 'male',
    camo: ['#c4a878', '#a58658', '#d9c49a', '#7d6242'], vest: { kind: 'rig', color: '#a98a5c' },
    gear: '#8f744c', hard: '#6f5a3c', boots: '#9a7648', skin: '#80502f', hair: '#1a1210', hairStyle: 'short',
    beard: false, head: 'cap', face: 'glasses', headset: true, back: 'water', scarf: '#8a6f4a',
  },
  {
    id: 'cuervo', label: 'Cuervo', detail: 'Hombre, ciudad de noche', build: 'male',
    camo: ['#3a3f45', '#25292e', '#565c63', '#15181b'], vest: { kind: 'plate', color: '#2b2f34' },
    gear: '#24282c', hard: '#1d2023', boots: '#1e1d1d', skin: '#e0ad88', hair: '#1a1210', hairStyle: 'short',
    beard: false, head: 'helmet', face: 'balaclava', goggles: true, headset: false, back: 'radio',
  },
  {
    id: 'cobra', label: 'Cobra', detail: 'Mujer, operaciones nocturnas', build: 'female',
    camo: ['#45313a', '#2a2228', '#64434c', '#171317'], vest: { kind: 'plate', color: '#332b30' },
    gear: '#2c2529', hard: '#201c1f', boots: '#211c1c', skin: '#b87850', hair: '#1c1213', hairStyle: 'ponytail',
    beard: false, head: null, face: 'paint', headset: true, back: 'radio',
  },
  {
    id: 'lince', label: 'Lince', detail: 'Mujer, nieve', build: 'female',
    camo: ['#dfe5e8', '#a9b4bd', '#f4f6f7', '#737f8a'], vest: { kind: 'plate', color: '#b9c2c8' },
    gear: '#8d989f', hard: '#68737b', boots: '#5d5a56', skin: '#eab894', hair: '#d9a957', hairStyle: 'braid',
    beard: false, head: 'beanie', face: 'glasses', headset: false, back: 'pack', scarf: '#8d989f',
  },
  {
    id: 'jaguar', label: 'Jaguar', detail: 'Mujer, selva', build: 'female',
    camo: ['#4d6b3c', '#2f4a2b', '#8a7a45', '#3b2f20'], vest: { kind: 'rig', color: '#6b5b3a' },
    gear: '#5a4c32', hard: '#40382a', boots: '#57402a', skin: '#6f4329', hair: '#20130f', hairStyle: 'bun',
    beard: false, head: 'boonie', face: null, headset: false, back: 'water', scarf: '#3f5a34',
  },
  {
    id: 'gallo', label: 'Gallo', detail: 'Hombre, charro de gala', build: 'male', pattern: 'charro',
    camo: ['#1a1b21', '#d9a93a', '#8f1f2b', '#efe6d2'], vest: null,
    gear: '#3a2417', hard: '#c9982f', boots: '#3a2417', skin: '#b87f58', hair: '#17110f', hairStyle: 'short',
    beard: false, head: 'sombrero', face: null, headset: false, back: null, scarf: '#c0202f',
  },
  {
    id: 'oso', label: 'Oso', detail: 'Hombre, vikingo del norte', build: 'male', pattern: 'plain',
    camo: ['#5d4630', '#4d3a28', '#8a6f4a', '#33261b'], pants: '#3b3a3c', vest: { kind: 'rig', color: '#7a4f2d' },
    gear: '#4a3120', hard: '#8d949a', boots: '#3d2a1c', skin: '#e2b08c', hair: '#c9863a', hairStyle: 'short',
    beard: true, head: 'horns', face: null, headset: false, back: 'cape', scarf: '#7d6f5c',
  },
  {
    id: 'tigre', label: 'Tigre', detail: 'Hombre, estrella de la lucha', build: 'male', pattern: 'tiger',
    camo: ['#e8842a', '#1d1714', '#fff1d0', '#1d1714'], pants: '#8f1a25', vest: null,
    gear: '#1d1714', hard: '#d9a93a', boots: '#f3e6c8', skin: '#a86c45', hair: '#17110f', hairStyle: 'short',
    beard: false, head: null, face: 'mask', headset: false, back: 'cape', scarf: '#b3202c',
  },
  {
    id: 'puma', label: 'Puma', detail: 'Hombre, diez del barrio', build: 'male', pattern: 'stripes',
    camo: ['#1f8f5a', '#f3f0e4', '#1f8f5a', '#f3f0e4'], pants: '#14603c', vest: null,
    gear: '#f3f0e4', hard: '#2a2d30', boots: '#1b1c1f', skin: '#7a4a2e', hair: '#17110f', hairStyle: 'quiff',
    beard: false, head: 'headband', face: null, headset: false, back: null,
  },
  {
    id: 'pantera', label: 'Pantera', detail: 'Mujer, ninja de medianoche', build: 'female', pattern: 'plain',
    camo: ['#24252d', '#1a1b21', '#33343e', '#111216'], vest: { kind: 'rig', color: '#1a1b21' },
    gear: '#15161a', hard: '#2b2d33', boots: '#15161a', skin: '#d69f78', hair: '#121014', hairStyle: 'ponytail',
    beard: false, head: 'headband', face: 'balaclava', headset: false, back: 'swords', scarf: '#b3202c',
  },
  {
    id: 'iguana', label: 'Iguana', detail: 'Mujer, domingo de playa', build: 'female', pattern: 'flowers',
    camo: ['#1fa3a0', '#ff6f91', '#fff1d0', '#ffc233'], pants: '#e9dcc0', vest: null,
    gear: '#e3c27c', hard: '#f4512c', boots: '#c98a4b', skin: '#9a5f3c', hair: '#2a1712', hairStyle: 'braid',
    beard: false, head: 'straw', face: 'glasses', headset: false, back: null,
  },
  {
    id: 'gata', label: 'Gata', detail: 'Mujer, partida nocturna', build: 'female', pattern: 'grid',
    camo: ['#1d1548', '#ff4fd0', '#39e6ff', '#2a1f66'], vest: null,
    gear: '#2a1f66', hard: '#3a2c86', boots: '#f3f0ff', skin: '#f0c4a4', hair: '#e85fb4', hairStyle: 'ponytail',
    beard: false, head: 'ears', face: null, headset: true, back: 'pack',
  },
  {
    id: 'quetzal', label: 'Quetzal', detail: 'Mujer, guerrera del sol', build: 'female', pattern: 'steps',
    camo: ['#f0e2c0', '#d9a93a', '#1fa38f', '#b3303a'], pants: '#8f2a33', vest: null,
    gear: '#b07a2c', hard: '#d9a93a', boots: '#8a5a2f', skin: '#a06840', hair: '#17110f', hairStyle: 'braid',
    beard: false, head: 'plumes', face: 'paint', headset: false, back: null, scarf: '#1fa38f',
  },
]

// Con qué empieza cada jugador, hasta cuatro.
const DEFAULTS = ['bisonte', 'cobra', 'coyote', 'lince']
const find = (id, player) => BODY_SKINS.find((skin) => skin.id === id)
  ?? BODY_SKINS.find((skin) => skin.id === DEFAULTS[player])
const findFace = (id) => getFaces().find((face) => face.id === id) ?? null

function read(key) {
  try {
    const saved = JSON.parse(localStorage.getItem(key))
    return Array.isArray(saved) ? saved : []
  } catch {
    return []
  }
}

function save(key, items) {
  try {
    localStorage.setItem(key, JSON.stringify(items))
  } catch {
    // Sin almacenamiento, la elección dura lo que dure la pestaña.
  }
}

const replace = (items, index, value) => items.map((item, i) => (i === index ? value : item))

let chosen = DEFAULTS.map((_, player) => find(read(KEY)[player], player))
let faces = DEFAULTS.map((_, player) => read(FACES_KEY)[player] ?? null) // solo los id

/** Personaje de cada jugador (de 0 a 3). */
export const getBodySkin = (player) => chosen[player]

export function setBodySkin(player, id) {
  chosen = replace(chosen, player, find(id, player))
  save(KEY, chosen.map((skin) => skin.id))
}

/** Cara que lleva cada jugador, o null si usa la del personaje. */
export const getFace = (player) => findFace(faces[player])

export function setFace(player, id) {
  faces = replace(faces, player, findFace(id)?.id ?? null)
  save(FACES_KEY, faces)
}

/** Personaje y cara juntos: lo que se ve en la partida. */
export const getLook = (player) => withFace(chosen[player], getFace(player))
