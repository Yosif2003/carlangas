import * as THREE from 'three'
import { copyBody, createAssembler, fuse, shadeWhole, tint } from './assembler.js'
import { TIMES } from './dwarf.js'
import { box, column, ellipsoid, strands, sweep } from './geometry.js'
import { texture } from './textures.js'

const HIP = 0.38
const SHOULDER = 0.77
const ELBOW = -0.17

// Cada enano lleva una de estas combinaciones.
const LOOKS = [
  { beard: 0xa8451d, tunic: 0x7d2c26, shield: 0x9a3429, fur: 0x6b5238 },
  { beard: 0xd6ad57, tunic: 0x2d5272, shield: 0x2f5f86, fur: 0x8a8378 },
  { beard: 0x9a9890, tunic: 0x42603a, shield: 0x4f6f3a, fur: 0x4a3a2c },
]

const dome = (x, y, z, open = 0.5) =>
  new THREE.SphereGeometry(1, 32, 14, 0, Math.PI * 2, 0, Math.PI * open).scale(x, y, z)
const ring = (radius, thickness) => new THREE.TorusGeometry(radius, thickness, 8, 32)
const lock = (points, size, steps = 12) =>
  strands(sweep(points, (t) => size * Math.min(0.6 + t * 3, 1) * (1 - t ** 3 * 0.8), { wide: 1.2, steps, radial: 7 }))

function addBody(add) {
  add('mail', column([
    { y: 0.86, rx: 0.09, rz: 0.09 }, { y: 0.83, rx: 0.19, rz: 0.13 }, { y: 0.76, rx: 0.235, rz: 0.17 }, { y: 0.64, rx: 0.245, rz: 0.205, z: -0.015 },
    { y: 0.52, rx: 0.255, rz: 0.225, z: -0.025 }, { y: 0.42, rx: 0.235, rz: 0.2, z: -0.015 }, { y: 0.38, rx: 0.15, rz: 0.14 },
  ], { tile: 0.16, radial: 34, steps: 4 }))
  add('tunic', column([
    { y: 0.475, rx: 0.235, rz: 0.205, z: -0.02 }, { y: 0.44, rx: 0.262, rz: 0.228, z: -0.02 }, { y: 0.35, rx: 0.275, rz: 0.235, z: -0.012 }, { y: 0.25, rx: 0.295, rz: 0.25 }, { y: 0.245, rx: 0.27, rz: 0.225 },
  ], { tile: 0.25, radial: 40, steps: 3, folds: 0.06 }))
  add('gold', column([
    { y: 0.266, rx: 0.295, rz: 0.251 }, { y: 0.262, rx: 0.311, rz: 0.266 }, { y: 0.243, rx: 0.313, rz: 0.268 }, { y: 0.238, rx: 0.285, rz: 0.24 },
  ], { radial: 40, steps: 1 }))
  add('leather', column([
    { y: 0.505, rx: 0.255, rz: 0.225, z: -0.025 }, { y: 0.5, rx: 0.266, rz: 0.236, z: -0.025 }, { y: 0.44, rx: 0.266, rz: 0.234, z: -0.02 }, { y: 0.435, rx: 0.255, rz: 0.222, z: -0.02 },
  ], { tile: 0.12, radial: 36, steps: 1 }))
  add('gold', box(0.085, 0.085, 0.02, { round: 0.008 }), [0, 0.47, -0.262])
  add('steel', ellipsoid(0.025, 0.025, 0.012, 14, 10), [0, 0.47, -0.274])
  for (const side of [-1, 1]) {
    add('leather', box(0.075, 0.09, 0.05, { round: 0.014, tile: 0.1 }), [side * 0.18, 0.43, -0.19], [0, side * 0.7, 0])
    // Correas cruzadas sobre la cota.
    add('leather', sweep([[side * 0.15, 0.83, -0.06], [side * 0.11, 0.74, -0.195], [0, 0.63, -0.226], [-side * 0.13, 0.52, -0.222]], 0.007, { wide: 2.8, steps: 16 }))
  }
  add('gold', ring(0.026, 0.007), [0, 0.635, -0.238])
  // Piel sobre los hombros y capa por detrás.
  for (let i = 0; i < 20; i++) {
    const turn = (i / 20) * Math.PI * 2
    const [x, z] = [Math.sin(turn), Math.cos(turn)]
    const jitter = Math.sin(i * 12.9) * 0.012
    add('fur', strands(ellipsoid(0.055, 0.045 + jitter * 0.6, 0.05, 10, 8)), [x * 0.195, 0.815 + jitter - Math.abs(x) * 0.02, z * 0.125 + 0.005], [-z * 0.4, 0, -x * 0.5])
  }
  add('fur', strands(column([
    { y: 0.84, rx: 0.14, rz: 0.03, z: 0.13 }, { y: 0.78, rx: 0.2, rz: 0.035, z: 0.175 }, { y: 0.6, rx: 0.225, rz: 0.03, z: 0.225 }, { y: 0.4, rx: 0.25, rz: 0.03, z: 0.255 }, { y: 0.24, rx: 0.265, rz: 0.025, z: 0.275 }, { y: 0.22, rx: 0.2, rz: 0.01, z: 0.275 },
  ], { tile: 0.3, radial: 26, steps: 3, folds: 0.05 })))
}

