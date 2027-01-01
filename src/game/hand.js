import * as THREE from 'three'
import { loft } from './geometry.js'
import { texture, uniformName } from './textures.js'

const NAIL = new THREE.Color(0xe8b3a0)
const RELIEF = { finger: 1.2, skin: 0.8, leather: 1.6, bandage: 2, cloth: 1.6, camo: 1.4, cordura: 2 }

const surface = (name, color, [x, y] = [1, 1], roughness = 0.75) =>
  new THREE.MeshStandardMaterial({ color, roughness, bumpScale: RELIEF[name.split(':')[0]], ...texture(name, x, y) })

/** Materiales de las manos según la skin elegida; la piel es la del personaje. */
export function createHandMaterials(skin, body) {
  const part = (name) => {
    const kind = skin.texture[name]
    const bare = kind === 'skin'
    return surface(bare && name !== 'palm' ? 'finger' : kind, bare ? body.skin : skin[name], [1, 1], bare ? 0.58 : 0.72)
  }
  return {
    palm: part('palm'),
    fingers: part('fingers'),
    tips: part('tips'),
    nail: skin.texture.tips === 'skin' && new THREE.MeshStandardMaterial({
      color: NAIL.clone().lerp(new THREE.Color(body.skin), 0.55), roughness: 0.5,
    }),
    strap: skin.strap && surface(skin.texture.palm, skin.strap, [2, 0.3]),
  }
}

/** Materiales de la manga del uniforme, para verla en primera persona. */
export function createSleeveMaterials(body, team) {
  return {
    sleeve: surface(uniformName(body), 0xffffff, [1, 1.3], 0.95),
    cuff: surface('cordura', body.gear, [2, 0.6], 0.9),
    band: surface('cloth', team, [2, 0.4], 0.85),
  }
}

// Falange de largo `length`, con las articulaciones algo más anchas.
function phalanx(length, start, end, last) {
  const middle = (start + end) / 2
  const at = (z, r) => ({ z, rx: r, ry: r * 0.94 })
  return loft([
    at(start * 0.95, start * 0.3),
    at(start * 0.7, start * 0.74),
    at(start * 0.3, start * 0.98),
    at(-start * 0.2, start * 1.04),
    at(-length * 0.35, middle * 0.97),
    at(-length * 0.7, middle * (last ? 1.02 : 0.95)),
    at(-length, end * 1.03),
    at(-length - end * 0.5, end * 0.86),
    at(-length - end * 0.85, end * 0.5),
    at(-length - end, end * 0.08),
  ], 14)
}

