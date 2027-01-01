import * as THREE from 'three'
import { createBikeModel } from './bikeModel.js'
import { createGunModel } from './gunModels.js'
import { createReflections, releaseTextures } from './textures.js'

// Cada pocos segundos la moto despega y vuelve a posarse, para enseñar las turbinas.
const BIKE = {
  make: createBikeModel,
  floor: 1.25,
  eye: { height: 1.35, far: 3.9, look: 0.62 },
  pose(model, clock, dt) {
    const lift = Math.min(Math.max(Math.sin(clock * 0.9) * 1.6, 0), 1)
    model.update({ vel: { x: 0, z: 0 }, grounded: lift < 0.05, riding: true }, dt)
    model.group.position.y = lift * 0.3
    model.group.rotation.y = 2.5 + clock * 0.45
  },
}
// El arma flota de lado. Las cortas se acercan para que se vean igual de bien.
const GUN = {
  make({ id, range }, reflections) {
    const model = createGunModel(id, reflections)
    const holder = new THREE.Group()
    const middle = new THREE.Box3().setFromObject(model.group)
    const size = middle.getSize(new THREE.Vector3())
    model.group.position.copy(middle.getCenter(new THREE.Vector3())).negate()
    model.mag.visible = !range || id !== 'spas'
    holder.add(model.group)
    holder.scale.setScalar(Math.min(2.3 / size.z, 1.05 / size.y))
    return { group: holder }
  },
  floor: 0,
  eye: { height: 0.25, far: 3.4, look: 0 },
  pose(model, clock) {
    model.group.rotation.set(Math.sin(clock * 0.7) * 0.09, 1.25 + clock * 0.5, 0, 'YXZ')
    model.group.position.y = Math.sin(clock * 1.1) * 0.03
  },
}

/** Escaparate: enseña una moto o un arma que flota y gira despacio. */
function createStand(container, { make, floor: wide, eye, pose }) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true })
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.shadowMap.enabled = true
  container.append(renderer.domElement)
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
  const reflections = createReflections(renderer)
  const scene = new THREE.Scene()
  scene.add(new THREE.HemisphereLight(0xdff1ff, 0x59664f, 1.8))
  const light = new THREE.DirectionalLight(0xfff0d2, 3.2)
  light.position.set(-2, 4, 2.6)
  light.castShadow = true
  light.shadow.mapSize.setScalar(1024)
  light.shadow.normalBias = 0.012
  Object.assign(light.shadow.camera, { left: -1.5, right: 1.5, top: 1.5, bottom: -1.5, near: 0.5, far: 8 })
  const floor = new THREE.Mesh(
    new THREE.CylinderGeometry(wide, wide * 1.056, 0.07, 72), new THREE.MeshStandardMaterial({ color: 0x0f4a50, roughness: 0.8 }),
  )
  floor.position.y = -0.035
  floor.receiveShadow = true
  floor.visible = wide > 0
  scene.add(light, floor)
  const camera = new THREE.PerspectiveCamera(28, 1, 0.1, 20)
  let model = null
  let clock = 0
  let last = performance.now()
  let frame

  const clear = () => {
    if (!model) return
    scene.remove(model.group)
    model.group.traverse((object) => {
      object.geometry?.dispose()
      object.material?.dispose()
      object.skeleton?.dispose()
    })
  }

  function render(now) {
    frame = requestAnimationFrame(render)
    const dt = Math.min(Math.max((now - last) / 1000, 0), 0.1)
    last = now
    if (!calm) clock += dt
    if (!model) return
    pose(model, clock, dt)
    renderer.render(scene, camera)
  }

  function resize() {
    const { clientWidth, clientHeight } = container
    if (!clientWidth || !clientHeight) return
    renderer.setSize(clientWidth, clientHeight)
    camera.aspect = clientWidth / clientHeight
    camera.position.set(0, eye.height, eye.far * Math.max(1.35 / camera.aspect, 1))
    camera.lookAt(0, eye.look, 0)
    camera.updateProjectionMatrix()
  }
  const observer = new ResizeObserver(resize)
  observer.observe(container)
  resize()
  frame = requestAnimationFrame(render)

  return {
    show(item) {
      clear()
      model = make(item, reflections)
      scene.add(model.group)
    },
    dispose() {
      cancelAnimationFrame(frame)
      observer.disconnect()
      clear()
      floor.geometry.dispose()
      floor.material.dispose()
      light.dispose()
      reflections.dispose()
      releaseTextures()
      renderer.dispose()
      renderer.domElement.remove()
    },
  }
}

export const createBikeShow = (container) => createStand(container, BIKE)
export const createGunShow = (container) => createStand(container, GUN)
