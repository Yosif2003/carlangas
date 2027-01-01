import * as THREE from 'three'
import { tint } from './assembler.js'
import { addBat, addEye, mouthShape } from './bossParts.js'
import { box, column, ellipsoid, loft, sheet, sweep } from './geometry.js'

// Los jefes que no son personas: un perro, un tronco, un tiburón y un tambor. Cada uno trae
// sus materiales, las medidas de sus articulaciones y sus piezas.
// rig: alturas de cadera, hombro, codo, rodilla y cabeza; face es donde tiene los ojos.

const paint = (surface) => surface(null, 0xffffff, 1, 0.5, { vertexColors: true, side: THREE.DoubleSide })

const teeth = (count, wide, at) => {
  const list = []
  for (let i = 0; i < count; i++) {
    const s = count > 1 ? (i / (count - 1)) * 2 - 1 : 0
    list.push([new THREE.ConeGeometry(wide / count / 1.7, wide / count, 4).rotateX(Math.PI), at(s)])
  }
  return list
}

// Zapatilla deportiva, con la punta hacia -z.
function addSneaker(add, [x, y, z], size, color) {
  const place = (geometry) => geometry.scale(size, size, size)
  add('white', place(column([{ y: 0.036, rx: 0.052, rz: 0.14 }, { y: 0.034, rx: 0.06, rz: 0.15 }, { y: 0.004, rx: 0.062, rz: 0.153 }, { y: 0, rx: 0.05, rz: 0.14 }], { radial: 26, steps: 1 })), [x, y, z - 0.053 * size])
  add('paint', tint(place(ellipsoid(0.056, 0.052, 0.15, 22, 16)), color), [x, y + 0.052 * size, z - 0.055 * size])
  add('paint', tint(place(ellipsoid(0.053, 0.074, 0.07, 20, 14)), color), [x, y + 0.085 * size, z + 0.025 * size])
  for (let i = 0; i < 3; i++) add('white', place(box(0.052, 0.008, 0.012, { round: 0.003 })), [x, y + (0.107 - i * 0.008) * size, z - (0.05 + i * 0.03) * size], [0.3, 0, 0])
  for (const side of [-1, 1]) add('paint', tint(place(box(0.006, 0.014, 0.11, { round: 0.003 })), 0xffc233), [x + side * 0.054 * size, y + 0.056 * size, z - 0.03 * size], [0.35, 0, 0])
}

