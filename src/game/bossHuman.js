import * as THREE from 'three'
import { tint } from './assembler.js'
import { addFlower, addMic, jitter, lettering, lock, melt, mouthShape, sequins, stripes } from './bossParts.js'
import { box, column, ellipsoid, sheet, sweep } from './geometry.js'

// Cuerpo de caricatura de los jefes con forma de persona. look sale de bossLooks.js.

const number = ({ label, number: digits, ink = '#fff6df' }, back) => (back
  ? lettering(256, 320, (context) => {
    context.fillStyle = ink
    context.font = `${label.length > 5 ? 40 : 46}px 'Bungee', sans-serif`
    context.fillText(label, 128, 42)
    context.font = `${digits.length > 1 ? 168 : 230}px 'Bungee', sans-serif`
    context.fillText(digits, 128, 200)
  })
  : lettering(128, 128, (context) => {
    context.fillStyle = ink
    context.font = `${digits.length > 1 ? 74 : 104}px 'Bungee', sans-serif`
    context.fillText(digits, 64, 70)
  }))

/** Materiales del jefe. surface(textura, color, relieve, aspereza, extra). */
export function humanMaterials(look, surface, reflections) {
  const metal = { metalness: 0.85, envMap: reflections }
  const shiny = look.sequins && { map: sequins(), metalness: 0.75, envMap: reflections, envMapIntensity: 1.6 }
  const striped = look.stripes && { map: stripes(look.stripes) }
  const decal = (map) => surface(null, 0xffffff, 1, 0.8, { map, transparent: true, alphaTest: 0.3, polygonOffset: true, polygonOffsetFactor: -2 })
  return {
    skin: surface('skin', look.skin, 0.4, 0.5),
    hair: surface('hair', look.hair, 1.2, 0.34),
    top: look.sequins ? surface(null, look.top, 1, 0.3, shiny) : surface('cloth', look.top, 0.7, 0.8, striped || undefined),
    trim: surface('cloth', look.trim, 0.5, 0.7),
    bottom: surface('cloth', look.bottom, 0.7, 0.8),
    sock: surface('rib', look.sock ?? look.bottom, 1, 0.85),
    shoes: surface(null, look.shoes, 1, 0.28, look.metal ? metal : undefined),
    gold: surface(null, 0xe0a92c, 1, 0.28, metal),
    shine: surface(null, 0xf3fbff, 1, 0.05, { metalness: 1, envMap: reflections, envMapIntensity: 2 }),
    dark: surface(null, 0x17181a, 1, 0.5),
    white: surface(null, 0xffffff, 1, 0.18, { side: THREE.DoubleSide }),
    straw: surface('webbing', 0xe3c27c, 1, 0.9, { side: THREE.DoubleSide }),
    paint: surface(null, 0xffffff, 1, 0.4, { vertexColors: true, side: THREE.DoubleSide }),
    ...(look.number && { back: decal(number(look, true)), front: decal(number(look, false)) }),
  }
}

const TORSO = [
  { y: 1.56, rx: 0.075, rz: 0.075 }, { y: 1.53, rx: 0.13, rz: 0.1 }, { y: 1.48, rx: 0.235, rz: 0.125 }, { y: 1.4, rx: 0.275, rz: 0.15, z: -0.008 },
  { y: 1.27, rx: 0.262, rz: 0.165, z: -0.016 }, { y: 1.12, rx: 0.205, rz: 0.13, z: -0.004 }, { y: 1.0, rx: 0.188, rz: 0.125 }, { y: 0.9, rx: 0.2, rz: 0.14 }, { y: 0.885, rx: 0.15, rz: 0.1 },
]
const SLIM = [
  { y: 1.56, rx: 0.06, rz: 0.06 }, { y: 1.53, rx: 0.1, rz: 0.082 }, { y: 1.48, rx: 0.18, rz: 0.1 }, { y: 1.4, rx: 0.212, rz: 0.122 },
  { y: 1.27, rx: 0.19, rz: 0.13, z: -0.008 }, { y: 1.12, rx: 0.15, rz: 0.108 }, { y: 1.02, rx: 0.15, rz: 0.108 }, { y: 0.9, rx: 0.19, rz: 0.135 }, { y: 0.885, rx: 0.14, rz: 0.1 },
]

