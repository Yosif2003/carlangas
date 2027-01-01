import * as THREE from 'three'
import { bake } from './assembler.js'
import { addArena } from './arenas.js'
import { lettering } from './bossParts.js'
import { textureInMeters } from './geometry.js'
import { PLANTS } from './plants.js'
import { texture } from './textures.js'
import { THEMES } from './themes.js'

const MUSTARD = 0xffc233
const CREAM = 0xfff1d0
const STRETCH = 45 // metros de paisaje que se funden juntos

// Azar repetible: el paisaje es siempre el mismo.
function createRandom(seed) {
  return () => {
    seed = (seed * 16807) % 2147483647
    return seed / 2147483647
  }
}

const standard = (color, extra) =>
  new THREE.MeshStandardMaterial({ color, roughness: 0.95, flatShading: true, ...extra })
const textured = (name, color, bumpScale, extra) =>
  standard(color, { ...texture(name), bumpScale, ...extra })

function addMesh(scene, geometry, material, x, y, z) {
  const mesh = new THREE.Mesh(geometry, material)
  mesh.position.set(x, y, z)
  mesh.castShadow = mesh.receiveShadow = true
  scene.add(mesh)
  return mesh
}

// items: { x, y, z, sx, sy, sz, turn, color }
function addInstances(scene, geometry, material, items, shadows = true) {
  const mesh = new THREE.InstancedMesh(geometry, material, items.length)
  const dummy = new THREE.Object3D()
  const color = new THREE.Color()
  items.forEach((item, i) => {
    dummy.position.set(item.x, item.y, item.z)
    dummy.scale.set(item.sx, item.sy, item.sz)
    dummy.rotation.y = item.turn ?? 0
    dummy.updateMatrix()
    mesh.setMatrixAt(i, dummy.matrix)
    if (item.color !== undefined) mesh.setColorAt(i, color.set(item.color))
  })
  mesh.castShadow = shadows
  mesh.receiveShadow = true
  mesh.frustumCulled = false
  scene.add(mesh)
}

// Roca que se estrecha hacia abajo. Arriba coincide con la caja de colisión.
function rockGeometry(width, height, depth, random) {
  const geometry = new THREE.BoxGeometry(width, height, depth, 3, 9, 3)
  const position = geometry.attributes.position
  const offsets = new Map()
  for (let i = 0; i < position.count; i++) {
    const [x, y, z] = [position.getX(i), position.getY(i), position.getZ(i)]
    const below = height / 2 - y
    if (below < 0.1) continue
    const key = `${x.toFixed(2)},${y.toFixed(2)},${z.toFixed(2)}`
    if (!offsets.has(key)) offsets.set(key, 0.9 + random() * 0.1 - (below / height) * 0.3)
    const scale = offsets.get(key)
    position.setXYZ(i, x * scale, y, z * scale)
  }
  geometry.computeVertexNormals()
  return geometry
}

// Capa de hierba o nieve: la cara de arriba y un faldón irregular que cuelga sobre la roca.
function turfGeometry(width, depth, random, step = 0.3) {
  const [w, d] = [width / 2 + 0.03, depth / 2 + 0.03]
  const positions = []
  const normals = []
  const quad = (points, normal) => {
    for (const i of [0, 1, 2, 0, 2, 3]) {
      positions.push(...points[i])
      normals.push(...normal)
    }
  }
  quad([[-w, 0.15, d], [w, 0.15, d], [w, 0.15, -d], [-w, 0.15, -d]], [0, 1, 0])

  const corners = [[-w, d], [w, d], [w, -d], [-w, -d]]
  const facing = [[0, 0, 1], [1, 0, 0], [0, 0, -1], [-1, 0, 0]]
  const rim = corners.flatMap(([x, z], side) => {
    const [toX, toZ] = corners[(side + 1) % 4]
    const count = Math.ceil(Math.hypot(toX - x, toZ - z) / step)
    return Array.from({ length: count }, (_, i) => ({
      side, x: x + ((toX - x) * i) / count, z: z + ((toZ - z) * i) / count, y: -0.15 - random() ** 2 * 0.45,
    }))
  })
  rim.forEach((a, i) => {
    const b = rim[(i + 1) % rim.length]
    quad([[a.x, a.y, a.z], [b.x, b.y, b.z], [b.x, 0.15, b.z], [a.x, 0.15, a.z]], facing[a.side])
  })

  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3))
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute((positions.length / 3) * 2, 2))
  return geometry
}

