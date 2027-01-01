import * as THREE from 'three'
import { createCharacter, TEAMS } from './character.js'
import { releaseFaces } from './faceTexture.js'
import { createReflections, releaseTextures } from './textures.js'

const IDLE = { pos: { x: 0, y: 0, z: 0 }, vel: { x: 0, y: 0, z: 0 }, grounded: true, climb: null }
const TURN = 0.45 // radianes por segundo
const START = Math.PI + 0.45 // de frente y un poco de lado

/** Escaparate con un personaje por jugador, cada uno en su parte del lienzo. */
export function createShowroom(container, players) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true })
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.shadowMap.enabled = true
  renderer.setScissorTest(true)
  const canvas = renderer.domElement
  container.append(canvas)
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
  const reflections = createReflections(renderer)

  const scene = new THREE.Scene()
  scene.add(new THREE.HemisphereLight(0xdff1ff, 0x59664f, 1.9))
  const light = new THREE.DirectionalLight(0xfff0d2, 3.2)
  light.position.set(-1.6, 3.4, 2.6)
  light.target.position.set(0, 0.9, 0)
  light.castShadow = true
  light.shadow.mapSize.setScalar(1024)
  light.shadow.bias = -0.0004
  light.shadow.normalBias = 0.012
  Object.assign(light.shadow.camera, { left: -1.2, right: 1.2, top: 1.4, bottom: -1.2, near: 0.5, far: 8 })
  const rim = new THREE.DirectionalLight(0x9fd0ff, 1.6)
  rim.position.set(2, 2, -3)
  scene.add(light, light.target, rim)
  const floor = new THREE.Mesh(
    new THREE.CylinderGeometry(0.62, 0.68, 0.07, 64), new THREE.MeshStandardMaterial({ color: 0x0f4a50, roughness: 0.8 }),
  )
  floor.position.y = -0.035
  floor.receiveShadow = true
  scene.add(floor)

  const camera = new THREE.PerspectiveCamera(26, 1, 0.1, 20)
  const slots = Array.from({ length: players }, () => ({ character: null, turn: START, near: 0 }))
  let focused = null // jugador que se ve de cerca, para elegir su cara
  let clock = 0
  // Los que se cambian se liberan después de dibujar a su relevo: así comparten los
  // sombreadores ya compilados y el cambio no da un tirón.
  const retired = []

  const clear = (character) => {
    character.group.traverse((object) => {
      object.geometry?.dispose()
      object.material?.dispose()
      object.skeleton?.dispose()
    })
  }

  // De lejos se ve el cuerpo entero; de cerca, la cara.
  function aim(near) {
    // Con poco ancho se aleja para que quepan los hombros.
    const far = 4.35 * Math.max(0.62 / camera.aspect, 1)
    camera.position.set(0, 1.12 + 0.46 * near, far + (1.35 - far) * near)
    camera.lookAt(0, 0.9 + 0.66 * near, 0)
  }

  let frame
  let last = performance.now()
  let drag = null
  const size = { width: 1, height: 1 }

  function render(now) {
    frame = requestAnimationFrame(render)
    const dt = Math.min(Math.max((now - last) / 1000, 0), 0.1)
    last = now
    clock += dt
    const width = size.width / players
    slots.forEach((slot, i) => {
      if (!slot.character) return
      const close = focused === i
      slot.near += ((close ? 1 : 0) - slot.near) * (calm ? 1 : 1 - Math.exp(-7 * dt))
      if (!calm && drag?.slot !== slot) {
        if (close) slot.turn += (Math.PI + Math.sin(clock * 0.9) * 0.4 - slot.turn) * (1 - Math.exp(-5 * dt))
        else slot.turn += TURN * dt
      }
      aim(slot.near)
      slot.character.update(IDLE, { yaw: slot.turn, pitch: 0 }, dt)
      slot.character.group.rotation.y = slot.turn
      for (const other of slots) if (other.character) other.character.group.visible = other === slot
      renderer.setViewport(i * width, 0, width, size.height)
      renderer.setScissor(i * width, 0, width, size.height)
      renderer.render(scene, camera)
    })
    retired.splice(0).forEach(clear)
  }

  function resize() {
    const { clientWidth, clientHeight } = container
    if (!clientWidth || !clientHeight) return
    size.width = clientWidth
    size.height = clientHeight
    renderer.setSize(clientWidth, clientHeight)
    camera.aspect = clientWidth / players / clientHeight
    camera.updateProjectionMatrix()
  }

  const events = new AbortController()
  const on = (name, handler) => canvas.addEventListener(name, handler, { signal: events.signal })
  on('pointerdown', (event) => {
    const { left, width } = canvas.getBoundingClientRect()
    drag = { slot: slots[Math.min(Math.floor(((event.clientX - left) / width) * players), players - 1)], x: event.clientX }
    canvas.setPointerCapture(event.pointerId)
  })
  on('pointermove', (event) => {
    if (!drag) return
    drag.slot.turn += (event.clientX - drag.x) * 0.012
    drag.x = event.clientX
  })
  on('pointerup', () => { drag = null })
  on('pointercancel', () => { drag = null })
  const observer = new ResizeObserver(resize)
  observer.observe(container)
  resize()
  frame = requestAnimationFrame(render)

  return {
    /** Viste a un jugador con un personaje y unas manos. */
    show(player, body, skin) {
      const slot = slots[player]
      if (slot.character) {
        scene.remove(slot.character.group)
        retired.push(slot.character)
      }
      slot.character = createCharacter({ body, skin, reflections, team: TEAMS[player] })
      slot.turn = focused === player ? Math.PI : START
      scene.add(slot.character.group)
      // Un instante largo para que empiece ya en su postura.
      for (let i = 0; i < 12; i++) slot.character.update(IDLE, { yaw: START, pitch: 0 }, 0.05)
    },
    /** Acerca la cámara a la cara de un jugador; con null se ven todos enteros. */
    focus(player) {
      focused = player
      if (player !== null) slots[player].turn = Math.PI
    },
    dispose() {
      cancelAnimationFrame(frame)
      events.abort()
      observer.disconnect()
      for (const { character } of slots) if (character) clear(character)
      retired.forEach(clear)
      floor.geometry.dispose()
      floor.material.dispose()
      light.dispose()
      rim.dispose()
      reflections.dispose()
      releaseTextures()
      releaseFaces()
      renderer.dispose()
      canvas.remove()
    },
  }
}
