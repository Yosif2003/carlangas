import * as THREE from 'three'
import { bake } from './assembler.js'

const ROWS = 5
const SHIRTS = [0xf4512c, 0xffc233, 0x2f78c4, 0xfff1d0, 0x3f9e52, 0xc4202b, 0x8f4fd0]
const SKINS = [0xe0ac86, 0xc28a5e, 0x8d5a3b, 0xf0c8a8]

/**
 * El estadio del jefe: líneas del campo, porterías, focos y una grada a cada lado que salta.
 * field es la caja del césped. Solo decoración: no se choca con nada.
 */
export function addStadium(scene, { min, max }, random) {
  const top = max.y
  const [width, depth] = [max.x - min.x, max.z - min.z]
  const center = { x: (min.x + max.x) / 2, z: (min.z + max.z) / 2 }
  const white = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6 })
  const concrete = new THREE.MeshStandardMaterial({ color: 0xa7a49e, roughness: 0.95, flatShading: true })
  const steel = new THREE.MeshStandardMaterial({ color: 0x4d5a63, roughness: 0.6, metalness: 0.4 })
  const parts = new THREE.Group()
  const add = (geometry, material, x, y, z) => {
    const mesh = new THREE.Mesh(geometry, material)
    mesh.position.set(x, y, z)
    parts.add(mesh)
    return mesh
  }

  // Franjas de césped cortado en los dos sentidos.
  const stripe = new THREE.MeshStandardMaterial({ color: 0xc8f08a, roughness: 1, transparent: true, opacity: 0.16, depthWrite: false })
  const stripes = new THREE.Group()
  for (let i = 0; i < 8; i += 2) {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, depth / 8).rotateX(-Math.PI / 2), stripe)
    mesh.position.set(center.x, top + 0.012, min.z + (i + 0.5) * (depth / 8))
    mesh.receiveShadow = true
    stripes.add(mesh)
  }
  scene.add(stripes)

  // Líneas de cal.
  const chalk = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, polygonOffset: true, polygonOffsetFactor: -3 })
  const lines = new THREE.Group()
  const line = (geometry, x, z) => {
    const mesh = new THREE.Mesh(geometry.rotateX(-Math.PI / 2), chalk)
    mesh.position.set(x, top + 0.02, z)
    lines.add(mesh)
  }
  const inner = { x: width / 2 - 1.2, z: depth / 2 - 1.2 }
  const frame = (w, d, z) => {
    for (const side of [-1, 1]) {
      line(new THREE.PlaneGeometry(0.14, d), center.x + side * w / 2, z)
      line(new THREE.PlaneGeometry(w, 0.14), center.x, z + side * d / 2)
    }
  }
  frame(inner.x * 2, inner.z * 2, center.z)
  line(new THREE.PlaneGeometry(inner.x * 2, 0.14), center.x, center.z)
  line(new THREE.RingGeometry(4.4, 4.54, 64), center.x, center.z)
  line(new THREE.CircleGeometry(0.22, 24), center.x, center.z)
  for (const side of [-1, 1]) frame(15, 6, center.z + side * (inner.z - 3))
  scene.add(bake(lines))

  // Porterías, con la red de hilos.
  const net = new THREE.LineBasicMaterial({ color: 0xf4f8fa, transparent: true, opacity: 0.5 })
  for (const side of [-1, 1]) {
    const z = center.z + side * inner.z
    for (const x of [-3.4, 3.4]) add(new THREE.CylinderGeometry(0.07, 0.07, 2.5, 14), white, center.x + x, top + 1.25, z)
    add(new THREE.CylinderGeometry(0.07, 0.07, 6.94, 14).rotateZ(Math.PI / 2), white, center.x, top + 2.5, z)
    const threads = []
    const back = z + side * 1
    for (let i = 0; i <= 20; i++) {
      const x = center.x - 3.4 + i * 0.34
      threads.push(x, top + 2.5, z, x, top, back)
    }
    for (let i = 1; i < 8; i++) {
      const [y, deep] = [top + 2.5 - i * 0.31, z + side * (i / 8)]
      threads.push(center.x - 3.4, y, deep, center.x + 3.4, y, deep)
    }
    const geometry = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(threads, 3))
    scene.add(new THREE.LineSegments(geometry, net))
  }

  // Gradas, separadas del campo por el vacío, y focos en las esquinas.
  const fans = []
  for (const side of [-1, 1]) {
    const start = side * (width / 2 + 7)
    for (let row = 0; row < ROWS; row++) {
      const [x, y] = [center.x + start + side * row * 1.5, top + 0.4 + row * 0.95]
      add(new THREE.BoxGeometry(1.5, 8 + row, depth - 2), concrete, x, y - (8 + row) / 2, center.z)
      for (let i = 0; i < 26; i++) {
        if (random() < 0.12) continue
        fans.push({ x: x + (random() - 0.5) * 0.4, y, z: center.z - depth / 2 + 2 + i * ((depth - 4) / 25) + (random() - 0.5) * 0.3, side })
      }
    }
    for (const end of [-1, 1]) {
      const [x, z] = [center.x + side * (width / 2 + 5), center.z + end * (depth / 2 + 4)]
      add(new THREE.CylinderGeometry(0.22, 0.42, 34, 12), steel, x, top - 1, z)
      const panel = add(new THREE.BoxGeometry(3.6, 2, 0.3), steel, x, top + 16.6, z)
      panel.rotation.y = Math.atan2(center.x - x, center.z - z)
      for (let i = 0; i < 6; i++) {
        const lamp = add(new THREE.CylinderGeometry(0.42, 0.42, 0.16, 18).rotateX(Math.PI / 2), white, x, top + 16.6, z)
        lamp.rotation.y = panel.rotation.y
        lamp.translateX(-1.15 + (i % 3) * 1.15).translateY(i < 3 ? -0.46 : 0.46).translateZ(0.2)
      }
    }
  }
  scene.add(bake(parts))

  // El público, en tres tandas que saltan a destiempo.
  const dummy = new THREE.Object3D()
  const color = new THREE.Color()
  const body = new THREE.CapsuleGeometry(0.24, 0.55, 3, 8).translate(0, 0.55, 0)
  const face = new THREE.SphereGeometry(0.19, 10, 8).translate(0, 1.25, 0)
  const cloth = new THREE.MeshStandardMaterial({ roughness: 0.9 })
  const groups = [0, 1, 2].map((group) => {
    const members = fans.filter((_, i) => i % 3 === group)
    const crowd = new THREE.Group()
    for (const [geometry, palette] of [[body, SHIRTS], [face, SKINS]]) {
      const mesh = new THREE.InstancedMesh(geometry, cloth, members.length)
      members.forEach(({ x, y, z, side }, i) => {
        dummy.position.set(x, y, z)
        dummy.rotation.y = side * Math.PI / 2
        dummy.updateMatrix()
        mesh.setMatrixAt(i, dummy.matrix)
        mesh.setColorAt(i, color.set(palette[Math.floor(random() * palette.length)]))
      })
      mesh.frustumCulled = false
      crowd.add(mesh)
    }
    scene.add(crowd)
    return crowd
  })

  return {
    update(time) {
      groups.forEach((crowd, i) => { crowd.position.y = Math.abs(Math.sin(time * 4 + i * 1.1)) * 0.28 })
    },
  }
}