const cheems = {
  rig: { hip: 0.6, knee: -0.28, legX: 0.13, shoulderX: 0.235, shoulderY: 1.24, elbow: -0.25, headY: 1.5, headZ: -0.04, headScale: 1.25, waist: 0.75, face: 1.52, shout: 2.9 },
  materials: (surface) => ({
    fur: surface('hair', 0xe0a25a, 1.4, 0.85),
    cream: surface('hair', 0xf6e6c8, 1.2, 0.85),
    dark: surface(null, 0x1b1716, 1, 0.35),
    wood: surface('wood', 0xc08a52, 1, 0.55),
    collar: surface('leather', 0xc4202b, 1, 0.6),
    gold: surface(null, 0xe7b43a, 1, 0.3),
    paint: paint(surface),
  }),
  build(on, { torso, head, arms, legs }) {
    const body = on(torso)
    body('fur', column([
      { y: 1.42, rx: 0.1, rz: 0.1 }, { y: 1.36, rx: 0.17, rz: 0.15 }, { y: 1.22, rx: 0.235, rz: 0.2 }, { y: 0.98, rx: 0.255, rz: 0.235, z: -0.01 }, { y: 0.74, rx: 0.265, rz: 0.245, z: -0.005 }, { y: 0.58, rx: 0.22, rz: 0.2 }, { y: 0.52, rx: 0.1, rz: 0.1 },
    ], { radial: 40, steps: 5, tile: 0.16 }))
    // Pecho y barriga de color crema.
    body('cream', ellipsoid(0.195, 0.4, 0.145, 34, 30), [0, 0.98, -0.118], [0.04, 0, 0])
    body('collar', new THREE.TorusGeometry(0.15, 0.02, 10, 36).rotateX(Math.PI / 2), [0, 1.35, 0], [0.12, 0, 0])
    body('gold', ellipsoid(0.034, 0.034, 0.011, 18, 12), [0, 1.285, -0.19])
    // Cola enroscada sobre el lomo.
    body('fur', sweep([[0, 0.66, 0.2], [0, 0.78, 0.36], [0.01, 0.96, 0.4], [0.03, 1.06, 0.31], [0.05, 1.02, 0.22], [0.06, 0.94, 0.25]], (t) => 0.062 * (1 - Math.abs(t - 0.45) * 0.9) + 0.016, { steps: 30, radial: 14, tile: 0.1 }))

    const face = on(head)
    face('fur', ellipsoid(0.17, 0.155, 0.155, 36, 28), [0, 0.02, 0])
    for (const side of [-1, 1]) {
      // Mofletes, cejas claras y orejas de punta.
      face('cream', ellipsoid(0.088, 0.085, 0.08, 26, 20), [side * 0.085, -0.055, -0.062])
      face('cream', ellipsoid(0.028, 0.017, 0.016, 16, 12), [side * 0.056, 0.098, -0.128], [0.35, 0, side * 0.25])
      const ear = new THREE.ConeGeometry(0.062, 0.15, 20, 4).scale(1, 1, 0.5)
      face('fur', ear, [side * 0.105, 0.185, 0.0], [-0.08, side * -0.3, side * -0.28])
      face('paint', tint(new THREE.ConeGeometry(0.038, 0.1, 16).scale(1, 1, 0.3), 0xf3c9a8), [side * 0.102, 0.178, -0.027], [-0.08, side * -0.3, side * -0.28])
      // Ojos tristones, mirando de reojo.
      face('paint', tint(ellipsoid(0.03, 0.02, 0.014, 20, 14), 0xfbf7f0), [side * 0.06, 0.05, -0.14], [0, side * -0.25, side * -0.22])
      face('paint', tint(ellipsoid(0.0165, 0.0175, 0.008, 16, 12), 0x23130c), [side * 0.06 + 0.007, 0.049, -0.151], [0, side * -0.25, 0])
      face('paint', tint(ellipsoid(0.0045, 0.0045, 0.003, 8, 6), 0xffffff), [side * 0.06 + 0.001, 0.056, -0.1585])
      face('fur', sweep([[side * 0.026, 0.078, -0.15], [side * 0.06, 0.076, -0.152], [side * 0.098, 0.052, -0.13]], (t) => 0.0105 - t * 0.003, { steps: 10 }))
    }
    face('cream', ellipsoid(0.075, 0.058, 0.09, 28, 20), [0, -0.045, -0.145])
    face('fur', ellipsoid(0.045, 0.034, 0.075, 20, 14), [0, 0.002, -0.138], [0.35, 0, 0])
    face('dark', ellipsoid(0.029, 0.021, 0.02, 20, 14), [0, -0.012, -0.228])
    for (const side of [-1, 1]) {
      face('paint', tint(sweep([[0, -0.035, -0.235], [side * 0.006, -0.068, -0.226], [side * 0.038, -0.082, -0.199], [side * 0.066, -0.07, -0.167]], 0.0036, { steps: 16, radial: 6 }), 0x2a1712))
    }
    face('paint', tint(ellipsoid(0.02, 0.022, 0.007, 14, 10), 0xe8838c), [0.006, -0.093, -0.213], [0.35, 0, 0])

    for (const { side, shoulder, elbow } of arms) {
      on(shoulder)('fur', column([{ y: 0.06, rx: 0.05, rz: 0.05 }, { y: 0.03, rx: 0.088, rz: 0.092 }, { y: -0.12, rx: 0.075, rz: 0.08 }, { y: -0.26, rx: 0.06, rz: 0.062 }, { y: -0.3, rx: 0.03, rz: 0.03 }], { radial: 24, steps: 4, tile: 0.14 }))
      const paw = on(elbow)
      paw('fur', column([{ y: 0.03, rx: 0.04, rz: 0.04 }, { y: 0, rx: 0.061, rz: 0.063 }, { y: -0.16, rx: 0.055, rz: 0.057 }, { y: -0.24, rx: 0.045, rz: 0.045 }], { radial: 22, steps: 4, tile: 0.14 }))
      paw('cream', ellipsoid(0.06, 0.062, 0.066, 22, 16), [0, -0.285, 0])
      for (let i = -1; i <= 1; i++) paw('cream', ellipsoid(0.021, 0.026, 0.024, 12, 10), [side * -0.018, -0.325, i * 0.036 - 0.01])
      if (side > 0) addBat(paw, 'wood')
    }
    for (const { hip, knee } of legs) {
      on(hip)('fur', column([{ y: 0.1, rx: 0.07, rz: 0.08 }, { y: 0.02, rx: 0.122, rz: 0.14 }, { y: -0.14, rx: 0.098, rz: 0.112 }, { y: -0.29, rx: 0.07, rz: 0.075 }, { y: -0.32, rx: 0.04, rz: 0.04 }], { radial: 26, steps: 4, tile: 0.14 }))
      const foot = on(knee)
      foot('fur', column([{ y: 0.02, rx: 0.05, rz: 0.05 }, { y: 0, rx: 0.07, rz: 0.074 }, { y: -0.16, rx: 0.057, rz: 0.06 }, { y: -0.25, rx: 0.05, rz: 0.052 }], { radial: 22, steps: 3, tile: 0.14 }))
      foot('cream', ellipsoid(0.072, 0.048, 0.105, 24, 16), [0, -0.272, -0.035])
      for (let i = -1; i <= 1; i++) foot('cream', ellipsoid(0.024, 0.026, 0.03, 12, 10), [i * 0.042, -0.29, -0.118 + Math.abs(i) * 0.012])
    }
  },
}

