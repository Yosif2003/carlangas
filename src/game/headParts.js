import * as THREE from 'three'
import { tint } from './assembler.js'
import { EYE, FACE, SKULL } from './faceMap.js'
import { box, column, ellipsoid, panel, sheet, strands, sweep } from './geometry.js'

// Piezas de la cabeza. El origen está en su centro y la cara mira a -z.

const near = (value, center, width) => Math.exp(-(((value - center) / width) ** 2))
const ramp = (value, from, to) => {
  const t = Math.min(Math.max((value - from) / (to - from), 0), 1)
  return t * t * (3 - 2 * t)
}

// Esculpe una cara: lleva cada punto de una esfera de radio 1 a su sitio en la cabeza.
function sculpt(nx, ny, nz, { jaw, brow, nose, socket = 1 }) {
  let [x, y, z] = [nx * SKULL.x, ny * SKULL.y, nz * SKULL.z]
  const front = ramp(-nz, 0.15, 0.85)
  const low = Math.max(-ny, 0)
  x *= 1 - jaw * low ** 1.4
  z += low * low * (nz > 0 ? -0.03 : -0.012)
  const side = Math.abs(x)
  let out = 0
  out -= near(side, EYE.x, 0.016) * near(y, EYE.y, 0.011) * 0.011 * socket
  out += near(y, EYE.y + 0.02, 0.008) * ramp(0.06 - side, 0, 0.03) * 0.004 * brow
  out += near(x, 0, 0.0085 + (EYE.y - y) * 0.08) * ramp(y, -0.03, -0.018) * ramp(-y, -0.03, 0.014) * 0.019 * nose
  out += near(side, 0.009, 0.006) * near(y, -0.02, 0.007) * 0.005
  out += near(side, 0.045, 0.014) * near(y, -0.006, 0.014) * 0.0035
  out += near(x, 0, 0.02) * near(y, -0.05, 0.009) * 0.0035
  out += near(x, 0, 0.018) * near(y, -0.088, 0.014) * 0.006
  return [x, y, z - out * front]
}

function headGeometry(face) {
  const geometry = new THREE.SphereGeometry(1, 60, 46)
  const { position, uv } = geometry.attributes
  for (let i = 0; i < position.count; i++) {
    position.setXYZ(i, ...sculpt(position.getX(i), position.getY(i), position.getZ(i), face))
    uv.setXY(i, uv.getX(i) * 3, uv.getY(i) * 2)
  }
  geometry.computeVertexNormals()
  return geometry.toNonIndexed()
}

// La misma cabeza, con la foto de la cara proyectada de frente. La nuca toma el borde,
// que es piel lisa.
function photoHead(face) {
  const geometry = headGeometry(face)
  const { position, uv } = geometry.attributes
  for (let i = 0; i < position.count; i++) {
    const [x, y, z] = [position.getX(i), position.getY(i), position.getZ(i)]
    const u = z > 0 ? Math.sign(-x) * 0.5 : -x / FACE.width
    uv.setXY(i, 0.5 + u, (y - FACE.bottom) / (FACE.top - FACE.bottom))
  }
  return geometry
}

// Capa pegada a la cabeza: pelo, barba, pasamontañas… depth(x, y, z) dice cuántos metros
// se adentra cada punto en ella; en el borde se hunde bajo la piel y el corte sale limpio.
function shell(head, thickness, depth) {
  const { position, normal, uv } = head.attributes
  const [positions, normals, uvs] = [[], [], []]
  const { count } = position
  const offsets = Array.from({ length: count }, (_, i) =>
    Math.min(Math.max(depth(position.getX(i), position.getY(i), position.getZ(i)) * 0.8, -0.004), thickness))
  for (let i = 0; i < count; i += 3) {
    if (Math.max(offsets[i], offsets[i + 1], offsets[i + 2]) <= 0) continue
    for (let k = i; k < i + 3; k++) {
      positions.push(
        position.getX(k) + normal.getX(k) * offsets[k],
        position.getY(k) + normal.getY(k) * offsets[k],
        position.getZ(k) + normal.getZ(k) * offsets[k],
      )
      normals.push(normal.getX(k), normal.getY(k), normal.getZ(k))
      uvs.push(uv.getX(k), uv.getY(k))
    }
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3))
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
  return geometry
}

