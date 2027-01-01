import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

const placement = new THREE.Object3D()
// Detalles tan pequeños que su sombra no se nota.
const SHADOWLESS = ['paint', 'lens', 'team']

const loose = (geometry, keep) => {
  const piece = geometry.index ? geometry.toNonIndexed() : geometry
  for (const name of Object.keys(piece.attributes)) if (!keep.includes(name)) piece.deleteAttribute(name)
  return piece
}

function merge(geometries, material, castShadow = true) {
  const mesh = new THREE.Mesh(mergeGeometries(geometries), material)
  mesh.castShadow = castShadow
  mesh.receiveShadow = true
  return mesh
}

/** Copia de un grupo suelto que ya no cambiará por dentro, con una malla por material. */
export function bake(group) {
  group.updateMatrixWorld(true)
  const pieces = new Map()
  group.traverse(({ geometry, material, matrixWorld }) => {
    if (!geometry) return
    const piece = loose(geometry.clone(), ['position', 'normal', 'uv']).applyMatrix4(matrixWorld)
    pieces.set(material, [...(pieces.get(material) ?? []), piece])
  })
  const baked = new THREE.Group()
  for (const [material, list] of pieces) baked.add(merge(list, material))
  return baked
}

/**
 * Reúne muchas piezas y las funde por articulación y material: un cuerpo tiene más
 * de cien, pero se dibuja con unas pocas mallas.
 */
export function createAssembler(materials) {
  const groups = new Map()

  return {
    /** at: [x, y, z]; turn: [x, y, z] en radianes. */
    add(joint, name, geometry, at = [0, 0, 0], turn = [0, 0, 0]) {
      placement.position.set(...at)
      placement.rotation.set(...turn)
      placement.updateMatrix()
      const keep = ['position', 'normal', 'uv', ...(name === 'paint' ? ['color'] : [])]
      const piece = loose(geometry, keep).applyMatrix4(placement.matrix)
      if (!groups.has(joint)) groups.set(joint, new Map())
      const pieces = groups.get(joint)
      pieces.set(name, [...(pieces.get(name) ?? []), piece])
    },
    finish() {
      for (const [joint, pieces] of groups) {
        for (const [name, list] of pieces) {
          joint.add(merge(list, materials[name], !SHADOWLESS.includes(name)))
        }
      }
    },
  }
}

/** Da un color fijo a una pieza del material 'paint'. */
export function tint(geometry, color) {
  const { r, g, b } = new THREE.Color(color)
  const { count } = geometry.attributes.position
  const colors = new Float32Array(count * 3)
  for (let i = 0; i < count; i++) colors.set([r, g, b], i * 3)
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3))
  return geometry
}
