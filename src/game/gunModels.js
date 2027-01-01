import * as THREE from 'three'
import { bake, createAssembler } from './assembler.js'
import { bar, box, slab, tube } from './geometry.js'
import { texture } from './textures.js'

// Las tres armas, hechas por piezas. Apuntan hacia -z, con el centro de la empuñadura en el
// origen. Las siluetas son [adelante, arriba], en metros.

function createMaterials(reflections) {
  const surface = (name, color, roughness, metalness, bumpScale, extra) => new THREE.MeshStandardMaterial({
    color, roughness, metalness, bumpScale, envMap: reflections, envMapIntensity: metalness > 0.5 ? 1 : 0.35, ...(name && texture(name)), ...extra,
  })
  return {
    chrome: surface('steel', 0xa4adb5, 0.24, 1, 0.12),
    dark: surface('gunmetal', 0x5a6069, 0.4, 0.88, 0.5),
    polymer: surface('polymer', 0x33363b, 0.62, 0.05, 0.9),
    grip: surface('checker', 0x2a2b2f, 0.72, 0.05, 1.6),
    wood: surface('ply', 0xc2692c, 0.36, 0.02, 0.5),
    brass: surface(null, 0xd9a441, 0.26, 1, 1),
    hole: surface(null, 0x050506, 0.95, 0, 1),
    shell: surface('polymer', 0xc8332c, 0.45, 0, 0.5),
    sight: surface(null, 0xff7a2f, 0.5, 0, 1, { emissive: 0xff5a1a, emissiveIntensity: 0.9 }),
  }
}

const circle = (radius, height, sides = 16, x = 0) => Array.from({ length: sides }, (_, i) => {
  const angle = (i / sides) * Math.PI * 2
  return [x + Math.cos(angle) * radius, height + Math.sin(angle) * radius]
})
// Media caña: un arco hueco por abajo, para tapas y guardamanos.
const arch = (outer, inner, height, sides = 12) => [
  ...Array.from({ length: sides + 1 }, (_, i) => [Math.cos((i / sides) * Math.PI) * outer, height + Math.sin((i / sides) * Math.PI) * outer]),
  ...Array.from({ length: sides + 1 }, (_, i) => [-Math.cos((i / sides) * Math.PI) * inner, height + Math.sin((i / sides) * Math.PI) * inner]),
]
// Tornillo o remache, atravesado de lado a lado.
const pin = (ahead, up, radius, width) => new THREE.CylinderGeometry(radius, radius, width, 14).rotateZ(Math.PI / 2).translate(0, up, -ahead)
const block = (width, height, depth, x, up, ahead, round = 0.001) => box(width, height, depth, { round, tile: 0.12 }).translate(x, up, -ahead)

// Guardamonte y gatillo: [atrás, adelante, abajo].
function addTrigger(add, back, front, low, metal = 'dark') {
  add(metal, slab(
    [[back - 0.006, 0.034], [front + 0.006, 0.034], [front + 0.006, low + 0.012], [front - 0.004, low - 0.005], [back + 0.01, low - 0.005], [back - 0.006, low + 0.01]],
    0.012, { holes: [[[back, 0.03], [front, 0.03], [front, low + 0.014], [front - 0.006, low], [back + 0.012, low], [back, low + 0.012]]] },
  ))
  const at = back + (front - back) * 0.42
  add('brass', slab([[at + 0.007, 0.032], [at - 0.001, 0.032], [at - 0.006, 0.016, at + 0.002, 0.004], [at + 0.006, 0.006], [at + 0.001, 0.016, at + 0.007, 0.032]], 0.007))
}

