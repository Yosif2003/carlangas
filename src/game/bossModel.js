import * as THREE from 'three'
import { createAssembler, fuse, shadeWhole, tint } from './assembler.js'
import { BOSS_TIMES, isAngry } from './boss.js'
import { box, column, ellipsoid, sheet, strands, sweep } from './geometry.js'
import { texture } from './textures.js'

// El Bicho: una caricatura de futbolista, grande, musculoso y muy contento de conocerse.
const SIZE = 1.42
const HIP = 0.92
const KNEE = -0.42
const SHOULDER = 1.42
const ELBOW = -0.29
const RED = 0xc4202b
const GREEN = 0x1f7a45

const lock = (points, size) =>
  strands(sweep(points, (t) => size * Math.min(0.5 + t * 3, 1) * (1 - t ** 2.2 * 0.9), { wide: 1.4, steps: 10, radial: 7 }))

// Dibujo con letras para la camiseta o el grito.
function lettering(width, height, draw) {
  const canvas = Object.assign(document.createElement('canvas'), { width, height })
  const context = canvas.getContext('2d')
  Object.assign(context, { textAlign: 'center', textBaseline: 'middle', lineJoin: 'round' })
  draw(context)
  const map = new THREE.CanvasTexture(canvas)
  map.colorSpace = THREE.SRGBColorSpace
  map.anisotropy = 8
  return map
}

const shirtBack = () => lettering(256, 320, (context) => {
  context.fillStyle = '#fff6df'
  context.font = "46px 'Bungee', sans-serif"
  context.fillText('BICHO', 128, 42)
  context.font = "230px 'Bungee', sans-serif"
  context.fillText('7', 128, 200)
})
const shirtFront = () => lettering(128, 128, (context) => {
  context.fillStyle = '#fff6df'
  context.font = "104px 'Bungee', sans-serif"
  context.fillText('7', 64, 70)
})

function addBody(add) {
  // Camiseta ajustada, con los hombros muy anchos.
  const torso = [
    { y: 1.56, rx: 0.075, rz: 0.075 }, { y: 1.53, rx: 0.13, rz: 0.1 }, { y: 1.48, rx: 0.235, rz: 0.125 }, { y: 1.4, rx: 0.275, rz: 0.15, z: -0.008 },
    { y: 1.27, rx: 0.262, rz: 0.165, z: -0.016 }, { y: 1.12, rx: 0.205, rz: 0.13, z: -0.004 }, { y: 1.0, rx: 0.188, rz: 0.125 }, { y: 0.9, rx: 0.2, rz: 0.14 }, { y: 0.885, rx: 0.15, rz: 0.1 },
  ]
  add('shirt', column(torso, { tile: 0.3, radial: 44, steps: 5, folds: 0.012 }))
  for (const side of [-1, 1]) {
    add('shirt', ellipsoid(0.128, 0.085, 0.04, 26, 18), [side * 0.108, 1.345, -0.124], [0.16, side * -0.38, side * -0.1])
    // Franja de los costados.
    add('green', column(torso.slice(3, 8).map(({ y, rx, rz }) => ({ y, rx: 0.02, rz: rz * 0.45, x: side * (rx - 0.012) })), { radial: 14, steps: 3, tile: 0.2 }))
  }
  add('green', new THREE.TorusGeometry(0.083, 0.014, 10, 32).rotateX(Math.PI / 2), [0, 1.545, 0], [0.12, 0, 0])
  // Números: una lámina curvada que sigue la espalda y otra en el pecho.
  add('back', sheet(14, 10, (u, v) => {
    const angle = (u - 0.5) * 1.25
    return [Math.sin(angle) * 0.25, 1.03 + v * 0.42, Math.cos(angle) * (0.142 + Math.sin(v * 2.9) * 0.022) + 0.012]
  }))
  add('front', sheet(8, 6, (u, v) => {
    const x = (0.5 - u) * 0.13
    return [x, 1.13 + v * 0.13, -0.152 - v * 0.028 + x * x * 1.6]
  }))
  // Pantalón corto.
  add('shorts', column([
    { y: 0.99, rx: 0.19, rz: 0.128 }, { y: 0.95, rx: 0.205, rz: 0.142 }, { y: 0.87, rx: 0.222, rz: 0.145 }, { y: 0.79, rx: 0.19, rz: 0.112 }, { y: 0.76, rx: 0.1, rz: 0.07 },
  ], { tile: 0.3, radial: 36, steps: 4, folds: 0.03 }))
}