// Origen en el centro de la cabeza.
function addHead(add) {
  add('skin', ellipsoid(0.118, 0.125, 0.118, 28, 20))
  add('skin', ellipsoid(0.034, 0.03, 0.036, 18, 14), [0, -0.012, -0.125])
  for (const side of [-1, 1]) {
    add('skin', ellipsoid(0.017, 0.015, 0.018, 12, 10), [side * 0.026, -0.02, -0.116])
    add('skin', ellipsoid(0.038, 0.03, 0.026, 16, 12), [side * 0.062, -0.018, -0.09])
    add('skin', ellipsoid(0.016, 0.034, 0.024, 12, 10), [side * 0.118, 0, 0.012], [0, side * 0.4, 0])
    add('paint', tint(ellipsoid(0.0165, 0.014, 0.012, 14, 10), 0xf2ede4), [side * 0.042, 0.024, -0.104])
    add('paint', tint(ellipsoid(0.0075, 0.0078, 0.005, 12, 8), 0x1d2a33), [side * 0.04, 0.023, -0.1145])
    // Cejas pobladas y fruncidas.
    add('beard', lock([[side * 0.012, 0.038, -0.122], [side * 0.045, 0.052, -0.116], [side * 0.085, 0.045, -0.092]], 0.0125, 8))
    // Bigote.
    add('beard', lock([[side * 0.006, -0.045, -0.126], [side * 0.045, -0.055, -0.13], [side * 0.085, -0.1, -0.115], [side * 0.1, -0.17, -0.105]], 0.02))
    // Patillas y melena.
    for (let i = 0; i < 4; i++) {
      const t = i / 3
      add('beard', lock([
        [side * 0.108, 0.03, -0.045 + t * 0.12], [side * (0.128 - t * 0.04), -0.07, -0.05 + t * 0.14], [side * (0.13 - t * 0.05), -0.17 - t * 0.03, -0.055 + t * 0.17],
      ], 0.027))
    }
    // Trenza con dos anillos.
    for (let i = 0; i < 7; i++) {
      const size = 0.027 - i * 0.0018
      add('beard', strands(ellipsoid(size, 0.026, size, 10, 8)), [side * (0.062 + (i % 2) * 0.008), -0.15 - i * 0.034, -0.125 - Math.sin(i * 0.5) * 0.018], [0, 0, side * (i % 2 ? 0.5 : -0.5)])
    }
    add('gold', ring(0.022, 0.007).rotateX(Math.PI / 2), [side * 0.065, -0.262, -0.14])
    add('gold', ring(0.018, 0.006).rotateX(Math.PI / 2), [side * 0.065, -0.348, -0.13])
  }
  // Barba: dos capas de mechones hasta el cinturón.
  for (let layer = 0; layer < 2; layer++) {
    for (let i = 0; i < 7; i++) {
      const s = (i / 6) * 2 - 1
      const length = 0.3 - Math.abs(s) * 0.11 - layer * 0.07
      add('beard', lock([
        [s * 0.095, -0.05 - Math.abs(s) * -0.012, -0.095 + s * s * 0.035], [s * 0.115, -0.11, -0.125 - layer * 0.016 + s * s * 0.04],
        [s * 0.09, -0.08 - length * 0.6, -0.15 - layer * 0.02 + s * s * 0.03], [s * 0.045, -0.08 - length, -0.145 - layer * 0.014],
      ], 0.031))
    }
  }
  add('paint', tint(ellipsoid(0.03, 0.009, 0.01, 14, 8), 0x7a2f2a), [0, -0.066, -0.124])

  // Casco remachado, con protector de nariz y cuernos.
  add('steel', dome(0.136, 0.15, 0.138, 0.5), [0, 0.035, 0.002])
  add('gold', ring(0.137, 0.0125).rotateX(Math.PI / 2), [0, 0.042, 0.002])
  add('gold', sweep([[0, 0.05, -0.139], [0, 0.13, -0.112], [0, 0.187, 0], [0, 0.13, 0.115], [0, 0.05, 0.142]], 0.009, { wide: 1.7, steps: 22 }))
  add('gold', sweep([[-0.14, 0.05, 0.002], [-0.108, 0.135, 0.002], [0, 0.186, 0.002], [0.108, 0.135, 0.002], [0.14, 0.05, 0.002]], 0.0075, { steps: 22 }))
  add('steel', box(0.03, 0.085, 0.012, { round: 0.005 }), [0, 0.012, -0.146], [-0.05, 0, 0])
  for (let i = 0; i < 16; i++) {
    const turn = (i / 16) * Math.PI * 2
    add('steel', ellipsoid(0.007, 0.007, 0.007, 8, 6), [Math.sin(turn) * 0.149, 0.042, Math.cos(turn) * 0.15])
  }
  for (const side of [-1, 1]) {
    add('gold', new THREE.CylinderGeometry(0.038, 0.044, 0.03, 20).rotateZ(-side * 1.35), [side * 0.136, 0.085, 0.002])
    add('horn', sweep(
      [[side * 0.14, 0.085, 0.002], [side * 0.205, 0.095, -0.004], [side * 0.25, 0.15, -0.014], [side * 0.25, 0.235, -0.03], [side * 0.215, 0.3, -0.05]],
      (t) => 0.034 * (1 - t) ** 0.75 + 0.0015, { steps: 22, radial: 12, tile: 0.1 },
    ))
  }
}

