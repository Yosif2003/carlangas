import * as THREE from 'three'
import { bake } from './assembler.js'
import { lettering } from './bossParts.js'
import { sweep } from './geometry.js'
import { addStadium } from './stadium.js'
import { texture } from './textures.js'

// Decorado del campo de cada jefe. Solo adorna: no se choca con nada, y por eso todo va en
// los bordes, en alto o pegado al suelo. Cada uno recibe (scene, tools) y puede devolver
// update(time) para lo que se mueve.
// Las piezas del mismo color comparten material, y así se funden juntas.
const shared = new Map()
function plain(color, extra) {
  if (extra?.map) return new THREE.MeshStandardMaterial({ color, roughness: 0.7, ...extra })
  const key = `${color} ${JSON.stringify(extra)}`
  if (!shared.has(key)) shared.set(key, new THREE.MeshStandardMaterial({ color, roughness: 0.7, ...extra }))
  return shared.get(key)
}
const glow = (color, extra) => new THREE.MeshBasicMaterial({ color, fog: false, toneMapped: false, ...extra })
const beamOf = (color, opacity) => glow(color, { transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })

// Herramientas comunes: el centro del campo, sus medidas y cómo colocar piezas que no se mueven.
function prepare(scene, { min, max }, random) {
  const still = new THREE.Group()
  const center = new THREE.Vector3((min.x + max.x) / 2, max.y, (min.z + max.z) / 2)
  const half = { x: (max.x - min.x) / 2, z: (max.z - min.z) / 2 }
  const put = (parent) => (geometry, material, x, y, z, turn = [0, 0, 0]) => {
    const mesh = new THREE.Mesh(geometry, material)
    mesh.position.set(center.x + x, center.y + y, center.z + z)
    mesh.rotation.set(...turn)
    parent.add(mesh)
    return mesh
  }
  return { scene, center, half, random, still, fix: put(still), move: put(scene) }
}

// Guirnalda entre dos puntos: devuelve los puntos por donde pasa, colgando `sag` metros.
const garland = (from, to, sag, count) => Array.from({ length: count + 1 }, (_, i) => {
  const t = i / count
  return [from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t - 4 * t * (1 - t) * sag, from[2] + (to[2] - from[2]) * t]
})

