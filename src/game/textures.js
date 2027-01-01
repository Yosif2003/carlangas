import * as THREE from 'three'

// Texturas generadas por código: ninguna se descarga. Cada una da el color (que
// se multiplica por el del material) y el relieve.
const SIZE = 256

const random = (() => {
  let seed = 20261
  return Float32Array.from({ length: 65536 }, () => {
    seed = (seed * 16807) % 2147483647
    return seed / 2147483647
  })
})()
const cell = (x, y, seed) => random[(x * 73 + y * 9277 + seed * 3571) & 65535]
const fade = (t) => t * t * (3 - 2 * t)

// Ruido suave que se repite sin costuras cada `px` por `py` celdas.
function noise(u, v, px, py, seed) {
  const x = u * px
  const y = v * py
  const x0 = Math.floor(x)
  const y0 = Math.floor(y)
  const fx = fade(x - x0)
  const fy = fade(y - y0)
  const x1 = (x0 + 1) % px
  const y1 = (y0 + 1) % py
  const top = cell(x0 % px, y0 % py, seed) * (1 - fx) + cell(x1, y0 % py, seed) * fx
  const bottom = cell(x0 % px, y1, seed) * (1 - fx) + cell(x1, y1, seed) * fx
  return top * (1 - fy) + bottom * fy
}

function layers(u, v, px, py, octaves, seed) {
  let sum = 0
  let weight = 0.5
  for (let i = 0; i < octaves; i++) {
    sum += noise(u, v, px << i, py << i, seed + i) * weight
    weight /= 2
  }
  return sum / (1 - weight * 2)
}

// Distancia al punto más cercano y al segundo: dibuja celdas como las del cuero.
function cells(u, v, count, seed) {
  const x = u * count
  const y = v * count
  let first = 9
  let second = 9
  for (let j = -1; j <= 1; j++) {
    for (let i = -1; i <= 1; i++) {
      const cx = Math.floor(x) + i
      const cy = Math.floor(y) + j
      const wx = (cx + count) % count
      const wy = (cy + count) % count
      const d = Math.hypot(cx + cell(wx, wy, seed) - x, cy + cell(wx, wy, seed + 5) - y)
      if (d < first) [first, second] = [d, first]
      else if (d < second) second = d
    }
  }
  return second - first
}

const wave = (t) => 0.5 + 0.5 * Math.sin(t * Math.PI * 2)
const line = (t, at, width) => Math.max(0, 1 - Math.abs(t - at) / width)
const gray = (shade, height) => [shade, shade, shade, height]

const wrap = (t) => t - Math.floor(t)

// (u, v) de 0 a 1 → [rojo, verde, azul, relieve]
// Hilos y arrugas de la tela del uniforme, sobre el color que toque.
function fabric(u, v, tone) {
  const thread = noise(u, v, 128, 16, 142) * 0.5 + noise(u, v, 16, 128, 143) * 0.5
  const ripstop = Math.max(line(wrap(u * 32), 0.5, 0.2), line(wrap(v * 32), 0.5, 0.2))
  const wrinkle = layers(u, v, 5, 9, 4, 144)
  const shade = 0.8 + thread * 0.14 + ripstop * 0.05 + wrinkle * 0.2
  return [...tone.map((value) => value * shade), thread * 0.2 + ripstop * 0.14 + wrinkle * 0.66]
}