function addArm(upper, lower, side) {
  upper('tunic', column([
    { y: 0.045, rx: 0.03, rz: 0.03 }, { y: 0.02, rx: 0.07, rz: 0.072 }, { y: -0.06, rx: 0.074, rz: 0.076 }, { y: -0.15, rx: 0.06, rz: 0.062 }, { y: -0.185, rx: 0.03, rz: 0.03 },
  ], { tile: 0.25, radial: 22, steps: 3, folds: 0.05 }))
  upper('gold', column([{ y: -0.1, rx: 0.072, rz: 0.074 }, { y: -0.104, rx: 0.076, rz: 0.078 }, { y: -0.124, rx: 0.073, rz: 0.075 }, { y: -0.128, rx: 0.066, rz: 0.068 }], { radial: 22, steps: 1 }))
  lower('skin', column([{ y: 0.03, rx: 0.03, rz: 0.03 }, { y: 0.0, rx: 0.056, rz: 0.058 }, { y: -0.05, rx: 0.06, rz: 0.062 }, { y: -0.15, rx: 0.042, rz: 0.044 }], { tile: 0.12, radial: 20 }))
  lower('leather', column([{ y: -0.055, rx: 0.06, rz: 0.062 }, { y: -0.06, rx: 0.066, rz: 0.068 }, { y: -0.14, rx: 0.053, rz: 0.055 }, { y: -0.145, rx: 0.045, rz: 0.047 }], { tile: 0.12, radial: 20, steps: 1 }))
  for (const y of [-0.075, -0.125]) lower('gold', ring(0.064 - (y < -0.1 ? 0.008 : 0), 0.0055).rotateX(Math.PI / 2), [0, y, 0])
  // Puño cerrado.
  lower('skin', ellipsoid(0.045, 0.04, 0.05, 18, 14), [0, -0.185, 0])
  for (let i = 0; i < 4; i++) lower('skin', ellipsoid(0.016, 0.013, 0.028, 10, 8), [side * -0.026, -0.162 - i * 0.017, -0.026], [0, side * 0.5, 0])
}

