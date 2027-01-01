import * as THREE from 'three'
import { tint } from './assembler.js'
import { ellipsoid, sheet, strands, sweep } from './geometry.js'

// Piezas que comparten los jefes.

/** Mechón de pelo que sigue unos puntos. */
export const lock = (points, size, steps = 10) =>
  strands(sweep(points, (t) => size * Math.min(0.5 + t * 3, 1) * (1 - t ** 2.2 * 0.9), { wide: 1.4, steps, radial: 7 }))

/** Dibujo con letras, para una camiseta o un grito. */
export function lettering(width, height, draw) {
  const canvas = Object.assign(document.createElement('canvas'), { width, height })
  const context = canvas.getContext('2d')
  Object.assign(context, { textAlign: 'center', textBaseline: 'middle', lineJoin: 'round' })
  draw(context)
  const map = new THREE.CanvasTexture(canvas)
  map.colorSpace = THREE.SRGBColorSpace
  map.anisotropy = 8
  return map
}

// Azar repetible para colocar detalles.
export const jitter = (n) => {
  const value = Math.sin(n * 127.1 + 11.7) * 43758.5
  return value - Math.floor(value)
}

/** Lentejuelas: puntos que brillan cada uno a su manera. */
export function sequins() {
  const map = lettering(256, 256, (context) => {
    context.fillStyle = '#6d6d6d'
    context.fillRect(0, 0, 256, 256)
    for (let row = 0; row < 32; row++) {
      for (let i = 0; i < 32; i++) {
        const light = Math.round(120 + jitter(row * 32 + i) * 135)
        context.fillStyle = `rgb(${light} ${light} ${light})`
        context.beginPath()
        context.arc(i * 8 + (row % 2 ? 4 : 0) + 2, row * 8 + 4, 4.1, 0, 7)
        context.fill()
      }
    }
  })
  map.wrapS = map.wrapT = THREE.RepeatWrapping
  return map
}

/** Franjas verticales de dos colores. */
export function stripes([light, dark]) {
  const map = lettering(128, 8, (context) => {
    context.fillStyle = light
    context.fillRect(0, 0, 128, 8)
    context.fillStyle = dark
    context.fillRect(32, 0, 64, 8)
  })
  map.wrapS = map.wrapT = THREE.RepeatWrapping
  return map
}

/** Micrófono con la cabeza arriba. */
export function addMic(add, at, turn) {
  const place = new THREE.Object3D()
  place.position.set(...at)
  place.rotation.set(...turn)
  place.updateMatrix()
  add('dark', new THREE.CylinderGeometry(0.017, 0.013, 0.2, 16).applyMatrix4(place.matrix))
  add('shine', new THREE.SphereGeometry(0.033, 18, 14).translate(0, 0.118, 0).applyMatrix4(place.matrix))
  add('gold', new THREE.TorusGeometry(0.024, 0.006, 8, 20).rotateX(Math.PI / 2).translate(0, 0.094, 0).applyMatrix4(place.matrix))
}

/** Bate de madera que sale de la mano, hacia delante y un poco hacia abajo. */
export function addBat(add, material) {
  const bat = new THREE.LatheGeometry([
    [0, -0.1], [0.03, -0.1], [0.03, -0.075], [0.017, -0.06], [0.018, 0.12], [0.03, 0.34], [0.05, 0.58], [0.053, 0.74], [0.04, 0.81], [0, 0.825],
  ].map(([x, y]) => new THREE.Vector2(x, y)), 22)
  add(material, bat.rotateX(-Math.PI / 2), [0, -0.31, 0], [-0.64, 0, 0])
}

/** Cinco pétalos y un botón, mirando a -z. */
export function addFlower(add, at, size, color, turn = [0, 0, 0]) {
  const place = new THREE.Object3D()
  place.position.set(...at)
  place.rotation.set(...turn)
  place.scale.setScalar(size)
  place.updateMatrix()
  for (let i = 0; i < 5; i++) {
    const petal = ellipsoid(0.42, 0.55, 0.16, 12, 8).translate(0, 0.55, 0).rotateZ((i / 5) * Math.PI * 2)
    add('paint', tint(petal, color).applyMatrix4(place.matrix))
  }
  add('paint', tint(ellipsoid(0.3, 0.3, 0.22, 12, 8).translate(0, 0, -0.1), 0xffc233).applyMatrix4(place.matrix))
}

