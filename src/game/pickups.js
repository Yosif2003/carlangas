// Monedas, corazones y cajas de munición sueltas por el nivel. No depende de three.js, así
// que se puede probar sola.
const WIDTH = 1.15
const TALL = 2.3 // desde los pies hasta donde llegan las manos
const RESTOCK = 18 // segundos que tarda en volver una caja de munición

/** ¿Alcanza quien tiene los pies en `pos` lo que hay en `item`? */
export const touches = (pos, item) =>
  Math.hypot(pos.x - item.x, pos.z - item.z) < WIDTH && item.y > pos.y - 0.6 && item.y < pos.y + TALL

/** Lo que se puede recoger en un nivel. La munición solo sale si alguien tiene con qué usarla. */
export function createPickups({ coins, hearts, ammo = [] }, armed = false) {
  const items = [
    ...coins.map((at) => ({ kind: 'coin', ...at, taken: false })),
    ...hearts.map(({ x, y, z }) => ({ kind: 'heart', x, y: y + 0.9, z, taken: false })),
    ...(armed ? ammo : []).map(({ x, y, z }) => ({ kind: 'ammo', x, y: y + 0.5, z, taken: false, back: 0 })),
  ]
  return {
    items,
    reset() {
      for (const item of items) item.taken = false
    },
    /**
     * Recoge lo que tocan los jugadores. players: [{ pos, full: lo que ya no les cabe }], con
     * full como { heart, ammo }. Devuelve [{ kind, index, player }].
     */
    collect(players, dt = 0) {
      const found = []
      for (const [index, item] of items.entries()) {
        if (item.taken && item.kind === 'ammo') {
          item.back -= dt
          item.taken = item.back > 0
        }
        if (item.taken) continue
        const player = players.findIndex(({ pos, full }) => touches(pos, item) && !full?.[item.kind])
        if (player < 0) continue
        item.taken = true
        item.back = RESTOCK
        found.push({ kind: item.kind, index, player })
      }
      return found
    },
  }
}