function addAxe(add) {
  // En el puño derecho, con el mango hacia delante.
  const grip = [0, -0.185, 0]
  add('wood', new THREE.CylinderGeometry(0.0155, 0.018, 0.62, 14).rotateX(-Math.PI / 2), [grip[0], grip[1], -0.17])
  for (let i = 0; i < 5; i++) add('leather', ring(0.0185, 0.005), [grip[0], grip[1], 0.07 - i * 0.012])
  add('gold', ellipsoid(0.023, 0.023, 0.02, 14, 10), [grip[0], grip[1], 0.145])
  const blade = new THREE.Shape()
  blade.moveTo(-0.035, 0.012)
  blade.lineTo(0.035, 0.012)
  blade.quadraticCurveTo(0.045, 0.09, 0.1, 0.135)
  blade.quadraticCurveTo(0, 0.2, -0.125, 0.15)
  blade.quadraticCurveTo(-0.05, 0.09, -0.035, 0.012)
  const head = new THREE.ExtrudeGeometry(blade, {
    depth: 0.012, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.01, bevelSegments: 2, curveSegments: 14,
  }).translate(0, 0, -0.006).rotateY(Math.PI / 2)
  const { uv } = head.attributes
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 5, uv.getY(i) * 5)
  add('steel', head, [grip[0], grip[1], -0.42])
  add('steel', box(0.05, 0.055, 0.085, { round: 0.01 }), [grip[0], grip[1], -0.42])
  add('steel', new THREE.ConeGeometry(0.02, 0.07, 14).rotateX(Math.PI), [grip[0], grip[1] - 0.055, -0.42])
  add('gold', ring(0.022, 0.006), [grip[0], grip[1], -0.368])
}

// Arco en la mano izquierda. Al levantar el brazo queda de pie delante de él.
function addBow(add) {
  const grip = -0.2
  add('wood', sweep(
    [[0, -0.05, -0.36], [0, -0.1, -0.33], [0, -0.17, -0.2], [0, grip, 0], [0, -0.17, 0.2], [0, -0.1, 0.33], [0, -0.05, 0.36]],
    (t) => 0.008 + Math.sin(Math.PI * t) * 0.009, { steps: 34, radial: 10, tile: 0.1 },
  ))
  add('leather', new THREE.CylinderGeometry(0.02, 0.02, 0.09, 14).rotateX(Math.PI / 2), [0, grip, 0])
  add('horn', new THREE.CylinderGeometry(0.0025, 0.0025, 0.7, 6).rotateX(Math.PI / 2), [0, -0.055, 0])
  for (const z of [-0.36, 0.36]) add('gold', ellipsoid(0.013, 0.013, 0.017, 10, 8), [0, -0.05, z])
}

