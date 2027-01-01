import * as THREE from 'three'
import { createCharacter, TEAMS } from './character.js'
import { HEARTS, pushFrom } from './combat.js'
import { createHands } from './hands.js'
import { startOf } from './level.js'
import { createPlayer, RUN_SPEED, step } from './physics.js'

const FALL_LIMIT = 11 // metros por debajo del último punto de control
const EYES = 1.55
const MAX_PITCH = 1.45
const SWING = 0.1 // segundos desde que empieza la cuchillada hasta que corta
const STUN = 0.35
const SAFE = { hurt: 1, respawn: 2 } // segundos sin poder recibir otro golpe

/** Un jugador dentro del nivel: su cuerpo, sus manos, su cámara y por dónde va. */
export function createRunner({ level, index, players, skin, body, reflections, calm }) {
  const { boxes, checkpoints, goal } = level
  const camera = new THREE.PerspectiveCamera(72, 1, 0.05, 900)
  camera.rotation.order = 'YXZ'
  const hands = createHands({ skin, body, team: TEAMS[index], reflections, calm })
  const character = createCharacter({
    body, skin, reflections, team: TEAMS[index], label: players > 1 && `J${index + 1}`,
  })
  const position = new THREE.Vector3()

  let player
  let previous
  let checkpoint = 0
  let yaw = 0
  let pitch = 0
  let fov = 72
  let wish = { x: 0, z: 0 }
  let jump = false
  let jumpQueued = false
  let hearts = HEARTS
  let stun = 0
  let safe = 0
  let swing = null // segundos que faltan para que corte

  function respawn() {
    player = createPlayer(startOf(checkpoints[checkpoint], index, players))
    previous = { ...player.pos }
    yaw = 0
    pitch = 0.1
    hearts = HEARTS
    stun = 0
    safe = SAFE.respawn
    swing = null
  }

  function reset() {
    checkpoint = 0
    jumpQueued = false
    respawn()
    hands.draw()
  }

  reset()

  return {
    camera,
    hands,
    character,
    position,
    reset,
    get checkpoint() {
      return checkpoint
    },
    get feet() {
      return player.pos
    },
    get yaw() {
      return yaw
    },
    get hearts() {
      return hearts
    },
    /** Parte recorrida del nivel, de 0 a 1. */
    get progress() {
      return Math.min(Math.max((checkpoints[0].z - player.pos.z) / (checkpoints[0].z - goal.z), 0), 1)
    },
    /** Aplica la entrada del fotograma. Devuelve el golpe o truco que empieza, si hay. */
    steer({ side, ahead, turn, tilt, jump: holding, pressed }) {
      yaw += turn
      pitch = Math.min(Math.max(pitch + tilt, -MAX_PITCH), MAX_PITCH)
      wish = {
        x: Math.cos(yaw) * side - Math.sin(yaw) * ahead,
        z: -Math.sin(yaw) * side - Math.cos(yaw) * ahead,
      }
      jump = holding
      if (stun > 0) {
        wish = { x: 0, z: 0 }
        return null
      }
      if (pressed.has('jump')) jumpQueued = true
      if (pressed.has('attack')) {
        const attack = hands.attack()
        if (attack) {
          character.strike()
          swing = SWING
        }
        return attack
      }
      return pressed.has('trick') ? hands.flourish() : null
    },
    /** Avanza la simulación un instante. Devuelve lo que ha pasado, si ha pasado algo. */
    tick(dt) {
      previous = { ...player.pos }
      stun -= dt
      safe -= dt
      if (swing !== null) swing -= dt
      const event = step(player, { ...wish, jump, jumpPressed: jumpQueued }, boxes, dt)
      jumpQueued = false
      if (event === 'land') hands.land()

      const { pos, grounded } = player
      if (pos.y < checkpoints[checkpoint].y - FALL_LIMIT) {
        respawn()
        return 'fall'
      }
      if (!grounded) return event
      if (Math.hypot(pos.x - goal.x, pos.z - goal.z) < 2.2 && pos.y > goal.y - 0.5) return 'goal'
      const next = checkpoints[checkpoint + 1]
      if (next && pos.z < next.z + 2) {
        checkpoint += 1
        hearts = HEARTS
        hands.trick('toss')
        return 'checkpoint'
      }
      return event
    },
    /** ¿Corta ahora el cuchillo? Solo dice que sí una vez por golpe. */
    takeSwing() {
      if (swing === null || swing > 0) return false
      swing = null
      return true
    },
    /** Recibe un golpe desde `from`. Devuelve 'hurt', 'down' si era el último corazón, o null. */
    hurt(from) {
      if (safe > 0) return null
      hearts -= 1
      if (hearts === 0) {
        respawn()
        return 'down'
      }
      const push = pushFrom(from, player.pos)
      Object.assign(player, { vel: { x: push.x * 7, y: 4.2, z: push.z * 7 }, grounded: false, coyote: 0, climb: null })
      stun = STUN
      safe = SAFE.hurt
      wish = { x: 0, z: 0 }
      hands.land()
      character.flinch()
      return 'hurt'
    },
    animate(dt) {
      character.update(player, { yaw, pitch }, dt)
      hands.update(player, { yaw, pitch }, dt)
      if (calm) return
      const speed = Math.hypot(player.vel.x, player.vel.z)
      fov += (72 + 7 * Math.min(speed / RUN_SPEED, 1) - fov) * (1 - Math.exp(-4 * dt))
    },
    /** Coloca cuerpo y cámara entre los dos últimos instantes simulados. */
    place(mix) {
      position.set(
        previous.x + (player.pos.x - previous.x) * mix,
        previous.y + (player.pos.y - previous.y) * mix,
        previous.z + (player.pos.z - previous.z) * mix,
      )
      character.group.position.copy(position)
      camera.position.copy(position)
      camera.position.y += EYES + (calm ? 0 : hands.bob())
      camera.rotation.set(-pitch, yaw, 0)
    },
    resize(aspect) {
      hands.resize(aspect)
      camera.aspect = aspect
    },
    /** En media pantalla se abre un poco la vista para no perder los lados. */
    updateLens() {
      camera.fov = camera.aspect < 1.2 ? fov + 8 : fov
      camera.updateProjectionMatrix()
    },
  }
}