/** Boca curva de `wide` por `tall`; smile dice cuánto suben las comisuras. */
export const mouthShape = (wide, tall, deep, { y = -0.086, smile = 0.021, bend = 0.03, power = 0.5 } = {}) => sheet(20, 6, (u, v) => {
  const x = (0.5 - u) * wide
  const s = x / (wide / 2)
  return [x, y + s * s * smile + (v - 0.5) * tall * Math.max(1 - s * s, 0.02) ** power, -deep + s * s * bend]
})

/**
 * Una sola superficie lisa a partir de varios elipsoides, sin pliegues donde se juntan.
 * parts: [{ at, size, turn? }]. soft: metros en los que se funden. grow(x, y, z): metros que
 * se hincha (o se hunde, en negativo) cada punto. El centro debe quedar dentro.
 */
export function melt(parts, { soft = 0.024, grow, across = 64, down = 48 } = {}) {
  const local = new THREE.Vector3()
  const shapes = parts.map(({ at, size, turn = [0, 0, 0] }) => ({
    at: new THREE.Vector3(...at), size, undo: new THREE.Quaternion().setFromEuler(new THREE.Euler(...turn)).invert(),
  }))
  const reach = ({ at, size: [a, b, c], undo }, point) => {
    const { x, y, z } = local.copy(point).sub(at).applyQuaternion(undo)
    const near = Math.hypot(x / a, y / b, z / c)
    return near < 0.001 ? -Math.min(a, b, c) : (near * (near - 1)) / Math.hypot(x / a ** 2, y / b ** 2, z / c ** 2)
  }
  const field = (point) => shapes.reduce((best, shape) => {
    const next = reach(shape, point)
    const mix = Math.max(soft - Math.abs(best - next), 0) / soft
    return Math.min(best, next) - (mix * mix * soft) / 4
  }, 1)
  const geometry = new THREE.SphereGeometry(1, across, down)
  const { position, normal } = geometry.attributes
  const [way, point, slope] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()]
  for (let i = 0; i < position.count; i++) {
    way.fromBufferAttribute(position, i).normalize()
    // De fuera adentro hasta tocar la superficie, y luego se afina.
    let far = 0.3
    while (far > 0.01 && field(point.copy(way).multiplyScalar(far)) > 0) far -= 0.01
    let [inside, outside] = [far, far + 0.01]
    for (let n = 0; n < 12; n++) {
      const middle = (inside + outside) / 2
      if (field(point.copy(way).multiplyScalar(middle)) > 0) outside = middle
      else inside = middle
    }
    point.copy(way).multiplyScalar(inside)
    const here = field(point)
    slope.set(...['x', 'y', 'z'].map((axis) => {
      point[axis] += 0.001
      const change = field(point) - here
      point[axis] -= 0.001
      return change
    })).normalize()
    if (grow) point.addScaledVector(slope, grow(point.x, point.y, point.z))
    position.setXYZ(i, ...point)
    normal.setXYZ(i, ...slope)
  }
  return geometry
}

/** Ojo redondo de dibujo animado, mirando a -z. */
export function addEye(add, [x, y, z], size, { iris = 0x4b2c17, lid, look = 0 } = {}) {
  add('paint', tint(ellipsoid(size, size, size * 0.5, 22, 16), 0xfbf7f0), [x, y, z])
  add('paint', tint(ellipsoid(size * 0.5, size * 0.5, size * 0.2, 18, 12), iris), [x + look * size, y, z - size * 0.42])
  add('paint', tint(ellipsoid(size * 0.27, size * 0.27, size * 0.12, 14, 10), 0x0c0a09), [x + look * size, y, z - size * 0.57])
  add('paint', tint(ellipsoid(size * 0.1, size * 0.1, size * 0.08, 8, 6), 0xffffff), [x + look * size - size * 0.16, y + size * 0.18, z - size * 0.64])
  if (lid) {
    add('paint', tint(new THREE.SphereGeometry(1, 22, 8, 0, Math.PI * 2, 0, Math.PI * 0.36).scale(size * 1.08, size * 1.06, size * 0.6), lid), [x, y, z], [0.35, 0, 0])
  }
}