function addLeg(upper, lower, side) {
  upper('shorts', column([
    { y: 0.06, rx: 0.09, rz: 0.1 }, { y: -0.02, rx: 0.118, rz: 0.128 }, { y: -0.2, rx: 0.124, rz: 0.132 }, { y: -0.205, rx: 0.1, rz: 0.11 },
  ], { tile: 0.3, radial: 28, steps: 4, folds: 0.05 }))
  upper('red', column([{ y: -0.176, rx: 0.12, rz: 0.128 }, { y: -0.18, rx: 0.133, rz: 0.141 }, { y: -0.206, rx: 0.134, rz: 0.142 }, { y: -0.21, rx: 0.118, rz: 0.126 }], { radial: 28, steps: 1 }))
  upper('skin', column([
    { y: -0.12, rx: 0.098, rz: 0.108 }, { y: -0.24, rx: 0.096, rz: 0.112, z: -0.008 }, { y: -0.35, rx: 0.07, rz: 0.084, z: -0.006 }, { y: -0.43, rx: 0.06, rz: 0.066 }, { y: -0.46, rx: 0.04, rz: 0.04 },
  ], { tile: 0.16, radial: 26, steps: 4 }))
  lower('skin', ellipsoid(0.055, 0.058, 0.055, 18, 14), [0, 0, -0.014])
  // Medias con dos franjas y gemelos de portada.
  lower('red', column([
    { y: -0.035, rx: 0.05, rz: 0.05 }, { y: -0.05, rx: 0.061, rz: 0.064 }, { y: -0.14, rx: 0.07, rz: 0.083, z: 0.016 }, { y: -0.26, rx: 0.052, rz: 0.057, z: 0.006 }, { y: -0.38, rx: 0.043, rz: 0.048 }, { y: -0.42, rx: 0.04, rz: 0.044 },
  ], { tile: 0.16, radial: 26, steps: 4 }))
  for (const y of [-0.07, -0.1]) lower('green', new THREE.TorusGeometry(0.066, 0.0055, 8, 28).scale(1, 1.1, 1).rotateX(Math.PI / 2), [0, y, 0.006])
  // Botas doradas con tacos.
  lower('gold', ellipsoid(0.053, 0.046, 0.14, 26, 18), [side * 0.006, -0.455, -0.06])
  lower('gold', ellipsoid(0.048, 0.055, 0.056, 20, 14), [0, -0.44, 0.022])
  lower('dark', box(0.088, 0.016, 0.24, { round: 0.007 }), [side * 0.005, -0.484, -0.052])
  for (const [x, z] of [[-0.028, -0.14], [0.028, -0.14], [-0.03, -0.08], [0.03, -0.08], [-0.022, 0.035], [0.022, 0.035]]) {
    lower('dark', new THREE.CylinderGeometry(0.009, 0.006, 0.016, 8), [side * 0.005 + x, -0.494, z])
  }
  for (let i = 0; i < 4; i++) lower('white', box(0.05, 0.006, 0.009, { round: 0.002 }), [side * 0.004, -0.414 - i * 0.0025, -0.055 - i * 0.022], [0.25, 0, 0])
}