const PAINT = {
  skin(u, v) {
    const spots = layers(u, v, 5, 5, 3, 1)
    const pores = noise(u, v, 90, 90, 9)
    const shade = 0.86 + spots * 0.14 - pores * 0.05
    return [shade + 0.04, shade - spots * 0.05, shade - spots * 0.07, 0.5 + pores * 0.3 + spots * 0.2]
  },
  // Falange: piel con los pliegues de las articulaciones en los extremos.
  finger(u, v) {
    const [r, g, b, h] = PAINT.skin(u, v)
    const wobble = (noise(u, v, 8, 2, 30) - 0.5) * 0.03
    const folds = [0.2, 0.27, 0.34, 0.7, 0.77].reduce((sum, at) => sum + line(v + wobble, at, 0.02), 0)
    const dark = Math.min(folds, 1) * 0.16
    return [r - dark * 0.7, g - dark, b - dark, h - folds * 0.5]
  },
  leather(u, v) {
    const grain = Math.min(cells(u, v, 26, 3) * 2.2, 1)
    const wear = layers(u, v, 4, 4, 3, 12)
    return gray(0.66 + grain * 0.2 + wear * 0.2, grain * 0.8 + wear * 0.2)
  },
  // Punto de sudadera, con canales verticales.
  cloth(u, v) {
    const column = Math.abs(((u * 40) % 1) - 0.5) * 2
    const stitch = wave(v * 56 + column * 0.45)
    const wear = layers(u, v, 4, 4, 3, 21)
    return gray(0.72 + stitch * (1 - column * 0.5) * 0.16 + wear * 0.16, stitch * 0.5 + (1 - column) * 0.5)
  },
  rib(u, v) {
    const rib = wave(u * 30)
    return gray(0.66 + rib * 0.26 + noise(u, v, 60, 60, 4) * 0.08, rib)
  },
  // Venda enrollada: vueltas en diagonal y trama fina.
  bandage(u, v) {
    const turn = (v * 6 + u) % 1
    const weave = wave(u * 70) * wave(v * 70)
    const edge = Math.max(line(turn, 0.02, 0.06), line(turn, 0.98, 0.04))
    return gray(0.9 - edge * 0.34 - weave * 0.08 + layers(u, v, 5, 5, 2, 8) * 0.08, turn * 0.6 + weave * 0.15)
  },
  // Veta a lo largo de u.
  wood(u, v) {
    const bend = layers(u, v, 2, 5, 3, 40)
    const ring = wave(v * 7 + bend * 2.6)
    const fiber = noise(u, v, 8, 120, 44)
    const shade = 0.56 + ring * 0.26 + fiber * 0.18
    return [shade + 0.03, shade, shade - 0.05, ring * 0.35 + fiber * 0.65]
  },
  bark(u, v) {
    const crack = Math.abs(layers(u, v, 9, 2, 4, 50) - 0.5) * 4
    return gray(0.5 + Math.min(crack, 1) * 0.45, Math.min(crack, 1))
  },
  // Acero cepillado a lo largo de u.
  steel(u, v) {
    const streak = noise(u, v, 3, 128, 60) * 0.6 + noise(u, v, 9, 64, 61) * 0.4
    return gray(0.8 + streak * 0.2, streak)
  },
  // Estratos horizontales con grietas.
  rock(u, v) {
    const bend = layers(u, v, 3, 3, 3, 70)
    const strata = noise(0.5, (v + bend * 0.12) % 1, 1, 14, 71)
    const grain = layers(u, v, 14, 14, 4, 72)
    const crack = 1 - Math.min(Math.abs(layers(u, v, 4, 5, 4, 73) - 0.5) * 16, 1)
    const shade = 0.58 + strata * 0.2 + grain * 0.3 - crack * 0.24
    return [shade + strata * 0.05, shade, shade - strata * 0.05, strata * 0.35 + grain * 0.65 - crack * 0.7]
  },
  grass(u, v) {
    const patch = layers(u, v, 4, 4, 4, 80)
    const blades = noise(u, v, 110, 46, 81) * 0.5 + noise(u, v, 46, 110, 82) * 0.5
    const shade = 0.56 + patch * 0.3 + blades * 0.3
    return [shade + patch * 0.1, shade + 0.03, shade - patch * 0.16, blades]
  },
  snow(u, v) {
    const drift = layers(u, v, 3, 5, 4, 90)
    const grain = noise(u, v, 120, 120, 91)
    const shade = 0.86 + drift * 0.12 + grain * 0.05
    return [shade - 0.03, shade, shade + 0.03, drift * 0.8 + grain * 0.2]
  },
  // Losas del borde de cada plataforma.
  paver(u, v) {
    const along = u * 3
    const gap = Math.min(Math.min(along % 1, 1 - (along % 1)) * 9, 1)
    const grain = layers(u, v, 10, 10, 3, 100)
    const tone = cell(Math.floor(along), 0, 101) * 0.12
    return gray(0.5 + gap * 0.24 + grain * 0.2 + tone, gap * 0.7 + grain * 0.3)
  },
  // Camuflaje de cuatro colores sobre tela antidesgarro.
  camo(u, v, colors) {
    const bend = (layers(u, v, 7, 7, 3, 120) - 0.5) * 0.16
    const spot = (seed, count) => layers(wrap(u + bend), wrap(v - bend), count, count, 3, seed)
    let tone = colors[0]
    if (spot(124, 4) > 0.52) tone = colors[1]
    if (spot(131, 5) > 0.57) tone = colors[2]
    if (spot(138, 6) > 0.61) tone = colors[3]
    return fabric(u, v, tone)
  },
  plain: (u, v, [color]) => fabric(u, v, color),
  // Rayas verticales anchas, de camiseta.
  stripes: (u, v, colors) => fabric(u, v, colors[Math.floor(u * 8) % 2]),
  // Rayas de tigre o de cebra.
  tiger(u, v, colors) {
    const bend = (layers(u, v, 5, 5, 3, 190) - 0.5) * 2.4
    const stripe = Math.sin((v * 7 + bend) * Math.PI * 2) + (layers(u, v, 9, 4, 2, 191) - 0.5) * 1.3
    return fabric(u, v, colors[stripe > 0.42 ? 1 : 0])
  },
  // Cuadrícula de luces.
  grid(u, v, colors) {
    const [x, y] = [wrap(u * 6), wrap(v * 6)]
    const lit = Math.max(line(x, 0.5, 0.07), line(y, 0.5, 0.07))
    const glow = Math.max(line(x, 0.5, 0.3), line(y, 0.5, 0.3)) * 0.3
    const color = colors[(Math.floor(u * 6) + Math.floor(v * 6)) % 3 === 0 ? 2 : 1]
    return fabric(u, v, colors[0].map((value, i) => value + (color[i] - value) * Math.min(lit + glow, 1)))
  },
  // Flores grandes, de camisa de playa.
  flowers(u, v, colors) {
    const row = Math.floor(v * 5)
    const [x, y] = [wrap(u * 5 + (row % 2) * 0.5) - 0.5, wrap(v * 5) - 0.5]
    const kind = Math.floor(cell(Math.floor(wrap(u + (row % 2) * 0.1) * 5), row, 195) * 3)
    const far = Math.hypot(x, y)
    const petal = 0.27 + 0.13 * Math.cos(Math.atan2(y, x) * 5 + kind * 2)
    if (far < 0.08) return fabric(u, v, colors[3])
    return fabric(u, v, far < petal ? colors[1 + (kind % 2)] : colors[0])
  },
  // Grecas: escalones y líneas entre bandas lisas.
  steps(u, v, colors) {
    const band = wrap(v * 4)
    if (band > 0.5) return fabric(u, v, line(band, 0.75, 0.1) > 0.5 ? colors[1] : colors[0])
    const step = Math.abs(Math.floor(wrap(u * 8) * 8) - 3.5) / 8
    return fabric(u, v, band < step + 0.06 ? colors[1] : band > 0.44 ? colors[2] : colors[3])
  },
  // Traje oscuro con botonaduras y bordados claros.
  charro(u, v, colors) {
    const x = wrap(u * 4) - 0.5
    const vine = Math.abs(x - Math.sin(v * Math.PI * 12) * 0.13)
    const leaf = Math.hypot(Math.abs(x) - 0.17, wrap(v * 12) - 0.5) < 0.07
    const button = Math.hypot(x * 2, wrap(v * 12) - 0.5) < 0.16
    return fabric(u, v, vine < 0.028 || leaf || button ? colors[1] : colors[0])
  },
  // Nailon grueso de mochilas y bolsillos.
  cordura(u, v) {
    const over = (Math.floor(u * 48) + Math.floor(v * 48)) % 2
    const thread = over ? wave(u * 48) : wave(v * 48)
    const wear = layers(u, v, 4, 4, 4, 150)
    return gray(0.62 + thread * 0.2 + wear * 0.24, thread * 0.8 + over * 0.2)
  },
  // Cinchas cosidas del chaleco, para colgar bolsillos.
  webbing(u, v) {
    const row = wrap(v * 6)
    const strap = row > 0.2 && row < 0.78
    const [shade, , , height] = PAINT.cordura(u, v)
    if (!strap) return gray(shade * 0.72, height * 0.25)
    const edge = Math.min(line(row, 0.2, 0.07) + line(row, 0.78, 0.07), 1)
    const stitch = line(wrap(u * 6), 0.5, 0.09) * (wave(v * 90) * 0.6 + 0.4)
    return gray(0.72 + wave(u * 96) * 0.1 + height * 0.14 - edge * 0.16 - stitch * 0.3, 0.75 + height * 0.2 - edge * 0.25 - stitch * 0.45)
  },
  // Cota de malla: filas de anillos entrelazados.
  mail(u, v) {
    const row = Math.floor(v * 16)
    const [x, y] = [wrap(u * 16 + (row % 2) * 0.5) - 0.5, wrap(v * 16) - 0.5]
    const ringed = Math.max(1 - Math.abs(Math.hypot(x, y * 1.15) - 0.36) * 7, 0)
    const wear = layers(u, v, 4, 4, 3, 180)
    return gray(0.3 + ringed * 0.6 + wear * 0.14, ringed)
  },
  // Plástico duro con arañazos.
  polymer(u, v) {
    const grain = noise(u, v, 128, 128, 160)
    const scratch = Math.max(1 - Math.abs(layers(u, v, 3, 22, 3, 161) - 0.5) * 46, 0)
    const wear = layers(u, v, 4, 4, 3, 164)
    return gray(0.72 + grain * 0.1 + wear * 0.16 + scratch * 0.12, grain * 0.7 - scratch * 0.3 + 0.2)
  },
  // Acero pavonado: casi negro, con el brillo gastado en vetas finas y algún roce.
  gunmetal(u, v) {
    const grain = noise(u, v, 110, 110, 200)
    const streak = noise(u, v, 4, 90, 201)
    const wear = layers(u, v, 5, 5, 4, 202)
    const scratch = Math.max(1 - Math.abs(layers(u, v, 2, 26, 3, 206) - 0.5) * 60, 0)
    const shade = 0.62 + grain * 0.1 + streak * 0.12 + Math.max(wear - 0.55, 0) * 0.7 + scratch * 0.25
    return [shade, shade, shade + 0.02, grain * 0.5 + streak * 0.3 + scratch * 0.3]
  },
  // Picado en rombos, para que una empuñadura no resbale.
  checker(u, v) {
    const [a, b] = [wrap((u + v) * 24), wrap((u - v) * 24)]
    const ridge = Math.min(Math.min(a, 1 - a), Math.min(b, 1 - b)) * 2
    const wear = layers(u, v, 4, 4, 3, 210)
    return gray(0.5 + Math.min(ridge * 1.6, 1) * 0.34 + wear * 0.16, Math.min(ridge * 1.5, 1))
  },
  // Madera barnizada en capas, como la de un fusil viejo. La veta va a lo largo de u.
  ply(u, v) {
    const bend = layers(u, v, 2, 6, 3, 220)
    const layer = wave(v * 9 + bend * 1.3)
    const fiber = noise(u, v, 6, 128, 224)
    const mark = Math.max(1 - Math.abs(layers(u, v, 4, 9, 3, 226) - 0.5) * 40, 0)
    const shade = 0.62 + layer * 0.12 + fiber * 0.24 - mark * 0.12
    return [shade + 0.06, shade - 0.01, shade - 0.07, layer * 0.25 + fiber * 0.55 - mark * 0.3 + 0.2]
  },
  // Mechones a lo largo de v.
  hair(u, v) {
    const bend = noise(u, v, 6, 3, 170) * 0.05
    const strand = noise(wrap(u + bend), v, 96, 3, 171) * 0.6 + noise(wrap(u + bend), v, 40, 2, 172) * 0.4
    return gray(0.5 + strand * 0.55, strand)
  },
  needles(u, v) {
    const streak = noise(u, v, 48, 5, 110)
    const tuft = layers(u, v, 10, 6, 3, 111)
    return gray(0.5 + streak * 0.28 + tuft * 0.3, streak * 0.6 + tuft * 0.4)
  },
}