// Carcaj a la espalda, con sus flechas.
function addQuiver(add) {
  const turn = [0.25, 0, -0.45]
  const at = [0.06, 0.72, 0.3]
  add('leather', new THREE.CylinderGeometry(0.062, 0.05, 0.36, 20), at, turn)
  for (const y of [-0.13, 0.16]) add('gold', ring(0.061, 0.007).rotateX(Math.PI / 2).translate(0, y, 0), at, turn)
  for (let i = 0; i < 6; i++) {
    const [x, z] = [Math.sin(i * 2.4) * 0.033, Math.cos(i * 2.4) * 0.033]
    add('wood', new THREE.CylinderGeometry(0.005, 0.005, 0.2, 6).translate(x, 0.25 + (i % 3) * 0.015, z), at, turn)
    for (const spin of [0, Math.PI / 2]) add('paint', tint(box(0.032, 0.06, 0.002, { round: 0.0008 }).rotateY(spin).translate(x, 0.33 + (i % 3) * 0.015, z), 0xf3e9d2), at, turn)
  }
}

function addShield(add) {
  // Redondo, de tablas, sobre el antebrazo izquierdo.
  const profile = [[0, 0.03], [0.1, 0.026], [0.2, 0.01], [0.235, 0], [0.235, -0.014], [0.1, 0.008], [0, 0.012]]
  const at = [-0.085, -0.1, -0.02]
  const turn = [0, 0, Math.PI / 2]
  add('shield', new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)).reverse(), 40), at, turn)
  add('steel', ring(0.235, 0.0135).rotateX(Math.PI / 2), at, turn)
  add('steel', dome(0.062, 0.05, 0.062, 0.5).translate(0, 0.02, 0), at, turn)
  add('gold', ring(0.064, 0.008).rotateX(Math.PI / 2).translate(0, 0.026, 0), at, turn)
  for (let i = 0; i < 12; i++) {
    const angle = (i / 12) * Math.PI * 2
    add('gold', ellipsoid(0.009, 0.007, 0.009, 8, 6).translate(Math.cos(angle) * 0.205, 0.016, Math.sin(angle) * 0.205), at, turn)
  }
  for (let i = 0; i < 4; i++) {
    add('gold', box(0.13, 0.008, 0.016, { round: 0.003 }).translate(0.13, 0.022, 0).rotateY((i * Math.PI) / 2 + 0.4), at, turn)
  }
}

function addLeg(add, side) {
  add('leather', column([{ y: 0.04, rx: 0.07, rz: 0.075 }, { y: -0.04, rx: 0.092, rz: 0.095 }, { y: -0.16, rx: 0.078, rz: 0.082 }, { y: -0.25, rx: 0.07, rz: 0.074 }], { tile: 0.16, radial: 22 }))
  add('fur', strands(column([
    { y: -0.145, rx: 0.08, rz: 0.084 }, { y: -0.155, rx: 0.1, rz: 0.104 }, { y: -0.22, rx: 0.094, rz: 0.1 }, { y: -0.31, rx: 0.084, rz: 0.1, z: -0.006 }, { y: -0.345, rx: 0.075, rz: 0.09, z: -0.01 },
  ], { tile: 0.2, radial: 24, steps: 3, folds: 0.07 })))
  for (const y of [-0.19, -0.25]) add('leather', ring(0.101, 0.0075).rotateX(Math.PI / 2), [0, y, 0], [side * 0.1, 0, 0.12 * side])
  add('leather', ellipsoid(0.078, 0.06, 0.135, 22, 16), [0, -0.325, -0.045])
  add('wood', box(0.15, 0.022, 0.255, { round: 0.008 }), [0, -0.369, -0.04])
}

/**
 * Molde del que salen todos: comparten geometría y cada uno lleva sus colores. Con `bow`
 * llevan arco y carcaj en lugar de hacha y escudo.
 */