function addArm(upper, lower, side) {
  upper('shirt', column([
    { y: 0.055, rx: 0.04, rz: 0.04 }, { y: 0.035, rx: 0.085, rz: 0.085 }, { y: -0.05, rx: 0.09, rz: 0.09 }, { y: -0.15, rx: 0.08, rz: 0.082 }, { y: -0.155, rx: 0.06, rz: 0.06 },
  ], { tile: 0.3, radial: 26, steps: 4, folds: 0.025 }))
  upper('green', column([{ y: -0.13, rx: 0.081, rz: 0.083 }, { y: -0.133, rx: 0.086, rz: 0.088 }, { y: -0.15, rx: 0.084, rz: 0.086 }, { y: -0.153, rx: 0.078, rz: 0.08 }], { radial: 26, steps: 1 }))
  upper('skin', column([
    { y: -0.08, rx: 0.066, rz: 0.07 }, { y: -0.18, rx: 0.068, rz: 0.076, z: -0.004 }, { y: -0.26, rx: 0.05, rz: 0.054 }, { y: -0.31, rx: 0.04, rz: 0.04 },
  ], { tile: 0.16, radial: 24, steps: 4 }))
  // Brazalete de capitán.
  if (side < 0) upper('gold', column([{ y: -0.168, rx: 0.07, rz: 0.077 }, { y: -0.171, rx: 0.074, rz: 0.081 }, { y: -0.208, rx: 0.07, rz: 0.077 }, { y: -0.211, rx: 0.062, rz: 0.068 }], { radial: 26, steps: 1 }))
  lower('skin', column([
    { y: 0.04, rx: 0.035, rz: 0.035 }, { y: 0.01, rx: 0.049, rz: 0.05 }, { y: -0.06, rx: 0.054, rz: 0.056 }, { y: -0.18, rx: 0.036, rz: 0.038 }, { y: -0.245, rx: 0.03, rz: 0.032 }, { y: -0.27, rx: 0.02, rz: 0.02 },
  ], { tile: 0.16, radial: 22, steps: 4 }))
  // Mano abierta, con los dedos hacia abajo.
  lower('skin', ellipsoid(0.03, 0.05, 0.043, 18, 14), [0, -0.29, 0])
  for (let i = 0; i < 4; i++) {
    lower('skin', sweep([[0, -0.32, -0.03 + i * 0.02], [side * -0.004, -0.36, -0.038 + i * 0.024], [side * -0.012, -0.395 + Math.abs(i - 1.4) * 0.008, -0.04 + i * 0.026]], (t) => 0.0115 * (1 - t * 0.35), { steps: 8 }))
  }
  lower('skin', sweep([[side * -0.01, -0.275, -0.034], [side * -0.02, -0.31, -0.066], [side * -0.022, -0.34, -0.076]], (t) => 0.0125 * (1 - t * 0.3), { steps: 8 }))
}