function desert({ body, slide, mag }) {
  // Armazón y empuñadura.
  body('chrome', slab([[0.174, 0.053], [0.174, 0.036], [0.088, 0.034], [0.082, 0.03], [-0.046, 0.03], [-0.062, 0.042], [-0.06, 0.053]], 0.027, { bevel: 0.002 }))
  body('chrome', slab([[0.025, 0.034], [0.016, -0.005], [0.008, -0.064], [-0.05, -0.06], [-0.046, -0.02], [-0.041, 0.012], [-0.058, 0.034]], 0.02))
  body('grip', slab([[0.019, 0.03], [0.012, -0.005], [0.004, -0.06], [-0.045, -0.056], [-0.041, -0.02], [-0.036, 0.012], [-0.046, 0.028]], 0.031, { bevel: 0.004, tile: 0.09 }))
  for (const [ahead, up] of [[-0.012, 0.018], [-0.021, -0.045]]) body('brass', pin(ahead, up, 0.0032, 0.033))
  body('dark', pin(0.072, 0.043, 0.004, 0.0295))
  body('dark', pin(-0.03, 0.044, 0.003, 0.0295))
  body('dark', slab([[-0.056, 0.05], [-0.064, 0.064], [-0.08, 0.079], [-0.086, 0.073], [-0.074, 0.056], [-0.066, 0.044]], 0.01, { bevel: 0.002 }))
  addTrigger(body, 0.024, 0.078, 0)
  // Cañón fijo: más estrecho arriba, con la regleta de la mira y la boca ancha.
  body('chrome', bar([[-0.0155, 0.053], [0.0155, 0.053], [0.0155, 0.071], [0.0095, 0.094], [-0.0095, 0.094], [-0.0155, 0.071]], 0.1, 0.214, { bevel: 0.0015, holes: [circle(0.0068, 0.073)] }))
  body('hole', tube(0.1, 0.206, 0.0069, 0.073, { sides: 16 }))
  body('chrome', bar([[-0.0065, 0.093], [0.0065, 0.093], [0.0065, 0.0975], [-0.0065, 0.0975]], 0.1, 0.212))
  for (let i = 0; i < 11; i++) body('dark', block(0.0138, 0.0042, 0.0052, 0, 0.0985, 0.11 + i * 0.0088))
  for (const side of [-1, 1]) for (const up of [0.06, 0.068]) body('dark', block(0.0016, 0.0032, 0.088, side * 0.0152, up, 0.155, 0.0005))
  body('dark', slab([[0.212, 0.098], [0.212, 0.109], [0.207, 0.109], [0.194, 0.098]], 0.0036))
  body('sight', block(0.0038, 0.0034, 0.0012, 0, 0.1062, 0.2066, 0.0004))
  // Corredera.
  slide('chrome', slab([[0.0985, 0.0535], [0.0985, 0.094], [-0.046, 0.0945], [-0.064, 0.085], [-0.066, 0.0535]], 0.0305, { bevel: 0.003 }))
  for (let i = 0; i < 9; i++) slide('dark', slab([[-0.016 - i * 0.0048, 0.059], [-0.0138 - i * 0.0048, 0.059], [-0.0098 - i * 0.0048, 0.088], [-0.012 - i * 0.0048, 0.088]], 0.0314, { bevel: 0.0003 }))
  slide('hole', block(0.004, 0.013, 0.036, 0.0142, 0.083, 0.052, 0.0008))
  slide('dark', block(0.003, 0.007, 0.034, 0.0135, 0.083, 0.05, 0.0008))
  for (const side of [-1, 1]) {
    slide('dark', block(0.0052, 0.0095, 0.008, side * 0.0062, 0.099, -0.05))
    slide('dark', block(0.006, 0.0055, 0.018, side * 0.0165, 0.074, -0.05))
  }
  // Cargador.
  mag('chrome', slab([[0.006, 0.03], [-0.002, -0.062], [-0.042, -0.059], [-0.036, 0.03]], 0.017))
  mag('dark', slab([[0.011, -0.063], [0.0105, -0.0715], [-0.0535, -0.0675], [-0.052, -0.0595]], 0.028, { bevel: 0.002 }))
  for (let i = 0; i < 5; i++) mag('hole', pin(-0.016 - i * 0.0012, 0.01 - i * 0.012, 0.002, 0.0176))
  return { muzzle: [0.222, 0.073], port: [0.05, 0.086], scale: 1.12 }
}