const tung = {
  rig: { hip: 0.56, knee: -0.26, legX: 0.1, shoulderX: 0.2, shoulderY: 1.22, elbow: -0.3, headY: 1.9, headZ: 0, headScale: 1, waist: 0.6, face: 1.52, shout: 3 },
  materials: (surface) => ({
    wood: surface('bark', 0xb98a5c, 2.4, 0.85),
    smooth: surface('wood', 0xd8ac74, 1, 0.7),
    bat: surface('wood', 0xa8713f, 1, 0.5),
    paint: paint(surface),
  }),
  build(on, { torso, head, arms, legs }) {
    const body = on(torso)
    body('wood', column([
      { y: 1.92, rx: 0.12, rz: 0.12 }, { y: 1.9, rx: 0.19, rz: 0.19 }, { y: 1.8, rx: 0.212, rz: 0.21 }, { y: 1.3, rx: 0.205, rz: 0.2 }, { y: 0.8, rx: 0.218, rz: 0.212 }, { y: 0.56, rx: 0.2, rz: 0.195 }, { y: 0.52, rx: 0.12, rz: 0.12 },
    ], { radial: 40, steps: 6, tile: 0.34, folds: 0.03 }))
    // Cara tallada en la madera clara.
    body('smooth', sheet(26, 26, (u, v) => {
      const [a, b] = [(u - 0.5) * 2, (v - 0.5) * 2]
      const r = Math.hypot(a, b) > 1 ? 1 / Math.hypot(a, b) : 1
      const angle = Math.PI + a * r * 0.95
      return [Math.sin(angle) * 0.214, 1.47 + b * r * 0.31, Math.cos(angle) * 0.213]
    }))
    for (const side of [-1, 1]) {
      addEye(body, [side * 0.083, 1.585, -0.192], 0.06, { iris: 0x3a2010, look: side * -0.06, lid: 0xb98a5c })
      body('wood', sweep([[side * 0.02, 1.655, -0.222], [side * 0.08, 1.672, -0.224], [side * 0.15, 1.64, -0.176]], 0.016, { steps: 12, radial: 10, wide: 1.2 }))
      body('smooth', ellipsoid(0.026, 0.02, 0.026, 16, 12), [side * 0.022, 1.452, -0.235])
    }
    body('smooth', sweep([[0, 1.6, -0.212], [0, 1.53, -0.246], [0, 1.46, -0.262]], (t) => 0.018 + t * 0.014, { steps: 12, radial: 14 }))
    const grin = (wide, tall, out) => mouthShape(wide, tall, 0.222 + out, { y: 1.335, smile: 0.034, bend: 0.045, power: 0.7 })
    body('paint', tint(grin(0.24, 0.068, 0), 0x3b1f12))
    body('paint', tint(grin(0.222, 0.042, 0.004), 0xf3ead8))
    for (let i = -4; i <= 4; i++) body('paint', tint(box(0.0025, 0.036, 0.003, { round: 0.0005 }), 0x8a6a48), [i * 0.0235, 1.335 + (i / 4.7) ** 2 * 0.034, -0.228 + (i / 4.7) ** 2 * 0.045])
    // Anillos del corte de arriba y un brote con dos hojas.
    const top = on(head)
    for (let i = 0; i < 4; i++) top('paint', tint(new THREE.TorusGeometry(0.03 + i * 0.033, 0.005, 6, 36).rotateX(Math.PI / 2), i % 2 ? 0xa87546 : 0xdcb584), [0, 0.018 - i * 0.002, 0])
    top('smooth', new THREE.CylinderGeometry(0.16, 0.17, 0.02, 36), [0, 0.008, 0])
    top('wood', sweep([[0.06, 0, 0.03], [0.07, 0.08, 0.035], [0.1, 0.13, 0.03]], (t) => 0.014 - t * 0.006, { steps: 8 }))
    for (const [x, turn] of [[0.075, 0.9], [0.13, -0.8]]) top('paint', tint(ellipsoid(0.026, 0.062, 0.008, 14, 12), 0x5fae4a), [x, 0.165, 0.03], [0, 0.3, turn])
    for (const { side, shoulder, elbow } of arms) {
      on(shoulder)('wood', sweep([[0, 0.02, 0], [side * 0.02, -0.14, 0.012], [0, -0.3, 0]], (t) => 0.046 - t * 0.01, { steps: 12, radial: 14 }))
      on(shoulder)('wood', ellipsoid(0.055, 0.055, 0.055, 16, 12))
      const hand = on(elbow)
      hand('wood', sweep([[0, 0.01, 0], [side * -0.01, -0.13, -0.008], [0, -0.26, 0]], (t) => 0.038 - t * 0.008, { steps: 12, radial: 14 }))
      hand('wood', ellipsoid(0.042, 0.042, 0.042, 14, 12))
      hand('smooth', ellipsoid(0.043, 0.05, 0.05, 18, 14), [0, -0.3, 0])
      for (let i = 0; i < 4; i++) hand('smooth', sweep([[side * -0.01, -0.325, -0.036 + i * 0.024], [side * -0.03, -0.355, -0.036 + i * 0.024], [side * -0.05, -0.335, -0.036 + i * 0.024]], 0.0125, { steps: 7 }))
      if (side > 0) addBat(hand, 'bat')
    }
    for (const { hip, knee } of legs) {
      on(hip)('wood', sweep([[0, 0.08, 0], [0, -0.12, -0.01], [0, -0.27, 0]], (t) => 0.056 - t * 0.012, { steps: 12, radial: 14 }))
      const foot = on(knee)
      foot('wood', sweep([[0, 0.02, 0], [0, -0.14, 0.01], [0, -0.26, 0]], 0.041, { steps: 10, radial: 14 }))
      foot('smooth', ellipsoid(0.06, 0.038, 0.115, 22, 14), [0, -0.264, -0.045])
      for (let i = -1; i <= 1; i++) foot('smooth', ellipsoid(0.02, 0.02, 0.03, 12, 8), [i * 0.036, -0.278, -0.148 + Math.abs(i) * 0.014])
    }
  },
}