// Raya de pintura sobre la mejilla.
const warPaint = (face, side) => sheet(14, 5, (u, v) => {
  const angle = side * 0.56 + (0.5 - u) * 0.6
  const ny = -0.135 + v * 0.13 - Math.abs(angle) * 0.03
  const flat = Math.sqrt(1 - ny * ny) * 1.013
  return sculpt(Math.sin(angle) * flat, ny, -Math.cos(angle) * flat, face)
})

// Gafas de una pieza que rodean la cara, con hueco para la nariz.
function addGlasses(add) {
  const at = (u, v) => {
    const angle = (0.5 - u) * 1.9
    const bottom = -0.008 + near(angle, 0, 0.14) * 0.02 + Math.abs(angle) ** 3 * 0.012
    return [Math.sin(angle) * 0.084, bottom + v * (0.036 - bottom), 0.002 - Math.cos(angle) * 0.108]
  }
  add('lens', sheet(36, 4, at))
  add('rubber', sweep(Array.from({ length: 9 }, (_, i) => at(i / 8, 1)), 0.0028, { steps: 28 }))
  for (const u of [0, 1]) {
    const side = u ? -1 : 1
    add('rubber', sweep([at(u, 0.85), [side * 0.079, 0.028, -0.03], [side * 0.08, 0.018, 0.016]], 0.003, { steps: 8 }))
  }
}

// Nacimiento del pelo: alto en la frente y bajo en la nuca.
const hairline = (z) => 0.064 - ramp(z, -0.075, -0.005) * 0.062 - ramp(z, 0.0, 0.07) * 0.055

const dome = (x, y, z, open = 0.5) =>
  new THREE.SphereGeometry(1, 36, 16, 0, Math.PI * 2, 0, Math.PI * open).scale(x, y, z)

const ring = (x, z, thickness) =>
  new THREE.TorusGeometry(1, thickness, 8, 36).rotateX(Math.PI / 2).scale(x, (x + z) / 2, z)

// Cinta que rodea la frente.
const headband = (add, name, height = 0.011) => add(name, column([
  { y: height, rx: 0.0895, rz: 0.108 }, { y: height * 0.8, rx: 0.0925, rz: 0.1115 }, { y: -height * 0.8, rx: 0.0935, rz: 0.1125 }, { y: -height, rx: 0.0905, rz: 0.1095 },
], { radial: 48, steps: 2, tile: 0.12 }), [0, 0.056, 0.004], [0.1, 0, 0])

// Sombrero de ala ancha vuelta hacia arriba. trim: color de los bordados.
function addSombrero(add, color, trim) {
  const turn = [0.06, 0, 0]
  const at = [0, 0.036, 0.004]
  const profile = [[0, 0.168], [0.032, 0.165], [0.056, 0.146], [0.07, 0.1], [0.087, 0.035], [0.1, 0.022], [0.16, 0.014], [0.215, 0.024], [0.25, 0.056], [0.256, 0.066], [0.248, 0.068], [0.212, 0.036], [0.16, 0.024], [0.1, 0.012], [0.084, 0]]
  const stretch = (geometry) => geometry.scale(1, 1, 1.12)
  add('paint', tint(stretch(new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)).reverse(), 64)), color), at, turn)
  for (const [r, y, thick] of [[0.254, 0.067, 0.006], [0.188, 0.026, 0.003], [0.095, 0.03, 0.008]]) {
    add('paint', tint(stretch(new THREE.TorusGeometry(r, thick, 8, 64).rotateX(Math.PI / 2).translate(0, y, 0)), trim), at, turn)
  }
  for (let i = 0; i < 20; i++) {
    const angle = (i / 20) * Math.PI * 2
    add('paint', tint(stretch(ellipsoid(0.011, 0.004, 0.011, 10, 6).translate(Math.sin(angle) * 0.222, 0.042, Math.cos(angle) * 0.222)), trim), at, turn)
  }
}