function spas({ body, slide, mag }) {
  body('grip', slab([[0.018, 0.03], [0.011, -0.01], [0.003, -0.074], [-0.04, -0.078], [-0.044, -0.03], [-0.037, 0.01], [-0.046, 0.03]], 0.032, { bevel: 0.005, tile: 0.09 }))
  body('polymer', slab([[0.004, -0.071], [0.003, -0.081], [-0.042, -0.085], [-0.041, -0.075]], 0.034, { bevel: 0.003 }))
  // Cajón de mecanismos.
  body('dark', slab([[0.196, 0.03], [0.206, 0.042], [0.206, 0.098], [0.19, 0.106], [-0.046, 0.106], [-0.074, 0.088], [-0.08, 0.052], [-0.062, 0.03]], 0.043, { bevel: 0.005 }))
  body('polymer', slab([[0.17, 0.031], [0.17, 0.022], [0.09, 0.02], [-0.05, 0.022], [-0.05, 0.031]], 0.034, { bevel: 0.003 }))
  for (const [ahead, up] of [[0.02, 0.044], [0.15, 0.044], [-0.05, 0.06]]) body('chrome', pin(ahead, up, 0.0042, 0.0445))
  body('hole', block(0.004, 0.022, 0.078, 0.0205, 0.078, 0.1, 0.0015))
  body('hole', block(0.02, 0.003, 0.09, 0, 0.0305, 0.12, 0.0005))
  for (let i = 0; i < 9; i++) body('hole', block(0.03, 0.0022, 0.005, 0, 0.1062, -0.03 + i * 0.016, 0.0004))
  addTrigger(body, 0.026, 0.084, -0.004)
  // Cañón, tubo de cartuchos y la tapa de ventilación.
  body('dark', tube(0.2, 0.6, 0.0125, 0.086))
  body('dark', tube(0.584, 0.606, 0.0158, 0.086))
  body('hole', tube(0.6, 0.6068, 0.0098, 0.086))
  body('dark', tube(0.2, 0.535, 0.0145, 0.05))
  body('chrome', tube(0.532, 0.548, 0.0166, 0.05, { end: 0.0145 }))
  body('dark', bar([...circle(0.0195, 0.086, 24)], 0.512, 0.527, { holes: [circle(0.0122, 0.086)] }))
  body('dark', slab([[0.512, 0.07], [0.527, 0.07], [0.527, 0.045], [0.512, 0.045]], 0.02))
  body('dark', bar(arch(0.0205, 0.0185, 0.086), 0.208, 0.5))
  for (let i = 0; i < 9; i++) {
    body('hole', block(0.011, 0.0016, 0.019, 0, 0.1062, 0.235 + i * 0.03, 0.0005))
    for (const side of [-1, 1]) body('hole', block(0.0016, 0.009, 0.019, side * 0.0193, 0.0925, 0.235 + i * 0.03, 0.0005))
  }
  // Miras.
  body('dark', slab([[0.598, 0.098], [0.592, 0.13], [0.578, 0.13], [0.56, 0.098]], 0.0045))
  body('sight', block(0.0048, 0.005, 0.0015, 0, 0.1265, 0.5775, 0.0004))
  for (const side of [-1, 1]) body('dark', block(0.005, 0.017, 0.012, side * 0.0085, 0.113, -0.03))
  // Culata de chapa.
  for (const side of [-1, 1]) body('dark', slab([[-0.066, 0.096], [-0.066, 0.078], [-0.318, 0.07], [-0.318, 0.088]], 0.004, { x: side * 0.0175, holes: [[[-0.1, 0.09], [-0.1, 0.083], [-0.29, 0.077], [-0.29, 0.082]]] }))
  body('polymer', slab([[-0.305, 0.1], [-0.322, 0.1], [-0.33, 0.03, -0.322, -0.03], [-0.308, -0.03], [-0.314, 0.03, -0.305, 0.1]], 0.044, { bevel: 0.004 }))
  body('dark', pin(-0.07, 0.088, 0.007, 0.048))
  // Guardamanos: se corre hacia atrás para meter el siguiente cartucho.
  slide('polymer', bar([[-0.02, 0.019], [0.02, 0.019], [0.027, 0.032], [0.027, 0.062], [0.0215, 0.073], [-0.0215, 0.073], [-0.027, 0.062], [-0.027, 0.032]], 0.3, 0.462, { bevel: 0.003, holes: [circle(0.0152, 0.05)] }))
  for (let i = 0; i < 9; i++) slide('polymer', bar([[-0.0225, 0.016], [0.0225, 0.016], [0.03, 0.031], [0.03, 0.06], [-0.03, 0.06], [-0.03, 0.031]], 0.312 + i * 0.0165, 0.3195 + i * 0.0165, { bevel: 0.0015, holes: [circle(0.0152, 0.05)] }))
  slide('chrome', block(0.003, 0.017, 0.06, 0.0202, 0.078, 0.1, 0.001))
  for (const side of [-1, 1]) slide('dark', block(0.003, 0.008, 0.13, side * 0.0172, 0.05, 0.24, 0.0008))
  // Cartucho, que solo se ve al recargar.
  mag('shell', tube(-0.022, 0.03, 0.0098, 0))
  mag('brass', tube(-0.034, -0.02, 0.0104, 0))
  return { muzzle: [0.618, 0.086], port: [0.1, 0.082], support: [0.38, 0.03], scale: 1 }
}

