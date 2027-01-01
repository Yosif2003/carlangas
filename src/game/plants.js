import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { tint } from './assembler.js'
import { agaveGeometry } from './arenas.js'

// Plantas que sustituyen a los pinos en algunos paisajes. El origen está en el suelo.
const painted = (...pieces) => mergeGeometries(pieces.map(([geometry, color]) => {
  const piece = geometry.index ? geometry.toNonIndexed() : geometry
  piece.deleteAttribute('uv')
  return color === undefined ? piece : tint(piece, color)
}))
const tube = (points, radius, steps = 10) =>
  new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((point) => new THREE.Vector3(...point))), steps, radius, 9)

// Cactus de brazos, con las costillas marcadas.
function cactusGeometry() {
  const limb = (points, radius) => {
    const curve = new THREE.CatmullRomCurve3(points.map((point) => new THREE.Vector3(...point)))
    const tube = new THREE.TubeGeometry(curve, 10, radius, 16)
    const { position, normal } = tube.attributes
    for (let i = 0; i < position.count; i++) {
      const dent = i % 17 % 2 ? 0.86 : 1.06
      const inward = radius * (dent - 1)
      position.setXYZ(i, position.getX(i) + normal.getX(i) * inward, position.getY(i) + normal.getY(i) * inward, position.getZ(i) + normal.getZ(i) * inward)
    }
    return [tube, new THREE.SphereGeometry(radius, 12, 8).translate(...points.at(-1))]
  }
  const geometry = mergeGeometries([
    ...limb([[0, -0.3, 0], [0, 1.6, 0], [0, 3.4, 0]], 0.42),
    ...limb([[0, 1.3, 0], [0.85, 1.4, 0], [1.05, 2, 0], [1.05, 2.7, 0]], 0.26),
    ...limb([[0, 1.8, 0], [-0.75, 1.9, 0.1], [-0.95, 2.4, 0.1], [-0.95, 3, 0.1]], 0.23),
  ])
  geometry.computeVertexNormals()
  return geometry
}

// Cerezo en flor: tronco torcido y nubes de pétalos.
const blossomGeometry = () => painted(
  [tube([[0, -0.4, 0], [0.12, 0.9, 0], [-0.05, 1.8, 0.05], [0.15, 2.6, 0]], 0.17), 0x6b4a40],
  [tube([[0, 1.5, 0], [-0.5, 2.1, 0.1], [-0.95, 2.5, 0.1]], 0.09, 6), 0x6b4a40],
  ...[[0.1, 3.1, 0, 1.15], [-0.95, 2.75, 0.15, 0.8], [0.95, 2.7, -0.25, 0.85], [0.1, 2.75, 0.85, 0.75], [-0.2, 2.8, -0.85, 0.75]].map(([x, y, z, r], i) => {
    const blob = new THREE.IcosahedronGeometry(r, i ? 1 : 2)
    const { position } = blob.attributes
    for (let n = 0; n < position.count; n++) {
      const [a, b, c] = [position.getX(n), position.getY(n), position.getZ(n)]
      const swell = 1 + Math.sin(a * 7 + i) * Math.sin(b * 6) * Math.sin(c * 7 + i) * 0.16
      position.setXYZ(n, a * swell, b * swell * 0.8, c * swell)
    }
    blob.computeVertexNormals()
    return [blob.translate(x, y, z), [0xffb3cb, 0xffc9d9, 0xf79dbb][i % 3]]
  }),
)

const palmGeometry = () => painted(
  [tube([[0, -0.3, 0], [0.15, 1.5, 0], [0.5, 3, 0], [1, 4.2, 0]], 0.16, 8), 0xa07a50],
  ...Array.from({ length: 8 }, (_, i) => {
    const angle = (i / 8) * Math.PI * 2
    const [s, c] = [Math.sin(angle), Math.cos(angle)]
    const leaf = new THREE.PlaneGeometry(1, 1, 2, 6)
    const { position } = leaf.attributes
    for (let n = 0; n < position.count; n++) {
      const [side, t] = [position.getX(n) * 2, position.getY(n) + 0.5]
      const wide = Math.sin(Math.min(t * 1.2 + 0.1, 1) * Math.PI) * 0.34 * side
      position.setXYZ(n, 1 + s * t * 2.1 + c * wide, 4.2 + t * 0.9 - t * t * 1.9 - Math.abs(wide) * 0.5, c * t * 2.1 - s * wide)
    }
    leaf.computeVertexNormals()
    return [leaf, i % 2 ? 0x3f9e52 : 0x57b45c]
  }),
  ...[0, 1, 2].map((i) => [new THREE.SphereGeometry(0.15, 7, 5).translate(1 + Math.sin(i * 2.1) * 0.2, 4.05, Math.cos(i * 2.1) * 0.2), 0x6b4526]),
)

const crystalGeometry = () => painted(...[[0, 0, 1.15, 0.42, 0], [0.5, 0.2, 0.75, 0.28, -0.35], [-0.45, 0.25, 0.85, 0.3, 0.3], [0.1, -0.5, 0.6, 0.24, 0.1]].map(([x, z, tall, r, lean]) =>
  [new THREE.OctahedronGeometry(1).scale(r, tall * 1.5, r).rotateZ(lean).translate(x, tall * 0.9, z), 0xffffff]))

// Columna de un templo, rota o entera según le toque.
const pillarGeometry = () => painted(
  [new THREE.BoxGeometry(1.3, 0.35, 1.3).translate(0, 0.1, 0), 0xf3ead6],
  [(() => {
    const shaft = new THREE.CylinderGeometry(0.42, 0.5, 4.2, 32, 1).translate(0, 2.35, 0)
    const { position } = shaft.attributes
    for (let i = 0; i < position.count; i++) if (i % 2) position.setXYZ(i, position.getX(i) * 0.88, position.getY(i), position.getZ(i) * 0.88)
    shaft.computeVertexNormals()
    return shaft
  })(), 0xfffaf0],
  [new THREE.CylinderGeometry(0.66, 0.45, 0.3, 24).translate(0, 4.6, 0), 0xe7b43a],
  [new THREE.BoxGeometry(1.4, 0.28, 1.4).translate(0, 4.9, 0), 0xf3ead6],
)

/** shine: cuánto brilla por sí sola. */
export const PLANTS = {
  cactus: { shape: cactusGeometry, plain: true },
  agave: { shape: agaveGeometry, size: 1.5 },
  blossom: { shape: blossomGeometry },
  palm: { shape: palmGeometry },
  crystal: { shape: crystalGeometry, shine: 0.45 },
  pillar: { shape: pillarGeometry },
}
