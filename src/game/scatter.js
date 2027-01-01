import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { ammoGeometry, ammoMaterial } from './ammoBox.js'
import { tint } from './assembler.js'
import { BOSSES } from './bosses.js'
import { createPickups } from './pickups.js'

const MAX = { arrow: 40, boss: 24 }
const WAVES = 4

const merged = (...pieces) => mergeGeometries(pieces.map((piece) => {
  const loose = piece.index ? piece.toNonIndexed() : piece
  loose.deleteAttribute('uv')
  return loose
}))

// Moneda con canto y una C en relieve a cada lado.
function coinGeometry() {
  const letter = (side) => tint(new THREE.TorusGeometry(0.13, 0.026, 6, 20, Math.PI * 1.5).rotateZ(Math.PI / 4).translate(0, 0, side * 0.03), 0xfff0a8)
  return merged(
    tint(new THREE.CylinderGeometry(0.27, 0.27, 0.05, 28).rotateX(Math.PI / 2), 0xffc233),
    tint(new THREE.TorusGeometry(0.262, 0.03, 8, 30), 0xe59a14), letter(1), letter(-1),
  )
}

function heartGeometry() {
  const shape = new THREE.Shape()
  shape.moveTo(0, -0.28)
  shape.bezierCurveTo(-0.36, -0.02, -0.3, 0.27, -0.13, 0.27)
  shape.bezierCurveTo(-0.05, 0.27, 0, 0.21, 0, 0.14)
  shape.bezierCurveTo(0, 0.21, 0.05, 0.27, 0.13, 0.27)
  shape.bezierCurveTo(0.3, 0.27, 0.36, -0.02, 0, -0.28)
  return new THREE.ExtrudeGeometry(shape, { depth: 0.08, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.04, bevelSegments: 4, curveSegments: 14 })
    .translate(0, 0, -0.04)
}

// Flecha que vuela hacia -z.
function arrowGeometry() {
  const feathers = [0, 1, 2].map((i) => tint(new THREE.BoxGeometry(0.004, 0.06, 0.15).translate(0, 0.035, 0.3).rotateZ((i * Math.PI * 2) / 3), 0xf4512c))
  return merged(
    tint(new THREE.CylinderGeometry(0.014, 0.014, 0.8, 8).rotateX(Math.PI / 2), 0x8a5f38),
    tint(new THREE.ConeGeometry(0.036, 0.13, 8).rotateX(-Math.PI / 2).translate(0, 0, -0.45), 0xd5dbe0), ...feathers,
  )
}

// Balón blanco con doce manchas negras.
function ballGeometry() {
  const spots = []
  const { position: corners } = new THREE.IcosahedronGeometry(1).attributes
  for (let i = 0; i < corners.count; i++) spots.push(new THREE.Vector3().fromBufferAttribute(corners, i).normalize())
  const ball = new THREE.IcosahedronGeometry(0.3, 7)
  const { position } = ball.attributes
  const colors = new Float32Array(position.count * 3)
  const middle = new THREE.Vector3()
  const point = new THREE.Vector3()
  for (let i = 0; i < position.count; i += 3) {
    middle.set(0, 0, 0)
    for (let k = i; k < i + 3; k++) middle.add(point.fromBufferAttribute(position, k))
    middle.normalize()
    colors.fill(spots.some((spot) => spot.dot(middle) > 0.94) ? 0.02 : 0.95, i * 3, i * 3 + 9)
  }
  ball.setAttribute('color', new THREE.BufferAttribute(colors, 3))
  return ball
}

const paddle = (x, y, z) => new THREE.SphereGeometry(1, 16, 12).scale(x, y, z)

