import * as THREE from 'three'
import { tint } from './assembler.js'
import { box, column, ellipsoid, loft, panel, sheet, sweep } from './geometry.js'

// Medidas de cada complexión, en metros. front y back: dónde apoyan las placas del chaleco.
export const BUILDS = {
  male: {
    scale: 1, shoulder: 0.196, hip: 0.09, arm: 1, leg: 1, front: -0.125, back: 0.116, plate: 0.255, strap: 0.092,
    neck: 0.056, face: { jaw: 0.24, brow: 1.3, nose: 1.1 }, skull: 1.04,
    torso: [
      { y: 1.485, rx: 0.058, rz: 0.058, z: 0.012 }, { y: 1.462, rx: 0.098, rz: 0.072, z: 0.01 },
      { y: 1.43, rx: 0.162, rz: 0.088, z: 0.005 }, { y: 1.385, rx: 0.19, rz: 0.104 }, { y: 1.28, rx: 0.19, rz: 0.12, z: -0.005, power: 2.3 },
      { y: 1.16, rx: 0.17, rz: 0.11, z: -0.002, power: 2.3 }, { y: 1.05, rx: 0.157, rz: 0.102, power: 2.2 },
      { y: 0.97, rx: 0.164, rz: 0.11, z: 0.004 }, { y: 0.89, rx: 0.172, rz: 0.118, z: 0.008 }, { y: 0.83, rx: 0.156, rz: 0.108, z: 0.006 }, { y: 0.79, rx: 0.09, rz: 0.07 },
    ],
  },
  female: {
    scale: 0.955, shoulder: 0.166, hip: 0.092, arm: 0.84, leg: 0.95, front: -0.121, back: 0.102, plate: 0.222, strap: 0.076,
    neck: 0.046, face: { jaw: 0.37, brow: 0.35, nose: 0.85 }, skull: 0.985,
    torso: [
      { y: 1.48, rx: 0.049, rz: 0.049, z: 0.012 }, { y: 1.458, rx: 0.082, rz: 0.062, z: 0.01 },
      { y: 1.428, rx: 0.136, rz: 0.078, z: 0.005 }, { y: 1.385, rx: 0.16, rz: 0.092 }, { y: 1.28, rx: 0.158, rz: 0.114, z: -0.012, power: 2.2 },
      { y: 1.17, rx: 0.138, rz: 0.096, z: -0.004 }, { y: 1.07, rx: 0.126, rz: 0.086 },
      { y: 0.98, rx: 0.15, rz: 0.102, z: 0.004 }, { y: 0.89, rx: 0.176, rz: 0.122, z: 0.01 }, { y: 0.83, rx: 0.164, rz: 0.114, z: 0.008 }, { y: 0.79, rx: 0.09, rz: 0.07 },
    ],
  },
}

// Grosor del torso a una altura, para ceñirle cinturones y fajas.
function girthAt({ torso }, y) {
  const i = Math.max(torso.findIndex((section) => section.y <= y), 1)
  const [a, b] = [torso[i - 1], torso[i]]
  const t = (a.y - y) / (a.y - b.y)
  const mix = (key) => (a[key] ?? 0) * (1 - t) + (b[key] ?? 0) * t
  return { rx: mix('rx'), rz: mix('rz'), z: mix('z') }
}

const band = (size, from, to, extra, options) => {
  const at = (y) => {
    const { rx, rz, z } = girthAt(size, y)
    return { y, rx: rx + extra, rz: rz + extra, z, power: 2.3 }
  }
  const [top, bottom] = [at(from), at(to)]
  return column([
    { ...top, rx: top.rx - 0.006, rz: top.rz - 0.006 }, { ...top, y: from - 0.003 },
    { ...bottom, y: to + 0.003 }, { ...bottom, rx: bottom.rx - 0.006, rz: bottom.rz - 0.006 },
  ], { radial: 36, steps: 1, ...options })
}