function ak47({ body, slide, mag }) {
  body('wood', slab([[0.016, 0.03], [0.006, -0.02], [-0.006, -0.078], [-0.042, -0.076], [-0.037, -0.03], [-0.026, 0.004], [-0.034, 0.03]], 0.029, { bevel: 0.006 }))
  // Cajón, tapa con nervios y remaches.
  body('dark', slab([[0.178, 0.03], [0.178, 0.071], [-0.06, 0.071], [-0.069, 0.06], [-0.067, 0.03]], 0.035, { bevel: 0.002 }))
  body('dark', bar(arch(0.0165, 0.013, 0.07).map(([x, y]) => [x, 0.07 + (y - 0.07) * 1.25]), -0.06, 0.116))
  for (let i = 0; i < 6; i++) body('dark', bar(arch(0.0176, 0.014, 0.07).map(([x, y]) => [x, 0.07 + (y - 0.07) * 1.25]), -0.04 + i * 0.024, -0.034 + i * 0.024))
  for (const [ahead, up] of [[0.165, 0.06], [0.165, 0.04], [0.15, 0.05], [0.036, 0.058], [-0.045, 0.04], [-0.058, 0.055]]) body('chrome', pin(ahead, up, 0.0028, 0.0362))
  body('hole', block(0.003, 0.007, 0.088, 0.0168, 0.0725, 0.06, 0.0008))
  addTrigger(body, 0.02, 0.068, 0.002)
  body('dark', slab([[0.072, 0.03], [0.072, 0.012], [0.066, 0.01], [0.064, 0.03]], 0.014))
  body('dark', slab([[0.1, 0.061], [0.1, 0.055], [-0.03, 0.047], [-0.046, 0.05], [-0.046, 0.06], [-0.03, 0.06]], 0.002, { x: 0.0186, bevel: 0.0004 }))
  // Alza, tubo de gases y cañón.
  body('dark', slab([[0.112, 0.07], [0.114, 0.097], [0.132, 0.103], [0.17, 0.092], [0.18, 0.07]], 0.026, { bevel: 0.002 }))
  body('dark', slab([[0.118, 0.1], [0.118, 0.107], [0.126, 0.107], [0.172, 0.097], [0.172, 0.094]], 0.014))
  body('dark', tube(0.17, 0.4, 0.0102, 0.095))
  body('dark', tube(0.17, 0.57, 0.0088, 0.067))
  body('dark', slab([[0.384, 0.056], [0.384, 0.102], [0.408, 0.108], [0.418, 0.1], [0.43, 0.056]], 0.02, { bevel: 0.002 }))
  body('dark', slab([[0.486, 0.054], [0.486, 0.08], [0.498, 0.118], [0.508, 0.118], [0.516, 0.08], [0.522, 0.054]], 0.018, { bevel: 0.002 }))
  for (const side of [-1, 1]) body('dark', slab([[0.497, 0.112], [0.494, 0.132], [0.51, 0.132], [0.509, 0.112]], 0.0025, { x: side * 0.0075 }))
  body('sight', block(0.0026, 0.013, 0.0026, 0, 0.1225, 0.502, 0.0005))
  body('dark', tube(0.556, 0.59, 0.0118, 0.067))
  body('hole', tube(0.586, 0.5907, 0.0062, 0.067))
  body('chrome', tube(0.33, 0.535, 0.0028, 0.049, { sides: 10 }))
  // Maderas: guardamanos en dos mitades y culata.
  const lower = [[-0.0175, 0.033], [0.0175, 0.033], [0.0235, 0.045], [0.0245, 0.06], [0.021, 0.077], [-0.021, 0.077], [-0.0245, 0.06], [-0.0235, 0.045]]
  body('wood', bar(lower, 0.182, 0.34, { bevel: 0.004 }))
  body('wood', bar(arch(0.0185, 0.0104, 0.095), 0.186, 0.322, { bevel: 0.002 }))
  for (const ahead of [0.178, 0.338]) body('dark', bar([[-0.0215, 0.031], [0.0215, 0.031], [0.0265, 0.05], [0.022, 0.08], [-0.022, 0.08], [-0.0265, 0.05]], ahead, ahead + 0.009))
  for (const side of [-1, 1]) body('hole', block(0.0015, 0.005, 0.1, side * 0.0243, 0.058, 0.26, 0.0006))
  body('wood', slab([[-0.062, 0.067], [-0.062, 0.033], [-0.1, 0.022], [-0.288, -0.03], [-0.302, -0.026], [-0.304, 0.05], [-0.296, 0.061], [-0.12, 0.066]], 0.036, { bevel: 0.007 }))
  body('dark', slab([[-0.301, -0.03], [-0.308, -0.03], [-0.31, 0.055], [-0.301, 0.06]], 0.034))
  // Cerrojo con su palanca, a la derecha.
  slide('chrome', block(0.004, 0.0085, 0.05, 0.0166, 0.0728, 0.078, 0.001))
  slide('dark', pin(0.064, 0.0735, 0.0042, 0.03).translate(0.029, 0, 0))
  slide('dark', new THREE.SphereGeometry(0.0058, 12, 8).translate(0.0445, 0.0735, -0.064))
  // Cargador curvo.
  const curve = (grow) => [
    [0.126 + grow, 0.034], [0.126 + grow, -0.035, 0.166 + grow, -0.1], [0.13 - grow, -0.118 - grow], [0.082 - grow, -0.046, 0.074 - grow, 0.034],
  ]
  mag('dark', slab(curve(0), 0.024, { bevel: 0.002 }))
  mag('dark', slab([[0.114, 0.02], [0.115, -0.035, 0.15, -0.095], [0.136, -0.102], [0.101, -0.04, 0.1, 0.02]], 0.0268, { bevel: 0.0008 }))
  mag('dark', slab([[0.094, 0.02], [0.095, -0.04, 0.128, -0.1], [0.12, -0.1], [0.086, -0.04, 0.086, 0.02]], 0.0268, { bevel: 0.0008 }))
  mag('dark', slab([[0.171, -0.098], [0.168, -0.107], [0.129, -0.126], [0.126, -0.117]], 0.0275, { bevel: 0.002 }))
  return { muzzle: [0.604, 0.067], port: [0.07, 0.078], support: [0.262, 0.032], scale: 1 }
}