// Lo que lanza cada jefe, del tamaño que tiene en shots.js.
const MISSILES = {
  ball: ballGeometry,
  // Disco de vinilo.
  disc: () => merged(
    tint(new THREE.CylinderGeometry(0.36, 0.36, 0.04, 36), 0x17171c),
    ...[0.3, 0.24, 0.18].map((r) => tint(new THREE.TorusGeometry(r, 0.008, 6, 36).rotateX(Math.PI / 2).translate(0, 0.021, 0), 0x55555f)),
    tint(new THREE.CylinderGeometry(0.12, 0.12, 0.05, 28), 0xff4fa0), tint(new THREE.CylinderGeometry(0.02, 0.02, 0.06, 12), 0xfff1d0),
  ),
  // Dos corcheas unidas.
  note: () => merged(...[-1, 1].flatMap((side) => [
    tint(paddle(0.15, 0.11, 0.09).rotateZ(0.35).translate(side * 0.16 - 0.06, -0.2, 0), 0xffc233),
    tint(new THREE.CylinderGeometry(0.026, 0.026, 0.5, 10).translate(side * 0.16 + 0.06, 0.03, 0), 0xffc233),
  ]), tint(new THREE.BoxGeometry(0.37, 0.1, 0.07).translate(0.06, 0.27, 0), 0xf4512c)),
  bone: () => merged(
    tint(new THREE.CylinderGeometry(0.07, 0.07, 0.46, 16).rotateX(Math.PI / 2), 0xfbf3e0),
    ...[-1, 1].flatMap((end) => [-1, 1].map((side) => tint(paddle(0.095, 0.085, 0.095).translate(side * 0.075, 0, end * 0.26), 0xfbf3e0))),
  ),
  log: () => merged(
    tint(new THREE.CylinderGeometry(0.17, 0.17, 0.62, 20).rotateZ(Math.PI / 2), 0x8a5f38),
    ...[-1, 1].flatMap((side) => [0.155, 0.1, 0.05].map((r, i) =>
      tint(new THREE.CylinderGeometry(r, r, 0.012, 20).rotateZ(Math.PI / 2).translate(side * (0.312 + i * 0.006), 0, 0), i % 2 ? 0xa87546 : 0xe0b981))),
  ),
  shoe: () => merged(
    tint(paddle(0.13, 0.05, 0.3).translate(0, -0.09, 0), 0xffffff), tint(paddle(0.115, 0.11, 0.27).translate(0, 0, 0.01), 0x2f7fe0),
    tint(paddle(0.11, 0.17, 0.13).translate(0, 0.08, -0.13), 0x2f7fe0),
    ...[0, 1, 2].map((i) => tint(new THREE.BoxGeometry(0.13, 0.018, 0.03).rotateX(0.4).translate(0, 0.12 - i * 0.02, i * 0.07), 0xffffff)),
    ...[-1, 1].map((side) => tint(new THREE.BoxGeometry(0.012, 0.03, 0.24).rotateX(-0.35).translate(side * 0.112, 0, 0.02), 0xffc233)),
  ),
  // Una factura, con sus renglones.
  bill: () => merged(
    tint(new THREE.BoxGeometry(0.42, 0.02, 0.56), 0xfffdf3), tint(new THREE.BoxGeometry(0.3, 0.026, 0.05).translate(0, 0, -0.2), 0xe2344a),
    ...[-0.1, -0.02, 0.06].map((z) => tint(new THREE.BoxGeometry(0.3, 0.025, 0.02).translate(0, 0, z), 0x77808a)),
    tint(new THREE.BoxGeometry(0.14, 0.026, 0.06).translate(0.08, 0, 0.19), 0x2f9e5b),
  ),
  heart: heartGeometry,
}
// Cómo gira en el aire cada cosa; lo que no está aquí rueda hacia delante.
const FLAT = ['disc', 'bill']
const UPRIGHT = ['heart', 'note']

/**
 * Lo que hay suelto por el nivel y lo que vuela: monedas, corazones, munición, flechas, lo que
 * lanza el jefe y sus ondas. shots es lo que devuelve createShots; armed, si alguien lleva armas.
 */
