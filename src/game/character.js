import * as THREE from 'three'
import { texture } from './textures.js'

// Ropa de cada jugador.
export const OUTFITS = [
  { hoodie: 0xf4512c, cuff: 0xffc233, cap: 0xffc233 },
  { hoodie: 0x2f78c4, cuff: 0xf3e6c8, cap: 0xf3e6c8 },
]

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
  sprite.scale.set(0.7, 0.35, 1)
  sprite.position.y = 2.15
  return sprite
}

// Cuerpo de Carlangas. Cada jugador ve el del otro; del suyo solo ve la sombra.
// Mira hacia -z y su origen está en los pies.
export function createCharacter({ outfit, skin, label }) {
  const group = new THREE.Group()
  const body = new THREE.Group()
  group.add(body)

  const standard = (color, name) =>
    new THREE.MeshStandardMaterial({ color, roughness: 0.85, ...(name && texture(name, 3, 3)) })
  const materials = {
    hoodie: standard(outfit.hoodie, 'cloth'),
    cap: standard(outfit.cap),
    skin: standard(0xc98558),
    hands: standard(skin.palm),
    trousers: standard(0x1f3f4a, 'cloth'),
    shoes: standard(0xf1ead9),
    dark: standard(0x1a1210),
    steel: new THREE.MeshStandardMaterial({ color: 0xdfe8ee, roughness: 0.3, metalness: 0.4 }),
  }

  const part = (parent, geometry, name, x, y, z) => {
    const mesh = new THREE.Mesh(geometry, materials[name])
    mesh.position.set(x, y, z)
    mesh.castShadow = true
    parent.add(mesh)
    return mesh
  }
  const limb = (x, y, name, length, radius) => {
    const joint = new THREE.Group()
    joint.position.set(x, y, 0)
    part(joint, new THREE.CapsuleGeometry(radius, length, 4, 12), name, 0, -length / 2, 0)
    body.add(joint)
    return joint
  }

  part(body, new THREE.CapsuleGeometry(0.22, 0.36, 6, 18), 'hoodie', 0, 1.02, 0)
  part(body, new THREE.TorusGeometry(0.15, 0.055, 10, 20), 'hoodie', 0, 1.34, 0.03).rotation.x = Math.PI / 2
  part(body, new THREE.SphereGeometry(0.17, 20, 16), 'skin', 0, 1.5, 0)
  for (const x of [-0.06, 0.06]) part(body, new THREE.SphereGeometry(0.022, 10, 8), 'dark', x, 1.5, -0.157)
  part(body, new THREE.SphereGeometry(0.182, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), 'cap', 0, 1.53, 0)
  part(body, new THREE.BoxGeometry(0.24, 0.025, 0.18), 'cap', 0, 1.55, -0.21)

  const arms = [-1, 1].map((side) => {
    const arm = limb(side * 0.29, 1.24, 'hoodie', 0.4, 0.075)
    part(arm, new THREE.SphereGeometry(0.08, 12, 10), 'hands', 0, -0.48, 0)
    return arm
  })
  part(arms[0], new THREE.BoxGeometry(0.03, 0.03, 0.14), 'dark', 0, -0.5, -0.06)
  part(arms[0], new THREE.BoxGeometry(0.008, 0.04, 0.24), 'steel', 0, -0.5, -0.24)
  const legs = [-1, 1].map((side) => {
    const leg = limb(side * 0.12, 0.74, 'trousers', 0.5, 0.095)
    part(leg, new THREE.BoxGeometry(0.17, 0.12, 0.32), 'shoes', 0, -0.67, -0.06)
    return leg
  })
  const tag = label && createLabel(label, outfit.hoodie)
  if (tag) group.add(tag)

  let phase = 0
  let heading = 0
  let strike = 0

  function update(player, dt) {
    const { vel, climb, grounded } = player
    const speed = Math.hypot(vel.x, vel.z)
    const facing = climb ? climb.side : speed > 0.5 ? vel : null
    if (facing) {
      const target = Math.atan2(-facing.x, -facing.z)
      const turn = Math.atan2(Math.sin(target - heading), Math.cos(target - heading))
      heading += turn * (1 - Math.exp(-14 * dt))
    }
    group.rotation.y = heading

    phase += speed * dt * 1.7
    strike = Math.max(strike - dt, 0)
    const pose = { arms: [0, 0], legs: [0, 0], lean: 0 }
    if (climb) {
      pose.arms = [2.7, 2.7]
      pose.legs = [0.9, -0.2]
    } else if (grounded) {
      const swing = Math.sin(phase) * Math.min(speed / 8, 1)
      pose.arms = [-swing, swing]
      pose.legs = [swing, -swing]
      pose.lean = -0.2 * Math.min(speed / 8, 1)
    } else {
      pose.arms = [1.3, 1.3]
      pose.legs = vel.y > 0 ? [0.9, -0.5] : [0.4, -0.3]
      pose.lean = -0.1
    }
    if (strike > 0) pose.arms[0] = strike > 0.2 ? 2.4 : 0.6

    const blend = 1 - Math.exp(-18 * dt)
    const ease = (object, axis, value) => {
      object.rotation[axis] += (value - object.rotation[axis]) * blend
    }
    arms.forEach((arm, i) => ease(arm, 'x', pose.arms[i]))
    legs.forEach((leg, i) => ease(leg, 'x', pose.legs[i]))
    ease(body, 'x', pose.lean)
  }

  return {
    group,
    update,
    strike() {
      strike = 0.4
    },
    /** Sin dibujarlo, el cuerpo sigue dando sombra. */
    show(visible) {
      for (const material of Object.values(materials)) {
        material.colorWrite = material.depthWrite = visible
      }
      if (tag) tag.visible = visible
    },
  }
}
