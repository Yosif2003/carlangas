import * as THREE from 'three'
import { createFlash, createGunModel, holdGun } from './gunModels.js'
import { KNIFE, weaponOf } from './weapons.js'

const DRAW = 0.3 // segundos que tarda en asomar
const LOW = -0.36 // hasta dónde baja la mano a por otro cargador: fuera de la vista
const CASINGS = 14
const PALM = new THREE.Vector3(0, -0.024, -0.062) // centro de la palma izquierda
// Cómo sujeta la mano izquierda: palma arriba, con los dedos rodeando el arma.
const UNDER = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.3, -0.95, 2.75, 'YXZ'))

// Por arma: dónde va la mano derecha, cuánto la echan atrás y la levantan los disparos, por
// dónde se coge el cargador y cuánto recorre la pieza móvil. [x, arriba, z], en metros.
const STYLES = {
  desert: { hand: { x: 0.15, y: -0.185, z: -0.43 }, back: 0.045, up: 0.3, grab: [0, -0.075, 0.03], travel: 0.045, fade: 11 },
  spas: { hand: { x: 0.135, y: -0.2, z: -0.3 }, back: 0.075, up: 0.16, grab: [0, 0.018, -0.12], travel: 0.075, fade: 8 },
  ak47: { hand: { x: 0.135, y: -0.2, z: -0.31 }, back: 0.02, up: 0.022, grab: [0, -0.05, -0.12], travel: 0.055, fade: 17 },
}

// De 0 a 1 entre dos instantes, con salida y llegada suaves.
const between = (t, from, to) => {
  const x = Math.min(Math.max((t - from) / (to - from), 0), 1)
  return x * x * (3 - 2 * x)
}
// Sube entre a y b y vuelve a bajar entre c y d.
const bump = (t, a, b, c, d) => between(t, a, b) - between(t, c, d)