const BUILDERS = { desert, spas, ak47 }

/**
 * Modelo de un arma. slide es la pieza que se mueve (corredera, guardamanos o cerrojo) y mag,
 * el cargador o el cartucho. muzzle, port y support, { x, y, z }, son la boca, por dónde
 * salen los casquillos y dónde la sujeta la mano izquierda, si es de dos manos.
 */
export function createGunModel(id, reflections) {
  const group = new THREE.Group()
  const [body, slide, mag] = Array.from({ length: 3 }, () => {
    const part = new THREE.Group()
    group.add(part)
    return part
  })
  const { add, finish } = createAssembler(createMaterials(reflections))
  const on = (target) => (name, geometry) => add(target, name, geometry)
  const { muzzle, port, support, scale } = BUILDERS[id]({ body: on(body), slide: on(slide), mag: on(mag) })
  finish()
  group.scale.setScalar(scale)
  const at = (point) => point && new THREE.Vector3(0, point[1], -point[0])
  return { group, slide, mag, muzzle: at(muzzle), port: at(port), support: at(support) ?? null }
}

/** Coloca un arma en el puño derecho: el cañón hacia los dedos y lo de arriba hacia el pulgar. */
export function holdGun(group) {
  group.position.set(0, -0.031, -0.07)
  group.rotation.z = Math.PI / 2
}

