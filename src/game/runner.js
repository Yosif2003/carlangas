import * as THREE from 'three'
import { TEAMS } from './character.js'
import { createBikeModel } from './bikeModel.js'
import { HEARTS, pushFrom } from './combat.js'
import { canRide, flightBounds, fly } from './flight.js'
import { createFigure } from './figure.js'
import { createHands } from './hands.js'
import { startOf } from './level.js'
import { createPlayer, RUN_SPEED, step } from './physics.js'
import { createArsenal, KNIFE } from './weapons.js'

const FALL_LIMIT = 11 // metros por debajo del último punto de control
const EYES = 1.55
const MAX_PITCH = 1.45
const SWING = 0.1 // segundos desde que empieza la cuchillada hasta que corta
const STUN = 0.35
const LIGHT = { arrow: 0.4, bullet: 0.25 } // empujan menos que un hachazo
const SAFE = { hurt: 1, bullet: 0.5, respawn: 2 } // segundos sin poder recibir otro golpe
const RECOIL = 9 // rapidez con la que la vista baja después de un disparo

/**
 * Un jugador dentro del nivel: su cuerpo, sus manos, su cámara y por dónde va. seat es su
 * número entre todos los que juegan; look, { skin, body, bike, weapons }, lo que lleva.
 */
export function createRunner({ level, seat, players, look, name, reflections, calm }) {
  const { boxes, checkpoints, goal } = level
  const { skin, body, bike, weapons } = look
  const bounds = flightBounds(level)
  const camera = new THREE.PerspectiveCamera(72, 1, 0.05, 900)
  camera.rotation.order = 'YXZ'
  const hands = createHands({
    skin, body, team: TEAMS[seat], reflections, calm, bike: bike && createBikeModel(bike, reflections), weapons,
  })
  const character = createFigure(look, { seat, label: players > 1 && name, reflections })
  const arsenal = createArsenal(weapons)
  const position = new THREE.Vector3()
  const muzzle = new THREE.Vector3()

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
  let climb = 0 // cuánto apunta hacia arriba al avanzar en moto
  let rode = false // si ha usado la moto desde la salida
  let recoil = 0 // cuánto ha levantado la vista el retroceso
  let marked = { name: null, count: 0 } // último acierto, para la mira

  const sight = () => ({ yaw, pitch: Math.max(pitch - recoil, -MAX_PITCH) })
  // Montado en la moto o trepando no hay manos para un arma.
  const armed = () => Boolean(arsenal.weapon) && !player.riding && !player.climb
  const show = () => {
    hands.hold(arsenal.current)
    character.hold(player.riding ? KNIFE : arsenal.current)
  }

  function respawn() {
    player = createPlayer(startOf(checkpoints[checkpoint], seat, players))
    Object.assign(player, { riding: false, fuel: bike?.fuel ?? 0 })
    previous = { ...player.pos }
    yaw = 0
    pitch = 0.1
    hearts = HEARTS
    stun = 0
    safe = SAFE.respawn
    swing = null
    recoil = 0
  }

  function reset() {
    checkpoint = 0
    jumpQueued = false
    rode = false
    respawn()
    arsenal.reset()
    show()
    hands.draw()
  }

  reset()

  return {
    seat,
    name,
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
    get pitch() {
      return sight().pitch
    },
    /** Cómo se mueve, para contarlo por la red. */
    get body() {
      return player
    },
    /** Por dónde mira, con el retroceso. */
    get aim() {
      return sight()
    },
    get eye() {
      return { x: player.pos.x, y: player.pos.y + EYES, z: player.pos.z }
    },
    /** Boca del arma, más o menos: de ahí salen los trazos. */
    get muzzle() {
      return muzzle.set(0.15, -0.13, -1.05).applyEuler(camera.rotation).add(camera.position)
    },
    /** El arma que lleva en la mano, con sus números, o null si es el cuchillo. */
    get weapon() {
      return arsenal.weapon
    },
    get holding() {
      return arsenal.current
    },
    /** Lo que enseña el inventario. */
    get arms() {
      return { ...arsenal.view, ready: armed(), marked }
    },
    get full() {
      return arsenal.full
    },
    refill: () => arsenal.refill(),
    /** Apunta un acierto: 'hit' o 'kill'. */
    mark(kind) {
      marked = { name: kind, count: marked.count + 1 }
    },
    /** Saca un arma del inventario. Devuelve si ha cambiado. */
    choose(id) {
      if (!arsenal.select(id)) return false
      show()
      return true
    },
    get hearts() {
      return hearts
    },
    get rode() {
      return rode
    },
    /** Combustible de la moto, de 0 a 1, o null si va a pie. */
    get fuel() {
      return player.riding ? player.fuel / bike.fuel : null
    },
    /** Recupera un corazón. */
    heal() {
      hearts = Math.min(hearts + 1, HEARTS)
    },
    /** Parte recorrida del nivel, de 0 a 1. */
    get progress() {
      return Math.min(Math.max((checkpoints[0].z - player.pos.z) / (checkpoints[0].z - goal.z), 0), 1)
    },
    /**
     * Aplica la entrada del fotograma. Devuelve lo que empieza: golpes, trucos, 'draw'
     * si cambia de arma, 'shot' si dispara, 'dry' si no quedan balas y lo de recargar, con el arma detrás.
     */
    steer({ side, ahead, turn, tilt, jump: holding, fire, pressed }, dt) {
      const events = []
      const handle = arsenal.step(dt)
      if (handle) {
        events.push(`${handle}-${arsenal.current}`)
        if (handle === 'reload' || handle === 'shell') hands.reload(arsenal.weapon)
      }
      recoil *= Math.exp(-RECOIL * dt)
      yaw += turn
      pitch = Math.min(Math.max(pitch + tilt, -MAX_PITCH), MAX_PITCH)
      wish = {
        x: Math.cos(yaw) * side - Math.sin(yaw) * ahead,
        z: -Math.sin(yaw) * side - Math.cos(yaw) * ahead,
      }
      jump = holding
      climb = -Math.sin(pitch) * ahead
      if (stun > 0) {
        wish = { x: 0, z: 0 }
        return events
      }
      if (pressed.has('ride') && bike) {
        if (player.riding) player.riding = false
        else if (canRide(player)) Object.assign(player, { riding: true, climb: null })
        else return [...events, 'empty']
        rode ||= player.riding
        show()
        return [...events, player.riding ? 'ride' : 'park']
      }
      if (pressed.has('jump')) jumpQueued = true
      const slot = [...pressed].find((name) => name.startsWith('slot:'))?.slice(5)
      if (!player.riding && (slot ? arsenal.select(slot) : pressed.has('swap') && arsenal.next())) {
        show()
        events.push('draw')
      }
      if (armed()) {
        const shot = arsenal.pull(pressed.has('attack'), fire)
        if (shot) events.push(shot)
        if (shot === 'shot') {
          const { kick } = arsenal.weapon
          recoil = Math.min(recoil + kick, kick * 4)
          yaw += (Math.random() - 0.5) * kick * 0.3
          hands.shoot(arsenal.view.loaded === 0)
          character.shoot()
        }
        // Con un arma en la mano, el botón de los trucos recarga.
        if (pressed.has('trick') && arsenal.reload()) {
          hands.reload(arsenal.weapon)
          events.push(`reload-${arsenal.current}`)
        }
        return events
      }
      if (pressed.has('attack') && !(arsenal.weapon && player.climb)) {
        const attack = hands.attack()
        if (attack) {
          character.strike()
          swing = SWING
          events.push(attack)
        }
        return events
      }
      const trick = pressed.has('trick') && !player.riding && hands.flourish()
      return trick ? [...events, trick] : events
    },
    /** Avanza la simulación un instante. Devuelve lo que ha pasado, si ha pasado algo. */
    tick(dt) {
      previous = { ...player.pos }
      stun -= dt
      safe -= dt
      if (swing !== null) swing -= dt
      const event = player.riding
        ? fly(player, { ...wish, jump, climb }, boxes, dt, bike, bounds)
        : step(player, { ...wish, jump, jumpPressed: jumpQueued }, boxes, dt)
      jumpQueued = false
      if (event === 'empty') {
        player.riding = false
        show()
      }
      if (event === 'land') hands.land()

      const { pos, grounded } = player
      if (pos.y < checkpoints[checkpoint].y - FALL_LIMIT) {
        respawn()
        show()
        return 'fall'
      }
      if (!grounded) return event
      if (Math.hypot(pos.x - goal.x, pos.z - goal.z) < 2.2 && pos.y > goal.y - 0.5) return 'goal'
      const next = checkpoints[checkpoint + 1]
      if (next && pos.z < next.z + 2) {
        checkpoint += 1
        hearts = HEARTS
        if (bike) player.fuel = bike.fuel
        if (!player.riding) hands.trick('toss')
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
    /**
     * Recibe un golpe desde `from`; kind dice con qué. Devuelve 'hurt', 'down' si era el
     * último corazón, o null.
     */
    hurt(from, kind, amount = 1) {
      if (safe > 0) return null
      hearts = Math.max(hearts - amount, 0)
      if (hearts === 0) {
        respawn()
        show()
        return 'down'
      }
      const push = pushFrom(from, player.pos)
      safe = SAFE[kind] ?? SAFE.hurt
      if (LIGHT[kind] || player.riding) {
        // Empuja, pero deja seguir corriendo: no tira a nadie en pleno salto.
        const force = 7 * (LIGHT[kind] ?? LIGHT.arrow)
        player.vel.x += push.x * force
        player.vel.z += push.z * force
      } else {
        Object.assign(player, { vel: { x: push.x * 7, y: 4.2, z: push.z * 7 }, grounded: false, coyote: 0, climb: null })
        stun = STUN
        wish = { x: 0, z: 0 }
      }
      hands.land()
      character.flinch()
      return 'hurt'
    },
    animate(dt) {
      character.update(player, sight(), dt)
      hands.update(player, { yaw, pitch }, dt)
      if (calm) return
      const speed = Math.hypot(player.vel.x, player.vel.z)
      fov += (72 + 7 * Math.min(speed / RUN_SPEED, player.riding ? 1.9 : 1) - fov) * (1 - Math.exp(-4 * dt))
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
      camera.rotation.set(-sight().pitch, yaw, calm ? 0 : hands.bank())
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
