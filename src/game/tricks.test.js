import assert from 'node:assert/strict'
import { test } from 'node:test'
import { ATTACKS, FLOURISHES, sample, TRICKS } from './tricks.js'

test('cada animación acaba con el cuchillo y las manos en su sitio', () => {
  for (const [name, { left, right = [], knife }] of Object.entries(TRICKS)) {
    const { turn = 0, twist = 0, out = 0, lift = 0, hold = 0 } = knife(1)
    assert.ok(Math.abs(Math.sin(turn / 2)) < 1e-9, `${name}: queda girado`)
    for (const value of [twist, out, lift, hold]) assert.ok(Math.abs(value) < 1e-9, `${name}: queda movido`)
    for (const keys of [left, right]) {
      for (const value of Object.values(sample(keys, 1))) assert.ok(Math.abs(value) < 1e-9, name)
      const times = keys.map(({ t }) => t)
      assert.deepEqual(times, times.toSorted((a, b) => a - b), `${name}: fotogramas desordenados`)
    }
  }
})

test('todos los trucos y golpes existen', () => {
  for (const name of [...FLOURISHES, ...ATTACKS]) assert.ok(TRICKS[name], name)
})
