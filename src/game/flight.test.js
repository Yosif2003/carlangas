import assert from 'node:assert/strict'
import { test } from 'node:test'
import { addCoins, affordable, BIKES, buyBike, chooseBike, getBike, getCoins } from '../services/garage.js'
import { fly, flightBounds } from './flight.js'
import { LEVELS } from './level.js'
import { createPlayer } from './physics.js'
import { createPickups } from './pickups.js'

const DT = 1 / 120
const [bike] = BIKES
const [level] = LEVELS
const bounds = flightBounds(level)
const ride = (p, input, seconds) => {
  for (let t = 0; t < seconds; t += DT) if (fly(p, { x: 0, z: 0, climb: 0, jump: false, ...input }, level.boxes, DT, bike, bounds)) return t
  return null
}
const rider = (at) => ({ ...createPlayer(at), fuel: bike.fuel })

test('la moto sube, avanza y aterriza', () => {
  const p = rider(level.checkpoints[0])
  ride(p, { jump: true }, 1)
  assert.ok(p.pos.y > 4)
  ride(p, { z: -1 }, 1.5)
  assert.ok(p.pos.z < -8)
  p.pos.z = -17
  p.vel = { x: 0, y: 0, z: 0 }
  p.fuel = bike.fuel
  ride(p, {}, 5)
  assert.ok(p.grounded && Math.abs(p.pos.y) < 0.01)
})

test('el depósito se vacía en el aire y se llena en el suelo', () => {
  const p = rider({ x: 0, y: 8, z: 0 })
  const empty = ride(p, { jump: true }, 30)
  assert.ok(Math.abs(empty - bike.fuel) < 0.1)
  const landed = rider(level.checkpoints[0])
  landed.fuel = 1
  ride(landed, {}, 3)
  assert.equal(landed.fuel, bike.fuel)
})

test('no atraviesa la roca ni se aleja del recorrido', () => {
  const p = rider({ x: 0, y: 1.5, z: -36 })
  ride(p, { z: -1 }, 2)
  assert.ok(p.pos.z > -40)
  const away = rider({ x: 0, y: 12, z: 0 })
  away.fuel = 99
  ride(away, { x: 1, jump: true }, 20)
  assert.ok(away.pos.x <= bounds.x[1] && away.pos.y <= bounds.y[1])
})

test('las monedas se cogen una vez, y el corazón espera a quien lo necesite', () => {
  const pickups = createPickups({ coins: [{ x: 0, y: 0.9, z: 0 }], hearts: [{ x: 0, y: 0, z: 0 }] })
  const pos = { x: 0, y: 0, z: 0 }
  assert.deepEqual(pickups.collect([{ pos, full: { heart: true } }]), [{ kind: 'coin', index: 0, player: 0 }])
  assert.deepEqual(pickups.collect([{ pos, full: { heart: true } }]), [])
  assert.deepEqual(pickups.collect([{ pos: { x: 9, y: 0, z: 0 } }, { pos }]), [{ kind: 'heart', index: 1, player: 1 }])
  pickups.reset()
  assert.equal(pickups.collect([{ pos }]).length, 2)
})

test('la moto se compra solo si alcanza, y queda elegida', () => {
  assert.equal(getBike(), null)
  assert.ok(!buyBike(bike.id))
  addCoins(bike.price + 5)
  assert.equal(affordable(), bike)
  assert.ok(buyBike(bike.id))
  assert.deepEqual([getCoins(), getBike().id, buyBike(bike.id), affordable()], [5, bike.id, false, null])
  addCoins(BIKES[1].price)
  buyBike(BIKES[1].id)
  assert.equal(getBike(), BIKES[1])
  chooseBike(bike.id)
  assert.equal(getBike(), bike)
})

test('con lo que hay en los siete niveles llega para la primera moto enseguida y para todas repitiendo', () => {
  const coins = LEVELS.map((one) => one.coins.length)
  assert.ok(coins[0] + coins[1] > bike.price)
  assert.ok(coins.every((count) => count > 15))
})