/** Las armas de fuego en primera persona, en la mano derecha. `hand` es su grupo. */
export function createGunRig({ weapons, reflections, hand, scene }) {
  const guns = new Map(weapons.map((id) => {
    const model = createGunModel(id, reflections)
    const holder = new THREE.Group()
    holder.add(model.group)
    holdGun(holder)
    holder.visible = false
    hand.add(holder)
    return [id, { ...model, holder }]
  }))
  const flash = createFlash()
  const glow = new THREE.PointLight(0xffc266, 0, 2.2, 1.5)
  const casings = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.0048, 0.0052, 0.021, 10), new THREE.MeshStandardMaterial({ roughness: 0.3, metalness: 0.9, envMap: reflections }), CASINGS,
  )
  casings.setColorAt(0, new THREE.Color())
  casings.frustumCulled = false
  casings.count = 0
  if (guns.size) scene.add(flash, glow, casings)

  let id = KNIFE
  let raise = 0 // cuánto asoma, de 0 a 1
  let kick = 0 // fuerza que queda del último disparo
  let since = Infinity // segundos desde el último disparo
  let empty = false // la corredera se queda atrás
  let load = null // recarga en marcha: { time, duration }
  let owed = false // falta por soltar el cartucho gastado
  let grip = 0 // cuánto sujeta el arma la mano izquierda
  let flying = []
  const anchor = new THREE.Vector3() // dónde la coge, en coordenadas del arma
  const goal = new THREE.Vector3()
  const spot = new THREE.Vector3()
  const turn = new THREE.Quaternion()
  const dummy = new THREE.Object3D()
  const tone = new THREE.Color()

  const gun = () => guns.get(id)

  // La pieza móvil va atrás y vuelve. En la escopeta la mueve la mano.
  function slideBack() {
    if (load && !weaponOf(id).each) {
      const t = load.time / load.duration
      return empty ? 1 - between(t, 0.82, 0.86) : bump(t, 0.74, 0.84, 0.86, 0.9)
    }
    if (id === 'spas') return bump(since, 0.2, 0.36, 0.42, 0.6)
    return empty ? 1 : since < 0.1 ? 1 - since / 0.1 : 0
  }

  // Dónde tiene que estar la mano izquierda, y qué hace el cargador.
  function choreograph() {
    const { slide, mag, support } = gun()
    const { grab, travel } = STYLES[id]
    const back = slideBack() * travel
    slide.position.z = back
    const t = load ? load.time / load.duration : 1
    if (id === 'spas') {
      const down = load ? bump(t, 0, 0.35, 0.4, 0.85) : 0
      mag.visible = Boolean(load) && t > 0.3 && t < 0.86
      mag.position.set(0, grab[1] - down * 0.24, grab[2] + down * 0.05)
      if (load) goal.set(0, mag.position.y - 0.012, mag.position.z + 0.02)
      else goal.copy(support).setZ(support.z + back)
      return 1
    }
    const low = id === 'desert'
      ? bump(t, 0.02, 0.28, 0.34, 0.6)
      : bump(t, 0.14, 0.38, 0.42, 0.64)
    mag.position.set(0, low * LOW, low * (id === 'desert' ? 0.06 : -0.02))
    mag.visible = true
    if (id === 'ak47') {
      const reach = load ? bump(t, 0, 0.12, 0.7, 0.82) : 0
      goal.copy(support).lerp(spot.set(grab[0], grab[1] + low * LOW, grab[2]), reach)
      return 1
    }
    // Con la pistola, la izquierda solo ayuda a cambiar el cargador: antes y después baja.
    const under = load ? 1 - bump(t, 0.34, 0.6, 0.64, 0.84) : 1
    goal.set(grab[0], grab[1] + under * LOW, grab[2])
    return load ? bump(t, 0.06, 0.26, 0.82, 0.98) : 0
  }

  function eject() {
    const { port, group } = gun()
    const pos = group.localToWorld(port.clone())
    flying.push({
      pos, vel: new THREE.Vector3(1.1 + Math.random() * 0.5, 1.1 + Math.random() * 0.5, 0.25 + Math.random() * 0.3),
      spin: Math.random() * 20 + 10, age: 0, big: id === 'spas',
    })
    flying = flying.slice(-CASINGS)
  }

  return {
    /** Arma que se ve en la mano, o null. */
    get held() {
      return guns.has(id) ? id : null
    },
    /** Cuánto sujeta la mano izquierda, de 0 a 1: entonces no lleva el cuchillo. */
    get grip() {
      return grip
    },
    hold(next) {
      if (next === id) return
      for (const { holder } of guns.values()) holder.visible = false
      id = next
      raise = kick = 0
      since = Infinity
      empty = false
      load = null
      owed = false
    },
    /** last: era la última bala del cargador. */
    shoot(last) {
      if (!gun()) return
      load = null
      since = 0
      kick = Math.min(kick * 0.6 + 1, 1.5)
      empty = last && id === 'desert'
      owed = true
      flash.rotation.z = Math.random() * Math.PI * 2
      flash.scale.setScalar((id === 'ak47' ? 0.75 : id === 'spas' ? 1.35 : 1.05) * (0.85 + Math.random() * 0.3))
    },
    reload({ reload }) {
      load = { time: 0, duration: reload }
    },
    /** Postura de la mano derecha con el arma. */
    pose({ grounded }, { phase, stride, breath }) {
      const { x, y, z } = STYLES[id].hand
      return {
        x: x + Math.sin(phase) * stride * 0.012,
        y: y + Math.sin(breath) * 0.003 - Math.abs(Math.cos(phase)) * stride * 0.014 - stride * 0.012,
        z: z + stride * 0.012,
        tilt: 0.015 - stride * 0.03 + (grounded ? 0 : 0.05), turn: 0.035, roll: Math.PI / 2, curl: 1.16,
      }
    },
    /** Lo que se añade a esa postura por el retroceso, al sacarla y al recargar. */
    offset() {
      const { back, up } = STYLES[id]
      const t = load ? load.time / load.duration : 0
      const handling = load ? (weaponOf(id).each ? 0.6 : bump(t, 0, 0.14, 0.86, 1)) : 0
      const hidden = 1 - between(raise, 0, 1)
      const pump = id === 'spas' && !load ? bump(since, 0.18, 0.3, 0.45, 0.62) : 0
      return {
        x: 0, y: -hidden * 0.3 - handling * 0.012 - pump * 0.008, z: kick * back,
        tilt: kick * up - hidden * 0.9 + handling * (id === 'desert' ? 0.32 : 0.16) + pump * 0.05,
        turn: handling * 0.22, roll: handling * (id === 'desert' ? 0.65 : 0.55) + pump * 0.07,
      }
    },
    /** away: hacen falta las manos para otra cosa. */
    update(dt, away) {
      since += dt
      const held = gun()
      const { fade } = STYLES[id] ?? STYLES.desert
      kick *= Math.exp(-fade * dt)
      raise = held && !away ? Math.min(raise + dt / DRAW, 1) : 0
      if (load) {
        load.time += dt
        if (load.time >= load.duration) {
          load = null
          empty = false
        }
      }
      let wanted = 0
      if (held) {
        held.holder.visible = !away
        wanted = choreograph()
        anchor.lerp(goal, grip < 0.05 ? 1 : 1 - Math.exp(-26 * dt))
      }
      grip += ((away ? 0 : wanted) - grip) * (1 - Math.exp(-20 * dt))
    },
    /** Después de colocar las manos: pone la izquierda en el arma y suelta fogonazo y casquillos. */
    settle(left, dt) {
      const held = gun()
      const firing = held?.holder.visible && since < 0.045
      flash.visible = Boolean(firing)
      glow.intensity = firing ? 5 : 0
      if (held) {
        hand.updateMatrixWorld(true)
        if (grip > 0.002) {
          held.group.getWorldQuaternion(turn).multiply(UNDER)
          spot.copy(anchor)
          held.group.localToWorld(spot).sub(goal.copy(PALM).applyQuaternion(turn))
          left.position.lerp(spot, grip)
          left.quaternion.slerp(turn, grip)
        }
        if (firing) {
          held.group.localToWorld(flash.position.copy(held.muzzle))
          glow.position.copy(flash.position)
          held.group.getWorldQuaternion(turn)
          flash.quaternion.copy(turn)
          flash.rotateZ(since * 40)
        }
        if (owed && since > (id === 'spas' ? 0.3 : 0.015)) {
          owed = false
          if (held.holder.visible) eject()
        }
      }
      for (const one of flying) {
        one.age += dt
        one.vel.y -= 6.5 * dt
        one.pos.addScaledVector(one.vel, dt)
      }
      flying = flying.filter(({ age }) => age < 0.7)
      flying.forEach(({ pos, spin, age, big }, i) => {
        dummy.position.copy(pos)
        dummy.rotation.set(Math.PI / 2 + age * spin, age * spin * 0.6, 0)
        dummy.scale.setScalar(big ? 2 : 1)
        dummy.updateMatrix()
        casings.setMatrixAt(i, dummy.matrix)
        casings.setColorAt(i, tone.set(big ? 0xc8332c : 0xe0ab45))
      })
      casings.count = flying.length
      casings.instanceMatrix.needsUpdate = true
      casings.instanceColor.needsUpdate = true
    },
  }
}
