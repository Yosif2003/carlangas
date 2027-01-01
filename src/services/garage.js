// Monedas ahorradas y motos compradas. Son de todos los que juegan en este equipo.
const KEYS = { coins: 'carlangas:coins', owned: 'carlangas:bikes', current: 'carlangas:bike' }

/** speed: metros por segundo; fuel: segundos de vuelo con el depósito lleno. */
export const BIKES = [
  { id: 'avispa', label: 'Avispa', detail: 'Ligera y barata', price: 60, speed: 13, fuel: 6, paint: 0xffc233, trim: 0x1c1d20, glow: 0x59d8ff },
  { id: 'halcon', label: 'Halcón', detail: 'Más rápida y con más depósito', price: 160, speed: 16, fuel: 9, paint: 0x2f78c4, trim: 0xe9edf0, glow: 0x7dffb0 },
  { id: 'trueno', label: 'Trueno', detail: 'La que nadie alcanza', price: 320, speed: 20, fuel: 13, paint: 0xb3202c, trim: 0x16171a, glow: 0xffa53d },
]

const memory = new Map() // por si no hay almacenamiento
const read = (key) => {
  try {
    return localStorage.getItem(key)
  } catch {
    return memory.get(key) ?? null
  }
}
const write = (key, value) => {
  memory.set(key, value)
  try {
    localStorage.setItem(key, value)
  } catch {
    // Sin almacenamiento, dura lo que dure la pestaña.
  }
}

export const getCoins = () => Math.max(Math.floor(Number(read(KEYS.coins))) || 0, 0)

/** Guarda monedas y devuelve cuántas hay ahora. */
export function addCoins(amount) {
  const total = getCoins() + amount
  write(KEYS.coins, String(total))
  return total
}

export const getOwned = () => (read(KEYS.owned) ?? '').split(',').filter((id) => BIKES.some((bike) => bike.id === id))

/** Moto con la que se juega, o null si todavía no hay ninguna. */
export function getBike() {
  const owned = getOwned()
  const id = owned.includes(read(KEYS.current)) ? read(KEYS.current) : owned.at(-1)
  return BIKES.find((bike) => bike.id === id) ?? null
}

export const chooseBike = (id) => write(KEYS.current, id)

/** Compra una moto y la deja elegida. Devuelve false si no alcanza o ya es vuestra. */
export function buyBike(id) {
  const bike = BIKES.find((one) => one.id === id)
  if (getOwned().includes(id) || getCoins() < bike.price) return false
  write(KEYS.owned, [...getOwned(), id].join(','))
  addCoins(-bike.price)
  chooseBike(id)
  return true
}

/** La siguiente moto que se puede comprar ya con lo ahorrado, o null. */
export const affordable = () =>
  BIKES.filter(({ id, price }) => !getOwned().includes(id) && price <= getCoins()).at(-1) ?? null
