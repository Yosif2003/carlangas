import { inReach } from './combat.js'
import { createDwarf, hurtDwarf, isAlive, spread, stepDwarf } from './dwarf.js'
import { createDwarfMold } from './dwarfModel.js'

// Más lejos no se distinguen y no se dibujan: antes si la pantalla está partida.
const SEEN = { whole: 60, split: 38 }

/** Todos los enanos vikingos de un nivel. */
export function createHorde(scene, { boxes, enemies }, reflections, split) {
  const seen = split ? SEEN.split : SEEN.whole
  // Un molde para los del hacha y otro para los del arco, si los hay.
  const molds = new Map([false, true].filter((bow) => enemies.some((enemy) => Boolean(enemy.bow) === bow))
    .map((bow) => [bow, createDwarfMold(reflections, bow)]))
  const figures = enemies.map(({ bow }, i) => molds.get(Boolean(bow)).cast(i))
  for (const { group } of figures) scene.add(group)
  let dwarves = []

  return {
    reset() {
      dwarves = enemies.map((enemy) => createDwarf(enemy, boxes))
    },
    /** Avanza un instante. Devuelve lo que pasa: [{ hit: jugador, from }, { growl } o { shot }]. */
    step(players, dt) {
      const events = []
      for (const dwarf of dwarves) {
        const event = stepDwarf(dwarf, players, boxes, dt)
        if (event) events.push({ ...event, from: dwarf.pos })
      }
      spread(dwarves, boxes)
      return events
    },
    /** Cuchillada de un jugador. Devuelve cuántos caen y cuántos solo lo encajan. */
    strike(from, yaw) {
      const result = { kill: 0, hit: 0 }
      dwarves.forEach((dwarf, i) => {
        if (!isAlive(dwarf) || !inReach(from, yaw, dwarf.pos)) return
        result[hurtDwarf(dwarf, from)] += 1
        figures[i].flash()
      })
      return result
    },
    update(dt) {
      dwarves.forEach((dwarf, i) => figures[i].update(dwarf, dt))
    },
    /** Deja a la vista solo los que están cerca de quien mira. */
    follow({ x, z }) {
      dwarves.forEach(({ gone, pos }, i) => {
        figures[i].group.visible = !gone && Math.hypot(pos.x - x, pos.z - z) < seen
      })
    },
    dispose() {
      for (const mold of molds.values()) mold.dispose()
    },
  }
}
