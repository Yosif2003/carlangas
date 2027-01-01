import * as THREE from 'three'
import { createAssembler, fuse } from './assembler.js'
import { box, ellipsoid, loft, sheet, sweep } from './geometry.js'
import { texture } from './textures.js'

const WHEEL = 0.33
const AXLES = { front: -0.83, rear: 0.66 }
const SPOKES = 7

const ring = (radius, thickness, around = 40) => new THREE.TorusGeometry(radius, thickness, 12, around).rotateY(Math.PI / 2)
const tube = (from, to, radius) => sweep([from, from.map((v, i) => (v + to[i]) / 2), to], radius, { steps: 6, radial: 12 })

// Rueda que en el aire se tumba y hace de turbina.
function addWheel(add) {
  add('rubber', ring(WHEEL - 0.05, 0.052))
  add('steel', ring(WHEEL - 0.1, 0.018))
  add('glow', ring(WHEEL - 0.135, 0.009))
  add('steel', new THREE.CylinderGeometry(0.05, 0.05, 0.13, 20).rotateZ(Math.PI / 2))
  for (let i = 0; i < SPOKES; i++) {
    // Palas de la turbina, algo torcidas.
    add('steel', box(0.012, 0.19, 0.055, { round: 0.004 }).rotateY(0.5).translate(0, 0.125, 0).rotateX((i / SPOKES) * Math.PI * 2))
  }
}

function addFrame(add) {
  // Depósito, asiento y colín, de delante a atrás.
  add('paint', loft([
    { z: 0.16, rx: 0.09, ry: 0.05, y: 0.8 }, { z: 0.1, rx: 0.125, ry: 0.085, y: 0.82, power: 2.4 }, { z: -0.05, rx: 0.15, ry: 0.115, y: 0.86, power: 2.5 },
    { z: -0.25, rx: 0.155, ry: 0.125, y: 0.87, power: 2.5 }, { z: -0.4, rx: 0.12, ry: 0.1, y: 0.87 }, { z: -0.46, rx: 0.05, ry: 0.05, y: 0.87 },
  ], 30))
  add('trim', loft([
    { z: 0.72, rx: 0.06, ry: 0.025, y: 0.93 }, { z: 0.6, rx: 0.115, ry: 0.045, y: 0.87, power: 2.6 }, { z: 0.35, rx: 0.14, ry: 0.055, y: 0.8, power: 3 }, { z: 0.1, rx: 0.1, ry: 0.05, y: 0.79, power: 3 },
  ], 26))
  add('paint', loft([
    { z: 0.98, rx: 0.03, ry: 0.015, y: 0.98 }, { z: 0.85, rx: 0.085, ry: 0.04, y: 0.93 }, { z: 0.55, rx: 0.12, ry: 0.06, y: 0.8, power: 2.5 }, { z: 0.3, rx: 0.1, ry: 0.06, y: 0.72 },
  ], 26))
  add('tail', box(0.13, 0.022, 0.02, { round: 0.006 }), [0, 0.93, 0.915])
  // Motor con aletas.
  add('dark', box(0.25, 0.3, 0.42, { round: 0.04 }), [0, 0.52, -0.08])
  for (let i = 0; i < 6; i++) add('steel', box(0.3, 0.014, 0.3, { round: 0.005 }), [0, 0.46 + i * 0.036, -0.12])
  for (const side of [-1, 1]) {
    add('steel', new THREE.CylinderGeometry(0.085, 0.085, 0.05, 26).rotateZ(Math.PI / 2), [side * 0.15, 0.44, 0.04])
    add('glow', ring(0.055, 0.006, 26), [side * 0.177, 0.44, 0.04])
    // Carenado de los costados.
    add('paint', sheet(14, 8, (u, v) => {
      const along = side > 0 ? u : 1 - u
      const z = 0.14 - along * 0.72
      const low = 0.34 + Math.abs(along - 0.45) ** 2 * 0.7
      return [side * (0.19 - along ** 3 * 0.1 + Math.sin(v * Math.PI) * 0.025), low + v * (0.82 - low), z]
    }))
    add('trim', box(0.012, 0.05, 0.34, { round: 0.005 }), [side * 0.212, 0.6, -0.16], [0.28, side * 0.06, 0])
    // Basculante, escapes y estribos.
    add('steel', tube([side * 0.085, 0.42, 0.12], [side * 0.085, 0.34, AXLES.rear], 0.026))
    add('steel', sweep([[side * 0.1, 0.4, -0.2], [side * 0.18, 0.28, 0.0], [side * 0.2, 0.34, 0.4], [side * 0.19, 0.5, 0.78]], (t) => 0.026 + Math.max(t - 0.45, 0) * 0.055, { steps: 26, radial: 14 }))
    add('glow', new THREE.CylinderGeometry(0.04, 0.04, 0.012, 18).rotateX(Math.PI / 2 - 0.4), [side * 0.19, 0.51, 0.79])
    add('steel', box(0.1, 0.016, 0.035, { round: 0.005 }), [side * 0.2, 0.33, 0.2])
    // Horquilla.
    add('steel', tube([side * 0.085, 0.93, -0.525], [side * 0.085, WHEEL + 0.01, AXLES.front], 0.024))
    add('dark', tube([side * 0.085, 0.72, -0.63], [side * 0.085, WHEEL + 0.02, AXLES.front], 0.031))
  }
  // Frontal: morro, faro, cúpula y cuadro de mandos.
  add('paint', loft([
    { z: -0.48, rx: 0.16, ry: 0.11, y: 0.93, power: 2.6 }, { z: -0.62, rx: 0.17, ry: 0.13, y: 0.88, power: 2.6 }, { z: -0.78, rx: 0.13, ry: 0.1, y: 0.82, power: 2.4 }, { z: -0.9, rx: 0.06, ry: 0.045, y: 0.77 },
  ], 28))
  for (const side of [-1, 1]) add('lamp', ellipsoid(0.052, 0.022, 0.05, 18, 12), [side * 0.07, 0.845, -0.79], [0.5, side * -0.55, side * 0.25])
  add('lens', sheet(16, 8, (u, v) => {
    const angle = (0.5 - u) * 2.2
    return [Math.sin(angle) * (0.165 - v * 0.03), 0.96 + v * 0.17, -0.56 - Math.cos(angle) * 0.11 + v * 0.13]
  }))
  add('dark', box(0.16, 0.018, 0.085, { round: 0.008 }), [0, 1.035, -0.52], [0.6, 0, 0])
  add('glow', box(0.07, 0.004, 0.045, { round: 0.001 }), [-0.036, 1.045, -0.517], [0.6, 0, 0])
  add('glow', box(0.045, 0.004, 0.03, { round: 0.001 }), [0.04, 1.045, -0.517], [0.6, 0, 0])
  // Guardabarros.
  add('paint', sheet(18, 6, (u, v) => {
    const angle = 0.5 + v * 1.9
    return [(u - 0.5) * 0.15, WHEEL + Math.sin(angle) * (WHEEL + 0.045), AXLES.front + 0.0 - Math.cos(angle) * (WHEEL + 0.045)]
  }))
  // Manillar.
  add('steel', sweep([[-0.33, 1.035, -0.44], [-0.2, 1.03, -0.49], [0, 1.0, -0.52], [0.2, 1.03, -0.49], [0.33, 1.035, -0.44]], 0.0125, { steps: 24, radial: 12 }))
  for (const side of [-1, 1]) {
    add('rubber', tube([side * 0.215, 1.033, -0.483], [side * 0.335, 1.036, -0.436], 0.0185))
    add('steel', sweep([[side * 0.2, 1.05, -0.52], [side * 0.27, 1.045, -0.545], [side * 0.34, 1.04, -0.515]], 0.0055, { steps: 10 }))
    add('steel', tube([side * 0.2, 1.04, -0.5], [side * 0.275, 1.115, -0.54], 0.0045))
    add('dark', ellipsoid(0.046, 0.025, 0.013, 20, 14), [side * 0.3, 1.13, -0.545], [0, side * 0.25, 0])
    add('mirror', ellipsoid(0.039, 0.019, 0.004, 20, 10), [side * 0.297, 1.13, -0.5335], [0, side * 0.25, 0])
  }
}

