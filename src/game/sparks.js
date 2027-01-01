import * as THREE from 'three'

const TRAILS = 48
const BITS = 160
const HOLES = 90
const SPEED = 230 // metros por segundo de un trazo
const LENGTH = 3.4
const UP = new THREE.Vector3(0, 0, 1)
const COLORS = { spark: [0xfff1a8, 0xffb13d], rock: [0xb9a88c, 0x8a7c68], soft: [0xffffff, 0xffc233] }

/** Lo que dejan los disparos en el aire y en la roca: trazos, chispas, esquirlas y agujeros. */
export function createSparks(scene, calm) {
  const many = (geometry, material, count) => {
    const mesh = new THREE.InstancedMesh(geometry, material, count)
    mesh.frustumCulled = false
    mesh.count = 0
    scene.add(mesh)
    return mesh
  }
  const trailMesh = many(
    new THREE.CylinderGeometry(0.012, 0.004, 1, 6, 1).rotateX(Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: 0xffe7a0, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }),
    TRAILS,
  )
  const bitMesh = many(new THREE.OctahedronGeometry(1), new THREE.MeshBasicMaterial(), BITS)
  bitMesh.setColorAt(0, new THREE.Color())
  const holeMesh = many(
    new THREE.CircleGeometry(0.045, 9),
    new THREE.MeshBasicMaterial({ color: 0x17130f, transparent: true, opacity: 0.8, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }),
    HOLES,
  )
  let trails = []
  let bits = []
  let holes = 0
  const dummy = new THREE.Object3D()
  const color = new THREE.Color()
  const normalAt = new THREE.Vector3()

  function burst(at, normal, kind, count) {
    for (let i = 0; i < count; i++) {
      const spread = () => (Math.random() - 0.5) * 2
      const speed = kind === 'spark' ? 5 : 2.6
      bits.push({
        pos: new THREE.Vector3(at.x, at.y, at.z),
        vel: new THREE.Vector3(spread() + normal.x * 1.2, spread() + normal.y * 1.2 + 0.5, spread() + normal.z * 1.2).multiplyScalar(speed * (0.4 + Math.random() * 0.6)),
        size: (kind === 'spark' ? 0.014 : 0.03) * (0.6 + Math.random() * 0.8), color: COLORS[kind][i % 2], life: 0.2 + Math.random() * 0.25, age: 0,
      })
    }
    if (bits.length > BITS) bits = bits.slice(-BITS)
  }

  return {
    reset() {
      trails = []
      bits = []
      holes = 0
      holeMesh.count = 0
    },
    /** from: boca del arma. ends: dónde acaba cada bala, [{ end, normal: de la roca, soft: le ha dado a alguien }]. */
    shot(from, ends) {
      const start = new THREE.Vector3(from.x, from.y, from.z)
      const few = ends.length > 1
      for (const { end, normal, soft } of ends) {
        const way = new THREE.Vector3(end.x, end.y, end.z).sub(start)
        trails.push({ start, way: way.clone().normalize(), length: way.length(), gone: 0 })
        if (soft) burst(end, way.clone().normalize().negate(), 'soft', few ? 3 : 7)
        if (!normal) continue
        burst(end, normal, 'spark', few ? 2 : 4)
        burst(end, normal, 'rock', few ? 2 : 5)
        dummy.position.set(end.x + normal.x * 0.006, end.y + normal.y * 0.006, end.z + normal.z * 0.006)
        dummy.quaternion.setFromUnitVectors(UP, normalAt.set(normal.x, normal.y, normal.z))
        dummy.scale.setScalar(few ? 0.6 : 1)
        dummy.updateMatrix()
        holeMesh.setMatrixAt(holes % HOLES, dummy.matrix)
        holes += 1
        holeMesh.count = Math.min(holes, HOLES)
        holeMesh.instanceMatrix.needsUpdate = true
      }
      if (trails.length > TRAILS) trails = trails.slice(-TRAILS)
      if (calm) bits = []
    },
    update(dt) {
      for (const trail of trails) trail.gone += SPEED * dt
      trails = trails.filter(({ gone, length }) => gone - LENGTH < length)
      trails.forEach(({ start, way, length, gone }, i) => {
        const [tail, head] = [Math.max(gone - LENGTH, 0), Math.min(gone, length)]
        dummy.position.copy(start).addScaledVector(way, (tail + head) / 2)
        dummy.quaternion.setFromUnitVectors(UP, way)
        dummy.scale.set(1, 1, Math.max(head - tail, 0.001))
        dummy.updateMatrix()
        trailMesh.setMatrixAt(i, dummy.matrix)
      })
      trailMesh.count = trails.length
      trailMesh.instanceMatrix.needsUpdate = true

      for (const bit of bits) {
        bit.age += dt
        bit.vel.y -= 12 * dt
        bit.pos.addScaledVector(bit.vel, dt)
      }
      bits = bits.filter(({ age, life }) => age < life)
      bits.forEach(({ pos, size, age, life, color: tone }, i) => {
        dummy.position.copy(pos)
        dummy.rotation.set(age * 20, age * 14, 0)
        dummy.scale.setScalar(size * (1 - age / life))
        dummy.updateMatrix()
        bitMesh.setMatrixAt(i, dummy.matrix)
        bitMesh.setColorAt(i, color.set(tone))
      })
      bitMesh.count = bits.length
      bitMesh.instanceMatrix.needsUpdate = true
      bitMesh.instanceColor.needsUpdate = true
    },
  }
}
