// Golpes cuerpo a cuerpo. No depende de three.js, así que se puede probar solo.
export const HEARTS = 5
const KNIFE_REACH = 2.2
const ARC = Math.cos(0.95) // media apertura del golpe, hacia los lados

/** ¿Alcanza un golpe dado desde `from`, mirando hacia yaw, a quien está en `target`? */
export function inReach(from, yaw, target, reach = KNIFE_REACH) {
  const [dx, dz] = [target.x - from.x, target.z - from.z]
  const distance = Math.hypot(dx, dz)
  if (distance > reach || Math.abs(target.y - from.y) > 1.5) return false
  // Pegado al cuerpo siempre acierta.
  return distance < 0.5 || (-Math.sin(yaw) * dx - Math.cos(yaw) * dz) / distance > ARC
}

/** Dirección, de largo 1, en la que se empuja a quien recibe un golpe. */
export function pushFrom(from, target) {
  const [dx, dz] = [target.x - from.x, target.z - from.z]
  const distance = Math.hypot(dx, dz)
  return distance > 0.01 ? { x: dx / distance, z: dz / distance } : { x: 0, z: 1 }
}
