import * as THREE from 'three'
import { fuse } from './assembler.js'
import { createGunRig } from './gunRig.js'
import { createHand, createHandMaterials, createSleeveMaterials } from './hand.js'
import { createKnife } from './knife.js'
import { RUN_SPEED } from './physics.js'
import { sample, TRICKS } from './tricks.js'

const IDLE_FLOURISH = 4 // segundos parado hasta que juega solo con el cuchillo
const FOV = 58
const GRIP = { y: -1.256, z: -0.035 } // dónde va la moto para que el manillar caiga en las manos
const TRIGGER = 0.62 // cuánto se dobla el índice sobre el gatillo
const HANDGUARD = 0.95 // y los dedos de la izquierda al sujetar un arma larga
const STILL = { x: 0, y: 0, z: 0, tilt: 0, turn: 0, roll: 0 }
const WIDE = 1.25 // con menos anchura que esta se aleja la vista para que quepan las manos

// Manos en primera persona: tienen su propia escena y cámara.
// Con `calm` el cuchillo no se mueve solo.
export function createHands({ skin, body, team, reflections, calm, bike, weapons = [] }) {
  const scene = new THREE.Scene()
  scene.environment = reflections
  scene.environmentIntensity = 0.55
  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.01, 10)
  scene.add(new THREE.HemisphereLight(0xdff1ff, 0x7d8a63, 0.9))
  const light = new THREE.DirectionalLight(0xfff0d2, 2.8)
  light.position.set(0.9, 1.6, 0.6)
  light.target.position.set(0, -0.2, -0.5)
  light.castShadow = true
  light.shadow.mapSize.set(512, 512)
  light.shadow.normalBias = 0.002
  light.shadow.bias = -0.0006
  Object.assign(light.shadow.camera, { left: -0.7, right: 0.7, top: 0.7, bottom: -0.7, near: 0.1, far: 4 })
  scene.add(light, light.target)

  const materials = { ...createHandMaterials(skin, body), ...createSleeveMaterials(body, team) }
  const hands = [-1, 1].map((side) => {
    const hand = createHand(side, materials)
    scene.add(fuse(hand.group, 1))
    return { ...hand, state: { x: 0.25, y: -0.24, z: -0.52, tilt: 0.3, turn: 0.2, roll: 0.25, curl: 0.5 } }
  })
  const knife = createKnife()
  scene.add(knife.group)
  const rig = createGunRig({ weapons, reflections, hand: hands[1].group, scene })
  if (bike) {
    bike.group.visible = false
    scene.add(bike.group)
  }
  let lean = 0 // cuánto se inclina la moto en las curvas

  let phase = 0
  let breath = 0
  let stride = 0
  let dip = 0
  let dipSpeed = 0
  let look = null
  let still = 0
  let away = false // trepando o en la moto no se ven las armas
  const sway = { x: 0, y: 0 }

  function basePose({ climb, grounded, vel, riding }, side) {
    // Agarradas al manillar.
    if (riding) return { x: 0.27, y: -0.235 + Math.sin(breath * 9) * 0.0012, z: -0.5, tilt: 0.12, turn: 0.1, roll: 0.05, curl: 1.28 }
    if (climb) {
      // Se agarran al borde y bajan a medida que sube el cuerpo.
      const rise = Math.min(climb.time / 0.23, 1)
      return { x: 0.2, y: 0.1 - rise * 0.42, z: -0.5, tilt: 0.35 - rise * 0.3, turn: 0.1, roll: 0.25, curl: 1.1 - rise * 0.8 }
    }
    if (!grounded) {
      const falling = Math.min(Math.max(-vel.y / 12, 0), 1)
      return {
        x: 0.29 + falling * 0.06, y: -0.17 + falling * 0.07, z: -0.52,
        tilt: 0.55 + falling * 0.3, turn: 0.15 - falling * 0.3, roll: 0.25, curl: 0.25 - falling * 0.15,
      }
    }
    const swing = Math.sin(phase) * side * stride
    return {
      x: 0.25 - Math.max(swing, 0) * 0.05,
      y: -0.24 + Math.sin(breath) * 0.005 + swing * 0.06,
      z: -0.52 - swing * 0.13,
      tilt: 0.3 + stride * 0.25 + swing * 0.3,
      turn: 0.2 + stride * 0.15,
      roll: 0.25,
      curl: 0.5 + stride * 0.8,
    }
  }

  const armed = () => Boolean(rig.held) && !away

  function targetPose(player, side) {
    if (side > 0 && armed()) return rig.pose(player, { phase, stride, breath })
    const pose = basePose(player, side)
    // La izquierda empuña el cuchillo: puño cerrado, pulgar arriba y filo al frente.
    if (side < 0) Object.assign(pose, { roll: player.climb ? 0.5 : player.riding ? 0.35 : 1.05, curl: 1.28 })
    const { name, t } = knife.state()
    const keys = TRICKS[name]?.[side < 0 ? 'left' : 'right']
    if (keys) {
      // Para los trucos la mano derecha parte de una postura tranquila.
      if (side > 0) Object.assign(pose, { curl: 0.5 })
      const offset = sample(keys, t)
      for (const key in offset) pose[key] += offset[key]
    }
    return pose
  }

  function place(dt = 0) {
    for (const { group, side, state, curl } of hands) {
      const held = side > 0 && armed()
      const extra = held ? rig.offset() : STILL
      group.position.set(side * (state.x + extra.x) + sway.x, state.y + extra.y + sway.y + dip * 0.9, state.z + extra.z)
      group.rotation.set(state.tilt + extra.tilt, side * (state.turn + extra.turn), side * -(state.roll + extra.roll), 'YXZ')
      if (held) curl(state.curl, TRIGGER)
      else curl(side < 0 ? state.curl + (HANDGUARD - state.curl) * rig.grip : state.curl)
    }
    rig.settle(hands[0].group, dt)
    // La mano que sujeta un arma larga no puede llevar también el cuchillo.
    knife.group.visible = rig.grip < 0.5
    knife.attach(hands)
    if (bike) {
      // El manillar queda justo bajo los puños.
      bike.group.position.set(sway.x * 0.6, GRIP.y + sway.y + dip * 0.9, GRIP.z)
      bike.group.rotation.z = lean * 0.5
    }
  }
  place()

  const play = (name) => {
    if (name) still = 0
    return name
  }

  return {
    scene,
    camera,
    attack: () => play(knife.attack()),
    flourish: () => play(knife.flourish()),
    trick: (name) => play(!armed() && knife.start(name) ? name : null),
    /** Cambia lo que lleva en la mano derecha; con el cuchillo, nada. */
    hold(id) {
      knife.cancel()
      rig.hold(id)
    },
    /** last: era la última bala del cargador. */
    shoot: (last) => rig.shoot(last),
    reload: (weapon) => rig.reload(weapon),
    /** Saca el cuchillo al empezar. */
    draw() {
      knife.cancel()
      knife.start('draw')
      for (const { state } of hands) state.y = -0.62
      place()
    },
    land() {
      dipSpeed = -0.9
    },
    resize(aspect) {
      const half = Math.tan(THREE.MathUtils.degToRad(FOV / 2)) * Math.max(WIDE / aspect, 1)
      camera.fov = THREE.MathUtils.radToDeg(Math.atan(half)) * 2
      camera.aspect = aspect
      camera.updateProjectionMatrix()
    },
    /** Inclinación de la vista en la moto, en radianes. */
    bank: () => lean * 0.35,
    /** Balanceo de la cabeza, en metros. */
    bob: () => Math.abs(Math.sin(phase)) * stride * 0.045 + dip,
    update(player, view, dt) {
      const speed = Math.hypot(player.vel.x, player.vel.z)
      const running = player.grounded && !player.climb && !player.riding ? Math.min(speed / RUN_SPEED, 1) : 0
      stride += (running - stride) * (1 - Math.exp(-10 * dt))
      phase += player.riding ? 0 : speed * dt * 1.35
      breath += dt * 1.8

      // Muelle amortiguado para el golpe al aterrizar.
      const h = Math.min(dt, 1 / 30)
      dipSpeed += (-170 * dip - 20 * dipSpeed) * h
      dip += dipSpeed * h

      // Las manos se retrasan un poco al girar la vista.
      look ??= { ...view }
      const clamp = (value) => Math.min(Math.max(value, -0.05), 0.05)
      const ease = 1 - Math.exp(-12 * dt)
      sway.x += (clamp((view.yaw - look.yaw) * 0.6) - sway.x) * ease
      sway.y += (clamp((view.pitch - look.pitch) * 0.6) - sway.y) * ease
      look = { ...view }

      if (bike) {
        const aside = player.vel.x * Math.cos(view.yaw) - player.vel.z * Math.sin(view.yaw)
        lean += ((player.riding ? Math.min(Math.max(-aside * 0.035 + sway.x * 3, -0.4), 0.4) : 0) - lean) * (1 - Math.exp(-6 * dt))
        bike.group.visible = Boolean(player.riding)
        bike.update(player, dt)
      }

      away = Boolean(player.climb || player.riding)
      rig.update(dt, away)
      still = player.grounded && speed < 0.5 && !player.riding && !armed() ? still + dt : 0
      if (still > IDLE_FLOURISH && !calm) {
        still = 0
        knife.flourish()
      }
      knife.update(dt, Boolean(player.climb))

      const blend = 1 - Math.exp(-(player.climb || knife.state().name ? 26 : 14) * dt)
      for (const { side, state } of hands) {
        const target = targetPose(player, side)
        for (const key in state) state[key] += (target[key] - state[key]) * blend
      }
      place(dt)
    },
  }
}
