import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { tint } from './assembler.js'
import { box } from './geometry.js'
import { texture } from './textures.js'

const OLIVE = 0x6f7f3c
const DARK = 0x3a4327
const YELLOW = 0xffc233

/** Caja metálica de munición, abierta y con las balas asomando. Su base está en y = -0.3. */
export function ammoGeometry() {
  const pieces = []
  const add = (geometry, color) => {
    const loose = geometry.index ? geometry.toNonIndexed() : geometry
    pieces.push(tint(loose, color))
  }
  const block = (width, height, depth, color, x, y, z, round = 0.012) => add(box(width, height, depth, { round, tile: 0.35 }).translate(x, y, z), color)
  block(0.62, 0.34, 0.34, OLIVE, 0, -0.13, 0, 0.025)
  // Nervios, franja y cierres.
  for (const x of [-0.2, 0, 0.2]) block(0.03, 0.3, 0.365, DARK, x, -0.13, 0)
  block(0.632, 0.07, 0.352, YELLOW, 0, -0.09, 0)
  for (const side of [-1, 1]) {
    block(0.05, 0.1, 0.03, 0xc9cdd1, side * 0.13, 0.02, 0.18)
    add(new THREE.TorusGeometry(0.07, 0.012, 8, 18, Math.PI).rotateZ(-side * Math.PI / 2).translate(side * 0.315, -0.06, 0), DARK)
  }
  // La tapa, levantada por detrás.
  add(box(0.64, 0.05, 0.36, { round: 0.015, tile: 0.35 }).translate(0, 0, 0.18).rotateX(-1.95).translate(0, 0.055, -0.17), OLIVE)
  for (let i = 0; i < 8; i++) {
    for (const z of [-0.085, 0, 0.085]) {
      const x = -0.245 + i * 0.07
      add(new THREE.CylinderGeometry(0.026, 0.026, 0.14, 12).translate(x, 0.08, z), 0xe0a93c)
      add(new THREE.CylinderGeometry(0.006, 0.022, 0.07, 12).translate(x, 0.185, z), 0xc06a35)
    }
  }
  return mergeGeometries(pieces)
}

export const ammoMaterial = (reflections) => new THREE.MeshStandardMaterial({
  vertexColors: true, roughness: 0.42, metalness: 0.45, bumpScale: 0.6, envMap: reflections, emissive: 0x2b2a10, emissiveIntensity: 0.5, ...texture('gunmetal'),
})