function addBody(add, below, look) {
  const { kit, slim } = look
  const torso = slim ? SLIM : TORSO
  add('top', column(torso, { tile: look.stripes ? 0.17 : 0.3, radial: 44, steps: 5, folds: look.sequins ? 0 : 0.012 }))
  add('trim', new THREE.TorusGeometry(slim ? 0.07 : 0.083, 0.014, 10, 32).rotateX(Math.PI / 2), [0, 1.545, 0], [0.12, 0, 0])
  if (kit === 'football' && !look.stripes) for (const side of [-1, 1]) add('top', ellipsoid(0.128, 0.085, 0.04, 26, 18), [side * 0.108, 1.345, -0.124], [0.16, side * -0.38, side * -0.1])

  if (kit === 'football') {
    // Franja de los costados, y números: una lámina curvada en la espalda y otra en el pecho.
    for (const side of [-1, 1]) {
      add('trim', column(torso.slice(3, 8).map(({ y, rx, rz }) => ({ y, rx: 0.02, rz: rz * 0.45, x: side * (rx - 0.012) })), { radial: 14, steps: 3, tile: 0.2 }))
    }
    add('back', sheet(14, 10, (u, v) => {
      const angle = (u - 0.5) * 1.25
      return [Math.sin(angle) * 0.25, 1.03 + v * 0.42, Math.cos(angle) * (0.142 + Math.sin(v * 2.9) * 0.022) + 0.012]
    }))
    add('front', sheet(8, 6, (u, v) => {
      const x = (0.5 - u) * 0.13
      return [x, 1.13 + v * 0.13, -0.152 - v * 0.028 + x * x * 1.6]
    }))
  } else if (kit !== 'dress') {
    // Botones y solapas.
    const front = (y) => -0.17 + Math.max(1.2 - y, 0) * 0.16 + (slim ? 0.04 : 0)
    for (let i = 0; i < 5; i++) add('gold', ellipsoid(0.011, 0.011, 0.007, 12, 8), [0, 1.36 - i * 0.09, front(1.36 - i * 0.09)])
    const wide = slim ? 0.72 : 1
    for (const side of [-1, 1]) {
      add('trim', sweep([[side * 0.07 * wide, 1.54, -0.06], [side * 0.1 * wide, 1.45, -0.135 + (slim ? 0.03 : 0)], [side * 0.05 * wide, 1.34, front(1.34) - 0.004], [side * 0.008, 1.24, front(1.24)]], (t) => 0.03 * (1 - t * 0.7), { wide: 0.9, steps: 14, radial: 10 }))
      // Bolsillos.
      if (kit === 'shirt') add('trim', box(0.1, 0.014, 0.012, { round: 0.004 }), [side * 0.115, 1.3, -0.172], [0.1, side * -0.35, 0])
    }
    if (kit === 'shirt') for (const x of [-0.055, 0.055]) add('trim', sweep([[x, 1.42, -0.168], [x, 1.25, -0.182], [x, 1.05, -0.134], [x, 0.91, -0.142]], 0.006, { steps: 20, radial: 6 }))
  }
  if (look.bow) for (const side of [-1, 1]) add('trim', ellipsoid(0.05, 0.03, 0.018, 16, 10), [side * 0.045, 1.525, -0.118], [0, 0, side * 0.25])
  if (look.chain) {
    add('gold', sweep([[-0.085, 1.535, -0.05], [-0.07, 1.42, -0.158], [0, 1.33, -0.196], [0.07, 1.42, -0.158], [0.085, 1.535, -0.05]], 0.0085, { steps: 30, radial: 8 }))
    add('gold', ellipsoid(0.028, 0.034, 0.012, 16, 12), [0, 1.3, -0.196])
  }

  if (kit === 'dress') {
    // Falda larga con vuelo y bandas bordadas de flores.
    const skirt = [
      { y: 1.06, rx: 0.147, rz: 0.106 }, { y: 0.98, rx: 0.19, rz: 0.15 }, { y: 0.78, rx: 0.31, rz: 0.28 }, { y: 0.45, rx: 0.43, rz: 0.42 }, { y: 0.16, rx: 0.53, rz: 0.52 }, { y: 0.03, rx: 0.56, rz: 0.55 }, { y: 0.028, rx: 0.5, rz: 0.49 },
    ]
    below('bottom', column(skirt, { tile: 0.4, radial: 60, steps: 6, folds: 0.05 }))
    add('trim', column([{ y: 1.085, rx: 0.15, rz: 0.11 }, { y: 1.08, rx: 0.168, rz: 0.126 }, { y: 1.025, rx: 0.184, rz: 0.142 }, { y: 1.02, rx: 0.16, rz: 0.12 }], { radial: 36, steps: 1 }))
    for (const [y, r, color] of [[0.1, 0.565, 0xffc233], [0.14, 0.555, 0x2fb6a8], [0.5, 0.43, 0xffc233]]) {
      below('paint', tint(new THREE.TorusGeometry(r, 0.012, 8, 70).rotateX(Math.PI / 2), color), [0, y, 0])
    }
    const blooms = [0xffffff, 0xffc233, 0x3ec1e0, 0xff7a3d]
    for (let i = 0; i < 16; i++) {
      const angle = (i / 16) * Math.PI * 2
      addFlower(below, [Math.sin(angle) * 0.5, 0.29, Math.cos(angle) * 0.49], 0.05, blooms[i % 4], [0.25, angle + Math.PI, 0])
      if (i % 2) addFlower(below, [Math.sin(angle) * 0.352, 0.7, Math.cos(angle) * 0.33], 0.032, blooms[(i + 1) % 4], [0.35, angle + Math.PI, 0])
    }
    // Olán de los hombros, también bordado.
    add('bottom', column([{ y: 1.5, rx: 0.17, rz: 0.095 }, { y: 1.46, rx: 0.235, rz: 0.135 }, { y: 1.36, rx: 0.27, rz: 0.17 }, { y: 1.355, rx: 0.22, rz: 0.13 }], { radial: 48, steps: 4, folds: 0.06 }))
    for (let i = 0; i < 7; i++) {
      const angle = Math.PI + (i - 3) * 0.42
      addFlower(add, [Math.sin(angle) * 0.262, 1.395, Math.cos(angle) * 0.166], 0.024, blooms[i % 4], [0.3, angle + Math.PI, 0])
    }
  } else {
    add('bottom', column([
      { y: 0.99, rx: 0.19, rz: 0.128 }, { y: 0.95, rx: 0.205, rz: 0.142 }, { y: 0.87, rx: 0.222, rz: 0.145 }, { y: 0.79, rx: 0.19, rz: 0.112 }, { y: 0.76, rx: 0.1, rz: 0.07 },
    ].map(({ y, rx, rz }) => ({ y, rx: rx * (slim ? 0.9 : 1), rz })), { tile: 0.3, radial: 36, steps: 4, folds: 0.03 }))
    if (kit !== 'football') add('dark', column([{ y: 0.965, rx: 0.2, rz: 0.137 }, { y: 0.96, rx: 0.212, rz: 0.15 }, { y: 0.915, rx: 0.217, rz: 0.153 }, { y: 0.91, rx: 0.2, rz: 0.14 }].map((one) => ({ ...one, rx: one.rx * (slim ? 0.9 : 1) })), { radial: 36, steps: 1 }))
    if (kit !== 'football') add('gold', box(0.06, 0.042, 0.014, { round: 0.006 }), [0, 0.937, -0.155])
  }
}