// Mata de briznas curvas, más oscuras en la base.
function tuftGeometry() {
  const positions = []
  const normals = []
  const colors = []
  const vertex = (x, y, z, shade) => {
    positions.push(x, y, z)
    normals.push(0, 1, 0)
    colors.push(shade, shade, shade)
  }
  for (let i = 0; i < 7; i++) {
    const angle = i * 2.4
    const reach = 0.03 + (i % 3) * 0.03
    const height = 0.17 + ((i * 5) % 7) * 0.018
    const [c, s] = [Math.cos(angle), Math.sin(angle)]
    const [x, z] = [c * 0.02, s * 0.02]
    const w = 0.011
    const a = [x - s * w, 0, z + c * w, 0.45]
    const b = [x + s * w, 0, z - c * w, 0.45]
    const bend = [x + c * reach * 0.35, height * 0.6, z + s * reach * 0.35]
    const m = [bend[0] - s * w * 0.7, bend[1], bend[2] + c * w * 0.7, 0.85]
    const n = [bend[0] + s * w * 0.7, bend[1], bend[2] - c * w * 0.7, 0.85]
    const top = [x + c * reach, height, z + s * reach, 1.15]
    for (const point of [a, b, n, a, n, m, m, n, top]) vertex(...point)
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3))
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
  return geometry
}

// Flor de cinco pétalos. El centro amarillo y el tallo no cambian de color.
function flowerGeometry() {
  const positions = []
  const colors = []
  const triangle = (points, color) => {
    for (const point of points) {
      positions.push(...point)
      colors.push(...color)
    }
  }
  const ring = (radius, angle, y) => [Math.cos(angle) * radius, y, Math.sin(angle) * radius]
  triangle([[-0.006, 0, 0], [0.006, 0, 0], [0, 0.2, 0]], [0.3, 0.55, 0.2])
  triangle([[0, 0, -0.006], [0, 0, 0.006], [0, 0.2, 0]], [0.3, 0.55, 0.2])
  for (let i = 0; i < 5; i++) {
    const angle = (i / 5) * Math.PI * 2
    const [left, right, end] = [ring(0.035, angle - 0.5, 0.208), ring(0.035, angle + 0.5, 0.208), ring(0.065, angle, 0.215)]
    triangle([[0, 0.2, 0], right, left], [1, 1, 1])
    triangle([left, right, end], [1, 1, 1])
    triangle([[0, 0.222, 0], ring(0.02, angle + 0.63, 0.212), ring(0.02, angle - 0.63, 0.212)], [1, 0.62, 0.1])
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
  geometry.computeVertexNormals()
  return geometry
}

// Piso de ramas: un cono con el borde en picos.
function branchGeometry() {
  const geometry = new THREE.ConeGeometry(1.5, 2.2, 18, 3)
  const { position } = geometry.attributes
  for (let i = 0; i < position.count; i++) {
    const [x, y, z] = [position.getX(i), position.getY(i), position.getZ(i)]
    if (y > 0.9 || (x === 0 && z === 0)) continue
    const tip = Math.round(Math.atan2(z, x) / (Math.PI / 9)) % 2 === 0
    const spread = tip ? 1.1 : 0.84
    position.setXYZ(i, x * spread, y - (tip ? 0.16 : -0.1), z * spread)
  }
  geometry.computeVertexNormals()
  return geometry
}

// Cúpula que va del color del horizonte al azul del cenit, con halo junto al sol.
function addSky(scene, { sky, zenith, glow: halo = 0xfff6df }) {
  const geometry = new THREE.SphereGeometry(800, 32, 24)
  const { position } = geometry.attributes
  const [horizon, high] = [new THREE.Color(sky), new THREE.Color(zenith)]
  const glow = new THREE.Color(halo)
  const sun = new THREE.Vector3(14, 30, 16).normalize()
  const point = new THREE.Vector3()
  const color = new THREE.Color()
  const colors = []
  for (let i = 0; i < position.count; i++) {
    point.fromBufferAttribute(position, i).normalize()
    color.lerpColors(horizon, high, Math.min(Math.max(point.y * 1.5 - 0.06, 0), 1) ** 0.75)
    color.lerp(glow, Math.max(point.dot(sun), 0) ** 12 * 0.9)
    colors.push(color.r, color.g, color.b)
  }
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
  const dome = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({
    vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false, toneMapped: false,
  }))
  dome.renderOrder = -1
  dome.frustumCulled = false
  scene.add(dome)
  return dome
}

