// Monedas y corazones sueltos por el nivel. No depende de three.js, así que se puede probar
// sola.
const WIDTH = 1.15
const TALL = 2.3 // desde los pies hasta donde llegan las manos

/** ¿Alcanza quien tiene los pies en `pos` lo que hay en `item`? */
export const touches = (pos, item) =>
  Math.hypot(pos.x - item.x, pos.z - item.z) < WIDTH && item.y > pos.y - 0.6 && item.y < pos.y + TALL

/** Lo que se puede recoger en un nivel. */
export function createPickups({ coins, hearts }) {
  const items = [
    ...coins.map((at) => ({ kind: 'coin', ...at, taken: false })),
    ...hearts.map(({ x, y, z }) => ({ kind: 'heart', x, y: y + 0.9, z, taken: false })),
  ]
  return {
    items,
    reset() {
      for (const item of items) item.taken = false
    },
    /** Recoge lo que tocan los jugadores. players: [{ pos, full: no le caben más corazones }]. */
    collect(players) {
      const found = []
      for (const item of items) {
        if (item.taken) continue
        const player = players.findIndex(({ pos, full }) => touches(pos, item) && !(item.kind === 'heart' && full))
        if (player < 0) continue
        item.taken = true
        found.push({ kind: item.kind, player })
      }
      return found
    },
  }
}