function addShoe(lower, look, side) {
  const { heel = 0 } = look
  lower('shoes', ellipsoid(0.053, 0.046, 0.14, 26, 18), [side * 0.006, -0.455 + heel * 0.35, -0.06], [heel * 3, 0, 0])
  lower('shoes', ellipsoid(0.048, 0.055, 0.056, 20, 14), [0, -0.44 + heel, 0.022])
  if (heel) lower('shoes', new THREE.CylinderGeometry(0.03, 0.02, heel + 0.045, 14), [0, -0.497 + (heel + 0.045) / 2, 0.035])
  else lower('dark', box(0.088, 0.016, 0.24, { round: 0.007 }), [side * 0.005, -0.484, -0.052])
}

function addLeg(upper, lower, side, look) {
  if (look.kit === 'dress') {
    // Bajo la falda solo asoman los zapatos.
    lower('bottom', column([{ y: 0, rx: 0.05, rz: 0.05 }, { y: -0.4, rx: 0.045, rz: 0.045 }], { radial: 14, steps: 2 }))
    addShoe(lower, look, side)
    return
  }
  if (look.kit !== 'football') {
    const k = look.slim ? 0.84 : 1
    const flare = look.slim ? 1.12 : 1
    upper('bottom', column([
      { y: 0.06, rx: 0.09, rz: 0.1 }, { y: -0.02, rx: 0.116, rz: 0.126 }, { y: -0.2, rx: 0.108, rz: 0.118 }, { y: -0.36, rx: 0.083, rz: 0.093 }, { y: -0.45, rx: 0.07, rz: 0.076 }, { y: -0.47, rx: 0.045, rz: 0.05 },
    ].map(({ y, rx, rz }) => ({ y, rx: rx * k, rz: rz * k })), { tile: 0.3, radial: 28, steps: 4, folds: 0.04 }))
    lower('bottom', column([
      { y: 0.04, rx: 0.05, rz: 0.05 }, { y: 0.02, rx: 0.074, rz: 0.08 }, { y: -0.14, rx: 0.075, rz: 0.085, z: 0.008 }, { y: -0.3, rx: 0.07 * flare, rz: 0.08 * flare }, { y: -0.42, rx: 0.076 * flare, rz: 0.09 * flare }, { y: -0.425, rx: 0.05, rz: 0.06 },
    ].map(({ y, rx, rz, z }) => ({ y, rx: rx * k, rz: rz * k, z })), { tile: 0.3, radial: 28, steps: 4, folds: 0.05 }))
    addShoe(lower, look, side)
    return
  }
  upper('bottom', column([
    { y: 0.06, rx: 0.09, rz: 0.1 }, { y: -0.02, rx: 0.118, rz: 0.128 }, { y: -0.2, rx: 0.124, rz: 0.132 }, { y: -0.205, rx: 0.1, rz: 0.11 },
  ], { tile: 0.3, radial: 28, steps: 4, folds: 0.05 }))
  upper('trim', column([{ y: -0.176, rx: 0.12, rz: 0.128 }, { y: -0.18, rx: 0.133, rz: 0.141 }, { y: -0.206, rx: 0.134, rz: 0.142 }, { y: -0.21, rx: 0.118, rz: 0.126 }], { radial: 28, steps: 1 }))
  upper('skin', column([
    { y: -0.12, rx: 0.098, rz: 0.108 }, { y: -0.24, rx: 0.096, rz: 0.112, z: -0.008 }, { y: -0.35, rx: 0.07, rz: 0.084, z: -0.006 }, { y: -0.43, rx: 0.06, rz: 0.066 }, { y: -0.46, rx: 0.04, rz: 0.04 },
  ], { tile: 0.16, radial: 26, steps: 4 }))
  lower('skin', ellipsoid(0.055, 0.058, 0.055, 18, 14), [0, 0, -0.014])
  // Medias con dos franjas y gemelos de portada.
  lower('sock', column([
    { y: -0.035, rx: 0.05, rz: 0.05 }, { y: -0.05, rx: 0.061, rz: 0.064 }, { y: -0.14, rx: 0.07, rz: 0.083, z: 0.016 }, { y: -0.26, rx: 0.052, rz: 0.057, z: 0.006 }, { y: -0.38, rx: 0.043, rz: 0.048 }, { y: -0.42, rx: 0.04, rz: 0.044 },
  ], { tile: 0.16, radial: 26, steps: 4 }))
  for (const y of [-0.07, -0.1]) lower('trim', new THREE.TorusGeometry(0.066, 0.0055, 8, 28).scale(1, 1.1, 1).rotateX(Math.PI / 2), [0, y, 0.006])
  addShoe(lower, look, side)
  // Tacos y cordones.
  for (const [x, z] of [[-0.028, -0.14], [0.028, -0.14], [-0.03, -0.08], [0.03, -0.08], [-0.022, 0.035], [0.022, 0.035]]) {
    lower('dark', new THREE.CylinderGeometry(0.009, 0.006, 0.016, 8), [side * 0.005 + x, -0.494, z])
  }
  for (let i = 0; i < 4; i++) lower('white', box(0.05, 0.006, 0.009, { round: 0.002 }), [side * 0.004, -0.414 - i * 0.0025, -0.055 - i * 0.022], [0.25, 0, 0])
}