function addFlag(scene, { x, y, z }, height, color) {
  addMesh(scene, new THREE.CylinderGeometry(0.05, 0.05, height, 8), standard(CREAM), x, y + height / 2, z)
  const material = textured('cloth', color, 1, { side: THREE.DoubleSide, flatShading: false })
  const size = [height * 0.45, height * 0.28]
  const cloth = addMesh(scene, new THREE.PlaneGeometry(...size, 10, 3), material, x + size[0] / 2, y + height * 0.85, z)
  return { material, cloth, width: size[0] }
}

function addStars(dome, random) {
  const stars = new Float32Array(900)
  for (let i = 0; i < stars.length; i += 3) {
    const [turn, up] = [random() * 6.283, 0.12 + random() * 0.85]
    const flat = Math.sqrt(1 - up * up)
    stars.set([Math.cos(turn) * flat * 760, up * 760, Math.sin(turn) * flat * 760], i)
  }
  const points = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(stars, 3))
  dome.add(new THREE.Points(points, new THREE.PointsMaterial({ color: 0xeaf4ff, size: 1.8, sizeAttenuation: false, fog: false })))
}

// Un astro enorme al final del camino: la luna o un sol retro a franjas.
function addDisc(dome, kind) {
  const map = lettering(512, 512, (context) => {
    const circle = (x, y, r) => {
      context.beginPath()
      context.arc(x, y, r, 0, 7)
      context.fill()
    }
    const shade = context.createLinearGradient(0, 0, 0, 512)
    for (const [at, color] of kind === 'moon' ? [[0, '#fffdf2'], [1, '#e3e6f2']] : [[0, '#ffe66b'], [0.5, '#ff7a6b'], [1, '#ff2fb4']]) shade.addColorStop(at, color)
    context.fillStyle = shade
    circle(256, 256, 250)
    if (kind === 'moon') {
      context.fillStyle = 'rgb(150 160 190 / 35%)'
      for (const [x, y, r] of [[170, 160, 62], [330, 130, 34], [300, 260, 74], [150, 320, 48], [390, 330, 40], [240, 410, 52], [90, 230, 24], [420, 220, 22]]) circle(x, y, r)
    } else {
      context.globalCompositeOperation = 'destination-out'
      for (let i = 0; i < 7; i++) context.fillRect(0, 270 + i * 34, 512, 5 + i * 3)
    }
  })
  const disc = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).scale(kind === 'moon' ? 260 : 300, kind === 'moon' ? 260 : 300, 1), new THREE.MeshBasicMaterial({
    map, transparent: true, fog: false, depthWrite: false, toneMapped: false,
  }))
  disc.position.set(kind === 'moon' ? 150 : 0, kind === 'moon' ? 260 : 120, -690)
  disc.lookAt(0, 0, 0)
  dome.add(disc)
}