// Cabezón de caricatura. El origen está en su centro y la cara mira a -z.
function addHead(add) {
  add('skin', ellipsoid(0.128, 0.15, 0.142, 36, 28), [0, 0.02, 0])
  // Mandíbula ancha y barbilla con hoyuelo.
  add('skin', ellipsoid(0.108, 0.082, 0.105, 30, 20), [0, -0.082, -0.03])
  for (const side of [-1, 1]) {
    add('skin', ellipsoid(0.034, 0.026, 0.03, 20, 14), [side * 0.012, -0.136, -0.098])
    add('skin', ellipsoid(0.055, 0.038, 0.032, 24, 18), [side * 0.064, -0.02, -0.088], [0.1, side * -0.4, side * 0.3])
    add('skin', ellipsoid(0.017, 0.04, 0.028, 14, 12), [side * 0.13, 0.0, 0.015], [0, side * 0.35, 0])
    // Pendiente.
    add('shine', new THREE.OctahedronGeometry(0.0125), [side * 0.142, -0.04, -0.002])
    // Ojos y cejas, con mucha seguridad en sí mismo.
    add('paint', tint(ellipsoid(0.0265, 0.0185, 0.014, 20, 14), 0xfbf7f0), [side * 0.05, 0.03, -0.126], [0, side * -0.3, 0])
    add('paint', tint(ellipsoid(0.0105, 0.0115, 0.006, 16, 10), 0x4b2c17), [side * 0.047, 0.03, -0.1385])
    add('paint', tint(ellipsoid(0.005, 0.0055, 0.004, 12, 8), 0x0c0a09), [side * 0.0465, 0.03, -0.1435])
    add('skin', ellipsoid(0.03, 0.01, 0.017, 18, 10), [side * 0.05, 0.05, -0.125], [0, side * -0.3, side * 0.16])
    add('hair', lock([[side * 0.014, 0.058, -0.143], [side * 0.05, 0.078, -0.139], [side * 0.096, 0.063, -0.108]], 0.0125))
    add('skin', ellipsoid(0.0135, 0.011, 0.015, 12, 10), [side * 0.0175, -0.032, -0.143])
  }
  add('skin', sweep([[0, 0.045, -0.136], [0, 0.005, -0.158], [0, -0.026, -0.168]], (t) => 0.0125 + t * 0.0075, { wide: 1.05, steps: 12, radial: 14 }))
  add('skin', ellipsoid(0.0195, 0.0165, 0.018, 16, 12), [0, -0.027, -0.158])
  // Sonrisa de anuncio: labio, hueco y dientes blanquísimos.
  const smile = (wide, tall, deep) => sheet(20, 6, (u, v) => {
    const x = (0.5 - u) * wide
    const s = x / (wide / 2)
    const curl = -0.086 + s * s * 0.021
    return [x, curl + (v - 0.5) * tall * Math.sqrt(Math.max(1 - s * s, 0.02)), -deep + s * s * 0.03]
  })
  add('paint', tint(smile(0.142, 0.062, 0.1355), 0x9a5a44))
  add('paint', tint(smile(0.126, 0.046, 0.1385), 0x3a1113))
  add('white', smile(0.12, 0.033, 0.1415))
  for (let i = -3; i <= 3; i++) {
    const s = i / 4
    add('paint', tint(box(0.0012, 0.027 * Math.sqrt(1 - s * s), 0.002, { round: 0.0004 }), 0xc9c2b8), [i * 0.0145, -0.086 + s * s * 0.021, -0.1425 + s * s * 0.03])
  }
  // Pelo: corto a los lados y arriba un tupé engominado.
  add('hair', new THREE.SphereGeometry(1, 36, 16, 0, Math.PI * 2, 0, Math.PI * 0.47).scale(0.134, 0.158, 0.15), [0, 0.03, 0.006], [0.3, 0, 0])
  for (let row = 0; row < 5; row++) {
    for (let i = 0; i < 9 - row; i++) {
      const s = (i / (8 - row)) * 2 - 1
      const jitter = Math.sin(i * 12.9 + row * 41.7)
      const [x, z] = [s * (0.1 - row * 0.008), -0.108 + row * 0.042 + s * s * 0.03]
      const y = 0.152 - s * s * 0.045 - (row === 0 ? 0.026 : 0) - Math.max(row - 2, 0) * 0.006
      const rise = (0.072 - row * 0.011) * (1 - s * s * 0.45) + jitter * 0.006
      add('hair', lock([[x * 0.95, y - 0.018, z], [x + jitter * 0.004, y + rise * 0.7, z - 0.014], [x * 0.95 + jitter * 0.01, y + rise, z + 0.014]], 0.0205))
    }
  }
}

// El grito, que aparece sobre su cabeza.
function createShout() {
  const map = lettering(512, 160, (context) => {
    context.font = "104px 'Bungee', sans-serif"
    context.lineWidth = 22
    context.strokeStyle = '#06232a'
    context.strokeText('¡SIUUU!', 256, 84)
    context.fillStyle = '#ffc233'
    context.fillText('¡SIUUU!', 256, 84)
  })
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map, fog: false, transparent: true }))
  sprite.position.y = 3.2
  return sprite
}

