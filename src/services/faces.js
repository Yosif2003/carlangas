import { MOST_FACES, readOwnFaces, writeOwnFaces } from './ownFaces.js'

// Caras de personas de verdad, para ponérselas a cualquier personaje. Unas vienen con el
// juego: sus fotos y su caras.json van en src/caras/, que no se sube al repositorio. Las
// otras las añade cada cual con su foto y se guardan en su navegador (ownFaces.js).
// caras.json: [{ photo, id, label, points, skin, hair, hairStyle }]. points son los rasgos
// en píxeles de la foto: eyes [izquierdo, derecho], hairline, nose, mouth y chin; y en
// width, los píxeles del centro a cada borde de la cara a la altura de eyes, mouth y chin.
const inVite = Boolean(import.meta.env)
const photos = inVite
  ? import.meta.glob('../caras/*.{jpg,jpeg,png,webp}', { eager: true, query: '?url', import: 'default' })
  : {}
const lists = inVite ? import.meta.glob('../caras/caras.json', { eager: true, import: 'default' }) : {}

const included = Object.values(lists).flat()
  .map((face) => ({ ...face, photo: photos[`../caras/${face.photo}`] }))
  .filter(({ photo }) => photo)
let own = readOwnFaces()

export const getFaces = () => [...included, ...own]
export const getOwnFaces = () => own
export const getIncludedFaces = () => included

/** Añade una cara propia o cambia la que tenga su id. Devuelve si se ha podido guardar. */
export function saveOwnFace(face) {
  const known = own.some(({ id }) => id === face.id)
  if (!known && own.length >= MOST_FACES) return false
  const next = known ? own.map((old) => (old.id === face.id ? face : old)) : [...own, face]
  if (!writeOwnFaces(next)) return false
  own = next
  return true
}

export function removeOwnFace(id) {
  own = own.filter((face) => face.id !== id)
  writeOwnFaces(own)
}

/** El personaje con esa cara, sin nada que la tape. Sin cara, el personaje tal cual. */
export const withFace = (body, face) => {
  if (!face) return body
  const { photo, points, skin, hair, hairStyle } = face
  return { ...body, photo, points, skin, hair, hairStyle, beard: false, face: null }
}