const HATS = {
  sombrero: (add, { camo }) => addSombrero(add, camo[0], camo[1]),
  straw: (add) => addSombrero(add, 0xe3c27c, 0xf4512c),
  // Casco redondo con cuernos.
  horns(add) {
    const at = [0, 0.034, 0.004]
    const turn = [0.12, 0, 0]
    add('hard', dome(0.096, 0.098, 0.116, 0.52), at, turn)
    add('paint', tint(ring(0.097, 0.117, 0.06), 0xd9a93a), at, turn)
    add('paint', tint(sweep([[0, 0.02, -0.112], [0, 0.07, -0.098], [0, 0.104, -0.03], [0, 0.1, 0.05], [0, 0.03, 0.114]], 0.008, { wide: 1.6, steps: 24 }), 0xd9a93a), at, turn)
    add('hard', box(0.022, 0.07, 0.009), [0, 0.022, -0.118], [0.04, 0, 0])
    for (const side of [-1, 1]) {
      add('paint', tint(sweep([[side * 0.085, 0.07, 0], [side * 0.135, 0.082, -0.004], [side * 0.17, 0.13, -0.012], [side * 0.166, 0.19, -0.022]], (t) => 0.025 * (1 - t * 0.86), { wide: 1, steps: 20, radial: 14 }), 0xf3e6c8))
      add('paint', tint(new THREE.TorusGeometry(0.026, 0.006, 8, 22).rotateY(Math.PI / 2), 0xd9a93a), [side * 0.094, 0.072, 0], [0, 0, side * 0.25])
      for (let i = 0; i < 5; i++) add('paint', tint(ellipsoid(0.006, 0.006, 0.005, 10, 8), 0xf3e6c8), [side * (0.02 + i * 0.019), 0.03 + i * 0.001, -0.115 + i * i * 0.0052])
    }
  },
  // Cinta anudada detrás, con las puntas colgando.
  headband(add) {
    headband(add, 'team', 0.013)
    add('team', ellipsoid(0.016, 0.014, 0.012, 14, 10), [0, 0.045, 0.118])
    for (const side of [-1, 1]) {
      add('team', sweep([[0, 0.045, 0.12], [side * 0.02, 0.02, 0.145], [side * 0.028, -0.05, 0.15], [side * 0.045, -0.12, 0.165]], (t) => 0.005 + t * 0.002, { wide: 3, steps: 16, radial: 8 }))
    }
  },
  // Penacho: dos abanicos de plumas sobre una diadema.
  plumes(add, { camo }) {
    for (const [count, length, back] of [[17, 0.3, 0.05], [13, 0.2, 0.03]]) {
      for (let i = 0; i < count; i++) {
        const angle = ((i / (count - 1)) * 2 - 1) * 1.45
        const long = length * (1 - Math.abs(angle) * 0.13)
        const [sx, sy] = [Math.sin(angle), Math.cos(angle)]
        const color = length > 0.25 ? [0x1fa38f, 0x2f8f4f][i % 2] : [camo[1], 0xd3343f][i % 2]
        const feather = (from, to, size) => sweep(
          [from, (from + to) / 2, to].map((r, n) => [sx * r, 0.05 + sy * r, back - 0.01 + n * 0.012]), (t) => size * Math.sin(Math.PI * (0.12 + t * 0.84)) ** 0.7, { wide: 0.32, steps: 12, radial: 8 },
        )
        add('paint', tint(feather(0.07, long, 0.02), color))
        add('paint', tint(feather(long * 0.8, long * 1.03, 0.013), length > 0.25 ? 0xe7b43a : 0xfff1d0))
      }
    }
    headband(add, 'hard', 0.016)
    add('paint', tint(ellipsoid(0.024, 0.024, 0.008, 24, 14), 0x1fa38f), [0, 0.066, -0.113], [0.1, 0, 0])
    add('paint', tint(new THREE.TorusGeometry(0.024, 0.004, 8, 28), 0xe7b43a), [0, 0.066, -0.116], [0.1, 0, 0])
  },
  // Orejas de gato sobre la diadema de los cascos.
  ears(add, { camo }) {
    for (const side of [-1, 1]) {
      add('hard', new THREE.ConeGeometry(0.03, 0.055, 4, 1).rotateY(Math.PI / 4).scale(1, 1, 0.45), [side * 0.052, 0.138, 0.01], [0, 0, side * -0.3])
      add('paint', tint(new THREE.ConeGeometry(0.019, 0.036, 4, 1).rotateY(Math.PI / 4).scale(1, 1, 0.45), camo[1]), [side * 0.052, 0.134, 0.001], [0, 0, side * -0.3])
    }
  },
  helmet(add, { camoHelmet }) {
    const turn = [0.3, 0, 0]
    const at = [0, 0.03, 0.006]
    const cover = camoHelmet ? 'uniform' : 'hard'
    add(cover, dome(0.105, 0.108, 0.125, 0.56), at, turn)
    add('rubber', ring(0.103, 0.123, 0.045).translate(0, -0.02, 0), at, turn)
    add('hard', box(0.036, 0.044, 0.014), [0, 0.092, -0.113], [0.55, 0, 0])
    add('rubber', box(0.02, 0.026, 0.01), [0, 0.094, -0.121], [0.55, 0, 0])
    add('gear', box(0.1, 0.012, 0.05), [0, 0.136, 0.0], [0.1, 0, 0])
    add('gear', box(0.07, 0.05, 0.016), [0, 0.06, 0.128], [-0.25, 0, 0])
    for (const side of [-1, 1]) {
      add('hard', box(0.014, 0.022, 0.1), [side * 0.106, 0.036, 0.0], [0.25, 0, 0])
      for (let i = 0; i < 4; i++) add('rubber', box(0.017, 0.006, 0.008), [side * 0.106, 0.043 - i * 0.0055, -0.033 + i * 0.022], [0.25, 0, 0])
      add('team', box(0.006, 0.03, 0.045, { round: 0.002 }), [side * 0.1, 0.078, 0.012], [0, 0, side * 0.5])
      add('gear', sweep([[side * 0.088, 0.01, -0.02], [side * 0.072, -0.05, -0.03], [side * 0.04, -0.1, -0.052], [0, -0.116, -0.066]], 0.0035, { wide: 1.6 }))
    }
  },
  cap(add) {
    const turn = [0.1, 0, 0]
    add('uniform', dome(0.086, 0.088, 0.105), [0, 0.034, 0.002], turn)
    add('gear', ring(0.0865, 0.1055, 0.03), [0, 0.036, 0.002], turn)
    const brim = new THREE.BoxGeometry(0.155, 0.006, 0.085, 20, 1, 10)
    const { position } = brim.attributes
    for (let i = 0; i < position.count; i++) {
      const forward = 0.5 - position.getZ(i) / 0.085
      const x = position.getX(i) * (1 - 0.32 * forward ** 3)
      position.setXYZ(i, x, position.getY(i) - 3.4 * x * x, position.getZ(i) + 5 * x * x * (1 - forward * 0.4))
    }
    brim.computeVertexNormals()
    add('uniform', brim, [0, 0.044, -0.135], [-0.12, 0, 0])
    add('team', box(0.05, 0.03, 0.006, { round: 0.002 }), [0, 0.076, -0.094], [0.42, 0, 0])
    add('gear', ellipsoid(0.008, 0.005, 0.008, 10, 8), [0, 0.123, 0.0])
  },
  boonie(add) {
    add('uniform', dome(0.088, 0.082, 0.106), [0, 0.04, 0.002], [0.06, 0, 0])
    const profile = [[0.084, 0.006], [0.1, 0.004], [0.13, -0.006], [0.158, -0.02], [0.16, -0.024], [0.13, -0.011], [0.1, -0.001], [0.084, 0]]
    const brim = new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)).reverse(), 56)
    const { position } = brim.attributes
    for (let i = 0; i < position.count; i++) {
      const [x, z] = [position.getX(i), position.getZ(i)]
      const reach = ramp(Math.hypot(x, z), 0.09, 0.16)
      position.setY(i, position.getY(i) + reach * 0.01 * Math.sin(Math.atan2(z, x) * 5 + 1))
    }
    brim.scale(1, 1, 1.16).computeVertexNormals()
    add('uniform', brim, [0, 0.042, 0.002], [0.06, 0, 0])
    add('gear', column([{ y: 0.012, rx: 0.0895, rz: 0.108 }, { y: -0.012, rx: 0.0915, rz: 0.11 }], { steps: 2, tile: 0.1 }), [0, 0.056, 0.002], [0.06, 0, 0])
    add('team', box(0.03, 0.026, 0.006, { round: 0.002 }), [0, 0.06, -0.107], [0.1, 0, 0])
  },
  beanie(add) {
    const turn = [0.24, 0, 0]
    add('knit', dome(0.087, 0.1, 0.106), [0, 0.03, 0.004], turn)
    add('knit', column([
      { y: 0.03, rx: 0.088, rz: 0.106 }, { y: 0.026, rx: 0.093, rz: 0.112 }, { y: -0.012, rx: 0.094, rz: 0.113 }, { y: -0.017, rx: 0.088, rz: 0.106 },
    ], { radial: 44, tile: 0.3 }), [0, 0.03, 0.004], turn)
    add('team', box(0.032, 0.026, 0.006, { round: 0.002 }), [0, 0.062, -0.111], [0.24, 0, 0])
  },
}

