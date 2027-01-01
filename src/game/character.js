import * as THREE from 'three'
import { bake, createAssembler, fuse } from './assembler.js'
import { addArm, addLeg, addTorso, addVest, BUILDS } from './bodyParts.js'
import { faceTexture } from './faceTexture.js'
import { createHand, createHandMaterials } from './hand.js'
import { addHead } from './headParts.js'
import { createKnifeModel, holdKnife } from './knife.js'
import { RUN_SPEED } from './physics.js'
import { texture, uniformName } from './textures.js'

// Color de cada jugador: brazalete, parches y etiqueta.
export const TEAMS = [0xf4512c, 0x2f78c4, 0x3f9e52, 0x8f4fd0]

const HIP = 0.93
const KNEE = -0.43
const SHOULDER = 1.405
const ELBOW = -0.275
const WRIST = -0.24
const TURN = 14 // rapidez con la que cambia de postura

function createLabel(text, color) {
  const canvas = document.createElement('canvas')
  canvas.width = 128
  canvas.height = 64
  const context = canvas.getContext('2d')
  context.fillStyle = '#06232a'
  context.fillRect(0, 0, 128, 64)
  context.fillStyle = `#${new THREE.Color(color).getHexString()}`
  context.font = "44px 'Bungee', sans-serif"
  context.textAlign = 'center'
  context.textBaseline = 'middle'
  context.fillText(text, 64, 35)
  const map = new THREE.CanvasTexture(canvas)
  map.colorSpace = THREE.SRGBColorSpace
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map, fog: false }))
  sprite.scale.set(0.6, 0.3, 1)
  sprite.position.y = 2.1
  return sprite
}

function createMaterials(body, team, reflections, { jaw }) {
  const surface = (name, color, bumpScale, roughness, extra) =>
    new THREE.MeshStandardMaterial({ color, roughness, bumpScale, ...(name && texture(name)), ...extra })
  return {
    uniform: surface(uniformName(body), 0xffffff, 1, 0.95),
    ...(body.pants && { pants: surface(uniformName({ pattern: 'plain', camo: [body.pants] }), 0xffffff, 1, 0.95) }),
    vest: surface('webbing', body.vest?.color ?? body.gear, 2.4, 0.9),
    gear: surface('cordura', body.gear, 1, 0.9),
    hard: surface('polymer', body.hard, 0.8, 0.5, { envMap: reflections, envMapIntensity: 0.4 }),
    boots: surface('leather', body.boots, 0.9, 0.7),
    skin: surface('skin', body.skin, 0.5, 0.6),
    ...(body.photo && { face: surface(null, 0xffffff, 1, 0.62, { map: faceTexture(body, jaw) }) }),
    hair: surface('hair', body.hair, 1.6, 0.62),
    knit: surface('rib', body.gear, 2, 0.95),
    scarf: surface('cloth', body.scarf ?? body.gear, 1.6, 0.95),
    team: surface('cloth', team, 0.4, 0.85),
    rubber: surface(null, 0x17181a, 1, 0.75),
    paint: surface(null, 0xffffff, 1, 0.45, { vertexColors: true }),
    // Cristal ahumado: deja ver los ojos.
    lens: surface(null, 0x54330f, 1, 0.08, {
      metalness: 0.85, envMap: reflections, transparent: true, opacity: 0.72, side: THREE.DoubleSide,
    }),
  }
}

/**
 * Soldado completo. Cada jugador ve el del otro; del suyo solo ve la sombra.
 * Mira hacia -z y su origen está en los pies.
 */