export function createScatter(scene, level, shots, reflections, armed) {
  const pickups = createPickups(level, armed)
  const metal = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.28, metalness: 0.75, envMap: reflections, emissive: 0x6b4200, emissiveIntensity: 0.55 })
  const red = new THREE.MeshStandardMaterial({ color: 0xef3340, roughness: 0.25, emissive: 0x7a0d14, emissiveIntensity: 0.7 })
  const matte = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55 })
  const many = (geometry, material, count) => {
    const mesh = new THREE.InstancedMesh(geometry, material, Math.max(count, 1))
    mesh.castShadow = true
    mesh.frustumCulled = false
    mesh.count = 0
    scene.add(mesh)
    return mesh
  }
  const of = (kind) => pickups.items.filter((item) => item.kind === kind)
  const loose = [
    { mesh: many(coinGeometry(), metal, of('coin').length), items: of('coin'), spin: 2.6 },
    { mesh: many(heartGeometry(), red, of('heart').length), items: of('heart'), spin: 1.5 },
    ...(of('ammo').length ? [{ mesh: many(ammoGeometry(), ammoMaterial(reflections), of('ammo').length), items: of('ammo'), spin: 0.8 }] : []),
  ]
  const missile = level.boss && BOSSES[level.boss.id].shot
  const flying = {
    arrow: many(arrowGeometry(), matte, MAX.arrow),
    ...(missile && { [missile]: many(MISSILES[missile](), missile === 'heart' ? red : matte, MAX.boss) }),
  }
  const waveMaterial = new THREE.MeshBasicMaterial({
    color: 0xffc233, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false, fog: false,
  })
  const waves = Array.from({ length: level.boss ? WAVES : 0 }, () => {
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 0.5, 72, 1, true).translate(0, 0.25, 0), waveMaterial)
    mesh.visible = false
    scene.add(mesh)
    return mesh
  })
  const dummy = new THREE.Object3D()
  const ahead = new THREE.Vector3()

  return {
    pickups,
    /** Esconde lo que se recoge mientras presentan al jefe. */
    hidePickups(hidden) {
      for (const { mesh } of loose) mesh.visible = !hidden
    },
    update(time, boss) {
      for (const { mesh, items, spin } of loose) {
        let count = 0
        for (const { x, y, z, taken } of items) {
          if (taken) continue
          dummy.position.set(x, y + Math.sin(time * 2.4 + z) * 0.07, z)
          dummy.rotation.set(0, time * spin + z, 0)
          dummy.updateMatrix()
          mesh.setMatrixAt(count++, dummy.matrix)
        }
        mesh.count = count
        mesh.instanceMatrix.needsUpdate = true
      }
      const counts = Object.fromEntries(Object.keys(flying).map((kind) => [kind, 0]))
      for (const { kind, pos, vel } of shots.list) {
        if (counts[kind] >= flying[kind].instanceMatrix.count) continue
        dummy.position.copy(pos)
        const aim = Math.atan2(vel.x, vel.z)
        if (kind === 'arrow') dummy.lookAt(ahead.copy(pos).sub(vel))
        else if (FLAT.includes(kind)) dummy.rotation.set(0.12, aim + time * 12, 0.12)
        else if (UPRIGHT.includes(kind)) dummy.rotation.set(0, aim, Math.sin(time * 9 + pos.x) * 0.25)
        else dummy.rotation.set(-time * 11, aim, 0)
        dummy.updateMatrix()
        flying[kind].setMatrixAt(counts[kind]++, dummy.matrix)
      }
      for (const kind of Object.keys(flying)) {
        flying[kind].count = counts[kind]
        flying[kind].instanceMatrix.needsUpdate = true
      }
      waves.forEach((mesh, i) => {
        const wave = boss?.waves[i]
        mesh.visible = Boolean(wave)
        if (!wave) return
        mesh.position.set(wave.x, wave.y, wave.z)
        mesh.scale.set(wave.radius, 1, wave.radius)
      })
    },
  }
}
