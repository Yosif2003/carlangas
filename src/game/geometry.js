import * as THREE from 'three'

/**
 * Une secciones ovaladas a lo largo de -z, como un tubo que cambia de forma.
 * sections: [{ z, rx, ry, x?, y?, power? }]; con power > 2 la sección es más cuadrada.
 */
export function loft(sections, radial = 18) {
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
      positions.push(
        x + rx * Math.sign(c) * Math.abs(c) ** (2 / power),
        y + ry * Math.sign(s) * Math.abs(s) ** (2 / power),
        z,
      )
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