const ARENAS = {
  // Pista de baile con baldosas de luz y una bola de espejos.
  disco({ scene, center, half, fix, move, random }) {
    const colors = [0xff4fa0, 0x59d8ff, 0xffc233, 0x8a5bff, 0x4dffb0].map((color) => new THREE.Color(color))
    const count = 12
    const tiles = new THREE.InstancedMesh(new THREE.PlaneGeometry(1.5, 1.5).rotateX(-Math.PI / 2), glow(0xffffff, { transparent: true, opacity: 0.6, polygonOffset: true, polygonOffsetFactor: -2 }), count * count)
    const dummy = new THREE.Object3D()
    for (let i = 0; i < count * count; i++) {
      dummy.position.set(center.x + ((i % count) - (count - 1) / 2) * 1.62, center.y + 0.02, center.z + (Math.floor(i / count) - (count - 1) / 2) * 1.62)
      dummy.updateMatrix()
      tiles.setMatrixAt(i, dummy.matrix)
      tiles.setColorAt(i, colors[(i * 7 + Math.floor(i / count) * 2) % 5])
    }
    scene.add(tiles)
    const ball = move(new THREE.IcosahedronGeometry(1.5, 6), plain(0xdfe7f2, { metalness: 0.9, roughness: 0.18, flatShading: true, emissive: 0x40506a }), 0, 11, 0)
    fix(new THREE.CylinderGeometry(0.05, 0.05, 30, 8), plain(0x2c2c33), 0, 27, 0)
    // Rayos de la bola y torres de altavoces en las esquinas.
    const rays = new THREE.Group()
    rays.position.set(center.x, center.y + 11, center.z)
    for (let i = 0; i < 10; i++) {
      const ray = new THREE.Mesh(new THREE.ConeGeometry(0.7, 20, 12, 1, true).translate(0, -10, 0), beamOf(colors[i % 5], 0.13))
      ray.rotation.set(0.55 + random() * 0.5, (i / 10) * Math.PI * 2, 0, 'YXZ')
      rays.add(ray)
    }
    scene.add(rays)
    for (const x of [-1, 1]) for (const z of [-1, 1]) speakers(fix, x * (half.x - 1.4), z * (half.z - 1.4), Math.atan2(-x, -z))
    const color = new THREE.Color()
    return (time) => {
      ball.rotation.y = time * 0.5
      rays.rotation.y = time * 0.35
      const beat = Math.floor(time * 2)
      for (let i = 0; i < count * count; i++) tiles.setColorAt(i, color.copy(colors[(i * 7 + beat * 3 + Math.floor(i / count) * 2) % 5]))
      tiles.instanceColor.needsUpdate = true
    }
  },

  // Círculo de tambores y antorchas.
  drums({ half, fix, move, random }) {
    const wood = plain(0xa85a2a, texture('wood'))
    const skin = plain(0xf3dfb6)
    const flames = []
    for (let i = 0; i < 14; i++) {
      const angle = (i / 14) * Math.PI * 2 + 0.22
      const [x, z] = [Math.sin(angle) * (half.x - 1), Math.cos(angle) * (half.z - 1)]
      if (i % 2) {
        const size = 0.8 + random() * 0.5
        fix(new THREE.CylinderGeometry(0.62, 0.42, 1.5, 24).scale(size, size, size), wood, x, 0.75 * size, z)
        fix(new THREE.CylinderGeometry(0.64, 0.64, 0.12, 24).scale(size, size, size), skin, x, 1.5 * size, z)
        fix(new THREE.TorusGeometry(0.6, 0.05, 8, 28).rotateX(Math.PI / 2).scale(size, size, size), plain([0x21b6a8, 0xf4512c, 0xffc233][i % 3]), x, 0.95 * size, z)
      } else {
        fix(new THREE.CylinderGeometry(0.09, 0.13, 2.6, 10), wood, x, 1.3, z)
        fix(new THREE.CylinderGeometry(0.28, 0.16, 0.35, 14), plain(0x39302c), x, 2.7, z)
        flames.push(move(flameGeometry(), glow(0xffffff, { vertexColors: true }), x, 2.85, z))
      }
    }
    return (time) => flames.forEach((flame, i) => flame.scale.set(1 + Math.sin(time * 9 + i) * 0.1, 1 + Math.sin(time * 13 + i * 2) * 0.18, 1))
  },

  // Papel picado de lado a lado y un kiosco de cantera.
  ranch({ scene, center, half, fix }) {
    const pole = plain(0x8a5a34, texture('wood'))
    const colors = [0xff4f9a, 0xffc233, 0x2fb6a8, 0xf4512c, 0x8f4fd0, 0x5fae4a]
    const papers = []
    for (const [n, z] of [-0.8, -0.4, 0, 0.4, 0.8].entries()) {
      const at = z * half.z
      for (const side of [-1, 1]) fix(new THREE.CylinderGeometry(0.11, 0.15, 7.4, 10), pole, side * (half.x - 0.5), 3.7, at)
      const points = garland([-half.x + 0.5, 7.2, at], [half.x - 0.5, 7.2, at], 1.6, 24)
      fix(sweep(points, 0.02, { steps: 48, radial: 5 }), plain(0xf6ead0), 0, 0, 0)
      points.slice(1, -1).forEach(([x, y, zed], i) => papers.push({ x, y: y - 0.45, z: zed, color: colors[(i + n * 2) % colors.length] }))
    }
    const cut = paperMap()
    const mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.95, 0.86), plain(0xffffff, { map: cut, transparent: true, alphaTest: 0.5, side: THREE.DoubleSide, emissive: 0x333333 }), papers.length)
    const dummy = new THREE.Object3D()
    const place = (time) => {
      papers.forEach(({ x, y, z }, i) => {
        dummy.position.set(center.x + x, center.y + y, center.z + z)
        dummy.rotation.x = Math.sin(time * 2.4 + i * 0.7) * 0.28
        dummy.updateMatrix()
        mesh.setMatrixAt(i, dummy.matrix)
      })
      mesh.instanceMatrix.needsUpdate = true
    }
    papers.forEach(({ color }, i) => mesh.setColorAt(i, new THREE.Color(color)))
    place(0)
    mesh.castShadow = true
    scene.add(mesh)
    // Macetas con agaves en las esquinas.
    for (const x of [-1, 1]) for (const z of [-1, 1]) {
      fix(new THREE.CylinderGeometry(0.85, 0.6, 0.9, 20), plain(0xc4623a), x * (half.x - 1.3), 0.45, z * (half.z - 1.3))
      fix(agaveGeometry().scale(1.3, 1.3, 1.3), plain(0x7fb3a2, { side: THREE.DoubleSide }), x * (half.x - 1.3), 0.85, z * (half.z - 1.3))
    }
    return place
  },

  // Arcos rojos, farolillos y pétalos que caen.
  torii({ scene, center, half, fix, random }) {
    const red = plain(0xc8372d)
    const dark = plain(0x2b2326)
    for (const end of [1, -1]) {
      const z = end * (half.z - 1)
      for (const side of [-1, 1]) {
        fix(new THREE.CylinderGeometry(0.28, 0.34, 7, 18), red, side * 4.4, 3.5, z)
        fix(new THREE.CylinderGeometry(0.42, 0.46, 0.6, 18), dark, side * 4.4, 0.3, z)
      }
      fix(new THREE.BoxGeometry(10.4, 0.45, 0.45), red, 0, 5.5, z)
      fix(sweep([[-6.4, 7.75, 0], [-3, 7.25, 0], [0, 7.15, 0], [3, 7.25, 0], [6.4, 7.75, 0]], 0.34, { steps: 24, radial: 8 }), red, 0, 0, z)
      fix(sweep([[-6.7, 8.2, 0], [-3, 7.65, 0], [0, 7.55, 0], [3, 7.65, 0], [6.7, 8.2, 0]], 0.22, { wide: 1.8, steps: 24, radial: 8 }), dark, 0, 0, z)
    }
    lanterns(fix, half, 0xffb08a)
    return petals(scene, center, half, random, 0xffc4d6)
  },

  // Claro de la selva: bambú, farolillos y luciérnagas.
  lanterns({ scene, center, half, fix, random }) {
    const stems = [plain(0x5f8a3e), plain(0x7ba24c)]
    for (let i = 0; i < 70; i++) {
      const side = i % 2 ? 1 : -1
      const x = side * (half.x - 0.3 + random() * 2.2)
      const z = (random() * 2 - 1) * half.z
      const height = 8 + random() * 7
      fix(new THREE.CylinderGeometry(0.07, 0.1, height + 3, 8), stems[i % 2], x, height / 2 - 1.5, z, [random() * 0.12 - 0.06, 0, side * -0.06])
    }
    lanterns(fix, half, 0xffc46a)
    return petals(scene, center, half, random, 0xd8ff7a, { size: 0.09, rise: true })
  },

  // Playa: palmeras, sombrillas y toallas.
  beach({ half, fix, random }) {
    const trunk = plain(0x9a7248, texture('bark'))
    const leaf = plain(0x3f9e52, { side: THREE.DoubleSide })
    const spots = [[-1, -0.9], [-1, -0.3], [-1, 0.45], [1, -0.7], [1, 0.1], [1, 0.8]]
    for (const [side, along] of spots) {
      const [x, z, tall] = [side * (half.x - 1.2), along * half.z, 5 + random() * 2]
      const lean = -side * 1.4
      fix(sweep([[0, 0, 0], [lean * 0.25, tall * 0.4, 0], [lean * 0.7, tall * 0.8, 0], [lean, tall, 0]], (t) => 0.26 - t * 0.12, { steps: 16, radial: 12 }), trunk, x, 0, z)
      for (let i = 0; i < 9; i++) {
        const angle = (i / 9) * Math.PI * 2
        const [dx, dz] = [Math.sin(angle), Math.cos(angle)]
        fix(sweep([[0, 0, 0], [dx * 1.1, 0.5, dz * 1.1], [dx * 2.2, 0.1, dz * 2.2], [dx * 2.9, -0.9, dz * 2.9]], (t) => 0.05 + Math.sin(t * Math.PI) * 0.07, { wide: 3.2, steps: 10, radial: 6 }), leaf, x + lean, tall, z)
      }
      for (let i = 0; i < 3; i++) fix(new THREE.SphereGeometry(0.17, 12, 10), plain(0x6b4526), x + lean + Math.sin(i * 2.1) * 0.25, tall - 0.2, z + Math.cos(i * 2.1) * 0.25)
    }
    for (const [side, along, color] of [[-1, 0.1, 0xf4512c], [1, -0.3, 0xffc233], [-1, -0.6, 0x2f7fe0], [1, 0.45, 0xff4f9a]]) {
      const [x, z] = [side * (half.x - 2.6), along * half.z]
      fix(new THREE.CylinderGeometry(0.05, 0.05, 3, 8), plain(0xffffff), x, 1.5, z)
      for (let i = 0; i < 10; i++) {
        fix(new THREE.ConeGeometry(1.7, 0.75, 4, 1, true, (i / 10) * Math.PI * 2, Math.PI / 5), plain(i % 2 ? 0xffffff : color, { side: THREE.DoubleSide }), x, 3, z)
      }
      fix(new THREE.BoxGeometry(1, 0.03, 2), plain(color), x - side * 1.6, 0.02, z)
    }
    return null
  },

  // Escenario de concierto: pantalla, torres de altavoces y cañones de luz.
  stage({ scene, center, half, fix, random }) {
    const metal = plain(0x2c2b38, { metalness: 0.5, roughness: 0.4 })
    const back = -half.z - 1.5
    fix(new THREE.BoxGeometry(half.x * 2 + 4, 0.5, 0.5), metal, 0, 11, back)
    for (const side of [-1, 1]) {
      fix(new THREE.BoxGeometry(0.6, 15, 0.6), metal, side * (half.x + 1.5), 4, back)
      for (let i = 0; i < 2; i++) speakers(fix, side * (half.x - 1.5), (i ? -1 : 1) * (half.z - 1.5), side > 0 ? -Math.PI / 2 : Math.PI / 2, 2.1)
    }
    // Pantalla con barras que siguen el ritmo.
    const screen = new THREE.Group()
    screen.position.set(center.x, center.y + 1.2, center.z + back)
    const bars = Array.from({ length: 22 }, (_, i) => {
      const bar = new THREE.Mesh(new THREE.PlaneGeometry(0.82, 1).translate(0, 0.5, 0), glow(new THREE.Color().setHSL(0.82 - (i / 22) * 0.36, 1, 0.6)))
      bar.position.set((i - 10.5) * 1.05, 0, 0.3)
      screen.add(bar)
      return bar
    })
    scene.add(screen)
    fix(new THREE.BoxGeometry(24, 9, 0.3), plain(0x0e0b1c), 0, 5.6, back)
    const beams = Array.from({ length: 8 }, (_, i) => {
      const beam = new THREE.Mesh(new THREE.ConeGeometry(1.5, 26, 14, 1, true).translate(0, -13, 0), beamOf([0xff3fd0, 0x3fd8ff, 0x9b5bff, 0xffe14d][i % 4], 0.12))
      beam.position.set(center.x + (i - 3.5) * (half.x / 4), center.y + 11, center.z + back + 0.4)
      scene.add(beam)
      return beam
    })
    const phase = bars.map(() => random() * 6)
    return (time) => {
      bars.forEach((bar, i) => { bar.scale.y = 0.6 + Math.abs(Math.sin(time * 5.2 + phase[i]) * Math.sin(time * 1.3 + i * 0.5)) * 7.5 })
      beams.forEach((beam, i) => beam.rotation.set(-0.85 + Math.sin(time * 0.9 + i) * 0.25, 0, Math.sin(time * 1.1 + i * 1.7) * 0.5))
    }
  },

  // Círculo de piedras con runas bajo una luna enorme.
  wolves({ scene, center, half, fix, random }) {
    const stone = plain(0x8794ad, { ...texture('rock'), flatShading: true })
    const rune = glow(0xffd98a)
    for (let i = 0; i < 12; i++) {
      const angle = ((i + 0.5) / 12) * Math.PI * 2
      const [x, z, tall] = [Math.sin(angle) * (half.x - 1.1), Math.cos(angle) * (half.z - 1.1), 2.6 + random() * 1.8]
      fix(new THREE.CylinderGeometry(0.34, 0.68, tall, 6), stone, x, tall / 2, z, [0, random() * 3, (random() - 0.5) * 0.15])
      // Una huella de loba en cada una.
      const face = (dx, dy, size) => fix(new THREE.CircleGeometry(size, 16), rune, x - Math.sin(angle) * 0.66 + Math.cos(angle) * dx, tall * 0.5 + dy, z - Math.cos(angle) * 0.66 - Math.sin(angle) * dx, [0, angle + Math.PI, 0])
      face(0, -0.08, 0.16)
      for (const [dx, dy] of [[-0.19, 0.12], [-0.07, 0.23], [0.07, 0.23], [0.19, 0.12]]) face(dx, dy, 0.065)
    }
    return petals(scene, center, half, random, 0xcfe0ff, { size: 0.07, rise: true })
  },

  stadium: ({ scene, box, random }) => addStadium(scene, box, random).update,
}