// Bolsillo con tapa, cierre y costuras. Mira a -z.
function pouch(add, width, height, depth, at, angle = 0, name = 'gear') {
  const turn = [0, angle, 0]
  const place = (x, y, z) => [at[0] + x * Math.cos(angle) + z * Math.sin(angle), at[1] + y, at[2] - x * Math.sin(angle) + z * Math.cos(angle)]
  add(name, box(width, height, depth, { round: 0.009, tile: 0.14 }), place(0, 0, 0), turn)
  add(name, box(width + 0.006, height * 0.42, depth + 0.007, { round: 0.006, tile: 0.14 }), place(0, height * 0.32, -0.001), turn)
  add('hard', box(Math.min(width * 0.42, 0.03), 0.02, 0.006, { round: 0.002 }), place(0, height * 0.1, -depth / 2 - 0.004), turn)
  add(name, box(width * 0.16, height * 0.95, 0.004, { round: 0.0015 }), place(-width * 0.32, 0, -depth / 2 - 0.002), turn)
  add(name, box(width * 0.16, height * 0.95, 0.004, { round: 0.0015 }), place(width * 0.32, 0, -depth / 2 - 0.002), turn)
}

/** Torso con uniforme, cuello y cinturón. */
export function addTorso(add, body, size) {
  add('uniform', column(size.torso, { tile: 0.5, radial: 44, steps: 4, folds: 0.02 }))
  add('skin', column([
    { y: 1.56, rx: size.neck * 0.95, rz: size.neck * 1.02, z: 0.01 }, { y: 1.5, rx: size.neck * 0.94, rz: size.neck, z: 0.012 }, { y: 1.455, rx: size.neck * 1.3, rz: size.neck * 1.15, z: 0.01 },
  ], { tile: 0.12 }))
  if (body.face === 'balaclava') {
    add('knit', column([{ y: 1.57, rx: size.neck + 0.005, rz: size.neck + 0.008, z: 0.01 }, { y: 1.47, rx: size.neck + 0.01, rz: size.neck + 0.01, z: 0.012 }], { tile: 0.15 }))
  }
  // Cuello de la chaqueta.
  add('uniform', column([
    { y: 1.515, rx: size.neck + 0.008, rz: size.neck + 0.012, z: 0.012 }, { y: 1.518, rx: size.neck + 0.014, rz: size.neck + 0.018, z: 0.012 },
    { y: 1.485, rx: size.neck + 0.019, rz: size.neck + 0.019, z: 0.012 }, { y: 1.455, rx: size.neck + 0.04, rz: size.neck + 0.022, z: 0.01 },
  ], { tile: 0.3, radial: 32 }))
  if (body.scarf) {
    add('scarf', column([
      { y: 1.56, rx: size.neck + 0.006, rz: size.neck + 0.012, z: 0.008 }, { y: 1.548, rx: size.neck + 0.028, rz: size.neck + 0.036, z: 0.002 },
      { y: 1.515, rx: size.neck + 0.036, rz: size.neck + 0.046, z: -0.002 }, { y: 1.478, rx: size.neck + 0.05, rz: size.neck + 0.044, z: -0.004 }, { y: 1.46, rx: size.neck + 0.03, rz: size.neck + 0.02, z: 0 },
    ], { tile: 0.25, radial: 36, steps: 4, folds: 0.08 }))
    add('scarf', sweep([[0.02, 1.49, -0.1], [0.028, 1.44, -0.135], [0.022, 1.39, -0.155]], (t) => 0.02 - t * 0.006, { wide: 1.6, steps: 10 }))
  }

  add('gear', band(size, 0.955, 0.908, 0.012, { tile: 0.16 }))
  const waist = girthAt(size, 0.93)
  add('hard', box(0.05, 0.038, 0.014), [0, 0.932, waist.z - waist.rz - 0.016])
  add('rubber', box(0.03, 0.02, 0.006), [0, 0.932, waist.z - waist.rz - 0.024])
  const around = (angle, y, out) => {
    const at = girthAt(size, y)
    return [[-Math.sin(angle) * (at.rx + out), y, at.z - Math.cos(angle) * (at.rz + out)], angle]
  }
  const place = (angle, y, out, width, height, depth) => {
    const [at, turn] = around(angle, y, out)
    pouch(add, width, height, depth, at, turn)
  }
  place(0.95, 0.915, 0.032, 0.065, 0.085, 0.04)
  place(-0.95, 0.91, 0.034, 0.085, 0.1, 0.045)
  place(2.45, 0.9, 0.036, 0.1, 0.12, 0.05)
  place(-2.45, 0.905, 0.034, 0.09, 0.1, 0.046)
  add('hard', new THREE.CylinderGeometry(0.022, 0.022, 0.11, 20), around(1.75, 0.9, 0.03)[0])
}