export function createDwarfMold(reflections, bow) {
  const surface = (name, color, bumpScale, roughness, extra) =>
    new THREE.MeshStandardMaterial({ color, roughness, bumpScale, ...(name && texture(name)), ...extra })
  const metal = { metalness: 0.9, envMap: reflections }
  const names = {
    skin: surface('skin', 0xd99b78, 0.6, 0.62),
    beard: surface('hair', 0xffffff, 1.6, 0.7),
    fur: surface('hair', 0xffffff, 2.4, 0.95),
    mail: surface('mail', 0x9aa0a6, 2.4, 0.5, { metalness: 0.55, envMap: reflections }),
    tunic: surface('cloth', 0xffffff, 1.4, 0.95),
    leather: surface('leather', 0x5f3d24, 1.4, 0.75),
    steel: surface('steel', 0xaeb4ba, 0.8, 0.38, metal),
    gold: surface(null, 0xc99738, 1, 0.34, metal),
    wood: surface('wood', 0x8a5f38, 1.4, 0.8),
    shield: surface('wood', 0xffffff, 1.6, 0.8),
    horn: surface('leather', 0xe6d7b4, 0.7, 0.55),
    paint: surface(null, 0xffffff, 1, 0.45, { vertexColors: true }),
  }
  const mold = new THREE.Group()
  const joint = (name, parent, x, y, z = 0) => {
    const object = new THREE.Group()
    object.name = name
    object.position.set(x, y, z)
    parent.add(object)
    return object
  }
  const { add, finish } = createAssembler(names)
  const on = (target) => (name, geometry, at, turn) => add(target, name, geometry, at, turn)
  const pelvis = joint('pelvis', mold, 0, HIP)
  const torso = joint('torso', pelvis, 0, -HIP)
  addBody(on(torso))
  if (bow) addQuiver(on(torso))
  addHead(on(joint('head', torso, 0, 0.965, -0.02)))
  for (const [name, side] of [['left', -1], ['right', 1]]) {
    const shoulder = joint(`${name}Shoulder`, torso, side * 0.255, SHOULDER)
    const elbow = joint(`${name}Elbow`, shoulder, 0, ELBOW)
    addArm(on(shoulder), on(elbow), side)
    if (side > 0 && !bow) addAxe(on(elbow))
    if (side < 0) (bow ? addBow : addShield)(on(elbow))
    addLeg(on(joint(`${name}Hip`, mold, side * 0.115, HIP)), side)
  }
  finish()
  shadeWhole(fuse(mold, 1.3))

  return {
    /** Un enano nuevo; `index` decide sus colores. */
    cast(index) {
      const look = LOOKS[index % LOOKS.length]
      const own = Object.fromEntries(Object.entries(names).map(([name, material]) => {
        const copy = material.clone()
        if (look[name]) copy.color.set(look[name])
        return [name, copy]
      }))
      const group = copyBody(mold)
      const keys = new Map(Object.entries(names).map(([name, material]) => [material, name]))
      group.traverse((object) => {
        if (object.isMesh && !object.userData.shade) object.material = own[keys.get(object.material)]
      })
      return createDwarfFigure(group, Object.values(own))
    },
    dispose() {
      for (const material of Object.values(names)) material.dispose()
    },
  }
}