// Cortinas de luz.
function addAurora(dome) {
  return [0x4dffb0, 0x59c8ff, 0xb27bff].map((tone, n) => {
    const geometry = new THREE.PlaneGeometry(1, 1, 90, 6)
    const { position } = geometry.attributes
    const colors = []
    const color = new THREE.Color()
    for (let i = 0; i < position.count; i++) {
      const [u, v] = [position.getX(i) + 0.5, position.getY(i) + 0.5]
      const turn = -2.1 + u * 2.3 + n * 0.5 + Math.sin(u * 9 + n * 2) * 0.07
      const radius = 640 - n * 40
      position.setXYZ(i, Math.cos(turn) * radius, 130 + n * 60 + v * 190 + Math.sin(u * 14 + n) * 22, Math.sin(turn) * radius)
      // Más viva abajo y por el centro; se pierde hacia arriba.
      const light = Math.sin(Math.PI * u) * Math.min(v * 7, 1) * (1 - v) ** 1.4 * (0.55 + 0.45 * Math.sin(u * 46 + n * 3))
      color.set(tone).multiplyScalar(light)
      colors.push(color.r, color.g, color.b)
    }
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
    const curtain = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({
      vertexColors: true, side: THREE.DoubleSide, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, toneMapped: false,
    }))
    curtain.frustumCulled = false
    dome.add(curtain)
    return curtain
  })
}

function addMountains(scene, random, { snowLine, mountains = 0x7690a6 }, centerZ) {
  const rock = new THREE.Color(mountains)
  const snow = new THREE.Color(0xffffff)
  const material = standard(0xffffff, { vertexColors: true, map: texture('rock', 3, 2).map })
  for (let i = 0; i < 26; i++) {
    const angle = (i / 26) * Math.PI * 2
    const distance = 250 + random() * 90
    const height = 90 + random() * 90
    const geometry = new THREE.ConeGeometry(height * (0.6 + random() * 0.25), height, 9, 7)
      .toNonIndexed()
    const position = geometry.attributes.position
    const colors = []
    for (let v = 0; v < position.count; v++) {
      const level = position.getY(v) / height + 0.5
      // El ruido depende de la posición para que las caras vecinas sigan unidas.
      const noise = Math.sin(position.getX(v) * 1.7 + position.getZ(v) * 2.3 + level * 9 + i)
      position.setX(v, position.getX(v) * (1 + noise * 0.14))
      position.setZ(v, position.getZ(v) * (1 + noise * 0.14))
      const color = level + noise * 0.05 > snowLine ? snow : rock
      colors.push(color.r, color.g, color.b)
    }
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
    geometry.computeVertexNormals()
    const mesh = new THREE.Mesh(geometry, material)
    mesh.position.set(Math.sin(angle) * distance, height / 2 - 35, centerZ + Math.cos(angle) * distance)
    mesh.rotation.y = random() * 6
    scene.add(mesh)
  }
}

