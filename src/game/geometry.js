import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

/**
 * Une secciones ovaladas a lo largo de -z, como un tubo que cambia de forma.
 * sections: [{ z, rx, ry, x?, y?, power? }]; con power > 2 la sección es más cuadrada.
 * warp(x, y, z) devuelve cuánto se hincha cada punto, para hacer pliegues.
 */
export function loft(sections, radial = 18, warp = () => 0) {
  const positions = []
  const uvs = []
  const indices = []
  const first = sections[0].z
  const span = first - sections.at(-1).z
  const ring = radial + 1

  for (const { z, rx, ry, x = 0, y = 0, power = 2 } of sections) {
    for (let j = 0; j <= radial; j++) {
      const angle = (j / radial) * Math.PI * 2
      const c = Math.cos(angle)
      const s = Math.sin(angle)
      const dx = rx * Math.sign(c) * Math.abs(c) ** (2 / power)
      const dy = ry * Math.sign(s) * Math.abs(s) ** (2 / power)
      const swell = 1 + warp(x + dx, y + dy, z)
      positions.push(x + dx * swell, y + dy * swell, z)
      uvs.push(j / radial, (first - z) / span)
    }
  }
  for (let i = 0; i < sections.length - 1; i++) {
    for (let j = 0; j < radial; j++) {
      const a = i * ring + j
      indices.push(a, a + ring, a + 1, a + 1, a + ring, a + ring + 1)
    }
  }
  // Tapas.
  for (const [i, flip] of [[0, false], [sections.length - 1, true]]) {
    const { z, x = 0, y = 0 } = sections[i]
    const center = positions.length / 3
    positions.push(x, y, z)
    uvs.push(0.5, i ? 1 : 0)
    for (let j = 0; j < radial; j++) {
      const a = i * ring + j
      indices.push(center, flip ? a + 1 : a, flip ? a : a + 1)
    }
  }

  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()

  // El principio y el final de cada anillo son el mismo punto: comparten normal.
  const normal = geometry.attributes.normal
  const a = new THREE.Vector3()
  const b = new THREE.Vector3()
  for (let i = 0; i < sections.length; i++) {
    const start = i * ring
    a.fromBufferAttribute(normal, start).add(b.fromBufferAttribute(normal, start + radial)).normalize()
    normal.setXYZ(start, a.x, a.y, a.z)
    normal.setXYZ(start + radial, a.x, a.y, a.z)
  }
  return geometry
}

/** Coloca la textura en metros, para que tenga el mismo tamaño en todas las cajas. */
export function textureInMeters(geometry, meters, { x: ox, y: oy, z: oz }, along = 'x') {
  const { position, normal, uv } = geometry.attributes
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i) + ox
    const y = position.getY(i) + oy
    const z = position.getZ(i) + oz
    const flat = Math.abs(normal.getY(i)) > 0.5
    const facingX = Math.abs(normal.getX(i)) > 0.5
    let pair = [x, y]
    if (flat) pair = along === 'z' ? [z, x] : [x, z]
    else if (facingX) pair = [z, y]
    uv.setXY(i, pair[0] / meters, pair[1] / meters)
  }
  return geometry
}

// Añade secciones intermedias siguiendo una curva suave.
function refine(sections, steps) {
  const keys = ['y', 'rx', 'rz', 'x', 'z', 'power']
  const value = (i, key) => sections[Math.min(Math.max(i, 0), sections.length - 1)][key] ?? (key === 'power' ? 2 : 0)
  const result = []
  for (let i = 0; i < sections.length - 1; i++) {
    for (let n = 0; n < steps; n++) {
      const t = n / steps
      result.push(Object.fromEntries(keys.map((key) => {
        const [a, b, c, d] = [-1, 0, 1, 2].map((offset) => value(i + offset, key))
        return [key, b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)))]
      })))
    }
  }
  return [...result, sections.at(-1)]
}

/**
 * Como loft, pero vertical: sections va de arriba abajo, [{ y, rx, rz, x?, z?, power? }].
 * La textura se repite cada `tile` metros y `folds` arruga la tela.
 */
export function column(sections, { tile = 0.3, radial = 24, steps = 3, folds = 0 } = {}) {
  const fine = refine(sections, steps)
  const geometry = loft(
    fine.map(({ y, rx, rz, x, z, power }) => ({ z: y, rx: Math.max(rx, 0.001), ry: Math.max(rz, 0.001), x, y: -(z ?? 0), power })),
    radial,
    folds ? (x, depth, y) => folds * (
      Math.sin(y * 58 + Math.sin(x * 52 + y * 13) * 2.2 - depth * 46) * 0.5 + Math.sin(y * 27 - x * 48 - depth * 37) * 0.5
    ) : undefined,
  ).rotateX(-Math.PI / 2)
  const girth = fine.reduce((sum, { rx, rz }) => sum + rx + rz, 0) * (Math.PI / fine.length)
  return scaleUv(geometry, Math.max(Math.round(girth / tile), 1), (fine[0].y - fine.at(-1).y) / tile)
}

function scaleUv(geometry, u, v) {
  const { uv } = geometry.attributes
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * u, uv.getY(i) * v)
  return geometry
}

