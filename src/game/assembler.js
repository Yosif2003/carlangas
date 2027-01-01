import * as THREE from 'three'
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js'
import { clone } from 'three/addons/utils/SkeletonUtils.js'

const placement = new THREE.Object3D()
// Detalles tan pequeños que su sombra no se nota.
const SHADOWLESS = ['paint', 'lens', 'team']

// Deja solo esos atributos. Con índice, los triángulos comparten vértices y la gráfica
// trabaja la tercera parte.
const loose = (geometry, keep) => {
  for (const name of Object.keys(geometry.attributes)) if (!keep.includes(name)) geometry.deleteAttribute(name)
  return geometry.index ? geometry : mergeVertices(geometry, 1e-5)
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
 * Funde un cuerpo articulado en una malla por material sin que pierda el movimiento: cada
 * articulación hace de hueso. Así un cuerpo se dibuja con una docena de mallas y no con
 * más de cien, que es lo que frena la pantalla partida. `reach` es el radio que ocupa.
 */
export function fuse(root, reach) {
  const meshes = []
  root.traverse((object) => object.isMesh && meshes.push(object))
  const bones = [...new Set(meshes.map(({ parent }) => parent))]
  const pieces = new Map()
  for (const mesh of meshes) {
    const { material, castShadow, parent } = mesh
    mesh.updateMatrix()
    const keep = ['position', 'normal', 'uv', ...(material.vertexColors ? ['color'] : [])]
    const piece = loose(mesh.geometry.clone(), keep).applyMatrix4(mesh.matrix)
    const { count } = piece.attributes.position
    const [index, weight] = [new Uint16Array(count * 4), new Float32Array(count * 4)]
    for (let i = 0; i < count; i++) {
      index[i * 4] = bones.indexOf(parent)
      weight[i * 4] = 1
    }
    piece.setAttribute('skinIndex', new THREE.BufferAttribute(index, 4))
    piece.setAttribute('skinWeight', new THREE.BufferAttribute(weight, 4))
    const entry = pieces.get(material) ?? { castShadow, list: [] }
    entry.list.push(piece)
    pieces.set(material, entry)
    parent.remove(mesh)
  }
  // Las piezas ya están en las coordenadas de su articulación: no hay postura de reposo.
  const still = new THREE.Matrix4()
  const skeleton = new THREE.Skeleton(bones, bones.map(() => still.clone()))
  for (const [material, { castShadow, list }] of pieces) {
    const mesh = new THREE.SkinnedMesh(mergeGeometries(list), material)
    mesh.castShadow = castShadow
    mesh.receiveShadow = true
    mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, reach / 2, 0), reach)
    mesh.bind(skeleton, still)
    root.add(mesh)
  }
  return root
}

const GRAIN = 0.02 // metros
const shade = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })

/**
 * Da a un cuerpo fundido una sola malla para toda su sombra, en lugar de una por material.
 * Está oculta: quien dibuja la enseña solo mientras se calculan las sombras, y la encuentra
 * por su userData.shade.
 */
export function shadeWhole(root) {
  const casters = root.children.filter((object) => object.isSkinnedMesh && object.castShadow)
  const list = casters.map(({ geometry }) => {
    const shape = new THREE.BufferGeometry().setIndex(geometry.index)
    for (const name of ['position', 'skinIndex', 'skinWeight']) shape.setAttribute(name, geometry.getAttribute(name))
    return shape
  })
  // En una sombra no se ven detalles menores que un punto de su mapa: los vértices más
  // juntos que eso se unen y los triángulos que se quedan sin superficie sobran.
  const whole = mergeVertices(mergeGeometries(list), GRAIN)
  const kept = []
  for (let i = 0; i < whole.index.count; i += 3) {
    const corners = [0, 1, 2].map((n) => whole.index.getX(i + n))
    if (new Set(corners).size === 3) kept.push(...corners)
  }
  whole.setIndex(kept)
  const mesh = new THREE.SkinnedMesh(whole, shade)
  for (const caster of casters) caster.castShadow = false
  mesh.castShadow = true
  mesh.visible = false
  mesh.userData.shade = true
  mesh.boundingSphere = casters[0].boundingSphere.clone()
  mesh.bind(casters[0].skeleton, casters[0].bindMatrix)
  root.add(mesh)
  return root
}

/** Copia de un cuerpo fundido, con la misma geometría y articulaciones propias. */
export function copyBody(body) {
  const copy = clone(body)
  let skeleton = null
  copy.traverse((object) => {
    if (!object.isSkinnedMesh) return
    skeleton ??= object.skeleton
    object.bind(skeleton, object.bindMatrix)
  })
  return copy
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
