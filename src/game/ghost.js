import * as THREE from 'three'
import { HEARTS } from './combat.js'
import { createFigure } from './figure.js'
import { startOf } from './level.js'
import { follow, readPlayer } from './netplay.js'
import { KNIFE } from './weapons.js'

/** Alguien que juega en otro dispositivo: su cuerpo va por donde cuenta la red. */
export function createGhost({ level, seat, players, look, name, reflections }) {
  const { checkpoints, goal } = level
  const character = createFigure(look, { seat, label: name, reflections })
  const position = new THREE.Vector3()
  const player = { pos: startOf(checkpoints[0], seat, players), vel: { x: 0, y: 0, z: 0 }, grounded: true, riding: false, climb: null }
  const view = { yaw: 0, pitch: 0.1 }
  let told = { ...player, ...view, hearts: HEARTS, checkpoint: 0, weapon: KNIFE }
  let age = 0

  return {
    seat,
    name,
    character,
    position,
    get checkpoint() {
      return told.checkpoint
    },
    get feet() {
      return player.pos
    },
    get yaw() {
      return view.yaw
    },
    get hearts() {
      return told.hearts
    },
    get progress() {
      return Math.min(Math.max((checkpoints[0].z - player.pos.z) / (checkpoints[0].z - goal.z), 0), 1)
    },
    /** Llega por la red dónde está y qué hace. */
    hear(data) {
      const next = readPlayer(data)
      if (!next) return
      told = next
      age = 0
      character.hold(told.riding ? KNIFE : told.weapon)
    },
    animate(dt) {
      age += dt
      // Si deja de llegar nada, no sigue corriendo en el sitio.
      const moving = age < 0.6
      follow(player.pos, told.pos, moving ? told.vel : { x: 0, y: 0, z: 0 }, age, dt)
      Object.assign(player, {
        vel: moving ? told.vel : { x: 0, y: 0, z: 0 }, grounded: told.grounded || !moving, riding: told.riding, climb: told.climb,
      })
      const near = 1 - Math.exp(-16 * dt)
      view.yaw += Math.atan2(Math.sin(told.yaw - view.yaw), Math.cos(told.yaw - view.yaw)) * near
      view.pitch += (told.pitch - view.pitch) * near
      character.update(player, view, dt)
    },
    place() {
      position.copy(player.pos)
      character.group.position.copy(position)
    },
  }
}