/** Caja de cantos redondeados, con la textura en metros. */
export const box = (width, height, depth, { round = 0.006, tile = 0.25 } = {}) => textureInMeters(
  // Las piezas pequeñas no necesitan tantos polígonos.
  new RoundedBoxGeometry(width, height, depth, Math.max(width, height, depth) > 0.15 ? 2 : 1, Math.min(round, width / 2.1, height / 2.1, depth / 2.1)),
  tile, { x: 0, y: 0, z: 0 },
)

/**
 * Silueta vista de lado, recortada en una plancha de `width` metros con los cantos matados.
 * points: [[adelante, arriba], …] en metros; holes, los huecos, igual. Un punto con cuatro
 * números es una curva: los dos primeros son su punto de control.
 */
export function slab(points, width, { bevel = 0.0015, holes = [], tile = 0.12, x = 0 } = {}) {
  const trace = (path, [first, ...rest]) => {
    path.moveTo(...first.slice(-2))
    for (const point of rest) path[point.length === 4 ? 'quadraticCurveTo' : 'lineTo'](...point)
    path.closePath()
    return path
  }
  const shape = trace(new THREE.Shape(), points)
  shape.holes = holes.map((hole) => trace(new THREE.Path(), hole))
  const depth = Math.max(width - bevel * 2, 0.0005)
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 2, curveSegments: 10,
  }).translate(0, 0, -depth / 2).rotateY(Math.PI / 2).translate(x, 0, 0)
  return textureInMeters(geometry, tile, { x: 0, y: 0, z: 0 }, 'z')
}

/** Perfil visto de frente, [[x, arriba], …], estirado a lo largo del cañón de `from` a `to` metros. */
export function bar(points, from, to, { bevel = 0.001, holes = [], tile = 0.12 } = {}) {
  const shape = new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)))
  shape.holes = holes.map((hole) => new THREE.Path(hole.map(([x, y]) => new THREE.Vector2(x, y))))
  const depth = Math.max(to - from - bevel * 2, 0.0005)
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 2,
  }).translate(0, 0, -to + bevel)
  return textureInMeters(geometry, tile, { x: 0, y: 0, z: 0 }, 'z')
}

/** Cilindro a lo largo del cañón: de `from` a `to` metros hacia delante, a una altura. */
export const tube = (from, to, radius, height, { end = radius, x = 0, sides = 20, tile = 0.12 } = {}) => {
  const geometry = new THREE.CylinderGeometry(end, radius, to - from, sides).rotateX(-Math.PI / 2).translate(x, height, -(from + to) / 2)
  const { uv } = geometry.attributes
  for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getY(i) * (to - from)) / tile, uv.getX(i) * 0.6)
  return geometry
}

/** Placa vertical curvada, como la de un chaleco: los lados se van hacia +z. */
export function panel(width, height, depth, { bend = 0, tile = 0.25, power = 6 } = {}) {
  const [rx, rz, top] = [width / 2, depth / 2, height / 2]
  const end = (sign) => [
    { y: sign * top, rx: rx * 0.9, rz: rz * 0.35, power }, { y: sign * (top - height * 0.02), rx: rx * 0.97, rz: rz * 0.8, power },
    { y: sign * (top - height * 0.07), rx, rz, power },
  ]
  const geometry = column([...end(1), ...end(-1).reverse()], { radial: 36, steps: 1 })
  const { position } = geometry.attributes
  for (let i = 0; i < position.count; i++) position.setZ(i, position.getZ(i) + bend * position.getX(i) ** 2)
  geometry.computeVertexNormals()
  return textureInMeters(geometry, tile, { x: 0, y: 0, z: 0 })
}

/**
 * Tubo que sigue una curva: correas, cables y coletas. radius(t) puede variar a lo
 * largo, y `wide` lo aplana ensanchándolo en x.
 */
export function sweep(points, radius, { wide = 1, steps = 16, radial = 8, tile = 0.2 } = {}) {
  const curve = new THREE.CatmullRomCurve3(points.map((point) => new THREE.Vector3(...point)))
  const geometry = new THREE.TubeGeometry(curve, steps, 1, radial)
  const { position } = geometry.attributes
  const size = typeof radius === 'function' ? radius : () => radius
  const center = new THREE.Vector3()
  for (let i = 0, v = 0; i <= steps; i++) {
    curve.getPointAt(i / steps, center)
    const r = size(i / steps)
    for (let j = 0; j <= radial; j++, v++) {
      position.setXYZ(
        v,
        center.x + (position.getX(v) - center.x) * r * wide,
        center.y + (position.getY(v) - center.y) * r,
        center.z + (position.getZ(v) - center.z) * r,
      )
    }
  }
  geometry.computeVertexNormals()
  return scaleUv(geometry, curve.getLength() / tile, 1)
}

/** Lámina curva: at(u, v) da el punto [x, y, z], con u y v de 0 a 1. Se ve por donde u va a la derecha. */
export function sheet(across, down, at) {
  const geometry = new THREE.PlaneGeometry(1, 1, across, down)
  const { position, uv } = geometry.attributes
  for (let i = 0; i < position.count; i++) position.setXYZ(i, ...at(uv.getX(i), uv.getY(i)))
  geometry.computeVertexNormals()
  return geometry
}

/** Gira la textura para que el pelo vaya a lo largo de la pieza. */
export function strands(geometry) {
  const { uv } = geometry.attributes
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getY(i), uv.getX(i) * 0.5)
  return geometry
}

export const ellipsoid = (x, y, z, across = 20, down = 14) =>
  new THREE.SphereGeometry(1, across, down).scale(x, y, z)
