import * as THREE from 'three'
import { loft } from './geometry.js'
import { texture } from './textures.js'
import { ATTACKS, FLOURISHES, TRICKS } from './tricks.js'

const GRIP = { x: 0.004, y: -0.03, z: -0.082 } // centro del puño
const ANGLE = 0.45 // inclinación de la hoja hacia delante
const TILT = 0.75 // ladeada, para verla de plano y no de canto
const COMBO = 0.9 // segundos para encadenar el siguiente golpe
const REST = { turn: 0, twist: 0, out: 0, lift: 0, hold: 0 }

// Hoja con lomo, plano y bisel afilado. Crece hacia +x y el filo mira a -z.
function bladeGeometry(part) {
  const count = 22
  const length = 0.165
  const stations = Array.from({ length: count + 1 }, (_, i) => {
    const s = i / count
    const drop = Math.max((s - 0.62) / 0.38, 0)
    const belly = Math.max((s - 0.55) / 0.45, 0)
    const back = 0.0135 - drop ** 1.6 * 0.0155
    const edge = -0.0155 + belly ** 2.4 * 0.0135
    const thick = 0.0024 * (1 - s ** 4)
    return { x: s * length, back, edge, grind: edge + (back - edge) * 0.42, thick }
  })
  const positions = []
  const uvs = []
  const quad = (...points) => {
    for (const i of [0, 1, 2, 0, 2, 3]) {
      positions.push(...points[i])
      uvs.push(points[i][0] / 0.08, points[i][2] / 0.08)
    }
  }
  for (let i = 0; i < count; i++) {
    const [a, b] = [stations[i], stations[i + 1]]
    for (const up of [1, -1]) {
      const strip = part === 'edge'
        ? [[a.x, 0, a.edge], [b.x, 0, b.edge], [b.x, up * b.thick, b.grind], [a.x, up * a.thick, a.grind]]
        : [[a.x, up * a.thick, a.grind], [b.x, up * b.thick, b.grind], [b.x, up * b.thick, b.back], [a.x, up * a.thick, a.back]]
      quad(...(up > 0 ? strip.reverse() : strip))
    }
    if (part === 'flat') {
      quad([a.x, a.thick, a.back], [b.x, b.thick, b.back], [b.x, -b.thick, b.back], [a.x, -a.thick, a.back])
    }
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
  geometry.computeVertexNormals()
  return geometry
}

/** Modelo del cuchillo: la hoja crece hacia +x. */
export function createKnifeModel() {
  const group = new THREE.Group()
  const add = (geometry, material, x = 0, y = 0, z = 0) => {
    const mesh = new THREE.Mesh(geometry, material)
    mesh.position.set(x, y, z)
    mesh.castShadow = mesh.receiveShadow = true
    group.add(mesh)
    return mesh
  }
  const metal = (color, roughness, maps) =>
    new THREE.MeshStandardMaterial({ color, roughness, metalness: 1, side: THREE.DoubleSide, ...maps })
  const steel = metal(0xc9d1d6, 0.34, { ...texture('steel'), bumpScale: 0.4 })
  const edge = metal(0xf4f8fa, 0.12)
  const brass = metal(0xd9a441, 0.28)
  const wood = new THREE.MeshStandardMaterial({
    color: 0x8a5a36, roughness: 0.48, bumpScale: 0.8, ...texture('wood'),
  })

  add(bladeGeometry('flat'), steel, 0.062)
  add(bladeGeometry('edge'), edge, 0.062)
  const along = (sections) => loft(sections, 18).rotateY(-Math.PI / 2)
  // Mango con forma para los dedos.
  const handle = along([
    [-0.062, 0.008, 0.007], [-0.058, 0.0125, 0.0105], [-0.046, 0.0145, 0.0115], [-0.03, 0.0125, 0.011],
    [-0.012, 0.0138, 0.0115], [0.006, 0.0125, 0.011], [0.024, 0.0138, 0.0115], [0.042, 0.0125, 0.0105], [0.054, 0.0125, 0.0105],
  ].map(([x, rx, ry]) => ({ z: -x, rx, ry, power: 2.4 })))
  // La veta sigue el mango.
  const { uv } = handle.attributes
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getY(i), uv.getX(i) * 0.6)
  add(handle, wood)
  for (const x of [-0.04, -0.003, 0.034]) {
    add(new THREE.CylinderGeometry(0.0028, 0.0028, 0.0245, 10), brass, x)
  }
  const guard = along([
    [0.052, 0.012, 0.008], [0.053, 0.022, 0.0095], [0.061, 0.0235, 0.0095], [0.063, 0.018, 0.007],
  ].map(([x, rx, ry]) => ({ z: -x, rx, ry, power: 3 })))
  add(guard, brass)
  add(along([
    [-0.07, 0.006, 0.005], [-0.068, 0.0115, 0.0095], [-0.06, 0.0135, 0.0112], [-0.056, 0.012, 0.01],
  ].reverse().map(([x, rx, ry]) => ({ z: x, rx, ry, power: 2.4 }))).rotateY(Math.PI), brass)
  return group
}

