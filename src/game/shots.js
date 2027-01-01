// Flechas y balones en el aire. No depende de three.js, así que se puede probar solo.
const KINDS = {
  arrow: { speed: 17, gravity: 7, size: 0.08, life: 3 },
  ball: { speed: 15, gravity: 11, size: 0.3, life: 3.6, bounce: 0.72 },
}
const STUCK = 1.2 // segundos que una flecha se queda clavada
const BODY = { radius: 0.42, height: 1.75 }

const within = ({ min, max }, { x, y, z }, size) =>
  x + size > min.x && x - size < max.x && y + size > min.y && y - size < max.y && z + size > min.z && z - size < max.z

const touchesBody = ({ pos }, size, player) =>
  Math.hypot(pos.x - player.x, pos.z - player.z) < BODY.radius + size &&
  pos.y > player.y - size && pos.y < player.y + BODY.height + size

/** ¿Hay roca entre dos puntos? */
export function blockedView(boxes, from, to) {
  for (let i = 1; i < 16; i++) {
    const t = i / 16
    const point = { x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t, z: from.z + (to.z - from.z) * t }
    if (boxes.some((box) => within(box, point, 0))) return true
  }
  return false
}

export function createShots(boxes) {
  let list = []

  return {
    get list() {
      return list
    },
    reset() {
      list = []
    },
    /** Dispara de un punto a otro. turn lo desvía a un lado, en radianes. */
    fire(kind, from, to, turn = 0) {
      const { speed, gravity } = KINDS[kind]
      const [dx, dz] = [to.x - from.x, to.z - from.z]
      const distance = Math.max(Math.hypot(dx, dz), 0.5)
      const time = distance / speed
      const angle = Math.atan2(dx, dz) + turn
      list.push({
        kind, pos: { ...from }, time: 0, stuck: false,
        // Apunta un poco más alto para compensar la caída.
        vel: { x: Math.sin(angle) * speed, y: (to.y - from.y) / time + (gravity * time) / 2, z: Math.cos(angle) * speed },
      })
    },
    /** Avanza un instante. players: posiciones. Devuelve a quién le ha dado: [{ hit, from, kind }]. */
    step(players, dt) {
      const hits = []
      for (const shot of list) {
        const { gravity, size, bounce } = KINDS[shot.kind]
        const { pos, vel } = shot
        shot.time += dt
        if (shot.stuck) continue
        const before = { ...pos }
        vel.y -= gravity * dt
        for (const axis of ['x', 'y', 'z']) pos[axis] += vel[axis] * dt
        const box = boxes.find((one) => within(one, pos, size))
        if (box && !bounce) {
          shot.stuck = true
          shot.time = KINDS[shot.kind].life - STUCK
          continue
        }
        if (box) {
          Object.assign(pos, before)
          // Rebota en el suelo o en la pared que haya tocado.
          const axis = before.y - size >= box.max.y - 0.02 ? 'y' : before.x + size <= box.min.x || before.x - size >= box.max.x ? 'x' : 'z'
          vel[axis] *= -bounce
        }
        const hit = players.findIndex((player) => touchesBody(shot, size, player))
        if (hit < 0) continue
        hits.push({ hit, kind: shot.kind, from: { x: pos.x - vel.x, y: pos.y, z: pos.z - vel.z } })
        shot.time = Infinity
      }
      list = list.filter(({ kind, time }) => time < KINDS[kind].life)
      return hits
    },
  }
}
