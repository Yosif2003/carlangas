import * as THREE from 'three'
import { createAssembler, fuse, shadeWhole } from './assembler.js'
import { BOSS_TIMES, isAngry } from './boss.js'
import { BOSSES } from './bosses.js'
import { buildHuman, humanMaterials, humanRig } from './bossHuman.js'
import { HUMANS } from './bossLooks.js'
import { MEMES } from './bossMemes.js'
import { lettering } from './bossParts.js'
import { poseOf } from './bossPoses.js'
import { texture } from './textures.js'

const SIZE = 1.42
// Medidas de una persona: alturas de cada articulación. legZ: cuánto se retrasa cada pierna.
const RIG = {
  hip: 0.92, knee: -0.42, legX: 0.105, legZ: [0, 0], shoulderX: 0.285, shoulderY: 1.42, elbow: -0.29,
  headY: 1.68, headZ: -0.02, headScale: 1.22, waist: 1, face: 1.72, shout: 3.2,
}
const QUICK = ['kick', 'pose', 'leap', 'tackle']
const TURN = Math.PI * 2

// El grito, que aparece sobre su cabeza.
function createShout(text, y) {
  let width = 512
  const draw = (context) => {
    context.font = "104px 'Bungee', sans-serif"
    width = Math.ceil(context.measureText(text).width) + 40
    context.lineWidth = 22
    context.strokeStyle = '#06232a'
    context.strokeText(text, context.canvas.width / 2, 84)
    context.fillStyle = '#ffc233'
    context.fillText(text, context.canvas.width / 2, 84)
  }
  lettering(8, 8, draw).dispose() // para medirlo
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: lettering(width, 160, draw), fog: false, transparent: true }))
  sprite.position.y = y
  // Los gritos largos se encogen para que quepan en la vista.
  const scale = Math.min(1.06, 680 / width)
  return { sprite, size: [(width / 160) * scale, scale] }
}

/** Modelo del jefe `id`. Mira a -z y su origen está entre los pies. */
export function createBossModel(id, reflections) {
  const surface = (name, color, bumpScale, roughness, extra) =>
    new THREE.MeshStandardMaterial({ color, roughness, bumpScale, ...(name && texture(name)), ...extra })
  const look = HUMANS[id]
  const meme = MEMES[id]
  const rig = { ...RIG, ...(look ? humanRig(look) : meme.rig) }
  const materials = look ? humanMaterials(look, surface, reflections) : meme.materials(surface)
  const group = new THREE.Group()
  group.rotation.order = 'YXZ'
  const joint = (parent, x = 0, y = 0, z = 0) => {
    const object = new THREE.Group()
    object.position.set(x, y, z)
    parent.add(object)
    return object
  }
  const body = joint(group)
  body.scale.setScalar(SIZE)
  const pelvis = joint(body)
  // El tronco se dobla por la cintura.
  const waist = joint(pelvis, 0, rig.waist)
  const torso = joint(waist, 0, -rig.waist)
  const head = joint(torso, 0, rig.headY, rig.headZ)
  head.scale.setScalar(rig.headScale)
  const arms = [-1, 1].map((side) => {
    const shoulder = joint(torso, side * rig.shoulderX, rig.shoulderY)
    return { side, shoulder, elbow: joint(shoulder, 0, rig.elbow) }
  })
  const legs = rig.legZ.map((z, i) => {
    const side = [-1, 1, 0][i]
    const hip = joint(pelvis, side * rig.legX, rig.hip, z)
    return { side, hip, knee: joint(hip, 0, rig.knee) }
  })
  const { add, finish } = createAssembler(materials)
  const on = (target) => (name, geometry, at, turn) => add(target, name, geometry, at, turn)
  if (look) buildHuman(look, on, { pelvis, torso, head, arms, legs })
  else meme.build(on, { torso, head, arms, legs })
  finish()
  shadeWhole(fuse(group, 3.2))
  const shout = createShout(BOSSES[id].shout, rig.shout)
  shout.sprite.visible = false
  group.add(shout.sprite)

  let phase = 0
  let flash = 0
  let whirl = 0
  const last = new THREE.Vector3()

  return {
    group,
    /** Altura de los ojos, en metros. */
    face: rig.face * SIZE,
    /** Destello al recibir una cuchillada. */
    flash() {
      flash = 0.14
    },
    update(boss, dt) {
      const { pos, yaw, state, time } = boss
      const moves = state === 'chase' || state === 'rush'
      const speed = dt > 0 && moves ? Math.hypot(pos.x - last.x, pos.z - last.z) / dt : 0
      last.copy(pos)
      const stride = Math.min(speed / 4, 1)
      phase += Math.min(speed, 12) * dt * 1.25
      flash = Math.max(flash - dt, 0)
      // Enfadado se le sube el color.
      for (const [name, { emissive }] of Object.entries(materials)) {
        emissive.setScalar(flash > 0 ? 0.2 : 0)
        if (name === 'skin' && flash <= 0 && state !== 'down' && isAngry(boss)) emissive.setRGB(0.16, 0.02, 0.01)
      }
      const pose = poseOf(id, boss, { stride, phase, breath: Math.sin(performance.now() * 0.004) })
      const blend = 1 - Math.exp(-(QUICK.includes(state) ? 24 : 12) * dt)
      const ease = (object, axis, value) => {
        object.rotation[axis] += (value - object.rotation[axis]) * blend
      }
      legs.forEach(({ side, hip, knee }, i) => {
        const [swing, bend, open] = pose.legs[i] ?? pose.legs[0]
        ease(hip, 'x', swing)
        ease(hip, 'z', side * open)
        ease(knee, 'x', bend)
      })
      arms.forEach(({ side, shoulder, elbow }, i) => {
        const [swing, bend, open, twist = 0] = pose.arms[i]
        ease(shoulder, 'x', swing)
        ease(shoulder, 'z', side * open)
        ease(shoulder, 'y', side * twist)
        ease(elbow, 'x', bend)
      })
      ease(waist, 'x', pose.lean)
      ease(head, 'x', -pose.lean * 0.7 - pose.nod)
      pelvis.position.y += (pose.drop - pelvis.position.y) * blend
      // Gira bailando y, al parar, termina la vuelta.
      whirl = state === 'spin' ? (whirl + dt * 14) % TURN : Math.min(whirl + (whirl > 0 ? dt * 14 : 0), TURN) % TURN
      body.rotation.y = whirl
      group.position.set(pos.x, pos.y, pos.z)
      group.rotation.y = yaw
      const grow = state === 'pose' ? Math.min(time / 0.14, 1) * Math.min((BOSS_TIMES.pose - time) / 0.3, 1) : 0
      shout.sprite.visible = grow > 0.02
      shout.sprite.scale.set(shout.size[0] * grow, shout.size[1] * grow, 1)
    },
  }
}
