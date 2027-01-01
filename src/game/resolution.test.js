import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createResolution } from './resolution.js'

const run = (start, cost) => {
  let ratio
  const frame = createResolution(start, (value) => { ratio = value })
  for (let i = 0; i < 1200; i++) frame(cost(ratio))
  return ratio
}

test('un equipo holgado conserva la resolución', () => {
  assert.equal(run(1.5, () => 16.7), 1.5)
})

test('si la gráfica va justa, baja hasta ir fluido', () => {
  const ratio = run(1.5, (value) => Math.max(16.7, 20 * value ** 2))
  assert.ok(ratio < 1.5 && 20 * ratio ** 2 <= 20, `acaba en ${ratio}`)
})

test('si bajar no ayuda, recupera la nitidez', () => {
  assert.equal(run(1.5, () => 33), 1.5)
})