export function createCharacter({ body, team, skin, label, reflections, bike }) {
  const size = BUILDS[body.build]
  const group = new THREE.Group()
  group.rotation.order = 'YXZ'
  const joint = (parent, x = 0, y = 0, z = 0) => {
    const object = new THREE.Group()
    object.position.set(x, y, z)
    parent.add(object)
    return object
  }
  const root = joint(group)
  root.scale.setScalar(size.scale)
  const pelvis = joint(root)
  // El torso gira desde la cintura, pero sus piezas se colocan en metros desde el suelo.
  const waist = joint(pelvis, 0, 1)
  const torso = joint(waist, 0, -1)
  const neck = joint(torso, 0, 1.505, 0.008)
  const head = joint(neck, 0, 0.118, -0.008)
  head.scale.setScalar(size.skull)
  const arms = [-1, 1].map((side) => {
    const shoulder = joint(torso, side * size.shoulder, SHOULDER)
    const elbow = joint(shoulder, 0, ELBOW)
    return { side, shoulder, elbow, wrist: joint(elbow, 0, WRIST) }
  })
  const legs = [-1, 1].map((side) => {
    const hip = joint(pelvis, side * size.hip, HIP)
    return { side, hip, knee: joint(hip, 0, KNEE) }
  })

  const { add, finish } = createAssembler(createMaterials(body, team, reflections, size.face))
  const on = (target) => (name, geometry, at, turn) => add(target, name, geometry, at, turn)
  const dress = (target) => (name, ...piece) => add(target, name === 'uniform' && body.pants ? 'pants' : name, ...piece)
  addTorso(on(torso), body, size)
  addVest(on(torso), body, size)
  addHead(on(head), body, size.face)
  for (const { side, shoulder, elbow } of arms) addArm(on(shoulder), on(elbow), size, side)
  for (const { side, hip, knee } of legs) addLeg(dress(hip), dress(knee), body, size, side)
  finish()

  // Las manos son las mismas que se ven en primera persona.
  const handMaterials = createHandMaterials(skin, body)
  for (const { side, wrist } of arms) {
    const hand = createHand(side, handMaterials)
    hand.curl(side < 0 ? 1.28 : 0.6)
    hand.group.rotation.set(-Math.PI / 2, 0, side * 1.25, 'XZY')
    hand.group.scale.setScalar(size.arm * 0.96)
    if (side < 0) {
      const knife = createKnifeModel()
      holdKnife(knife, side)
      hand.group.add(knife)
    }
    wrist.add(bake(hand.group))
  }
  fuse(group, 1.9)
  if (bike) {
    // Adelantada para que el asiento quede debajo y el manillar al alcance.
    bike.group.position.z = -0.4
    bike.group.visible = false
    group.add(bike.group)
  }
  const tag = label && createLabel(label, team)
  if (tag) group.add(tag)

  let phase = 0
  let breath = Math.random() * 6
  let strike = 0
  let flinch = 0
  let heading = null

  function poseOf({ vel, climb, grounded, riding }, yaw) {
    if (riding) {
      return {
        legs: [[1.3, -1.75, 0.2], [1.3, -1.75, 0.2]], arms: [[1.25, 0.35, 0.12], [1.25, 0.35, 0.12]], lean: -0.5, twist: 0, drop: -0.07,
      }
    }
    const ahead = -vel.x * Math.sin(yaw) - vel.z * Math.cos(yaw)
    const aside = vel.x * Math.cos(yaw) - vel.z * Math.sin(yaw)
    const run = Math.min(Math.hypot(ahead, aside) / RUN_SPEED, 1)
    // Por pierna: [cadera, rodilla, abrir]; por brazo: [hombro, codo, abrir].
    if (climb) {
      return {
        legs: [[1.25, -1.7, 0.18], [0.1, -0.5, 0.1]], arms: [[2.75, 0.5, 0.05], [2.6, 0.7, 0.05]], lean: -0.1, twist: 0, drop: 0,
      }
    }
    if (!grounded) {
      const rising = vel.y > 0
      return {
        legs: rising ? [[1.2, -1.5, 0.08], [-0.25, -0.75, 0.08]] : [[0.75, -0.95, 0.16], [0.15, -0.5, 0.16]],
        arms: rising ? [[1.1, 1.1, 0.35], [-0.4, 0.9, 0.4]] : [[0.7, 0.7, 0.85], [0.5, 0.7, 0.9]],
        lean: rising ? -0.16 : 0.03, twist: 0.1, drop: 0,
      }
    }
    const still = 1 - run
    const sway = Math.sin(breath)
    return {
      legs: [0, Math.PI].map((offset) => {
        const swing = Math.sin(phase + offset) * run
        const lift = Math.max(Math.cos(phase + offset), 0) * run
        return [
          0.06 * still + (swing * 0.85 + run * 0.16) * (ahead / RUN_SPEED),
          -0.1 * still - 0.22 * run - lift * 1.35,
          0.09 * still + Math.abs(aside / RUN_SPEED) * 0.1 + swing * (aside / RUN_SPEED) * 0.5 * (offset ? 1 : -1),
        ]
      }),
      arms: [Math.PI, 0].map((offset, i) => [
        0.1 * still + Math.sin(phase + offset) * 0.8 * run, (i ? 0.3 : 0.55) * still + 1.55 * run + sway * 0.02, 0.17 * still + 0.14 * run + sway * 0.01,
      ]),
      lean: -0.24 * (ahead / RUN_SPEED) + sway * 0.008,
      twist: Math.sin(phase) * 0.16 * run + 0.12 * still,
      drop: -0.045 * run + Math.abs(Math.cos(phase)) * 0.05 * run - 0.004 * still,
    }
  }

  /** view: hacia dónde mira el jugador, { yaw, pitch }. */
  function update(player, view, dt) {
    const { vel, climb } = player
    heading ??= view.yaw
    const facing = climb ? Math.atan2(-climb.side.x, -climb.side.z) : view.yaw
    heading += Math.atan2(Math.sin(facing - heading), Math.cos(facing - heading)) * (1 - Math.exp(-18 * dt))
    group.rotation.y = heading
    if (bike) {
      bike.group.visible = Boolean(player.riding)
      bike.update(player, dt)
      // Se tumba en las curvas.
      const aside = vel.x * Math.cos(heading) - vel.z * Math.sin(heading)
      const bank = player.riding ? Math.min(Math.max(-aside * 0.05, -0.5), 0.5) : 0
      group.rotation.z += (bank - group.rotation.z) * (1 - Math.exp(-6 * dt))
    }

    phase += Math.hypot(vel.x, vel.z) * dt * 1.5
    breath += dt * 1.7
    strike = Math.max(strike - dt, 0)
    flinch = Math.max(flinch - dt, 0)
    const pose = poseOf(player, heading)
    if (strike > 0) {
      pose.arms[0] = strike > 0.24 ? [2.3, 1.5, 0.5] : [0.9, 0.25, -0.35]
      pose.twist = strike > 0.24 ? 0.4 : -0.45
    }

    if (flinch > 0) {
      // Encaja el golpe: se dobla hacia atrás con los brazos abiertos.
      pose.arms = [[0.7, 0.9, 0.9], [0.5, 0.9, 1]]
      pose.lean = 0.4
    }

    const blend = 1 - Math.exp(-(strike > 0 || flinch > 0 ? 30 : TURN) * dt)
    const ease = (object, axis, value) => {
      object.rotation[axis] += (value - object.rotation[axis]) * blend
    }
    legs.forEach(({ side, hip, knee }, i) => {
      ease(hip, 'x', pose.legs[i][0])
      ease(hip, 'z', side * pose.legs[i][2])
      ease(knee, 'x', pose.legs[i][1])
    })
    arms.forEach(({ side, shoulder, elbow }, i) => {
      ease(shoulder, 'x', pose.arms[i][0])
      ease(shoulder, 'z', side * pose.arms[i][2])
      ease(elbow, 'x', pose.arms[i][1])
    })
    ease(pelvis, 'x', pose.lean)
    ease(waist, 'y', pose.twist)
    pelvis.position.y += (pose.drop - pelvis.position.y) * blend
    // La cabeza compensa el cuerpo y mira donde mira el jugador.
    ease(neck, 'x', Math.min(Math.max(-view.pitch, -0.7), 0.7) - pose.lean)
    ease(neck, 'y', -pose.twist)
  }

  return {
    group,
    tag,
    update,
    strike() {
      strike = 0.42
    },
    flinch() {
      flinch = 0.3
    },
  }
}