/** Modelo del jefe. Mira a -z y su origen está entre los pies. */
export function createBossModel(reflections) {
  const surface = (name, color, bumpScale, roughness, extra) =>
    new THREE.MeshStandardMaterial({ color, roughness, bumpScale, ...(name && texture(name)), ...extra })
  const decal = (map) => surface(null, 0xffffff, 1, 0.8, { map, transparent: true, alphaTest: 0.3, polygonOffset: true, polygonOffsetFactor: -2 })
  const materials = {
    skin: surface('skin', 0xd09a6e, 0.4, 0.5),
    hair: surface('hair', 0x17120f, 1.2, 0.32),
    shirt: surface('cloth', RED, 0.7, 0.8),
    red: surface('rib', RED, 1, 0.85),
    green: surface('cloth', GREEN, 0.5, 0.8),
    shorts: surface('cloth', 0xf1ede3, 0.7, 0.85),
    white: surface(null, 0xffffff, 1, 0.18, { side: THREE.DoubleSide }),
    gold: surface(null, 0xe0a92c, 1, 0.28, { metalness: 0.85, envMap: reflections }),
    shine: surface(null, 0xf3fbff, 1, 0.05, { metalness: 1, envMap: reflections, envMapIntensity: 2 }),
    dark: surface(null, 0x17181a, 1, 0.7),
    paint: surface(null, 0xffffff, 1, 0.4, { vertexColors: true, side: THREE.DoubleSide }),
    back: decal(shirtBack()),
    front: decal(shirtFront()),
  }
  const group = new THREE.Group()
  group.rotation.order = 'YXZ'
  const joint = (parent, x = 0, y = 0, z = 0) => {
    const object = new THREE.Group()
    object.position.set(x, y, z)
    parent.add(object)
    return object
  }
  const body = joint(group)
  body.scale.setScalar(SIZE)
  const pelvis = joint(body)
  const waist = joint(pelvis, 0, 1)
  const torso = joint(waist, 0, -1)
  const head = joint(torso, 0, 1.68, -0.02)
  head.scale.setScalar(1.22)
  const { add, finish } = createAssembler(materials)
  const on = (target) => (name, geometry, at, turn) => add(target, name, geometry, at, turn)
  addBody(on(torso))
  on(torso)('skin', column([{ y: 1.62, rx: 0.068, rz: 0.07 }, { y: 1.54, rx: 0.078, rz: 0.078 }, { y: 1.47, rx: 0.1, rz: 0.09 }], { tile: 0.16, radial: 24 }))
  addHead(on(head))
  const arms = [-1, 1].map((side) => {
    const shoulder = joint(torso, side * 0.285, SHOULDER)
    const elbow = joint(shoulder, 0, ELBOW)
    addArm(on(shoulder), on(elbow), side)
    return { side, shoulder, elbow }
  })
  const legs = [-1, 1].map((side) => {
    const hip = joint(pelvis, side * 0.105, HIP)
    const knee = joint(hip, 0, KNEE)
    addLeg(on(hip), on(knee), side)
    return { side, hip, knee }
  })
  finish()
  shadeWhole(fuse(group, 3.2))
  const shout = createShout()
  shout.visible = false
  group.add(shout)

  let phase = 0
  let flash = 0
  const last = new THREE.Vector3()

  // Por pierna: [cadera, rodilla, abrir]; por brazo: [hombro, codo, abrir].
  function poseOf({ state, time }, stride, breath) {
    const swing = (offset) => Math.sin(phase + offset) * stride
    const run = {
      legs: [0, Math.PI].map((o) => [swing(o) * 0.95 + stride * 0.15, -0.15 - stride * 0.25 - Math.max(Math.cos(phase + o), 0) * stride * 1.5, 0.08]),
      arms: [Math.PI, 0].map((o) => [swing(o) * 0.95, 0.25 + stride * 1.3, 0.22]), lean: -stride * 0.25, nod: 0, drop: 0,
    }
    const t = time / (BOSS_TIMES[state] ?? 1)
    switch (state) {
      // Brazos en jarra, esperando.
      case 'wait': return { ...run, arms: [[-0.25, 1.15, 0.85], [-0.25, 1.15, 0.85]], lean: 0.06, nod: breath * 0.04 }
      // Se señala a sí mismo.
      case 'intro': return { ...run, arms: [[0.75 + breath * 0.1, 2.1, 0.15], [0.75 - breath * 0.1, 2.1, 0.15]], lean: 0.1, nod: -0.12 }
      case 'windup': return { ...run, legs: [[0.1, -0.25, 0.12], [-1.15 * Math.min(t * 1.5, 1), -1.35, 0.05]], arms: [[0.9, 0.5, 0.8], [-0.7, 0.4, 0.5]], lean: 0.12 }
      case 'kick': return { ...run, legs: [[-0.1, -0.2, 0.1], [1.5, -0.1, 0.05]], arms: [[-0.7, 0.3, 0.7], [0.9, 0.3, 0.8]], lean: 0.28 }
      case 'tackle': return { ...run, arms: [[1.9, 0.9, 0.7], [1.9, 0.9, 0.7]], lean: 0.15 }
      case 'ready': return { ...run, legs: [[1.0, -1.3, 0.08], [-0.55, -0.6, 0.08]], arms: [[-0.9, 1.5, 0.15], [0.9, 1.5, 0.15]], lean: -0.6, nod: 0.5, drop: -0.12 }
      case 'crouch': return { ...run, legs: [[0.95, -1.5, 0.15], [0.95, -1.5, 0.15]], arms: [[-0.8, 0.3, 0.3], [-0.8, 0.3, 0.3]], lean: -0.5, nod: 0.3, drop: -0.22 }
      case 'leap': return { ...run, legs: [[0.35, -0.75, 0.3], [0.35, -0.75, 0.3]], arms: [[2.7, 0.2, 0.35], [2.7, 0.2, 0.35]], lean: 0.12, nod: -0.25 }
      // Piernas abiertas, brazos estirados hacia abajo y pecho fuera.
      case 'pose': return { ...run, legs: [[0.02, -0.06, 0.42], [0.02, -0.06, 0.42]], arms: [[-0.35, 0.05, 0.55], [-0.35, 0.05, 0.55]], lean: 0.18, nod: -0.22 + breath * 0.02, drop: -0.07 }
      // Sin aliento, con las manos en las rodillas.
      case 'rest': return { ...run, legs: [[0.25, -0.5, 0.14], [0.25, -0.5, 0.14]], arms: [[0.75, 0.15, 0.1], [0.75, 0.15, 0.1]], lean: -0.62 + breath * 0.05, nod: 0.25, drop: -0.05 }
      // Se rinde: sentado en el césped y aplaudiendo al rival.
      case 'down': return { ...run, legs: [[1.45, -0.35, 0.3], [1.5, -0.2, 0.25]], arms: [0, 1].map(() => [1.05, 1.1, -0.2 + Math.max(Math.sin(time * 13), 0) * 0.3]), lean: 0.1, nod: 0.15, drop: -0.72 * Math.min(time * 2, 1) }
      default: return run
    }
  }

  return {
    group,
    /** Destello al recibir una cuchillada. */
    flash() {
      flash = 0.14
    },
    update(boss, dt) {
      const { pos, yaw, state, time } = boss
      const speed = dt > 0 && (state === 'chase' || state === 'rush') ? Math.hypot(pos.x - last.x, pos.z - last.z) / dt : 0
      last.copy(pos)
      const stride = Math.min(speed / 4, 1)
      phase += Math.min(speed, 12) * dt * 1.25
      flash = Math.max(flash - dt, 0)
      // Enfadado se le sube el color.
      for (const [name, { emissive }] of Object.entries(materials)) {
        emissive.setScalar(flash > 0 ? 0.2 : 0)
        if (name === 'skin' && flash <= 0 && state !== 'down' && isAngry(boss)) emissive.setRGB(0.16, 0.02, 0.01)
      }
      const pose = poseOf(boss, stride, Math.sin(performance.now() * 0.004))
      const blend = 1 - Math.exp(-(state === 'kick' || state === 'pose' || state === 'leap' ? 24 : 12) * dt)
      const ease = (object, axis, value) => {
        object.rotation[axis] += (value - object.rotation[axis]) * blend
      }
      legs.forEach(({ side, hip, knee }, i) => {
        ease(hip, 'x', pose.legs[i][0])
        ease(hip, 'z', side * pose.legs[i][2])
        ease(knee, 'x', pose.legs[i][1])
      })
      arms.forEach(({ side, shoulder, elbow }, i) => {
        ease(shoulder, 'x', pose.arms[i][0])
        ease(shoulder, 'z', side * pose.arms[i][2])
        ease(elbow, 'x', pose.arms[i][1])
      })
      ease(pelvis, 'x', pose.lean)
      ease(head, 'x', -pose.lean * 0.7 - pose.nod)
      pelvis.position.y += (pose.drop - pelvis.position.y) * blend
      group.position.set(pos.x, pos.y, pos.z)
      group.rotation.y = yaw
      const grow = state === 'pose' ? Math.min(time / 0.14, 1) * Math.min((BOSS_TIMES.pose - time) / 0.3, 1) : 0
      shout.visible = grow > 0.02
      shout.scale.set(3.4 * grow, 1.06 * grow, 1)
    },
  }
}