export function buildLandscape(scene, { boxes, checkpoints, goal, boss, theme: themeName }, light = false) {
  const theme = THEMES[themeName]
  const centerZ = goal.z / 2
  const random = createRandom(11)
  const stone = textured('rock', theme.stone, 5)
  const ground = textured(theme.groundTexture, theme.ground, 2.5)
  const edge = textured('paver', theme.edge, 3)
  const boulder = textured('rock', 0xa9a49e, 4)
  const wood = textured('wood', 0xb07b4a, 3)
  const tufts = []
  const flowers = []
  const trunks = []
  const leaves = []
  const plants = []
  const plant = PLANTS[theme.plant]
  const tint = new THREE.Color()
  const rocks = new THREE.Group()

  for (const { kind, min, max } of boxes) {
    const [width, height, depth] = ['x', 'y', 'z'].map((axis) => max[axis] - min[axis])
    const [x, y, z] = ['x', 'y', 'z'].map((axis) => (min[axis] + max[axis]) / 2)
    if (kind !== 'mesa') {
      const shape = new THREE.BoxGeometry(width, height, depth)
      textureInMeters(shape, kind === 'beam' ? 1.6 : 2, { x, y, z }, 'z')
      addMesh(rocks, shape, kind === 'beam' ? wood : boulder, x, y, z)
      continue
    }
    const at = { x, y, z }
    addMesh(rocks, textureInMeters(rockGeometry(width, height - 0.3, depth, random), 5, at), stone, x, y - 0.15, z)
    addMesh(rocks, textureInMeters(turfGeometry(width, depth, random), 3, at), ground, x, max.y - 0.15, z)
    // Borde claro en el lado por el que se llega.
    addMesh(rocks, textureInMeters(new THREE.BoxGeometry(width + 0.1, 0.34, 0.3), 1.8, at), edge, x, max.y - 0.155, max.z - 0.07)
    for (let i = 0; i < width * depth * theme.tufts * (light ? 0.35 : 1); i++) {
      const size = 0.6 + random() * 0.8
      const plant = {
        x: x + (random() - 0.5) * (width - 0.5),
        y: max.y,
        z: z + (random() - 0.5) * (depth - 0.8),
        turn: random() * 6,
      }
      if (random() < theme.flowers) {
        flowers.push({ ...plant, sx: size, sy: size, sz: size, color: [0xffffff, 0xffd34d, 0xf2a7c3][Math.floor(random() * 3)] })
      } else {
        tufts.push({ ...plant, sx: size, sy: size, sz: size, color: tint.setHex(theme.tuft).multiplyScalar(0.75 + random() * 0.45).getHex() })
      }
    }
  }

  // Peñascos con pinos a los lados del recorrido. Solo decoración.
  for (let z = 30; z > goal.z - 55; z -= 19) {
    for (const side of [-1, 1]) {
      for (let row = 0; row < 3; row++) {
        if (random() < 0.2) continue
        const width = 9 + random() * 9
        const depth = 9 + random() * 7
        const x = side * (21 + row * 24 + random() * 8)
        const top = -7 + random() * 9 + row * 3
        const center = z + random() * 8
        const height = top + 45
        const at = { x, y: top, z: center }
        addMesh(rocks, textureInMeters(rockGeometry(width, height, depth, random), 7, at), stone, x, top - height / 2, center)
        addMesh(rocks, textureInMeters(turfGeometry(width, depth, random, 0.5).scale(1, 1.8, 1), 4, at), ground, x, top + 0.2, center)
        for (let i = 0; i < 3 + random() * 5; i++) {
          const size = 0.8 + random() * 0.9
          const tree = {
            x: x + (random() - 0.5) * (width - 3),
            z: center + (random() - 0.5) * (depth - 3),
            turn: random() * 6, sx: size, sy: size, sz: size,
          }
          if (plant) {
            const scale = size * (plant.size ?? 1)
            plants.push({ ...tree, y: top + 0.2, sx: scale, sy: scale, sz: scale, color: theme.leaves[i % 2] })
            continue
          }
          trunks.push({ ...tree, y: top + 0.9 * size })
          for (let n = 0; n < 3; n++) {
            const scale = size * (1 - n * 0.25)
            leaves.push({
              ...tree, y: top + (2.4 + n * 1.25) * size, sx: scale, sy: size, sz: scale,
              color: theme.leaves[n % 2],
            })
          }
        }
      }
    }
  }

  // Son más de cien piezas quietas: fundidas por material y por tramos, cuesta mucho menos
  // dibujarlas, y se nota cuando la pantalla se parte y todo se repite en cada vista.
  const stretches = new Map()
  for (const rock of [...rocks.children]) {
    const stretch = Math.floor(rock.position.z / STRETCH)
    if (!stretches.has(stretch)) stretches.set(stretch, new THREE.Group())
    stretches.get(stretch).add(rock)
  }
  for (const stretch of stretches.values()) scene.add(bake(stretch))

  const double = { side: THREE.DoubleSide, vertexColors: true, flatShading: false }
  addInstances(scene, tuftGeometry(), standard(0xffffff, double), tufts, false)
  addInstances(scene, flowerGeometry(), standard(0xffffff, double), flowers, false)
  addInstances(scene, new THREE.CylinderGeometry(0.2, 0.3, 1.8, 9), textured('bark', 0x8a6242, 3), trunks, !light)
  const needles = standard(0xffffff, { ...texture('needles', 4, 2), bumpScale: 4 })
  addInstances(scene, branchGeometry(), needles, leaves, !light)
  if (plant) {
    const painted = plant.plain ? {} : { vertexColors: true, side: THREE.DoubleSide }
    addInstances(scene, plant.shape(), standard(0xffffff, { roughness: 0.8, ...painted, emissive: theme.leaves[0], emissiveIntensity: plant.shine ?? 0 }), plants, !light)
  }

  // Mar de nubes.
  const clouds = []
  for (let i = 0; i < (light ? 220 : 420); i++) {
    const size = 7 + random() * 15
    clouds.push({
      x: (random() - 0.5) * 420, y: -21 + random() * 3, z: centerZ + (random() - 0.5) * 440,
      sx: size, sy: size * 0.3, sz: size * 0.8, turn: random() * 6,
    })
  }
  const [cloud, shine] = theme.clouds ?? [0xffffff, 0x8fa9b8]
  const white = new THREE.MeshStandardMaterial({ color: cloud, roughness: 1, emissive: shine })
  addInstances(scene, new THREE.SphereGeometry(1, 11, 7), white, clouds, false)
  const floor = new THREE.Mesh(
    new THREE.CircleGeometry(700, 48), new THREE.MeshBasicMaterial({ color: theme.floor ?? 0xe9f4f9 }),
  )
  floor.rotation.x = -Math.PI / 2
  floor.position.set(0, -21, centerZ)
  scene.add(floor)

  const dome = addSky(scene, theme)
  if (theme.stars) addStars(dome, random)
  if (theme.disc) addDisc(dome, theme.disc)
  const curtains = theme.aurora ? addAurora(dome) : []
  if (theme.grid) {
    const grid = new THREE.GridHelper(900, 90, theme.grid, theme.grid)
    grid.position.set(0, -17, centerZ)
    scene.add(grid)
  }
  addMountains(scene, random, theme, centerZ)
  const arena = boss && addArena(scene, theme.arena, boxes.at(-1), random)

  const flags = checkpoints.map((point, i) =>
    i === 0 ? null : addFlag(scene, { ...point, x: point.x - 3.5 }, 2.4, CREAM))
  const cloths = [...flags.filter(Boolean), addFlag(scene, goal, 5, MUSTARD)]

  return {
    /** Sol, para alinear la luz con el brillo del cielo. */
    sun: { x: 14, y: 30, z: 16 },
    /** El cielo acompaña a la cámara. */
    follow: ({ x, y, z }) => dome.position.set(x, y, z),
    /** Ondea las banderas y mueve la aurora y el campo del jefe. */
    update(time) {
      arena?.(time)
      curtains.forEach((curtain, i) => {
        curtain.rotation.y = Math.sin(time * 0.05 + i) * 0.12
        curtain.material.opacity = 0.75 + Math.sin(time * 0.4 + i * 2) * 0.25
      })
      for (const { cloth, width } of cloths) {
        const { position } = cloth.geometry.attributes
        for (let i = 0; i < position.count; i++) {
          const along = position.getX(i) / width + 0.5
          position.setZ(i, Math.sin(along * 7 - time * 6 + position.getY(i)) * along * width * 0.13)
        }
        position.needsUpdate = true
        cloth.geometry.computeVertexNormals()
      }
    },
    lightCheckpoint(index) {
      flags.forEach((flag, i) => flag?.material.color.set(i <= index ? MUSTARD : CREAM))
    },
  }
}