// Mechón que nace grueso y acaba en punta.
const lock = (points, size) => strands(
  sweep(points, (t) => size * Math.min(0.45 + t * 3, 1) * (1 - t ** 2.5 * 0.85), { wide: 1.3, steps: 14, radial: 7 }),
)

// Con esto en la cabeza se sigue viendo el pelo.
const OPEN = [null, 'ears', 'headband', 'plumes']

const HAIR = {
  short() {},
  // Tupé: mechones que salen de la frente hacia arriba y atrás.
  quiff(add) {
    for (let row = 0; row < 4; row++) {
      const count = 9 - row
      for (let i = 0; i < count; i++) {
        const s = (i / (count - 1)) * 2 - 1
        const jitter = Math.sin(i * 12.9 + row * 78.2)
        const [x, z] = [s * (0.066 - row * 0.004), -0.078 + row * 0.036 + Math.abs(s) ** 2 * 0.03]
        const y = 0.1 - Math.abs(s) ** 2.4 * 0.045 - (row === 0 ? 0.026 : 0) + (row === 1 ? 0.004 : 0)
        const rise = 0.03 - row * 0.006 + jitter * 0.005
        add('hair', lock([
          [x * 0.94, y - 0.012, z], [x + jitter * 0.004, y + rise * 0.75, z - 0.008 + row * 0.006],
          [x + jitter * 0.008 + 0.004, y + rise, z + 0.026], [x * 0.98 + jitter * 0.012, y + rise * 0.6, z + 0.062],
        ], 0.0145 - row * 0.0012))
      }
    }
  },
  // Raya en medio, con los mechones cayendo a cada lado de la frente.
  curtains(add) {
    for (const side of [-1, 1]) {
      for (let i = 0; i < 8; i++) {
        const t = i / 7
        const z = -0.088 + t * 0.12
        const jitter = Math.sin(i * 9.7 + side * 3) * 0.004
        const drop = 0.018 - t * 0.012 + jitter * 2
        add('hair', lock([
          [side * 0.004, 0.094 + t * 0.018, z + 0.012], [side * 0.03, 0.108 + t * 0.014 + jitter, z - 0.002],
          [side * 0.064, 0.083 + t * 0.014, z + 0.004 + jitter], [side * 0.083, 0.048 + t * 0.006, z + 0.022], [side * 0.087, drop, z + 0.032 + jitter],
        ], 0.013 - t * 0.001))
      }
    }
  },
  // Melena rizada con raya en medio, por detrás de los hombros.
  curls(add, hat) {
    for (const side of [-1, 1]) {
      for (let i = 0; i < 17; i++) {
        const t = i / 16
        // Deja la cara libre: los primeros caen por delante de la oreja.
        const turn = 1.12 + t * 1.95
        const [sx, sz] = [Math.sin(turn) * side, -Math.cos(turn)]
        const length = 0.2 + Math.sin(i * 5.3) * 0.025 - (t < 0.15 ? 0.02 : 0)
        const points = hat ? [] : [[side * 0.004, 0.108 - Math.abs(t - 0.6) * 0.016, -0.075 + t * 0.14], [sx * 0.05, 0.1, sz * 0.055 - 0.012]]
        for (let n = 0; n <= 9; n++) {
          const fall = n / 9
          const wave = fall * 17 + i * 1.9
          const swing = 0.0085 * Math.min(fall * 3, 1)
          points.push([
            sx * ((hat ? 0.08 : 0.088) + fall * 0.02) + Math.cos(wave) * swing, 0.05 - fall * length,
            sz * (0.098 + fall * 0.008) + 0.012 + Math.sin(wave) * swing + fall * 0.014,
          ])
        }
        add('hair', strands(sweep(points, (k) => 0.0098 * Math.min(0.5 + k * 3, 1) * (1 - k ** 4 * 0.7), { wide: 1.15, steps: 34, radial: 6 })))
      }
    }
  },
  ponytail(add) {
    add('hair', ellipsoid(0.026, 0.026, 0.022), [0, 0.06, 0.1])
    add('team', new THREE.TorusGeometry(0.018, 0.006, 8, 20), [0, 0.066, 0.118], [-0.35, 0, 0])
    add('hair', sweep(
      [[0, 0.064, 0.115], [0, 0.066, 0.15], [0, 0.01, 0.172], [0, -0.08, 0.158], [0.006, -0.16, 0.146]],
      (t) => 0.004 + 0.027 * Math.sin(Math.PI * (0.16 + t * 0.84)) ** 0.8, { wide: 1.25, steps: 30, radial: 16 },
    ))
  },
  braid(add) {
    for (let i = 0; i < 11; i++) {
      const t = i / 10
      const size = 0.025 * (1 - t * 0.45)
      const sway = (i % 2 ? 1 : -1) * 0.006
      add('hair', ellipsoid(size, 0.021, size * 0.9, 14, 10), [0.03 * t + sway, -0.05 - t * 0.19, 0.088 + Math.sin(t * 2.6) * 0.034], [0, 0, sway * 70])
    }
    add('team', new THREE.TorusGeometry(0.01, 0.005, 8, 16).rotateX(Math.PI / 2), [0.03, -0.25, 0.104])
  },
  bun(add) {
    add('hair', ellipsoid(0.042, 0.038, 0.034, 24, 18), [0, -0.01, 0.114])
    add('team', new THREE.TorusGeometry(0.03, 0.005, 8, 24), [0, -0.01, 0.098])
  },
}