const FLARE = [0xfff3c4, 0xff8a1f, 0x000000] // de dentro afuera; al sumarse, el negro no se ve

/** Fogonazo de la boca del arma: una estrella de frente y dos lenguas cruzadas hacia delante. */
export function createFlash() {
  const positions = []
  const colors = []
  const shades = FLARE.map((tone) => new THREE.Color(tone).toArray())
  const triangle = (...corners) => corners.forEach(([x, y, z, shade]) => {
    positions.push(x, y, z)
    colors.push(...shades[shade])
  })
  const points = 14
  for (let i = 0; i < points; i++) {
    const at = (n, radius, shade) => {
      const angle = (n / points) * Math.PI * 2
      return [Math.cos(angle) * radius, Math.sin(angle) * radius, 0, shade]
    }
    const long = i % 2 ? 0.05 : 0.105
    triangle([0, 0, 0, 0], at(i - 0.5, 0.028, 1), at(i + 0.5, 0.028, 1))
    triangle(at(i - 0.5, 0.028, 1), at(i, long, 2), at(i + 0.5, 0.028, 1))
  }
  for (const [x, y] of [[1, 0], [0, 1], [0.7, 0.7], [-0.7, 0.7]]) {
    for (const side of [-1, 1]) {
      const wide = [x * 0.03 * side, y * 0.03 * side, -0.07, 2]
      triangle([0, 0, 0.01, 0], wide, [0, 0, -0.1, 1])
      triangle([0, 0, -0.1, 1], wide, [0, 0, -0.23, 2])
    }
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
  const flash = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({
    vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false, toneMapped: false,
  }))
  flash.visible = false
  return flash
}

const props = new WeakMap()
/** La misma arma en una pieza, para verla en manos de otra persona. Todas comparten su forma. */
export function createGunProp(id, reflections) {
  if (!props.has(reflections)) props.set(reflections, new Map())
  const made = props.get(reflections)
  if (!made.has(id)) {
    const model = createGunModel(id, reflections)
    if (id === 'spas') model.group.remove(model.mag) // el cartucho solo sale al recargar
    made.set(id, { shape: bake(model.group), muzzle: model.muzzle.clone().multiply(model.group.scale) })
  }
  const { shape, muzzle } = made.get(id)
  return { group: shape.clone(), muzzle }
}
