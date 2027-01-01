// Caras de personas de verdad, para ponérselas a cualquier personaje. Las fotos y su
// caras.json van en src/caras/, que no se sube al repositorio; sin esa carpeta, el juego
// no pregunta quién eres.
// caras.json: [{ photo, id, label, points, skin, hair, hairStyle }]. points son los rasgos
// en píxeles de la foto: eyes [izquierdo, derecho], hairline, nose, mouth y chin; y en
// width, los píxeles del centro a cada borde de la cara a la altura de eyes, mouth y chin.
const inVite = Boolean(import.meta.env)
const photos = inVite
  ? import.meta.glob('../caras/*.{jpg,jpeg,png,webp}', { eager: true, query: '?url', import: 'default' })
  : {}
const lists = inVite ? import.meta.glob('../caras/caras.json', { eager: true, import: 'default' }) : {}

export const FACES = Object.values(lists).flat()
  .map((face) => ({ ...face, photo: photos[`../caras/${face.photo}`] }))
  .filter(({ photo }) => photo)

/** El personaje con esa cara, sin nada que la tape. Sin cara, el personaje tal cual. */
export const withFace = (body, face) => {
  if (!face) return body
  const { photo, points, skin, hair, hairStyle } = face
  return { ...body, photo, points, skin, hair, hairStyle, beard: false, face: null }
}
