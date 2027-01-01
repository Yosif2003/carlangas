import assert from 'node:assert/strict'
import { test } from 'node:test'
import { addCoins, affordable, BIKES, buyBike, chooseBike, getBike, getCoins, getOwned } from './garage.js'

// Node no trae localStorage, así que se prueba con la memoria de reserva.
test('las monedas se juntan, la moto se compra una vez y queda elegida', () => {
  const [first, second] = BIKES
  assert.equal(getBike(), null)
  assert.equal(buyBike(first.id), false, 'sin monedas no se compra')
  addCoins(first.price + second.price + 5)
  assert.equal(affordable().id, second.id)
  assert.equal(buyBike(first.id), true)
  assert.equal(buyBike(first.id), false, 'no se paga dos veces')
  assert.equal(buyBike(second.id), true)
  assert.equal(getCoins(), 5)
  assert.deepEqual(getOwned(), [first.id, second.id])
  assert.equal(getBike().id, second.id)
  chooseBike(first.id)
  assert.equal(getBike().id, first.id)
  assert.equal(affordable(), null)
})

test('cada moto cuesta más y es mejor que la anterior', () => {
  BIKES.slice(1).forEach((bike, i) => {
    for (const key of ['price', 'speed', 'fuel']) assert.ok(bike[key] > BIKES[i][key])
  })
})
