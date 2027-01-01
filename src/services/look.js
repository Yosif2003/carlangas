// El aspecto de alguien, para mandarlo a los demás móviles de una partida en red. De una
// foto propia viaja el recorte de la cara; de las que vienen con el juego, solo su nombre.
import { BODY_SKINS, getBodySkin, getFace } from './bodySkin.js'
import { getIncludedFaces, getOwnFaces, withFace } from './faces.js'
import { BIKES, getBike } from './garage.js'
import { getHandSkin, HAND_SKINS } from './handSkin.js'
import { isFace } from './ownFaces.js'

const find = (list, id) => list.find((item) => item.id === id)

/** El de quien juega en este dispositivo. */
export function packLook() {
  const face = getFace(0)
  return {
    body: getBodySkin(0).id, hand: getHandSkin(0).id, bike: getBike()?.id ?? null,
    face: getOwnFaces().includes(face) ? face : face?.id ?? null,
  }
}

/** Lo que llega de otro móvil: { face, body, skin, bike }. Lo que falte o no valga se cambia por lo de siempre. */
export function readLook(data) {
  const sent = data?.face
  const face = typeof sent === 'string' ? find(getIncludedFaces(), sent) : isFace(sent) ? sent : null
  return {
    face,
    body: withFace(find(BODY_SKINS, data?.body) ?? BODY_SKINS[0], face),
    skin: find(HAND_SKINS, data?.hand) ?? HAND_SKINS[0],
    bike: find(BIKES, data?.bike) ?? null,
  }
}
