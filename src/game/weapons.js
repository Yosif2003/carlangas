// Armas de fuego: cuándo disparan, cuánta munición queda y a qué le da una bala. No depende
// de three.js, así que se puede probar solo.

/**
 * level: nivel que hay que superar para tenerla. magazine: balas del cargador; spare: las que
 * se llevan al empezar y most, las que caben. wait: segundos entre disparos; reload, los que
 * tarda en recargar (con `each`, cada cartucho). pellets: perdigones de cada disparo; spread:
 * cuánto se abren, en radianes. damage y boss: daño de cada bala a un enano y a un jefe; una
 * cuchillada hace 1. kick: cuánto levanta la vista, en radianes.
 */
export const WEAPONS = [
  {
    id: 'desert', label: 'Desert', detail: 'Pocas balas, pero de las que tumban', level: 1, magazine: 7, spare: 21, most: 42,
    wait: 0.32, reload: 1.35, pellets: 1, spread: 0.004, range: 75, damage: 2, boss: 0.8, kick: 0.05,
  },
  {
    id: 'spas', label: 'SPAS-12', detail: 'De cerca no deja a nadie en pie', level: 4, magazine: 8, spare: 16, most: 32,
    wait: 0.82, reload: 0.42, each: true, pellets: 9, spread: 0.055, range: 30, damage: 0.5, boss: 0.15, kick: 0.075,
  },
  {
    id: 'ak47', label: 'AK-47', detail: 'Mantén pulsado para la ráfaga', level: 7, magazine: 30, spare: 90, most: 150,
    wait: 0.105, reload: 2.1, auto: true, pellets: 1, spread: 0.016, range: 65, damage: 1, boss: 0.2, kick: 0.013,
  },
]
export const KNIFE = 'knife'
/** Orden de los huecos del inventario. */
export const SLOTS = [KNIFE, ...WEAPONS.map(({ id }) => id)]
export const weaponOf = (id) => WEAPONS.find((weapon) => weapon.id === id)

const DRAW = 0.38 // segundos que tarda en sacarla

/**
 * Inventario de un jugador: el cuchillo y las armas que tenga abiertas. `owned` son sus id.
 */
export function createArsenal(owned) {
  const order = SLOTS.filter((id) => id === KNIFE || owned.includes(id))
  let ammo
  let current
  let wait // segundos hasta poder disparar
  let reloading // segundos que lleva recargando, o null

  const fill = (gun) => {
    const { magazine, each } = weaponOf(current)
    const taken = Math.min(each ? 1 : magazine - gun.loaded, gun.spare)
    gun.loaded += taken
    gun.spare -= taken
  }

  const arsenal = {
    get current() {
      return current
    },
    get weapon() {
      return weaponOf(current) ?? null
    },
    get reloading() {
      return reloading !== null
    },
    /** Lo que enseña el marcador. */
    get view() {
      return { weapon: current, loaded: ammo[current]?.loaded ?? null, spare: ammo[current]?.spare ?? null, reloading: reloading !== null }
    },
    /** ¿No le cabe más munición? */
    get full() {
      return Object.entries(ammo).every(([id, { spare }]) => spare >= weaponOf(id).most)
    },
    reset() {
      ammo = Object.fromEntries(order.slice(1).map((id) => {
        const { magazine, spare } = weaponOf(id)
        return [id, { loaded: magazine, spare }]
      }))
      current = KNIFE
      wait = 0
      reloading = null
    },
    /** Saca un arma. Devuelve si ha cambiado. */
    select(id) {
      if (id === current || !order.includes(id)) return false
      current = id
      wait = DRAW
      reloading = null
      return true
    },
    next: () => arsenal.select(order[(order.indexOf(current) + 1) % order.length]),
    /** Empieza a recargar. Devuelve si hacía falta y había con qué. */
    reload() {
      const gun = ammo[current]
      if (!gun || reloading !== null || gun.loaded === arsenal.weapon.magazine || gun.spare === 0) return false
      reloading = 0
      return true
    },
    /**
     * Aprieta el gatillo. pressed: acaba de pulsar; held: lo mantiene. Devuelve 'shot',
     * 'dry' si no quedan balas, o null.
     */
    pull(pressed, held) {
      const gun = ammo[current]
      if (!gun || wait > 0 || !(pressed || (held && arsenal.weapon.auto))) return null
      // La escopeta puede disparar a medio recargar.
      if (reloading !== null && !(arsenal.weapon.each && pressed && gun.loaded > 0)) return null
      if (gun.loaded === 0) return pressed && gun.spare === 0 ? 'dry' : null
      reloading = null
      gun.loaded -= 1
      wait = arsenal.weapon.wait
      return 'shot'
    },
    /** Avanza el tiempo. Devuelve 'reload' si empieza sola, 'shell' y 'loaded' al meter balas, o null. */
    step(dt) {
      wait = Math.max(wait - dt, 0)
      const gun = ammo[current]
      if (!gun) return null
      // Vacía, se recarga sola: con los dedos en la pantalla no da tiempo a pedirlo.
      if (gun.loaded === 0 && wait === 0 && arsenal.reload()) return 'reload'
      if (reloading === null) return null
      reloading += dt
      const { reload, each, magazine } = arsenal.weapon
      if (reloading < reload) return null
      fill(gun)
      reloading = each && gun.loaded < magazine && gun.spare > 0 ? 0 : null
      return reloading === null ? 'loaded' : 'shell'
    },
    /** Una caja de munición: un cargador para cada arma. Devuelve si cabía algo. */
    refill() {
      let taken = false
      for (const [id, gun] of Object.entries(ammo)) {
        const { magazine, most } = weaponOf(id)
        if (gun.spare >= most) continue
        gun.spare = Math.min(gun.spare + magazine, most)
        taken = true
      }
      return taken
    },
  }
  arsenal.reset()
  return arsenal
}