const tralalero = {
  // Tres patas: dos delante y una detrás.
  rig: { hip: 0.62, knee: -0.28, legX: 0.2, legZ: [-0.16, -0.16, 0.42], shoulderX: 0.27, shoulderY: 0.98, elbow: -0.2, headY: 1.2, headZ: -0.3, headScale: 1, waist: 0.8, face: 1.22, shout: 3 },
  materials: (surface) => ({
    shark: surface('leather', 0x54799b, 0.5, 0.38),
    belly: surface('leather', 0xe9eef0, 0.4, 0.42),
    white: surface(null, 0xffffff, 1, 0.35),
    paint: paint(surface),
  }),
  build(on, { torso, head, arms, legs }) {
    const body = on(torso)
    const shape = [
      { z: 0.98, rx: 0.02, ry: 0.03, y: 1.2 }, { z: 0.9, rx: 0.045, ry: 0.07, y: 1.18 }, { z: 0.7, rx: 0.105, ry: 0.13, y: 1.11 }, { z: 0.42, rx: 0.2, ry: 0.225, y: 1.03 }, { z: 0.1, rx: 0.272, ry: 0.295, y: 1.01 },
      { z: -0.2, rx: 0.287, ry: 0.305, y: 1.04 }, { z: -0.48, rx: 0.255, ry: 0.255, y: 1.11 }, { z: -0.74, rx: 0.178, ry: 0.165, y: 1.17 }, { z: -0.93, rx: 0.09, ry: 0.085, y: 1.2 }, { z: -1.0, rx: 0.03, ry: 0.03, y: 1.21 },
    ]
    const smooth = []
    for (let i = 0; i < shape.length - 1; i++) {
      for (let n = 0; n < 4; n++) {
        const t = n / 4
        const e = t * t * (3 - 2 * t)
        smooth.push(Object.fromEntries(['z', 'rx', 'ry', 'y'].map((key) => [key, shape[i][key] + (shape[i + 1][key] - shape[i][key]) * (key === 'z' ? t : e)])))
      }
    }
    smooth.push(shape.at(-1))
    body('shark', loft(smooth, 40))
    // Por debajo, blanco.
    body('belly', loft(smooth.slice(4, -3).map(({ z, rx, ry, y }) => ({ z, rx: rx * 0.95, ry: ry * 0.72, y: y - ry * 0.31 })), 40))
    const fin = (points, thick) => {
      const outline = new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)))
      return new THREE.ExtrudeGeometry(outline, { depth: thick, bevelEnabled: true, bevelThickness: thick * 0.7, bevelSize: 0.012, bevelSegments: 3, curveSegments: 8 }).translate(0, 0, -thick / 2)
    }
    // Aleta del lomo: es lo que se ve cuando se hunde.
    body('shark', fin([[-0.26, 0], [-0.13, 0.26], [0.04, 0.52], [0.16, 0.6], [0.14, 0.42], [0.17, 0.16], [0.24, 0]], 0.04).rotateY(-Math.PI / 2), [0, 1.27, 0.06])
    body('shark', fin([[-0.06, 0], [0.12, 0.34], [0.28, 0.46], [0.19, 0.16], [0.13, 0], [0.2, -0.16], [0.24, -0.3], [0.08, -0.2]], 0.026).rotateY(-Math.PI / 2), [0, 1.19, 0.9])
    for (const side of [-1, 1]) {
      // Branquias.
      for (let i = 0; i < 3; i++) body('paint', tint(sweep([[side * 0.272, 1.12, -0.24 + i * 0.07], [side * 0.292, 1.04, -0.225 + i * 0.07], [side * 0.276, 0.95, -0.23 + i * 0.07]], 0.007, { steps: 8, radial: 6 }), 0x2c4358))
      addEye((name, geometry, at) => body(name, geometry.rotateY(side * -0.85), at), [side * 0.172, 1.25, -0.66], 0.045, { iris: 0x12222e })
      body('shark', sweep([[side * 0.1, 1.305, -0.76], [side * 0.17, 1.312, -0.68], [side * 0.222, 1.285, -0.575]], 0.017, { steps: 10, radial: 10 }))
      body('paint', tint(ellipsoid(0.009, 0.007, 0.012, 10, 8), 0x1c2d3b), [side * 0.05, 1.235, -0.945])
    }
    // Sonrisa enorme, con sus dientes.
    const jaw = (v, grow = 0) => (u) => {
      const angle = Math.PI + (u - 0.5) * 2.5
      return [Math.sin(angle) * (0.185 + grow), 1.095 - v * 0.085 + ((u - 0.5) * 2) ** 2 * 0.035, -0.62 + Math.cos(angle) * (0.235 + grow)]
    }
    body('paint', tint(sheet(30, 5, (u, v) => jaw(1 - v)(1 - u)), 0x5a1620))
    for (const [tooth, at] of [...teeth(13, 0.42, (s) => jaw(0.16, 0.008)(0.5 - s * 0.47))]) body('white', tooth, at)
    for (const [tooth, at] of [...teeth(11, 0.36, (s) => jaw(0.86, 0.006)(0.5 - s * 0.43))]) body('white', tooth.rotateX(Math.PI), at)
    on(head)('shark', ellipsoid(0.02, 0.02, 0.02, 8, 6))

    for (const { side, shoulder, elbow } of arms) {
      // Aletas a modo de brazos.
      on(shoulder)('shark', ellipsoid(0.05, 0.13, 0.1, 20, 16), [0, -0.08, 0])
      on(elbow)('shark', fin([[-0.1, 0.06], [-0.11, -0.12], [-0.03, -0.32], [0.05, -0.36], [0.06, -0.2], [0.11, -0.02], [0.08, 0.06]], 0.022).rotateY(-Math.PI / 2), [side * 0.004, 0, 0])
    }
    for (const { hip, knee } of legs) {
      on(hip)('shark', column([{ y: 0.14, rx: 0.06, rz: 0.06 }, { y: 0.06, rx: 0.1, rz: 0.11 }, { y: -0.14, rx: 0.074, rz: 0.08 }, { y: -0.28, rx: 0.058, rz: 0.06 }, { y: -0.31, rx: 0.03, rz: 0.03 }], { radial: 22, steps: 4, tile: 0.2 }))
      const foot = on(knee)
      foot('shark', column([{ y: 0.02, rx: 0.04, rz: 0.04 }, { y: 0, rx: 0.058, rz: 0.06 }, { y: -0.2, rx: 0.045, rz: 0.047 }, { y: -0.26, rx: 0.04, rz: 0.04 }], { radial: 20, steps: 3, tile: 0.2 }))
      foot('white', column([{ y: -0.17, rx: 0.046, rz: 0.048 }, { y: -0.175, rx: 0.053, rz: 0.055 }, { y: -0.25, rx: 0.051, rz: 0.053 }, { y: -0.255, rx: 0.04, rz: 0.04 }], { radial: 20, steps: 1 }))
      addSneaker(foot, [0, -0.34, 0.005], 1.22, 0x2f7fe0)
    }
  },
}