// Torre de altavoces.
function speakers(fix, x, z, turn, tall = 1.6) {
  const [body, cone, ring] = [plain(0x1d1c24), plain(0x3b3a46), plain(0xff4fa0, { emissive: 0x661238 })]
  const place = (geometry, material, y, out) => fix(geometry, material, x + Math.sin(turn) * out, y, z + Math.cos(turn) * out, [0, turn, 0])
  for (let i = 0; i < 2; i++) {
    const y = tall * (i + 0.5)
    place(new THREE.BoxGeometry(1.5, tall - 0.06, 1.2), body, y, 0)
    place(new THREE.CylinderGeometry(0.5, 0.3, 0.12, 28).rotateX(Math.PI / 2), cone, y, 0.6)
    place(new THREE.TorusGeometry(0.52, 0.05, 8, 32), ring, y, 0.62)
  }
}

function lanterns(fix, half, color) {
  const [wire, light, cap] = [plain(0x3a2f2c), glow(color), plain(0x3a2420)]
  for (const side of [-1, 1]) {
    for (const z of [-half.z, half.z]) fix(new THREE.CylinderGeometry(0.09, 0.12, 5.6, 10), cap, side * (half.x - 0.4), 2.8, z * 0.96)
    const points = garland([side * (half.x - 0.4), 5.5, -half.z * 0.96], [side * (half.x - 0.4), 5.5, half.z * 0.96], 1.1, 9)
    fix(sweep(points, 0.02, { steps: 40, radial: 5 }), wire, 0, 0, 0)
    for (const [x, y, z] of points.slice(1, -1)) {
      fix(new THREE.SphereGeometry(0.34, 18, 14).scale(1, 1.15, 1), light, x, y - 0.5, z)
      for (const up of [-1, 1]) fix(new THREE.CylinderGeometry(0.16, 0.16, 0.08, 14), cap, x, y - 0.5 + up * 0.38, z)
    }
  }
}