function addGoggles(add, at, turn, band) {
  add('rubber', panel(0.156, 0.068, 0.036, { bend: 5 }), at, turn)
  add('lens', panel(0.136, 0.05, 0.02, { bend: 5 }).translate(0, 0, -0.012), at, turn)
  add('gear', column([
    { y: 0.014, rx: band.x, rz: band.z }, { y: -0.014, rx: band.x, rz: band.z },
  ], { radial: 44, steps: 2, tile: 0.1 }), band.at, turn)
}

function addHeadset(add, band) {
  for (const side of [-1, 1]) {
    add('hard', new THREE.CylinderGeometry(0.03, 0.034, 0.026, 26).rotateZ(-side * Math.PI / 2), [side * 0.094, -0.002, 0.012])
    add('rubber', new THREE.TorusGeometry(0.029, 0.008, 10, 26).rotateY(Math.PI / 2), [side * 0.08, -0.002, 0.012])
    add('gear', box(0.006, 0.026, 0.02), [side * 0.108, -0.002, 0.012])
  }
  add('rubber', sweep([[-0.096, -0.022, -0.004], [-0.088, -0.05, -0.05], [-0.052, -0.058, -0.094], [-0.022, -0.054, -0.11]], 0.0028))
  add('rubber', ellipsoid(0.01, 0.007, 0.007, 12, 8), [-0.02, -0.054, -0.11])
  if (band) add('hard', sweep([[-0.095, 0.01, 0.012], [-0.088, 0.075, 0.012], [0, 0.131, 0.012], [0.088, 0.075, 0.012], [0.095, 0.01, 0.012]], 0.005, { wide: 1 }))
}