// Una mano con su antebrazo. El origen está en la muñeca, los dedos apuntan a -z
// y el dorso mira a +y. side: -1 izquierda, 1 derecha. Sin manga si faltan sus materiales.
export function createHand(side, materials) {
  const group = new THREE.Group()
  const add = (parent, geometry, material, x = 0, y = 0, z = 0) => {
    const mesh = new THREE.Mesh(geometry, material)
    mesh.position.set(x, y, z)
    mesh.castShadow = mesh.receiveShadow = true
    parent.add(mesh)
    return mesh
  }

  if (materials.sleeve) {
    // Manga con arrugas que se aprietan cerca del puño.
    const sleeve = Array.from({ length: 30 }, (_, i) => {
      const t = i / 29
      const fold = Math.sin(t * 34 + Math.sin(t * 9) * 2) * 0.0035 * (1.3 - t)
      const radius = 0.05 + t * 0.026 + fold
      return { z: 0.6 - (1 - t) * 0.54, rx: radius * 1.04, ry: radius * 0.96, y: fold * 0.6 }
    }).reverse()
    add(group, loft(sleeve, 24), materials.sleeve)
    add(group, loft([
      { z: 0.085, rx: 0.045, ry: 0.041 }, { z: 0.08, rx: 0.051, ry: 0.047 }, { z: 0.06, rx: 0.053, ry: 0.049 },
      { z: 0.035, rx: 0.05, ry: 0.046 }, { z: 0.029, rx: 0.045, ry: 0.041 }, { z: 0.034, rx: 0.036, ry: 0.032 },
    ], 24), materials.cuff)
    // Brazalete con el color del jugador y cierre del puño.
    add(group, loft([
      { z: 0.26, rx: 0.056, ry: 0.052 }, { z: 0.256, rx: 0.067, ry: 0.062 }, { z: 0.214, rx: 0.065, ry: 0.06 }, { z: 0.21, rx: 0.054, ry: 0.05 },
    ], 24), materials.band)
    add(group, new THREE.BoxGeometry(0.03, 0.006, 0.034), materials.cuff, 0, 0.049, 0.058)
  }

  add(group, loft([
    { z: 0.06, rx: 0.029, ry: 0.022 },
    { z: 0.02, rx: 0.029, ry: 0.021 },
    { z: -0.005, rx: 0.032, ry: 0.021, power: 2.2 },
    { z: -0.035, rx: 0.039, ry: 0.021, power: 2.5 },
    { z: -0.065, rx: 0.0425, ry: 0.0185, power: 2.8, y: 0.001 },
    { z: -0.085, rx: 0.042, ry: 0.015, power: 2.8, y: 0.001 },
    { z: -0.096, rx: 0.038, ry: 0.01, power: 2.5 },
    { z: -0.1, rx: 0.03, ry: 0.004 },
  ], 26), materials.palm)
  const thenar = add(group, new THREE.SphereGeometry(1, 16, 12), materials.palm, -side * 0.025, -0.009, -0.028)
  thenar.scale.set(0.018, 0.016, 0.034)
  thenar.rotation.y = side * 0.4
  if (materials.strap) {
    add(group, loft([
      { z: -0.05, rx: 0.041, ry: 0.0195, power: 2.7 }, { z: -0.052, rx: 0.0435, ry: 0.0215, power: 2.7 },
      { z: -0.07, rx: 0.0445, ry: 0.0205, power: 2.8 }, { z: -0.072, rx: 0.042, ry: 0.018, power: 2.8 },
    ], 26), materials.strap)
  }

  const nail = (parent, radius, length) => {
    if (!materials.nail) return
    const mesh = add(parent, new THREE.SphereGeometry(1, 12, 8), materials.nail, 0, radius * 0.78, -length * 0.95)
    mesh.scale.set(radius * 0.68, radius * 0.24, radius * 1.05)
    mesh.rotation.x = -0.12
  }

  const fingers = [0.032, 0.011, -0.011, -0.031].map((offset, i) => {
    const [length, radius] = [[0.036, 0.0108], [0.041, 0.0112], [0.038, 0.0106], [0.029, 0.0094]][i]
    const base = new THREE.Group()
    base.position.set(-side * offset, 0.002, -0.084 - [0.002, 0.005, 0.002, -0.005][i])
    base.rotation.y = side * offset * 2
    const middle = new THREE.Group()
    middle.position.z = -length
    const tip = new THREE.Group()
    tip.position.z = -length * 0.66
    add(base, phalanx(length, radius, radius * 0.94), materials.fingers)
    add(middle, phalanx(length * 0.66, radius * 0.94, radius * 0.88), materials.tips)
    add(tip, phalanx(length * 0.44, radius * 0.88, radius * 0.84, true), materials.tips)
    nail(tip, radius * 0.86, length * 0.44)
    middle.add(tip)
    base.add(middle)
    group.add(base)
    return { base, middle, tip }
  })

  const thumb = new THREE.Group()
  thumb.position.set(-side * 0.036, -0.006, -0.036)
  add(thumb, phalanx(0.034, 0.0135, 0.0118), materials.fingers)
  const thumbTip = new THREE.Group()
  thumbTip.position.z = -0.034
  add(thumbTip, phalanx(0.022, 0.0118, 0.0108, true), materials.tips)
  nail(thumbTip, 0.011, 0.022)
  thumb.add(thumbTip)
  group.add(thumb)

  return {
    side,
    group,
    /** Dobla los dedos: 0 abiertos, 1,4 puño. index: el índice, si va distinto. */
    curl(amount, index = amount) {
      fingers.forEach(({ base, middle, tip }, i) => {
        const bend = i ? amount : index
        base.rotation.x = -bend * (0.84 + i * 0.05)
        middle.rotation.x = -bend * 1.05
        tip.rotation.x = -bend * 0.6
      })
      thumb.rotation.set(-amount * 0.42, side * (0.78 - amount * 0.28), 0)
      thumbTip.rotation.set(-amount * 0.25, -side * amount * 0.35, 0)
    },
  }
}
