import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createArsenal, hitBody, hitRock, KNIFE, lookingAt, scatterFrom, SLOTS, weaponOf, WEAPONS } from './weapons.js'

const ALL = WEAPONS.map(({ id }) => id)
// Deja pasar el tiempo a pasos cortos y devuelve lo que ha ido ocurriendo.
const wait = (arsenal, seconds) => {
  const events = []
  for (let i = 0; i < Math.round(seconds * 120); i++) {
    const event = arsenal.step(1 / 120)
    if (event) events.push(event)
  }
  return events
}

test('las armas se abren por orden y el inventario empieza en el cuchillo', () => {
  assert.deepEqual(SLOTS, ['knife', 'desert', 'spas', 'ak47'])
  assert.deepEqual(WEAPONS.map(({ level }) => level), [...WEAPONS.map(({ level }) => level)].sort((a, b) => a - b))
  const empty = createArsenal([])
  assert.equal(empty.current, KNIFE)
  assert.equal(empty.next(), false)
  assert.equal(empty.select('ak47'), false)
  assert.deepEqual([empty.pull(true, true), empty.reload(), empty.refill()], [null, false, false])
  const two = createArsenal(['desert', 'ak47'])
  assert.deepEqual([two.next(), two.current, two.next(), two.current, two.next(), two.current], [true, 'desert', true, 'ak47', true, KNIFE])
})

test('hay que sacar el arma antes de disparar, y respeta su ritmo', () => {
  const arsenal = createArsenal(ALL)
  arsenal.select('desert')
  assert.equal(arsenal.pull(true, true), null)
  wait(arsenal, 0.5)
  assert.equal(arsenal.pull(true, true), 'shot')
  assert.equal(arsenal.pull(true, true), null)
  wait(arsenal, 0.4)
  // Semiautomática: mantener el gatillo no dispara más.
  assert.equal(arsenal.pull(false, true), null)
  assert.equal(arsenal.pull(true, true), 'shot')
  assert.equal(arsenal.view.loaded, 5)
})

test('la AK-47 va a ráfagas y se recarga sola al vaciarse', () => {
  const arsenal = createArsenal(ALL)
  arsenal.select('ak47')
  wait(arsenal, 0.5)
  let shots = 0
  const events = []
  for (let i = 0; i < 120 * 3.5; i++) {
    if (arsenal.pull(i === 0, true) === 'shot') shots += 1
    const event = arsenal.step(1 / 120)
    if (event) events.push(event)
  }
  assert.equal(shots, 30)
  assert.deepEqual(events, ['reload'])
  assert.deepEqual(wait(arsenal, 2.2), ['loaded'])
  assert.deepEqual(arsenal.view, { weapon: 'ak47', loaded: 30, spare: 60, reloading: false })
})

test('la escopeta se carga cartucho a cartucho y puede disparar a medias', () => {
  const arsenal = createArsenal(ALL)
  arsenal.select('spas')
  wait(arsenal, 0.5)
  for (let i = 0; i < 4; i++) {
    assert.equal(arsenal.pull(true, true), 'shot')
    wait(arsenal, 0.9)
  }
  assert.equal(arsenal.reload(), true)
  assert.deepEqual(wait(arsenal, 0.9), ['shell', 'shell'])
  assert.equal(arsenal.pull(true, true), 'shot')
  assert.equal(arsenal.view.loaded, 5)
  assert.equal(arsenal.reloading, false)
})

test('cambiar de arma corta la recarga, y sin balas solo hace clic', () => {
  const arsenal = createArsenal(ALL)
  arsenal.select('desert')
  wait(arsenal, 0.5)
  let clicks = 0
  for (let i = 0; i < 120 * 30; i++) {
    const shot = arsenal.pull(true, true)
    if (shot === 'dry') clicks += 1
    arsenal.step(1 / 120)
  }
  assert.ok(clicks > 0)
  assert.deepEqual([arsenal.view.loaded, arsenal.view.spare], [0, 0])
  assert.equal(arsenal.reload(), false)
  // Una caja de munición da un cargador a cada arma.
  assert.equal(arsenal.refill(), true)
  assert.equal(arsenal.view.spare, 7)
  arsenal.reload()
  arsenal.select('ak47')
  assert.equal(arsenal.view.reloading, false)
  arsenal.select('desert')
  assert.equal(arsenal.view.loaded, 0)
  while (arsenal.refill());
  assert.equal(arsenal.full, true)
  assert.equal(arsenal.view.spare, weaponOf('desert').most)
  arsenal.reset()
  assert.equal(arsenal.current, KNIFE)
})

const BOX = { min: { x: -1, y: 0, z: -11 }, max: { x: 1, y: 3, z: -10 } }

test('una bala se para en la primera roca que toca', () => {
  const from = { x: 0, y: 1.5, z: 0 }
  const far = { min: { x: -1, y: 0, z: -21 }, max: { x: 1, y: 3, z: -20 } }
  assert.deepEqual(hitRock([far, BOX], from, { x: 0, y: 0, z: -1 }, 50), { distance: 10, normal: { x: 0, y: 0, z: 1 } })
  assert.equal(hitRock([BOX], from, { x: 0, y: 0, z: 1 }, 50), null)
  assert.equal(hitRock([BOX], from, { x: 0, y: 0, z: -1 }, 8), null)
  assert.equal(hitRock([BOX], { ...from, x: 2 }, { x: 0, y: 0, z: -1 }, 50), null)
  const down = hitRock([BOX], { x: 0, y: 5, z: -10.5 }, { x: 0, y: -1, z: 0 }, 50)
  assert.deepEqual([down.distance, down.normal.y], [2, 1])
})

test('una bala le da a un cuerpo si pasa por él, y se perdona un poco de puntería', () => {
  const from = { x: 0, y: 1.55, z: 0 }
  const feet = { x: 0, y: 0, z: -10 }
  const ahead = lookingAt({ yaw: 0, pitch: 0.1 })
  assert.ok(Math.abs(hitBody(from, ahead, feet, 0.4, 1.2) - 9.65) < 0.1)
  assert.equal(hitBody(from, lookingAt({ yaw: 0, pitch: 0 }), feet, 0.4, 1.2), null) // por encima
  assert.equal(hitBody(from, lookingAt({ yaw: Math.PI, pitch: 0.1 }), feet, 0.4, 1.2), null) // de espaldas
  const aside = lookingAt({ yaw: 0.07, pitch: 0.1 })
  assert.equal(hitBody(from, aside, feet, 0.4, 1.2), null)
  assert.ok(hitBody(from, aside, feet, 0.4, 1.2, 0.05) !== null)
  // A quemarropa también.
  assert.equal(hitBody(from, ahead, { x: 0, y: 0, z: -0.2 }, 0.4, 1.75), 0)
})

test('los perdigones se abren alrededor de la mira sin pasarse', () => {
  const dir = lookingAt({ yaw: 0.8, pitch: -0.3 })
  for (let i = 0; i < 200; i++) {
    const one = scatterFrom(dir, 0.055)
    assert.ok(Math.abs(Math.hypot(one.x, one.y, one.z) - 1) < 1e-9)
    assert.ok(Math.acos(Math.min(one.x * dir.x + one.y * dir.y + one.z * dir.z, 1)) <= 0.0551)
  }
})
