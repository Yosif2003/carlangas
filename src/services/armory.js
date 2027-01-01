// Hasta qué nivel se ha llegado, que es lo que va abriendo las armas.
import { LEVELS } from '../game/level.js'
import { WEAPONS } from '../game/weapons.js'
import { getBestTime } from './bestTime.js'

const KEY = 'carlangas:passed'
let memory = 0 // por si no hay almacenamiento

/** Cuántos niveles seguidos se han superado: el número del más alto. */
export function getPassed() {
  let saved = memory
  try {
    saved = Math.max(Math.floor(Number(localStorage.getItem(KEY))) || 0, memory)
  } catch {
    // Sin almacenamiento, dura lo que dure la pestaña.
  }
  // Quien ya jugaba antes de que hubiera armas conserva lo que demuestran sus marcas.
  return Math.max(saved, ...LEVELS.map(({ id }, i) => (getBestTime(id) ? i + 1 : 0)))
}

export const unlockedAt = (passed) => WEAPONS.filter(({ level }) => level <= passed).map(({ id }) => id)
export const getWeapons = () => unlockedAt(getPassed())

/** Apunta un nivel superado. Devuelve las armas que se abren con él. */
export function passLevel(levelId) {
  const before = getWeapons()
  memory = Math.max(getPassed(), LEVELS.findIndex(({ id }) => id === levelId) + 1)
  try {
    localStorage.setItem(KEY, String(memory))
  } catch {
    // Sin almacenamiento, dura lo que dure la pestaña.
  }
  return WEAPONS.filter(({ id }) => getWeapons().includes(id) && !before.includes(id))
}