// Pétalos que caen o luciérnagas que suben, sin parar.
function petals(scene, center, half, random, color, { size = 0.13, rise = false } = {}) {
  const count = 90
  const mesh = new THREE.InstancedMesh(new THREE.CircleGeometry(size, 7), glow(color, { side: THREE.DoubleSide }), count)
  mesh.frustumCulled = false
  const list = Array.from({ length: count }, () => ({
    x: (random() * 2 - 1) * (half.x + 4), y: random() * 10, z: (random() * 2 - 1) * (half.z + 4), turn: random() * 6, speed: 0.5 + random() * 0.6,
  }))
  const dummy = new THREE.Object3D()
  const update = (time) => {
    list.forEach(({ x, y, z, turn, speed }, i) => {
      const fall = (y + time * speed) % 10
      dummy.position.set(center.x + x + Math.sin(time * 0.8 + turn) * 0.9, center.y + (rise ? fall : 10 - fall), center.z + z + Math.cos(time * 0.6 + turn) * 0.7)
      dummy.rotation.set(time * speed * 2 + turn, turn, time * speed)
      dummy.updateMatrix()
      mesh.setMatrixAt(i, dummy.matrix)
    })
    mesh.instanceMatrix.needsUpdate = true
  }
  update(0)
  scene.add(mesh)
  return update
}