// Ojos, párpados, cejas y labios.
function addFeatures(add, body) {
  const female = body.build === 'female'
  for (const side of [-1, 1]) {
    const eye = [side * EYE.x, EYE.y, -0.0655]
    add('paint', tint(ellipsoid(0.0132, 0.0125, 0.0125, 20, 14), 0xf2ede4), eye)
    add('paint', tint(ellipsoid(0.0062, 0.0062, 0.003, 16, 10), female ? 0x3f6b4a : 0x4a3220), [eye[0], eye[1], -0.0768])
    add('paint', tint(ellipsoid(0.0031, 0.0031, 0.002, 12, 8), 0x0d0a09), [eye[0], eye[1], -0.0789])
    add('skin', new THREE.SphereGeometry(0.0145, 20, 8, 0, Math.PI * 2, 0, Math.PI * 0.43), eye, [-0.44, 0, 0])
    add('skin', new THREE.SphereGeometry(0.0142, 20, 8, 0, Math.PI * 2, 0, Math.PI * 0.3), eye, [Math.PI + 0.3, 0, 0])
    if (female) add('paint', tint(new THREE.TorusGeometry(0.0138, 0.0011, 6, 20, Math.PI), 0x150e0c), [eye[0], eye[1] + 0.0035, -0.0715], [-0.5, 0, 0])
    const arch = female ? 0.0026 : 0.0038
    add('paint', tint(sweep([
      [side * 0.013, 0.036, -0.0925], [side * 0.03, 0.0405, -0.0905], [side * 0.05, 0.035, -0.0775],
    ], (t) => arch * (1 - t * 0.55), { steps: 12, radial: 8 }), body.hair))
  }
  const lips = female ? 0xa4524a : new THREE.Color(body.skin).multiplyScalar(0.66)
  if (body.face !== 'balaclava') {
    add('paint', tint(ellipsoid(female ? 0.0185 : 0.02, 0.0036, 0.005, 20, 10), lips), [0, -0.0455, -0.0925])
    add('paint', tint(ellipsoid(female ? 0.0165 : 0.018, female ? 0.0048 : 0.004, 0.0052, 20, 10), lips), [0, -0.0525, -0.0925])
  }
}