function addArm(upper, lower, side, look) {
  const k = look.slim ? 0.78 : 1
  const slim = (sections) => sections.map((one) => ({ ...one, rx: one.rx * k, rz: one.rz * k }))
  const long = look.kit === 'suit' || look.kit === 'jacket'
  if (look.kit === 'dress') {
    upper('bottom', column(slim([{ y: 0.05, rx: 0.06, rz: 0.06 }, { y: 0.02, rx: 0.1, rz: 0.1 }, { y: -0.09, rx: 0.12, rz: 0.12 }, { y: -0.1, rx: 0.08, rz: 0.08 }]), { tile: 0.3, radial: 26, steps: 4, folds: 0.05 }))
  } else {
    upper('top', column(slim(long ? [
      { y: 0.055, rx: 0.04, rz: 0.04 }, { y: 0.035, rx: 0.085, rz: 0.085 }, { y: -0.05, rx: 0.09, rz: 0.09 }, { y: -0.2, rx: 0.072, rz: 0.076 }, { y: -0.3, rx: 0.06, rz: 0.062 }, { y: -0.32, rx: 0.04, rz: 0.04 },
    ] : [
      { y: 0.055, rx: 0.04, rz: 0.04 }, { y: 0.035, rx: 0.085, rz: 0.085 }, { y: -0.05, rx: 0.09, rz: 0.09 }, { y: -0.15, rx: 0.08, rz: 0.082 }, { y: -0.155, rx: 0.06, rz: 0.06 },
    ]), { tile: 0.3, radial: 26, steps: 4, folds: look.sequins ? 0 : 0.025 }))
    if (!long) upper('trim', column(slim([{ y: -0.13, rx: 0.081, rz: 0.083 }, { y: -0.133, rx: 0.086, rz: 0.088 }, { y: -0.15, rx: 0.084, rz: 0.086 }, { y: -0.153, rx: 0.078, rz: 0.08 }]), { radial: 26, steps: 1 }))
  }
  if (!long) {
    upper('skin', column(slim([
      { y: -0.08, rx: 0.066, rz: 0.07 }, { y: -0.18, rx: 0.068, rz: 0.076, z: -0.004 }, { y: -0.26, rx: 0.05, rz: 0.054 }, { y: -0.31, rx: 0.04, rz: 0.04 },
    ]), { tile: 0.16, radial: 24, steps: 4 }))
  }
  // Brazalete de capitán.
  if (side < 0 && look.captain) upper('gold', column([{ y: -0.168, rx: 0.07, rz: 0.077 }, { y: -0.171, rx: 0.074, rz: 0.081 }, { y: -0.208, rx: 0.07, rz: 0.077 }, { y: -0.211, rx: 0.062, rz: 0.068 }], { radial: 26, steps: 1 }))
  lower('skin', column(slim([
    { y: 0.04, rx: 0.035, rz: 0.035 }, { y: 0.01, rx: 0.049, rz: 0.05 }, { y: -0.06, rx: 0.054, rz: 0.056 }, { y: -0.18, rx: 0.036, rz: 0.038 }, { y: -0.245, rx: 0.03, rz: 0.032 }, { y: -0.27, rx: 0.02, rz: 0.02 },
  ]), { tile: 0.16, radial: 22, steps: 4 }))
  if (long) {
    lower('top', column(slim([{ y: 0.03, rx: 0.045, rz: 0.045 }, { y: 0.01, rx: 0.062, rz: 0.063 }, { y: -0.1, rx: 0.06, rz: 0.061 }, { y: -0.225, rx: 0.053, rz: 0.054 }, { y: -0.23, rx: 0.035, rz: 0.035 }]), { tile: 0.3, radial: 24, steps: 4 }))
    lower('trim', column(slim([{ y: -0.2, rx: 0.052, rz: 0.053 }, { y: -0.203, rx: 0.059, rz: 0.06 }, { y: -0.232, rx: 0.058, rz: 0.059 }, { y: -0.235, rx: 0.045, rz: 0.045 }]), { radial: 24, steps: 1 }))
  }
  if (look.slim) for (const y of [-0.2, -0.215]) lower('gold', new THREE.TorusGeometry(0.03, 0.0055, 8, 24).rotateX(Math.PI / 2), [0, y - (long ? 0.03 : 0), 0])
  // Mano abierta, con los dedos hacia abajo, o cerrada si sujeta algo.
  const holds = look.hold && side > 0
  lower('skin', ellipsoid(0.03, 0.05, 0.043, 18, 14), [0, -0.29, 0])
  for (let i = 0; i < 4; i++) {
    const z = -0.03 + i * 0.02
    lower('skin', sweep(holds
      ? [[0.012, -0.315, z], [0, -0.345, z], [-0.03, -0.342, z], [-0.042, -0.315, z]]
      : [[0, -0.32, z], [side * -0.004, -0.36, z * 1.2], [side * -0.012, -0.395 + Math.abs(i - 1.4) * 0.008, z * 1.3]], (t) => 0.0115 * (1 - t * 0.35), { steps: 8 }))
  }
  lower('skin', sweep([[side * -0.01, -0.275, -0.034], [side * -0.02, -0.31, -0.066], [side * -0.022, -0.34, -0.076]], (t) => 0.0125 * (1 - t * 0.3), { steps: 8 }))
  if (holds) addMic(lower, [-0.02, -0.318, -0.04], [-1.5, 0, 0])
}

