import { FACES, withFace } from './faces.js'

const KEY = 'carlangas:bodies'
const FACES_KEY = 'carlangas:faces'

// Personajes. Para añadir otro basta con una entrada más:
// - camo: cuatro colores del uniforme; vest, gear y hard: chaleco, correajes y piezas duras.
// - vest.kind: 'plate' (placas) o 'rig' (arnés ligero); back: 'pack', 'radio' o 'water'.
// - head: 'helmet', 'cap', 'boonie', 'beanie' o null; face: 'glasses', 'balaclava', 'paint' o null;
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
]

// Con qué empieza cada jugador, hasta cuatro.
const DEFAULTS = ['bisonte', 'cobra', 'coyote', 'lince']
const find = (id, player) => BODY_SKINS.find((skin) => skin.id === id)
  ?? BODY_SKINS.find((skin) => skin.id === DEFAULTS[player])
const findFace = (id) => FACES.find((face) => face.id === id) ?? null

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
    localStorage.setItem(key, JSON.stringify(items.map((item) => item?.id ?? null)))
  } catch {
    // Sin almacenamiento, la elección dura lo que dure la pestaña.
  }
}

const replace = (items, index, value) => items.map((item, i) => (i === index ? value : item))

let chosen = DEFAULTS.map((_, player) => find(read(KEY)[player], player))
let faces = DEFAULTS.map((_, player) => findFace(read(FACES_KEY)[player]))

/** Personaje de cada jugador (de 0 a 3). */
export const getBodySkin = (player) => chosen[player]

export function setBodySkin(player, id) {
  chosen = replace(chosen, player, find(id, player))
  save(KEY, chosen)
}

/** Cara que lleva cada jugador, o null si usa la del personaje. */
export const getFace = (player) => faces[player]

export function setFace(player, id) {
  faces = replace(faces, player, findFace(id))
  save(FACES_KEY, faces)
}

/** Personaje y cara juntos: lo que se ve en la partida. */
export const getLook = (player) => withFace(chosen[player], faces[player])