// Máscara de luchador: deja libres los ojos y la boca, con un ribete alrededor.
function addMask(add, head, [main, , trim]) {
  const hole = (x, y, z) => (z > 0 ? 0.03 : Math.min(
    Math.hypot((Math.abs(x) - EYE.x) / 1.3, (y - EYE.y) / 0.9) - 0.0145, Math.hypot(x / 1.7, y + 0.049) - 0.0135,
  ))
  add('paint', tint(shell(head, 0.0045, hole), main))
  add('paint', tint(shell(head, 0.008, (x, y, z) => 0.0055 - Math.abs(hole(x, y, z) - 0.004)), trim))
  for (const side of [-1, 1]) {
    add('paint', tint(sweep([[side * 0.006, 0.05, -0.099], [side * 0.03, 0.078, -0.082], [side * 0.05, 0.1, -0.03], [side * 0.045, 0.105, 0.02]], (t) => 0.006 * (1 - t * 0.7), { wide: 1.8, steps: 16 }), trim))
  }
}

/** Cabeza completa: cara, pelo, gorro y equipo. */
export function addHead(add, body, shape) {
  // Con foto, los ojos, las cejas y la boca ya están en ella: basta un relieve suave.
  const face = body.photo ? { ...shape, socket: 0.25, brow: 0.5, nose: 0.85 } : shape
  const head = headGeometry(face)
  const long = ['ponytail', 'braid'].includes(body.hairStyle)
  const covered = body.face === 'balaclava' || body.face === 'mask'
  if (body.photo) add('face', photoHead(face))
  else {
    add('skin', head.clone())
    addFeatures(add, body)
  }
  for (const side of [-1, 1]) {
    add('skin', ellipsoid(0.008, 0.026, 0.016, 18, 14), [side * 0.0765, 0.002, 0.008], [0.1, side * 0.35, 0])
    add('skin', new THREE.TorusGeometry(0.016, 0.0042, 8, 20).scale(0.8, 1.35, 1).rotateY(side * (Math.PI / 2 - 0.35)), [side * 0.082, 0.004, 0.01])
  }

  if (!covered) {
    const tight = ['cap', 'boonie', 'beanie', 'sombrero', 'straw', 'horns'].includes(body.head)
    const volume = tight ? 0.004 : body.build === 'female' || body.photo ? 0.013 : 0.009
    add('hair', shell(head, volume, (x, y, z) => y - hairline(z)))
    // Bajo un casco o un gorro solo asoma el pelo largo.
    if (OPEN.includes(body.head) || !['quiff', 'curtains'].includes(body.hairStyle)) HAIR[body.hairStyle](add, !OPEN.includes(body.head))
    if (long) {
      for (const side of [-1, 1]) {
        add('hair', sweep([[side * 0.05, 0.072, -0.072], [side * 0.072, 0.035, -0.058], [side * 0.077, -0.02, -0.04], [side * 0.07, -0.05, -0.035]], (t) => 0.0065 * (1 - t * 0.8), { wide: 0.8, steps: 14, radial: 8 }))
      }
    }
  }
  if (body.beard) {
    add('hair', shell(head, 0.007, (x, y, z) => Math.min(
      -0.024 - ramp(Math.abs(x), 0.02, 0.05) * 0.006 - y, 0.012 - z, Math.max(Math.abs(x) - 0.022, Math.abs(y + 0.049) - 0.008),
    )))
  }
  if (body.face === 'mask') addMask(add, head, body.camo)
  if (body.face === 'balaclava') add('knit', shell(head, 0.006, (x, y, z) => Math.max(Math.abs(y - 0.018) - 0.023, z + 0.035)))
  if (body.face === 'paint') for (const side of [-1, 1]) add('paint', tint(warPaint(face, side), 0x1b1715))
  if (body.face === 'glasses') addGlasses(add)
  if (body.goggles) {
    if (covered) addGoggles(add, [0, 0.018, -0.102], [0, 0, 0], { x: 0.085, z: 0.1, at: [0, 0.018, 0] })
    else addGoggles(add, [0, 0.096, -0.118], [0.55, 0, 0], { x: 0.108, z: 0.126, at: [0, 0.06, 0.008] })
  }
  if (body.head) HATS[body.head](add, { camoHelmet: !covered, camo: body.camo })
  if (body.headset) addHeadset(add, OPEN.includes(body.head))
}