const HAIR = {
  // Corto a los lados y arriba un tupé engominado.
  quiff(add, { rise = 0.072, sweepTo = 0 } = {}) {
    add('hair', new THREE.SphereGeometry(1, 36, 16, 0, Math.PI * 2, 0, Math.PI * 0.47).scale(0.134, 0.158, 0.15), [0, 0.03, 0.006], [0.3, 0, 0])
    for (let row = 0; row < 5; row++) {
      for (let i = 0; i < 9 - row; i++) {
        const s = (i / (8 - row)) * 2 - 1
        const wobble = Math.sin(i * 12.9 + row * 41.7)
        const [x, z] = [s * (0.1 - row * 0.008), -0.108 + row * 0.042 + s * s * 0.03]
        const y = 0.152 - s * s * 0.045 - (row === 0 ? 0.026 : 0) - Math.max(row - 2, 0) * 0.006
        const up = (rise - row * rise * 0.15) * (1 - s * s * 0.45) + wobble * 0.006
        add('hair', lock([[x * 0.95, y - 0.018, z], [x + wobble * 0.004 + sweepTo * 0.5, y + up * 0.7, z - 0.014], [x * 0.95 + wobble * 0.01 + sweepTo, y + up, z + 0.014]], 0.0205))
      }
    }
  },
  // Peinado a un lado, sin levantar.
  swept: (add) => HAIR.quiff(add, { rise: 0.04, sweepTo: 0.032 }),
  buzz(add) {
    add('hair', new THREE.SphereGeometry(1, 36, 16, 0, Math.PI * 2, 0, Math.PI * 0.42).scale(0.1315, 0.155, 0.1465), [0, 0.0235, 0.004], [0.34, 0, 0])
  },
  // Recogido con trenza, flores y raya en medio.
  updo(add) {
    add('hair', new THREE.SphereGeometry(1, 40, 18, 0, Math.PI * 2, 0, Math.PI * 0.5).scale(0.137, 0.163, 0.153), [0, 0.026, 0.006], [0.36, 0, 0])
    for (const side of [-1, 1]) {
      for (let i = 0; i < 4; i++) {
        add('hair', lock([[side * 0.006, 0.168 - i * 0.004, -0.085 + i * 0.03], [side * (0.07 + i * 0.008), 0.15, -0.105 + i * 0.035], [side * 0.126, 0.085 - i * 0.01, -0.055 + i * 0.03], [side * 0.115, 0.05, 0.06]], 0.026))
      }
    }
    add('hair', ellipsoid(0.082, 0.066, 0.076, 24, 18), [0, 0.168, 0.085])
    // Trenza alrededor del moño.
    for (let i = 0; i < 18; i++) {
      const angle = (i / 18) * Math.PI * 2
      add('hair', ellipsoid(0.026, 0.018, 0.02, 12, 8), [Math.sin(angle) * 0.088, 0.142 + Math.cos(angle) * 0.012, 0.085 + Math.cos(angle) * 0.082], [0, angle, i % 2 ? 0.6 : -0.6])
    }
    for (const [x, y, z, size, color, turn] of [
      [-0.085, 0.172, -0.045, 0.038, 0xe3203f, 0.5], [-0.03, 0.205, -0.02, 0.034, 0xff6fa6, 0.15], [0.03, 0.208, -0.015, 0.034, 0xffc233, -0.15], [0.085, 0.172, -0.04, 0.038, 0xe3203f, -0.5],
    ]) addFlower(add, [x, y, z], size, color, [0.6, turn, 0])
  },
  // Melena de rizos hasta media espalda.
  long(add) {
    add('hair', new THREE.SphereGeometry(1, 40, 18, 0, Math.PI * 2, 0, Math.PI * 0.5).scale(0.14, 0.168, 0.155), [0, 0.024, 0.008], [0.34, 0, 0])
    for (let ring = 0; ring < 2; ring++) {
      for (let i = 0; i < 17; i++) {
        // De una sien a la otra, pasando por detrás.
        const angle = -2.05 + (i / 16) * 4.1
        const [s, c] = [Math.sin(angle), Math.cos(angle)]
        const noise = jitter(i + ring * 31)
        const out = 0.135 + ring * 0.018
        const drop = -0.3 - noise * 0.09 - Math.max(c, 0) * 0.08 + ring * 0.07
        const points = [[s * 0.07, 0.15, c * 0.07 - 0.01]]
        for (let n = 1; n <= 7; n++) {
          const t = n / 7
          const wave = Math.sin(n * 1.9 + noise * 6) * 0.017
          points.push([s * (out + t * 0.05) + c * wave, 0.12 + (drop - 0.12) * t, c * (out + t * 0.03) - s * wave + 0.005])
        }
        add('hair', lock(points, 0.031 - ring * 0.004, 26))
      }
    }
    for (const side of [-1, 1]) {
      add('hair', lock([[side * 0.01, 0.17, -0.07], [side * 0.075, 0.15, -0.112], [side * 0.128, 0.06, -0.075], [side * 0.142, -0.05, -0.05], [side * 0.152, -0.17, -0.06], [side * 0.14, -0.28, -0.075]], 0.032, 24))
    }
  },
}