/** Nombre de la textura del uniforme de un personaje: su estampado y sus cuatro colores. */
export const uniformName = ({ pattern = 'camo', camo }) => `${pattern}:${camo.join()}`

const cache = new Map()

// Un nombre puede llevar colores: 'camo:#445533,#223311…'
function paint(name) {
  const [kind, list] = name.split(':')
  const colors = list?.split(',').map((hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255))
  const color = new Uint8ClampedArray(SIZE * SIZE * 4)
  const relief = new Uint8ClampedArray(SIZE * SIZE * 4)
  for (let y = 0, i = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++, i += 4) {
      const [r, g, b, h] = PAINT[kind](x / SIZE, 1 - (y + 1) / SIZE, colors)
      color.set([r * 255, g * 255, b * 255, 255], i)
      relief.set([h * 255, h * 255, h * 255, 255], i)
    }
  }
  return [color, relief].map((pixels) => {
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = SIZE
    canvas.getContext('2d').putImageData(new ImageData(pixels, SIZE, SIZE), 0, 0)
    return canvas
  })
}

/** Devuelve { map, bumpMap } para un material, repetidas `x` por `y` veces. */
export function texture(name, x = 1, y = 1) {
  const key = `${name} ${x} ${y}`
  if (!cache.has(key)) {
    if (!cache.has(name)) cache.set(name, { canvases: paint(name) })
    const [map, bumpMap] = cache.get(name).canvases.map((canvas) => {
      const image = new THREE.CanvasTexture(canvas)
      image.wrapS = image.wrapT = THREE.RepeatWrapping
      image.repeat.set(x, y)
      image.anisotropy = 8
      return image
    })
    map.colorSpace = THREE.SRGBColorSpace
    cache.set(key, { map, bumpMap })
  }
  return cache.get(key)
}