const tengue = {
  rig: { hip: 0.58, knee: -0.27, legX: 0.14, shoulderX: 0.33, shoulderY: 1.26, elbow: -0.26, headY: 1.72, headZ: 0, headScale: 1, waist: 0.62, face: 1.2, shout: 2.95 },
  materials: (surface) => ({
    wood: surface('wood', 0xb5662f, 1.2, 0.6),
    skin: surface('leather', 0xf3dfb6, 0.7, 0.75),
    rope: surface('webbing', 0xf7edd6, 1, 0.9),
    limb: surface('cloth', 0x23324d, 0.5, 0.8),
    white: surface(null, 0xffffff, 1, 0.4),
    paint: paint(surface),
  }),
  build(on, { torso, head, arms, legs }) {
    const body = on(torso)
    const barrel = [
      { y: 1.68, rx: 0.31, rz: 0.3 }, { y: 1.5, rx: 0.345, rz: 0.33 }, { y: 1.2, rx: 0.36, rz: 0.345 }, { y: 0.9, rx: 0.32, rz: 0.305 }, { y: 0.66, rx: 0.25, rz: 0.24 }, { y: 0.56, rx: 0.235, rz: 0.225 }, { y: 0.555, rx: 0.1, rz: 0.1 },
    ]
    body('wood', column(barrel, { radial: 48, steps: 5, tile: 0.34 }))
    body('skin', column([{ y: 1.725, rx: 0.02, rz: 0.02 }, { y: 1.722, rx: 0.3, rz: 0.29 }, { y: 1.7, rx: 0.322, rz: 0.312 }, { y: 1.63, rx: 0.33, rz: 0.318 }, { y: 1.625, rx: 0.3, rz: 0.29 }], { radial: 48, steps: 2 }))
    body('rope', new THREE.TorusGeometry(0.332, 0.016, 10, 60).scale(1, 0.965, 1).rotateX(Math.PI / 2), [0, 1.64, 0])
    body('rope', new THREE.TorusGeometry(0.262, 0.014, 10, 60).scale(1, 0.965, 1).rotateX(Math.PI / 2), [0, 0.7, 0])
    const around = (angle, y, grow = 0.008) => {
      const i = Math.max(barrel.findIndex((one) => one.y < y), 1)
      const [a, b] = [barrel[i - 1], barrel[i]]
      const t = (a.y - y) / (a.y - b.y)
      return [Math.sin(angle) * (a.rx + (b.rx - a.rx) * t + grow), y, Math.cos(angle) * (a.rz + (b.rz - a.rz) * t + grow)]
    }
    // Cuerdas en zigzag por los lados y por detrás, y triángulos de colores abajo.
    for (let i = 0; i < 14; i++) {
      const [from, to] = [Math.PI + 0.85 + (i / 14) * 4.58, Math.PI + 0.85 + ((i + 1) / 14) * 4.58]
      const [up, down] = i % 2 ? [1.62, 0.98] : [0.98, 1.62]
      body('rope', sweep([around(from, up, 0.012), around((from + to) / 2, 1.3, 0.014), around(to, down, 0.012)], 0.009, { steps: 10, radial: 6 }))
    }
    const colors = [0xffc233, 0x21b6a8, 0xf4512c]
    for (let i = 0; i < 18; i++) {
      const [angle, step] = [(i / 18) * Math.PI * 2, Math.PI / 18]
      body('paint', tint(sheet(4, 4, (u, v) => around(angle + (u - 0.5) * 2 * step * (1 - v) * 0.96, 0.74 + v * 0.14, 0.006)), colors[i % 3]))
    }
    for (const [y, color] of [[0.93, 0xffc233], [0.955, 0xf4512c]]) body('paint', tint(sheet(60, 1, (u, v) => around(u * Math.PI * 2, y + v * 0.017, 0.006)), color))

    // La cara, en la madera: cejas saltarinas y una boca que canta.
    for (const side of [-1, 1]) {
      addEye(body, [side * 0.115, 1.33, -0.305], 0.072, { iris: 0x2a1608, look: side * -0.05 })
      body('paint', tint(sweep([[side * 0.05, 1.43, -0.335], [side * 0.12, 1.462, -0.33], [side * 0.195, 1.425, -0.285]], 0.0165, { steps: 12, radial: 10 }), 0x3b1c0c))
      body('paint', tint(ellipsoid(0.045, 0.034, 0.012, 18, 12), 0xf4774c), [side * 0.205, 1.185, -0.281], [0, side * -0.65, 0])
    }
    const laugh = { y: 1.13, smile: 0.055, bend: 0.06 }
    body('paint', tint(mouthShape(0.25, 0.15, 0.354, laugh), 0x4a1410))
    body('white', mouthShape(0.2, 0.036, 0.36, { ...laugh, y: 1.165, smile: 0.05 }))
    body('paint', tint(mouthShape(0.13, 0.05, 0.36, { ...laugh, y: 1.085 }), 0xe2606b))

    // Penacho de plumas detrás del parche.
    const crest = on(head)
    for (let i = -3; i <= 3; i++) {
      const color = colors[(i + 3) % 3]
      crest('paint', tint(ellipsoid(0.034, 0.17 - Math.abs(i) * 0.016, 0.01, 14, 14), color), [i * 0.066, 0.12 - Math.abs(i) * 0.02, 0.2], [0.25, 0, i * -0.17])
      crest('paint', tint(sweep([[i * 0.05, -0.02, 0.19], [i * 0.066 + i * 0.012, 0.18 - Math.abs(i) * 0.03, 0.215]], 0.005, { steps: 4, radial: 6 }), 0xfff1d0))
    }
    for (const { side, shoulder, elbow } of arms) {
      on(shoulder)('limb', sweep([[0, 0.02, 0], [side * 0.03, -0.12, 0], [0, -0.26, 0]], 0.046, { steps: 12, radial: 16 }))
      on(shoulder)('limb', ellipsoid(0.062, 0.062, 0.062, 16, 12))
      const hand = on(elbow)
      hand('limb', sweep([[0, 0.02, 0], [0, -0.12, -0.01], [0, -0.24, 0]], 0.041, { steps: 10, radial: 16 }))
      hand('white', ellipsoid(0.066, 0.068, 0.066, 22, 16), [0, -0.285, 0])
      hand('white', new THREE.TorusGeometry(0.046, 0.016, 10, 24).rotateX(Math.PI / 2), [0, -0.235, 0])
      // Mazo de tambor.
      hand('wood', new THREE.CylinderGeometry(0.016, 0.018, 0.4, 14).rotateX(Math.PI / 2), [0, -0.3, -0.17])
      hand('skin', ellipsoid(0.07, 0.07, 0.07, 20, 16), [0, -0.3, -0.38])
    }
    for (const { side, hip, knee } of legs) {
      on(hip)('limb', sweep([[0, 0.08, 0], [0, -0.1, -0.01], [0, -0.27, 0]], 0.058, { steps: 12, radial: 16 }))
      const foot = on(knee)
      foot('limb', sweep([[0, 0.02, 0], [0, -0.12, 0.005], [0, -0.24, 0]], 0.05, { steps: 10, radial: 16 }))
      addSneaker(foot, [0, -0.31, 0.01], 1.2, side < 0 ? 0xf4512c : 0x21b6a8)
    }
  },
}

export const MEMES = { cheems, tung, tralalero, tengue }