/** Moto voladora. Mira hacia -z y su origen está en el suelo, bajo quien la monta. */
export function createBikeModel({ paint, trim, glow }, reflections) {
  const surface = (color, roughness, extra) => new THREE.MeshStandardMaterial({ color, roughness, ...extra })
  const metal = { metalness: 0.9, envMap: reflections }
  const materials = {
    paint: surface(paint, 0.24, { metalness: 0.25, envMap: reflections, side: THREE.DoubleSide }),
    trim: surface(trim, 0.5, { envMap: reflections, envMapIntensity: 0.5 }),
    dark: surface(0x1b1c1f, 0.6),
    rubber: surface(0x141416, 0.85),
    steel: surface(0xb7bdc4, 0.3, { ...metal, ...texture('steel'), bumpScale: 0.3 }),
    lens: surface(0x8fb4c2, 0.06, { metalness: 0.3, envMap: reflections, transparent: true, opacity: 0.22, side: THREE.DoubleSide }),
    mirror: surface(0xd8e6ee, 0.08, { metalness: 1, envMap: reflections }),
    lamp: surface(0xffffff, 0.2, { emissive: 0xfff2cf, emissiveIntensity: 1.6 }),
    tail: surface(0x4a0c0c, 0.3, { emissive: 0xff2a1e, emissiveIntensity: 1.4 }),
    glow: surface(0x0c1a20, 0.4, { emissive: glow, emissiveIntensity: 1.5 }),
  }
  const group = new THREE.Group()
  const { add, finish } = createAssembler(materials)
  const on = (target) => (name, geometry, at, turn) => add(target, name, geometry, at, turn)
  const frame = new THREE.Group()
  group.add(frame)
  addFrame(on(frame))
  // tilt tumba la rueda en el aire y spin la hace girar sobre su eje.
  const wheels = Object.values(AXLES).map((z) => {
    const tilt = new THREE.Group()
    const spin = new THREE.Group()
    tilt.position.set(0, WHEEL, z)
    tilt.add(spin)
    group.add(tilt)
    addWheel(on(spin))
    return { tilt, spin }
  })
  finish()
  fuse(group, 1.6)
  let flat = 0
  let time = 0

  return {
    group,
    update({ vel, grounded, riding }, dt) {
      if (!riding) return
      time += dt
      flat += ((grounded ? 0 : 1) - flat) * (1 - Math.exp(-7 * dt))
      const speed = Math.hypot(vel.x, vel.z)
      for (const { tilt, spin } of wheels) {
        tilt.rotation.z = flat * Math.PI / 2
        spin.rotation.x -= (speed / WHEEL * (1 - flat) + 26 * flat) * dt
      }
      frame.position.y = flat * Math.sin(time * 3.1) * 0.012
      materials.glow.emissiveIntensity = 1.3 + flat * (1.2 + Math.sin(time * 21) * 0.25)
    },
  }
}
