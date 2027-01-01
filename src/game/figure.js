import { shadeWhole } from './assembler.js'
import { createBikeModel } from './bikeModel.js'
import { createCharacter, TEAMS } from './character.js'

/** El cuerpo de alguien dentro de un nivel, con su moto y sus armas. look: { skin, body, bike, weapons }. */
export function createFigure({ skin, body, bike, weapons }, { seat, label, reflections }) {
  const mount = bike && createBikeModel(bike, reflections)
  const character = createCharacter({ body, skin, reflections, team: TEAMS[seat], label, bike: mount, weapons })
  shadeWhole(character.group)
  if (mount) shadeWhole(mount.group)
  return character
}