function flameGeometry() {
  const flame = new THREE.LatheGeometry([[0, 0], [0.2, 0.08], [0.24, 0.24], [0.15, 0.5], [0.06, 0.74], [0, 0.95]].map(([x, y]) => new THREE.Vector2(x, y)), 14)
  const { position } = flame.attributes
  const colors = []
  const [low, high, mix] = [new THREE.Color(0xfff2a8), new THREE.Color(0xff6a1f), new THREE.Color()]
  for (let i = 0; i < position.count; i++) colors.push(...mix.lerpColors(low, high, position.getY(i) / 0.95).toArray())
  return flame.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
}

/** Agave: una roseta de pencas. */
export function agaveGeometry() {
  const positions = []
  const colors = []
  const dark = new THREE.Color(0x4f8f88)
  const light = new THREE.Color(0xa9cdb6)
  for (let i = 0; i < 20; i++) {
    const ring = Math.floor(i / 7)
    const angle = i * 2.4
    const [s, c] = [Math.sin(angle), Math.cos(angle)]
    const reach = 0.85 - ring * 0.22
    const tall = 0.55 + ring * 0.3
    const point = (t, side) => {
      const width = side * 0.11 * Math.sin(Math.min(t * 1.5 + 0.35, 1) * Math.PI) * (1 - t * 0.6)
      return [s * reach * t + c * width, tall * t ** 0.8 + 0.02, c * reach * t - s * width]
    }
    for (let n = 0; n < 3; n++) {
      const [a, b] = [n / 3, (n + 1) / 3]
      for (const [t, side] of [[a, -1], [a, 1], [b, 1], [a, -1], [b, 1], [b, -1]]) {
        positions.push(...point(t, n === 2 && t === b ? 0 : side))
        const color = dark.clone().lerp(light, t)
        colors.push(color.r, color.g, color.b)
      }
    }
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((positions.length / 3) * 2), 2))
  geometry.computeVertexNormals()
  return geometry
}