/** Libera la memoria de la gráfica. Se vuelven a subir solas si hacen falta. */
export function releaseTextures() {
  for (const { map, bumpMap } of cache.values()) {
    map?.dispose()
    bumpMap?.dispose()
  }
}

// Cielo y suelo borrosos que se reflejan en el acero.
export function createReflections(renderer) {
  const scene = new THREE.Scene()
  const geometry = new THREE.SphereGeometry(10, 32, 16)
  const colors = []
  const color = new THREE.Color()
  const [ground, horizon, zenith] = [0x4f5b46, 0xf4f8fa, 0x3d7fb5].map((hex) => new THREE.Color(hex))
  for (let i = 0; i < geometry.attributes.position.count; i++) {
    const height = geometry.attributes.position.getY(i) / 10
    color.lerpColors(horizon, height > 0 ? zenith : ground, Math.min(Math.abs(height) * 1.8, 1))
    colors.push(color.r, color.g, color.b)
  }
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
  const sky = new THREE.Mesh(
    geometry, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide }),
  )
  const sun = new THREE.Mesh(
    new THREE.SphereGeometry(1.3, 16, 12), new THREE.MeshBasicMaterial({ color: new THREE.Color(9, 8, 6.5) }),
  )
  sun.position.set(4, 7, 4)
  scene.add(sky, sun)
  const generator = new THREE.PMREMGenerator(renderer)
  const { texture: reflections } = generator.fromScene(scene, 0.02)
  generator.dispose()
  for (const mesh of [sky, sun]) {
    mesh.geometry.dispose()
    mesh.material.dispose()
  }
  return reflections
}