/** Chaleco de placas o arnés ligero, y lo que lleva a la espalda. */
export function addVest(add, body, size) {
  const { front, back, plate, strap } = size
  const pull = (x, y, z) => add('hard', box(0.014, 0.022, 0.005, { round: 0.002 }), [x, y, z])

  if (body.vest?.kind === 'plate') {
    add('vest', panel(plate, 0.315, 0.042, { bend: 1.5, tile: 0.23 }), [0, 1.262, front - 0.014])
    add('vest', panel(plate, 0.335, 0.042, { bend: 1.5, tile: 0.23 }), [0, 1.27, back + 0.014], [0, Math.PI, 0])
    add('vest', band(size, 1.235, 1.095, 0.014, { tile: 0.23 }))
    for (const side of [-1, 1]) {
      const x = side * strap
      add('vest', sweep([
        [x, 1.35, front - 0.014], [x, 1.415, front + 0.01], [x, 1.468, -0.055], [x * 0.98, 1.487, 0.005], [x, 1.472, 0.06], [x, 1.42, back], [x, 1.35, back + 0.016],
      ], 0.0115, { wide: 2.5, steps: 24, radial: 10, tile: 0.23 }))
      add('hard', box(0.05, 0.016, 0.012), [x, 1.425, front + 0.002], [-0.45, 0, 0])
      add('gear', box(0.03, 0.1, 0.04, { round: 0.01 }), [side * (size.torso[4].rx + 0.02), 1.168, 0.02])
    }
    const step = plate * 0.3
    for (const i of [-1, 0, 1]) {
      const z = front - 0.05 + Math.abs(i) * 0.01
      pouch(add, step - 0.006, 0.128, 0.032, [i * step, 1.172, z], -i * 0.2)
      add('rubber', box(step * 0.5, 0.03, 0.018, { round: 0.004 }), [i * step, 1.245, z + 0.002], [0, -i * 0.2, 0])
      pull(i * step, 1.262, z - 0.002)
    }
    add('gear', box(plate * 0.56, 0.062, 0.024, { round: 0.008, tile: 0.14 }), [-0.02, 1.345, front - 0.042])
    add('team', box(0.052, 0.032, 0.006, { round: 0.002 }), [-0.046, 1.346, front - 0.056])
    add('hard', box(0.036, 0.05, 0.022), [plate * 0.35, 1.342, front - 0.034], [0, -0.2, 0])
    add('lens', new THREE.CylinderGeometry(0.0115, 0.0115, 0.008, 18).rotateX(Math.PI / 2), [plate * 0.35, 1.352, front - 0.048], [0, -0.2, 0])
  } else if (body.vest) {
    add('vest', panel(plate * 1.1, 0.15, 0.032, { bend: 1.7, tile: 0.23 }), [0, 1.185, front - 0.006])
    add('vest', band(size, 1.215, 1.165, 0.01, { tile: 0.2 }))
    for (const side of [-1, 1]) {
      const x = side * strap
      add('vest', sweep([
        [x * 1.08, 1.25, front - 0.006], [x, 1.36, front + 0.0], [x * 0.96, 1.455, -0.06], [x * 0.9, 1.482, 0.005], [x * 0.75, 1.462, 0.062], [x * 0.2, 1.37, back + 0.008], [-x * 0.75, 1.25, back + 0.008], [-x * 1.3, 1.19, back - 0.016],
      ], 0.007, { wide: 3.1, steps: 30, radial: 10, tile: 0.23 }))
      add('hard', box(0.05, 0.02, 0.01), [x, 1.345, front - 0.007])
    }
    const step = plate * 0.28
    for (const i of [-1.5, -0.5, 0.5, 1.5]) {
      const z = front - 0.036 + Math.abs(i) * 0.011
      pouch(add, step - 0.007, 0.12 - Math.abs(i) * 0.006, 0.03, [i * step, 1.178, z], -i * 0.17)
    }
    add('team', box(0.05, 0.03, 0.006, { round: 0.002 }), [-strap, 1.305, front - 0.013])
    add('rubber', new THREE.CylinderGeometry(0.008, 0.008, 0.075, 14), [strap, 1.3, front - 0.018])
  }

  const rear = back + (body.vest?.kind === 'plate' ? 0.036 : 0.014)
  if (body.back === 'swords') {
    // Dos espadas cruzadas, con la empuñadura sobre los hombros.
    for (const side of [-1, 1]) {
      const at = (t) => [side * (0.17 - t * 0.36), 1.56 - t * 0.56, rear + 0.02 + (side > 0 ? 0.022 : 0)]
      add('hard', sweep([at(0.22), at(0.6), at(1.05)], 0.0125, { wide: 1.6, steps: 16, radial: 10 }))
      add('scarf', sweep([at(-0.16), at(0.02), at(0.19)], 0.011, { wide: 1.2, steps: 10, radial: 10 }))
      add('paint', tint(new THREE.CylinderGeometry(0.03, 0.03, 0.007, 20), 0xd9a93a), at(0.2), [0, 0, side * -0.57])
    }
  }
  if (body.back === 'cape') {
    // Capa que se abre hacia abajo. Dos caras, para que se vea por los dos lados.
    const at = (flip) => (u, v) => {
      const s = (flip ? u : 1 - u) * 2 - 1
      const wide = 0.17 + v * 0.17
      const fold = Math.sin(s * 11 + v * 2) * 0.016 * v
      return [s * wide, 1.47 - v * 0.95, back - 0.012 + (1 - Math.abs(s) ** 3) * 0.045 + v * 0.11 + fold + (flip ? 0.004 : 0)]
    }
    for (const flip of [false, true]) {
      const cloth = sheet(36, 18, at(flip))
      const { uv } = cloth.attributes
      for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 3, uv.getY(i) * 4)
      add('scarf', cloth)
    }
    for (const side of [-1, 1]) add('paint', tint(ellipsoid(0.022, 0.022, 0.01, 16, 12), 0xd9a93a), [side * strap * 1.15, 1.43, front + 0.012], [-0.4, 0, 0])
  }
  if (body.back === 'pack') {
    add('gear', box(0.255, 0.33, 0.12, { round: 0.03, tile: 0.2 }), [0, 1.265, rear + 0.06])
    add('gear', box(0.262, 0.07, 0.128, { round: 0.022, tile: 0.2 }), [0, 1.418, rear + 0.06])
    add('gear', box(0.19, 0.15, 0.045, { round: 0.018, tile: 0.2 }), [0, 1.2, rear + 0.135])
    add('uniform', new THREE.CylinderGeometry(0.046, 0.046, 0.29, 28).rotateZ(Math.PI / 2), [0, 1.068, rear + 0.055])
    for (const side of [-1, 1]) {
      add('gear', box(0.05, 0.17, 0.085, { round: 0.018, tile: 0.2 }), [side * 0.14, 1.19, rear + 0.055])
      add('rubber', box(0.018, 0.36, 0.006, { round: 0.002 }), [side * 0.07, 1.27, rear + 0.123])
      add('hard', box(0.026, 0.02, 0.01), [side * 0.07, 1.36, rear + 0.128])
      add('rubber', new THREE.TorusGeometry(0.047, 0.004, 8, 28).rotateY(Math.PI / 2), [side * 0.085, 1.068, rear + 0.055])
    }
    add('team', box(0.06, 0.036, 0.006, { round: 0.002 }), [0, 1.33, rear + 0.122])
  }
  if (body.back === 'water') {
    add('gear', box(0.19, 0.31, 0.055, { round: 0.024, tile: 0.2 }), [0, 1.265, rear + 0.03])
    add('gear', box(0.14, 0.1, 0.03, { round: 0.012, tile: 0.2 }), [0, 1.2, rear + 0.066])
    for (const y of [1.15, 1.3, 1.37]) add('rubber', box(0.196, 0.014, 0.06, { round: 0.003 }), [0, y, rear + 0.031])
    add('rubber', sweep([[0.05, 1.41, rear + 0.03], [0.085, 1.49, 0.05], [0.1, 1.475, -0.05], [strap, 1.36, front - 0.022], [strap * 0.9, 1.27, front - 0.03]], 0.0055, { steps: 30 }))
    add('team', box(0.055, 0.034, 0.006, { round: 0.002 }), [0, 1.335, rear + 0.061])
  }
  if (body.back === 'radio') {
    add('hard', box(0.085, 0.15, 0.045), [-0.055, 1.3, rear + 0.02])
    add('rubber', sweep([[-0.082, 1.37, rear + 0.02], [-0.085, 1.5, rear + 0.028], [-0.092, 1.66, rear + 0.05]], (t) => 0.0045 - t * 0.0025))
    for (const x of [-0.07, -0.04]) add('rubber', new THREE.CylinderGeometry(0.007, 0.008, 0.016, 14), [x, 1.382, rear + 0.02])
    pouch(add, 0.095, 0.13, 0.04, [0.055, 1.3, rear + 0.02], Math.PI)
    pouch(add, 0.17, 0.08, 0.035, [0, 1.175, rear + 0.016], Math.PI)
    add('team', box(0.055, 0.034, 0.006, { round: 0.002 }), [0.055, 1.392, rear + 0.006])
  }
}