// Hoja de papel picado: agujeros y flecos.
function paperMap() {
  return lettering(128, 116, (context) => {
    context.fillStyle = '#fff'
    context.fillRect(0, 0, 128, 116)
    context.globalCompositeOperation = 'destination-out'
    const hole = (x, y, r, squash = 1) => {
      context.beginPath()
      context.ellipse(x, y, r, r * squash, 0, 0, 7)
      context.fill()
    }
    for (let i = 0; i < 8; i++) hole(64 + Math.cos(i * 0.785) * 22, 50 + Math.sin(i * 0.785) * 22, 6.5)
    hole(64, 50, 9)
    for (let i = 0; i < 6; i++) for (const y of [14, 88]) hole(14 + i * 20, y, 5)
    for (const x of [18, 110]) for (const y of [36, 64]) hole(x, y, 7, 1.4)
    for (let i = 0; i < 9; i++) {
      context.beginPath()
      context.moveTo(i * 16 - 8, 117)
      context.lineTo(i * 16, 102)
      context.lineTo(i * 16 + 8, 117)
      context.fill()
    }
  })
}

/** Decora el campo del jefe. kind sale del paisaje del nivel. Devuelve update(time). */
export function addArena(scene, kind, box, random) {
  shared.clear()
  const tools = prepare(scene, box, random)
  const update = ARENAS[kind]({ ...tools, box })
  scene.add(bake(tools.still))
  return update ?? (() => {})
}