/** Lo coloca quieto en el puño de una mano, como hijo suyo. */
export function holdKnife(knife, side) {
  knife.position.set(-side * GRIP.x, GRIP.y, GRIP.z)
  knife.rotation.set(TILT, ANGLE, 0, 'YXZ')
}

// El cuchillo vive en la escena, no en la mano, para poder pasar de una a otra.
export function createKnife() {
  const group = createKnifeModel()
  let trick = null
  let flourishes = 0
  let hits = 0
  let sinceHit = Infinity
  let pose = { ...REST }
  // Lo que queda del truco interrumpido: se va desvaneciendo en vez de saltar.
  let carry = { ...REST }
  let reversed = 0

  const anchors = [-1, 1].map(() => ({ position: new THREE.Vector3(), turn: new THREE.Quaternion() }))
  const local = new THREE.Quaternion()
  const euler = new THREE.Euler()

  const progress = () => (trick ? trick.time / TRICKS[trick.name].duration : 0)

  function start(name) {
    const attack = ATTACKS.includes(name)
    // Un golpe corta un truco, pero no otro golpe.
    if (trick && (!attack || ATTACKS.includes(trick.name))) return false
    const wrapped = Math.atan2(Math.sin(pose.turn), Math.cos(pose.turn))
    carry = { ...pose, turn: wrapped }
    trick = { name, time: 0 }
    return true
  }

  return {
    group,
    start,
    /** Encadena golpes si son seguidos. Devuelve el nombre, o null si aún no toca. */
    attack() {
      const name = ATTACKS[sinceHit < COMBO ? hits % ATTACKS.length : 0]
      if (!start(name)) return null
      hits = ATTACKS.indexOf(name) + 1
      sinceHit = 0
      return name
    },
    /** Hace el siguiente truco de la lista. Devuelve el nombre, o null si hay otro en marcha. */
    flourish() {
      const name = FLOURISHES[flourishes % FLOURISHES.length]
      if (!start(name)) return null
      flourishes += 1
      return name
    },
    cancel() {
      trick = null
      pose = { ...REST }
      carry = { ...REST }
    },
    state: () => ({ name: trick?.name, t: progress() }),
    update(dt, grabbing) {
      sinceHit += dt
      if (trick) {
        trick.time += dt
        if (progress() >= 1) trick = null
      }
      const fade = Math.exp(-16 * dt)
      const goal = trick ? { ...REST, ...TRICKS[trick.name].knife(progress()) } : REST
      for (const name in REST) {
        carry[name] *= fade
        pose[name] = goal[name] + carry[name]
      }
      // Al trepar lo empuña al revés para clavarlo en la roca.
      reversed += ((grabbing ? 1 : 0) - reversed) * (1 - Math.exp(-22 * dt))
    },
    /** Lo coloca en la mano, o entre las dos si va por el aire. */
    attach(hands) {
      hands.forEach(({ group: hand, side }, i) => {
        hand.updateMatrixWorld()
        const { position, turn } = anchors[i]
        position.set(-side * (GRIP.x + pose.out), GRIP.y, GRIP.z - pose.out * 0.6).applyMatrix4(hand.matrixWorld)
        // En la derecha todo va reflejado.
        const spin = pose.turn - reversed * Math.PI
        euler.set(
          side < 0 ? TILT + pose.twist : Math.PI - TILT - pose.twist,
          side < 0 ? ANGLE + spin : Math.PI - ANGLE - spin,
          0, 'YXZ',
        )
        turn.copy(hand.quaternion).multiply(local.setFromEuler(euler))
      })
      const [left, right] = anchors
      group.position.lerpVectors(left.position, right.position, pose.hold)
      group.position.y += pose.lift
      group.quaternion.slerpQuaternions(left.turn, right.turn, Math.min(Math.max(pose.hold, 0), 1))
    },
  }
}