/** Brazo: la articulación superior está en el hombro y la otra en el codo. */
export function addArm(upper, lower, size, side) {
  const k = size.arm
  upper('uniform', column([
    { y: 0.036, rx: 0.014, rz: 0.024 }, { y: 0.028, rx: 0.034 * k, rz: 0.042 * k }, { y: -0.01, rx: 0.055 * k, rz: 0.062 * k }, { y: -0.06, rx: 0.057 * k, rz: 0.063 * k },
    { y: -0.16, rx: 0.052 * k, rz: 0.056 * k }, { y: -0.26, rx: 0.047 * k, rz: 0.05 * k }, { y: -0.3, rx: 0.042 * k, rz: 0.044 * k }, { y: -0.318, rx: 0.022, rz: 0.022 },
  ], { tile: 0.5, radial: 24, steps: 4, folds: 0.05 }))
  upper('team', column([{ y: -0.118, rx: 0.061 * k, rz: 0.065 * k }, { y: -0.122, rx: 0.064 * k, rz: 0.068 * k }, { y: -0.15, rx: 0.061 * k, rz: 0.065 * k }, { y: -0.154, rx: 0.056 * k, rz: 0.06 * k }], { radial: 24, steps: 1, tile: 0.1 }))
  upper('gear', box(0.01, 0.062, 0.052, { tile: 0.1 }), [side * 0.065 * k, -0.062, 0], [0, 0, side * 0.03])
  lower('uniform', column([
    { y: 0.03, rx: 0.024, rz: 0.024 }, { y: 0.012, rx: 0.043 * k, rz: 0.045 * k }, { y: -0.03, rx: 0.049 * k, rz: 0.051 * k }, { y: -0.08, rx: 0.049 * k, rz: 0.051 * k },
    { y: -0.17, rx: 0.041 * k, rz: 0.043 * k }, { y: -0.235, rx: 0.036 * k, rz: 0.038 * k }, { y: -0.25, rx: 0.03 * k, rz: 0.03 * k },
  ], { tile: 0.5, radial: 24, steps: 4, folds: 0.055 }))
  // Codera.
  lower('hard', ellipsoid(0.04 * k, 0.056, 0.026, 24, 18), [0, -0.012, 0.034 * k])
  lower('hard', ellipsoid(0.026 * k, 0.036, 0.018, 20, 14), [0, -0.012, 0.047 * k])
  for (const y of [0.014, -0.046]) lower('gear', column([{ y: y + 0.009, rx: 0.051 * k, rz: 0.053 * k }, { y: y - 0.009, rx: 0.052 * k, rz: 0.054 * k }], { radial: 24, steps: 1, tile: 0.1 }))
  lower('gear', column([{ y: -0.208, rx: 0.036 * k, rz: 0.038 * k }, { y: -0.212, rx: 0.042 * k, rz: 0.044 * k }, { y: -0.24, rx: 0.04 * k, rz: 0.042 * k }, { y: -0.246, rx: 0.033 * k, rz: 0.035 * k }], { radial: 24, steps: 1, tile: 0.1 }))
  if (side < 0) {
    lower('hard', box(0.014, 0.036, 0.038), [-0.043 * k, -0.192, 0])
    lower('lens', box(0.004, 0.026, 0.028, { round: 0.0015 }), [-0.0515 * k, -0.192, 0])
    lower('rubber', column([{ y: -0.181, rx: 0.042 * k, rz: 0.044 * k }, { y: -0.203, rx: 0.041 * k, rz: 0.043 * k }], { radial: 24, steps: 1 }))
  }
}