// Mueve a un enano según lo que está haciendo.
function createDwarfFigure(group, materials) {
  const part = (name) => group.getObjectByName(name)
  const [pelvis, torso, head] = ['pelvis', 'torso', 'head'].map(part)
  const arms = { left: [part('leftShoulder'), part('leftElbow')], right: [part('rightShoulder'), part('rightElbow')] }
  const hips = [part('leftHip'), part('rightHip')]
  let phase = Math.random() * 6
  let flash = 0
  const last = new THREE.Vector3(Infinity, 0, 0)

  const pose = ({ state, time }, stride, breath) => {
    // right y left: [hombro, codo]; lean: tronco hacia delante.
    const swing = Math.sin(phase) * stride
    const rest = { right: [0.35 - swing * 0.3, 0.75], left: [0.55 + swing * 0.2, 1.1], lean: -0.05 - stride * 0.1, twist: 0, tip: 0, nod: breath * 0.03 }
    if (state === 'aim') {
      // Estira el brazo del arco y va tensando la cuerda.
      const draw = Math.min(time / (TIMES.aim * 0.7), 1)
      return { ...rest, left: [1.57, 0.02], right: [1.35 - draw * 0.25, 0.5 + draw * 1.5], lean: 0.05, twist: 0.25 }
    }
    if (state === 'reload') return { ...rest, left: [1.1, 0.3], right: time < 0.15 ? [0.9, 1.9] : [-0.5, 1.6], lean: 0 }
    if (state === 'chase') return { ...rest, right: [1.1 - swing * 0.35, 1.0], lean: -0.18 }
    if (state === 'windup') return { ...rest, right: [2.7, 0.9], left: [0.9, 1.2], lean: 0.2, twist: -0.35 }
    if (state === 'recover') {
      // Hachazo rápido y después levanta el arma.
      return time < 0.3
        ? { ...rest, right: [0.35, 0.1], left: [0.2, 0.9], lean: -0.5, twist: 0.35 }
        : { ...rest, right: [0.5, 0.5], lean: -0.2 }
    }
    if (state === 'stunned') return { ...rest, right: [-0.6, 0.5], left: [-0.4, 0.6], lean: 0.42, nod: 0.35 }
    if (state === 'falling') return { ...rest, right: [2.6, 0.3], left: [2.4, 0.3], lean: 0.3, tip: 0.7 }
    if (state === 'dying') return { ...rest, right: [1.9, 0.2], left: [1.6, 0.3], lean: 0.1, tip: 1.5 }
    return rest
  }

  return {
    group,
    /** Destello al recibir un golpe. */
    flash() {
      flash = 0.16
    },
    update(dwarf, dt) {
      group.visible = !dwarf.gone
      if (dwarf.gone) {
        last.x = Infinity
        return
      }
      const { pos, yaw, state, time } = dwarf
      const moved = last.x === Infinity ? 0 : Math.hypot(pos.x - last.x, pos.z - last.z)
      last.set(pos.x, pos.y, pos.z)
      const speed = dt > 0 && state !== 'stunned' && state !== 'dying' ? moved / dt : 0
      const stride = Math.min(speed / 2.2, 1)
      phase += speed * dt * 4.2
      flash = Math.max(flash - dt, 0)
      for (const material of materials) material.emissive.setScalar(flash > 0 ? 0.55 : 0)

      const target = pose(dwarf, stride, Math.sin(time * 2.4))
      const blend = 1 - Math.exp(-(state === 'recover' && time < 0.3 ? 32 : 13) * dt)
      const ease = (object, axis, value) => {
        object.rotation[axis] += (value - object.rotation[axis]) * blend
      }
      for (const name of ['left', 'right']) {
        ease(arms[name][0], 'x', target[name][0])
        ease(arms[name][1], 'x', target[name][1])
      }
      // El escudo va delante del cuerpo.
      ease(arms.left[0], 'y', state === 'aim' || state === 'reload' ? 0 : -0.5)
      ease(arms.right[0], 'z', 0.12)
      hips.forEach((hip, i) => ease(hip, 'x', Math.sin(phase + i * Math.PI) * stride * 0.75))
      ease(pelvis, 'x', target.lean)
      ease(torso, 'y', target.twist)
      ease(head, 'x', target.nod - target.lean * 0.6)
      // Se bambolea al andar y cae de espaldas al morir.
      group.rotation.set(0, yaw, 0, 'YXZ')
      group.rotation.z = Math.sin(phase) * stride * 0.07
      group.rotation.x = state === 'dying' ? 1.5 * Math.min(time / 0.35, 1) ** 2 : target.tip * Math.min(time * 2, 1)
      const shrink = state === 'dying' ? Math.min((TIMES.dying - time) / 0.3, 1) : 1
      group.scale.setScalar(Math.max(shrink, 0.001))
      group.position.set(pos.x, pos.y + Math.abs(Math.sin(phase)) * stride * 0.035 + (state === 'dying' ? 0.2 * Math.min(time / 0.35, 1) : 0), pos.z)
    },
  }
}
