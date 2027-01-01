import { inReach } from './combat.js'
import { createDwarf, hurtDwarf, isAlive, spread, STATES, stepDwarf, TIMES } from './dwarf.js'
import { createDwarfMold } from './dwarfModel.js'
import { hitBody } from './weapons.js'

// Más lejos no se distinguen y no se dibujan: antes si la pantalla está partida.
const SEEN = { whole: 60, split: 38 }
const BODY = { radius: 0.4, height: 1.25 }
const TOLD = 50 // metros a los que alguien necesita saber qué hace un enano
const TRUST = 0.3 // segundos que vale el golpe propio antes de que lo confirme quien los dirige

const round = (value) => Math.round(value * 100) / 100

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
      dwarves = enemies.map((enemy) => ({ ...createDwarf(enemy, boxes), told: null, trust: 0 }))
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
    /** Números de los enanos a los que llega una cuchillada. */
    within: (from, yaw) => dwarves.flatMap((dwarf, i) => (isAlive(dwarf) && inReach(from, yaw, dwarf.pos) ? [i] : [])),
    /** El primero al que le da una bala: { index, distance } o null. */
    aim(from, dir, range, assist) {
      let best = null
      dwarves.forEach((dwarf, index) => {
        if (!isAlive(dwarf)) return
        const distance = hitBody(from, dir, dwarf.pos, BODY.radius, BODY.height, assist)
        if (distance !== null && distance < (best?.distance ?? range)) best = { index, distance }
      })
      return best
    },
    /** Golpea a uno. Devuelve 'kill', 'hit' o null si ya había caído. */
    hurt(index, amount, from) {
      const dwarf = dwarves[index]
      if (!dwarf || !isAlive(dwarf)) return null
      figures[index].flash()
      dwarf.trust = TRUST
      return hurtDwarf(dwarf, from, amount)
    },

    // En una partida en red solo los mueve un jugador: los demás copian lo que cuenta.
    /** Lo que hacen los que están cerca de alguien. De los que ya no están, solo su número. */
    pack: (players) => dwarves.flatMap((dwarf, i) => {
      const { pos, yaw, state, time, health, gone } = dwarf
      if (gone) return [[i]]
      if (!players.some(({ x, z }) => Math.hypot(x - pos.x, z - pos.z) < TOLD)) return []
      return [[i, round(pos.x), round(pos.y), round(pos.z), round(yaw), STATES.indexOf(state), round(time), health]]
    }),
    hear(list) {
      for (const [i, x, y, z, yaw, state, time, health] of list) {
        const dwarf = dwarves[i]
        if (!dwarf || dwarf.gone) continue
        if (x === undefined) dwarf.gone = true
        else if (dwarf.trust <= 0) {
          dwarf.told = { x, y, z, yaw }
          Object.assign(dwarf, { state: STATES[state] ?? 'patrol', time, health })
        }
      }
    },
    /** Entre una noticia y la siguiente, se acercan a donde deben estar. */
    glide(dt) {
      const near = 1 - Math.exp(-14 * dt)
      for (const dwarf of dwarves) {
        const { pos, vel, told } = dwarf
        dwarf.time += dt
        dwarf.trust -= dt
        if (dwarf.state === 'dying' && dwarf.time > TIMES.dying) dwarf.gone = true
        if (dwarf.trust > 0) {
          const slower = Math.exp(-5 * dt)
          for (const axis of ['x', 'z']) {
            pos[axis] += vel[axis] * dt
            vel[axis] *= slower
          }
        } else if (told) {
          for (const axis of ['x', 'y', 'z']) pos[axis] += (told[axis] - pos[axis]) * near
          dwarf.yaw += Math.atan2(Math.sin(told.yaw - dwarf.yaw), Math.cos(told.yaw - dwarf.yaw)) * near
        }
      }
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