/** Pierna: la articulación superior está en la cadera y la otra en la rodilla. */
export function addLeg(upper, lower, body, size, side) {
  const k = size.leg
  upper('uniform', column([
    { y: 0.075, rx: 0.05, rz: 0.06 }, { y: 0.05, rx: 0.084 * k, rz: 0.1 * k }, { y: -0.02, rx: 0.094 * k, rz: 0.106 * k, z: 0.006 }, { y: -0.11, rx: 0.09 * k, rz: 0.1 * k, z: 0.002 },
    { y: -0.24, rx: 0.078 * k, rz: 0.086 * k }, { y: -0.36, rx: 0.068 * k, rz: 0.073 * k }, { y: -0.43, rx: 0.062 * k, rz: 0.066 * k }, { y: -0.475, rx: 0.045, rz: 0.048 }, { y: -0.49, rx: 0.02, rz: 0.02 },
  ], { tile: 0.5, radial: 28, steps: 4, folds: 0.05 }))
  // Bolsillo lateral.
  const out = side * 0.088 * k
  upper('uniform', box(0.03, 0.15, 0.13, { round: 0.01, tile: 0.5 }), [out, -0.235, 0.004], [0, 0, side * -0.06])
  upper('uniform', box(0.034, 0.045, 0.136, { round: 0.006, tile: 0.5 }), [out + side * 0.002, -0.178, 0.004], [0, 0, side * -0.06])
  for (const z of [-0.035, 0.043]) upper('hard', new THREE.CylinderGeometry(0.006, 0.006, 0.004, 12).rotateZ(Math.PI / 2), [out + side * 0.02, -0.19, z])
  if (side < 0) {
    // Funda del cuchillo, sujeta al muslo.
    const x = -0.1 * k
    upper('hard', box(0.018, 0.2, 0.046), [x - 0.014, -0.06, -0.028], [0.1, 0, 0.02])
    upper('gear', box(0.024, 0.03, 0.054), [x - 0.014, 0.005, -0.034], [0.1, 0, 0.02])
    for (const y of [-0.05, -0.125]) {
      const grip = y > -0.1 ? 0.094 : 0.09
      upper('gear', column([{ y: y + 0.012, rx: (grip + 0.005) * k, rz: (grip + 0.015) * k, z: 0.003 }, { y: y - 0.012, rx: (grip + 0.004) * k, rz: (grip + 0.013) * k, z: 0.003 }], { radial: 28, steps: 1, tile: 0.1 }))
    }
  } else {
    upper('gear', box(0.05, 0.12, 0.085, { round: 0.012, tile: 0.14 }), [0.115 * k, -0.07, -0.005], [0, 0, -0.04])
    upper('gear', box(0.056, 0.045, 0.09, { round: 0.008, tile: 0.14 }), [0.115 * k, -0.03, -0.005], [0, 0, -0.04])
    upper('gear', column([{ y: -0.05, rx: 0.099 * k, rz: 0.109 * k, z: 0.003 }, { y: -0.074, rx: 0.098 * k, rz: 0.107 * k, z: 0.003 }], { radial: 28, steps: 1, tile: 0.1 }))
  }

  lower('uniform', column([
    { y: 0.03, rx: 0.045, rz: 0.048 }, { y: 0.005, rx: 0.062 * k, rz: 0.066 * k }, { y: -0.06, rx: 0.061 * k, rz: 0.069 * k, z: 0.008 }, { y: -0.14, rx: 0.061 * k, rz: 0.072 * k, z: 0.014 },
    { y: -0.24, rx: 0.056 * k, rz: 0.063 * k, z: 0.01 }, { y: -0.29, rx: 0.062 * k, rz: 0.068 * k, z: 0.008 }, { y: -0.318, rx: 0.06 * k, rz: 0.066 * k, z: 0.008 }, { y: -0.33, rx: 0.045, rz: 0.05, z: 0.008 },
  ], { tile: 0.5, radial: 28, steps: 4, folds: 0.055 }))
  // Rodillera.
  lower('hard', ellipsoid(0.06 * k, 0.082, 0.034, 30, 22), [0, 0.0, -0.046 * k])
  lower('hard', ellipsoid(0.042 * k, 0.05, 0.026, 26, 18), [0, 0.004, -0.064 * k])
  for (const y of [-0.016, 0.0, 0.016]) lower('rubber', box(0.056 * k, 0.005, 0.01, { round: 0.002 }), [0, y + 0.004, -0.0885 * k])
  for (const y of [0.032, -0.052]) lower('gear', column([{ y: y + 0.011, rx: 0.066 * k, rz: 0.073 * k, z: 0.004 }, { y: y - 0.011, rx: 0.066 * k, rz: 0.075 * k, z: 0.006 }], { radial: 28, steps: 1, tile: 0.1 }))

  // Bota con cordones y suela dentada.
  lower('boots', column([
    { y: -0.298, rx: 0.052, rz: 0.058, z: 0.008 }, { y: -0.3, rx: 0.056, rz: 0.062, z: 0.008 }, { y: -0.33, rx: 0.054, rz: 0.06, z: 0.008 }, { y: -0.39, rx: 0.046, rz: 0.055, z: 0.006 }, { y: -0.43, rx: 0.045, rz: 0.064, z: -0.002 }, { y: -0.47, rx: 0.045, rz: 0.07, z: -0.004 },
  ], { tile: 0.16, radial: 32 }))
  lower('boots', loft([
    { z: 0.082, rx: 0.02, ry: 0.02, y: -0.462 }, { z: 0.076, rx: 0.036, ry: 0.032, y: -0.458 }, { z: 0.05, rx: 0.043, ry: 0.038, y: -0.453 }, { z: 0.0, rx: 0.044, ry: 0.043, y: -0.449 },
    { z: -0.05, rx: 0.046, ry: 0.039, y: -0.454 }, { z: -0.1, rx: 0.051, ry: 0.031, y: -0.461 }, { z: -0.14, rx: 0.051, ry: 0.028, y: -0.464 }, { z: -0.172, rx: 0.042, ry: 0.025, y: -0.466 }, { z: -0.192, rx: 0.022, ry: 0.016, y: -0.47 }, { z: -0.197, rx: 0.004, ry: 0.004, y: -0.472 },
  ], 28))
  lower('rubber', loft([
    { z: 0.09, rx: 0.02, ry: 0.011, y: -0.488, power: 4 }, { z: 0.084, rx: 0.039, ry: 0.014, y: -0.487, power: 4 }, { z: 0.04, rx: 0.045, ry: 0.014, y: -0.487, power: 4 }, { z: -0.03, rx: 0.045, ry: 0.012, y: -0.486, power: 4 },
    { z: -0.1, rx: 0.054, ry: 0.013, y: -0.487, power: 4 }, { z: -0.15, rx: 0.053, ry: 0.013, y: -0.486, power: 4 }, { z: -0.188, rx: 0.038, ry: 0.012, y: -0.484, power: 4 }, { z: -0.206, rx: 0.014, ry: 0.009, y: -0.481, power: 4 },
  ], 28))
  for (let i = 0; i < 7; i++) lower('rubber', box(0.094 - Math.abs(i - 3) * 0.003, 0.008, 0.014, { round: 0.002 }), [0, -0.497, 0.07 - i * 0.042])
  for (let i = 0; i < 6; i++) {
    const t = i / 5
    lower('paint', tint(box(0.046, 0.005, 0.007, { round: 0.002 }), 0x15120f), [0, -0.345 - t * 0.085, -0.057 - t * t * 0.03], [0.25 + t * 0.5, 0, i % 2 ? 0.18 : -0.18])
  }
  lower('gear', box(0.018, 0.03, 0.006, { round: 0.002 }), [0, -0.305, 0.074])
  if (body.build === 'male') lower('boots', ellipsoid(0.047, 0.02, 0.03, 20, 12), [0, -0.466, -0.165])
}