/** Hacia dónde mira alguien, de largo 1. Con pitch positivo mira hacia abajo. */
export const lookingAt = ({ yaw, pitch }) => ({
  x: -Math.sin(yaw) * Math.cos(pitch), y: -Math.sin(pitch), z: -Math.cos(yaw) * Math.cos(pitch),
})

/** Abre una dirección hasta `spread` radianes, al azar. */
export function scatterFrom(dir, spread, random = Math.random) {
  const angle = random() * Math.PI * 2
  const off = Math.sqrt(random()) * spread
  // Dos direcciones perpendiculares: una a los lados y otra hacia arriba.
  const flat = Math.hypot(dir.x, dir.z) || 1
  const side = { x: dir.z / flat, z: -dir.x / flat }
  const up = { x: -dir.y * (dir.x / flat), y: flat, z: -dir.y * (dir.z / flat) }
  const [a, b] = [Math.cos(angle) * off, Math.sin(angle) * off]
  const x = dir.x + side.x * a + up.x * b
  const y = dir.y + up.y * b
  const z = dir.z + side.z * a + up.z * b
  const length = Math.hypot(x, y, z)
  return { x: x / length, y: y / length, z: z / length }
}

/** Primera caja que toca una bala. Devuelve { distance, normal } o null. */
export function hitRock(boxes, from, dir, range) {
  let best = null
  for (const { min, max } of boxes) {
    let [enter, leave, axis] = [0, best?.distance ?? range, null]
    for (const name of ['x', 'y', 'z']) {
      if (Math.abs(dir[name]) < 1e-9) {
        if (from[name] < min[name] || from[name] > max[name]) leave = -1
        continue
      }
      const sides = [(min[name] - from[name]) / dir[name], (max[name] - from[name]) / dir[name]]
      const near = Math.min(...sides)
      if (near > enter) [enter, axis] = [near, name]
      leave = Math.min(leave, Math.max(...sides))
    }
    if (enter > leave || !axis) continue
    best = { distance: enter, normal: { x: 0, y: 0, z: 0, [axis]: -Math.sign(dir[axis]) } }
  }
  return best
}

/**
 * ¿A qué distancia le da una bala a un cuerpo de pie en `feet`? `assist` perdona unos
 * radianes: el blanco se ensancha cuanto más lejos está. Devuelve null si no le da.
 */
export function hitBody(from, dir, feet, radius, height, assist = 0) {
  const flat = dir.x ** 2 + dir.z ** 2
  const [dx, dz] = [feet.x - from.x, feet.z - from.z]
  // Punto de la trayectoria que pasa más cerca del eje del cuerpo.
  const near = flat > 1e-9 ? (dx * dir.x + dz * dir.z) / flat : 0
  if (near < 0 && Math.hypot(dx, dz) > radius) return null
  const along = Math.max(near, 0)
  const room = radius + along * assist
  const aside = Math.hypot(from.x + dir.x * along - feet.x, from.z + dir.z * along - feet.z)
  const y = from.y + dir.y * along
  if (aside > room || y < feet.y - along * assist || y > feet.y + height + along * assist) return null
  return Math.max(along - radius, 0)
}
