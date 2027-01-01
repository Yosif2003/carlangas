import { inReach } from './combat.js'
import { createDwarf, hurtDwarf, isAlive, spread, stepDwarf } from './dwarf.js'
import { createDwarfMold } from './dwarfModel.js'

const SEEN = 60 // más lejos no se distinguen y no se dibujan

/** Todos los enanos vikingos de un nivel. */
export function createHorde(scene, { boxes, enemies }, reflections) {
  const mold = createDwarfMold(reflections)
  const figures = enemies.map((_, i) => mold.cast(i))
  for (const { group } of figures) scene.add(group)
  let dwarves = []

  return {
    reset() {
      dwarves = enemies.map((enemy) => createDwarf(enemy, boxes))
    },
    /** Avanza un instante. Devuelve lo que pasa: [{ hit: jugador, from } o { growl }]. */
    step(players, dt) {
      const events = []
      for (const dwarf of dwarves) {
        const event = stepDwarf(dwarf, players, boxes, dt)
        if (event) events.push({ ...event, from: dwarf.pos })
      }
      spread(dwarves, boxes)
      return events
    },
    /** Cuchillada de un jugador. Devuelve 'kill', 'hit' o null si no alcanza a ninguno. */
    strike(from, yaw) {
      let result = null
      dwarves.forEach((dwarf, i) => {
        if (!isAlive(dwarf) || !inReach(from, yaw, dwarf.pos)) return
        const outcome = hurtDwarf(dwarf, from)
        figures[i].flash()
        if (result !== 'kill') result = outcome
      })
      return result
    },
    update(dt) {
      dwarves.forEach((dwarf, i) => figures[i].update(dwarf, dt))
    },
    /** Deja a la vista solo los que están cerca de quien mira. */
    follow({ x, z }) {
      dwarves.forEach(({ gone, pos }, i) => {
        figures[i].group.visible = !gone && Math.hypot(pos.x - x, pos.z - z) < SEEN
      })
    },
    dispose: mold.dispose,
  }
}