// Cabezón de caricatura. El origen está en su centro y la cara mira a -z.
function addHead(add, look) {
  const { jaw, slim, beard, mouth } = look
  const nose = slim ? 0.76 : 1
  const head = [
    { at: [0, 0.02, 0], size: [0.128 * (slim ? 0.97 : 1), 0.15, 0.142] },
    { at: [0, -0.082, -0.03], size: [0.108 * jaw, 0.082, 0.105] },
    ...[-1, 1].flatMap((side) => [
      slim
        ? { at: [side * 0.055, -0.03, -0.092], size: [0.045, 0.042, 0.022], turn: [0.05, side * -0.5, side * 0.2] }
        : { at: [side * 0.064, -0.02, -0.088], size: [0.055, 0.038, 0.032], turn: [0.1, side * -0.4, side * 0.3] },
      ...(look.cleft ? [{ at: [side * 0.012, -0.136, -0.098], size: [0.034, 0.026, 0.03] }] : []),
    ]),
  ]
  add('skin', melt(head))
  if (beard) {
    // La misma cara, algo hinchada donde hay barba y escondida bajo la piel donde no.
    const grow = (x, y) => {
      const edge = -0.052 + Math.min(Math.max((Math.abs(x) - 0.05) / 0.05, 0), 1) * 0.05
      return -0.004 + Math.min(Math.max((edge - y) / 0.014, 0), 1) * 0.0075
    }
    add('paint', tint(melt(head, { grow }), beard))
    for (const side of [-1, 1]) {
      add('paint', tint(ellipsoid(0.02, 0.06, 0.03, 14, 12), beard), [side * 0.112, -0.03, -0.028], [0.25, 0, side * -0.12])
      add('paint', tint(sweep([[0, -0.056, -0.146], [side * 0.032, -0.06, -0.141], [side * 0.062, -0.084, -0.123]], (t) => 0.0095 * (1 - t * 0.4), { wide: 1.3, steps: 10 }), beard))
    }
  }
  for (const side of [-1, 1]) {
    add('skin', ellipsoid(0.017, 0.04, 0.028, 14, 12), [side * 0.13 * (slim ? 0.97 : 1), 0.0, 0.015], [0, side * 0.35, 0])
    if (look.earrings === 'stud') add('shine', new THREE.OctahedronGeometry(0.0125), [side * 0.142, -0.04, -0.002])
    if (look.earrings === 'hoop') add('gold', new THREE.TorusGeometry(0.03, 0.0055, 8, 26).rotateY(0.5 * side), [side * 0.136, -0.075, 0.004])
    // Ojos y cejas, con mucha seguridad en sí mismos.
    add('paint', tint(ellipsoid(slim ? 0.028 : 0.0265, slim ? 0.023 : 0.0185, 0.014, 20, 14), 0xfbf7f0), [side * 0.05, 0.03, -0.126], [0, side * -0.3, 0])
    add('paint', tint(ellipsoid(slim ? 0.0128 : 0.0108, slim ? 0.0138 : 0.0118, 0.006, 16, 10), look.eyes), [side * 0.047, 0.03, -0.1385])
    add('paint', tint(ellipsoid(0.005, 0.0055, 0.004, 12, 8), 0x0c0a09), [side * 0.0465, 0.03, -0.1435])
    add('paint', tint(ellipsoid(0.0022, 0.0022, 0.002, 8, 6), 0xffffff), [side * 0.0465 - 0.004, 0.0345, -0.1455])
    add('skin', ellipsoid(0.03, slim ? 0.007 : 0.01, 0.017, 18, 10), [side * 0.05, slim ? 0.0565 : 0.05, -0.125], [0, side * -0.3, side * (slim ? -0.06 : 0.16)])
    add(look.hairStyle === 'long' ? 'paint' : 'hair', tint(lock(slim
      ? [[side * 0.02, 0.089, -0.137], [side * 0.056, 0.1, -0.131], [side * 0.098, 0.08, -0.105]]
      : [[side * 0.014, 0.06, -0.143], [side * 0.05, 0.078, -0.139], [side * 0.096, 0.063, -0.108]], slim ? 0.0075 : 0.0125), 0x6a4523))
    if (slim) {
      // Pestañas y sombra de ojos.
      add('paint', tint(sweep([[side * 0.022, 0.04, -0.141], [side * 0.05, 0.0545, -0.141], [side * 0.08, 0.045, -0.122], [side * 0.093, 0.054, -0.112]], (t) => 0.0032 + t * 0.0012, { steps: 14 }), 0x120b0a))
    }
    add('skin', ellipsoid(0.0135 * nose, 0.011 * nose, 0.015, 12, 10), [side * 0.0175 * nose, -0.032, -0.143])
  }
  add('skin', sweep([[0, 0.045, -0.136], [0, 0.005, -0.158], [0, -0.026, -0.168]], (t) => (0.0125 + t * 0.0075) * nose * nose, { wide: 1.05, steps: 12, radial: 14 }))
  add('skin', ellipsoid(0.0195 * nose, 0.0165 * nose, 0.018, 16, 12), [0, -0.027, -0.158])

  if (mouth === 'grin') {
    // Sonrisa de anuncio: labio, hueco y dientes blanquísimos.
    add('paint', tint(mouthShape(0.142, 0.062, 0.1355), new THREE.Color(look.skin).multiplyScalar(0.55)))
    add('paint', tint(mouthShape(0.126, 0.046, 0.1385), 0x3a1113))
    add('white', mouthShape(0.12, 0.033, 0.1415))
    for (let i = -3; i <= 3; i++) {
      const s = i / 4
      add('paint', tint(box(0.0012, 0.027 * Math.sqrt(1 - s * s), 0.002, { round: 0.0004 }), 0xc9c2b8), [i * 0.0145, -0.086 + s * s * 0.021, -0.1425 + s * s * 0.03])
    }
  } else if (mouth === 'smirk') {
    add('paint', tint(mouthShape(0.096, 0.026, 0.1415, { smile: 0.008 }), 0xa8614f))
    add('paint', tint(mouthShape(0.1, 0.004, 0.1445, { smile: 0.012 }), 0x4a1d1a))
  } else {
    // Boca abierta, en plena nota.
    const open = { y: -0.09, smile: 0.004, bend: 0.013 }
    add('paint', tint(mouthShape(0.088, 0.068, 0.1375, open), look.lips))
    add('paint', tint(mouthShape(0.068, 0.047, 0.1405, open), 0x3a0d14))
    add('white', mouthShape(0.05, 0.013, 0.1425, { y: -0.075, smile: -0.004, bend: 0.01 }))
    add('paint', tint(mouthShape(0.042, 0.018, 0.1425, { y: -0.103, smile: 0.004, bend: 0.01 }), 0xd9606e))
  }

  HAIR[look.hairStyle](add)
  if (look.glasses) {
    const star = look.glasses === 'star'
    for (const side of [-1, 1]) {
      const shape = new THREE.Shape()
      if (star) {
        for (let i = 0; i <= 10; i++) {
          const [angle, r] = [(i / 10) * Math.PI * 2 + Math.PI / 2, i % 2 ? 0.026 : 0.054]
          shape[i ? 'lineTo' : 'moveTo'](Math.cos(angle) * r, Math.sin(angle) * r)
        }
      } else shape.moveTo(-0.045, 0.021).lineTo(0.045, 0.021).quadraticCurveTo(0.045, -0.024, 0, -0.025).quadraticCurveTo(-0.045, -0.024, -0.045, 0.021)
      const rim = new THREE.ExtrudeGeometry(shape, { depth: 0.006, bevelEnabled: true, bevelThickness: 0.003, bevelSize: 0.005, bevelSegments: 2 })
      const lens = new THREE.ExtrudeGeometry(shape, { depth: 0.007, bevelEnabled: false }).scale(0.86, 0.86, 1.6)
      const place = [[side * 0.053, star ? 0.032 : 0.028, -0.166], [0, side * -0.22, 0]]
      add(star ? 'trim' : 'gold', rim, ...place)
      add('dark', lens, [place[0][0], place[0][1], -0.17], place[1])
      add(star ? 'trim' : 'gold', sweep([[side * 0.098, 0.03, -0.147], [side * 0.134, 0.026, -0.08], [side * 0.14, 0.015, 0.01]], 0.0045, { steps: 10 }))
    }
    add(star ? 'trim' : 'gold', sweep([[-0.014, 0.034, -0.17], [0, 0.04, -0.173], [0.014, 0.034, -0.17]], 0.0045, { steps: 8 }))
  }
  if (look.hat === 'pava') {
    // Sombrero de paja de ala ancha, con las orejas asomando.
    add('straw', column([{ y: 0.235, rx: 0.07, rz: 0.075 }, { y: 0.225, rx: 0.108, rz: 0.115 }, { y: 0.12, rx: 0.136, rz: 0.146 }, { y: 0.085, rx: 0.142, rz: 0.152 }], { radial: 36, steps: 3, tile: 0.12 }))
    add('straw', sheet(60, 6, (u, v) => {
      const angle = u * Math.PI * 2
      const r = 0.138 + v * (0.16 + 0.012 * Math.sin(u * 150))
      return [Math.sin(angle) * r, 0.093 - v * v * 0.028 + Math.sin(angle * 2) * v * 0.012, Math.cos(angle) * r * 1.03]
    }))
    add('dark', new THREE.TorusGeometry(0.139, 0.011, 8, 40).scale(1, 1.06, 1.3).rotateX(Math.PI / 2), [0, 0.108, 0])
    for (const side of [-1, 1]) {
      const lean = [0.12, 0, side * -0.16]
      add('white', ellipsoid(0.043, 0.17, 0.026, 20, 18), [side * 0.085, 0.36, 0.01], lean)
      add('paint', tint(ellipsoid(0.026, 0.13, 0.014, 16, 14), 0xf2a3bd), [side * 0.087, 0.355, -0.012], lean)
    }
  }
}

export const humanRig = (look) => ({ ...(look.slim && { shoulderX: 0.215, legX: 0.092 }) })

/** Coloca todas las piezas. on(articulación) devuelve la función que añade piezas a ella. */
export function buildHuman(look, on, { pelvis, torso, head, arms, legs }) {
  addBody(on(torso), on(pelvis), look)
  const neck = look.slim ? 0.78 : 1
  on(torso)('skin', column([{ y: 1.62, rx: 0.068 * neck, rz: 0.07 * neck }, { y: 1.54, rx: 0.078 * neck, rz: 0.078 * neck }, { y: 1.47, rx: 0.1 * neck, rz: 0.09 * neck }], { tile: 0.16, radial: 24 }))
  addHead(on(head), look)
  for (const { side, shoulder, elbow } of arms) addArm(on(shoulder), on(elbow), side, look)
  for (const { side, hip, knee } of legs) addLeg(on(hip), on(knee), side, look)
}
