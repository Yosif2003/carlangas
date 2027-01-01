import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createPhoneReader, decodeInput, encodeInput } from './phoneInput.js'

const input = (changes = {}) => ({
  x: 0, y: 0, lookX: 0, lookY: 0, held: false, fire: false, ...changes,
  counts: { jump: 0, attack: 0, trick: 0, pause: 0, ride: 0, swap: 0, ...changes.counts },
})

test('lo que envía el móvil llega igual', () => {
  const state = input({ x: 0.5, y: -1, lookX: 40, lookY: -3, held: true, fire: true, counts: { jump: 2, swap: 1 } })
  assert.deepEqual(decodeInput(JSON.parse(JSON.stringify(encodeInput(state)))), state)
})

test('descarta mensajes que no son de un mando', () => {
  for (const data of [null, {}, [], [1, 2], ['a', ...Array(11).fill(0)], [null, ...Array(11).fill(0)]]) {
    assert.equal(decodeInput(data), null)
  }
  assert.equal(decodeInput([99, -99, ...Array(10).fill(0)]).x, 1)
})

test('una pulsación cuenta una vez, aunque se solape con otras', () => {
  const reader = createPhoneReader()
  reader.read(input())
  const state = reader.read(input({ lookX: 30, counts: { jump: 1, attack: 1 } }))
  assert.deepEqual(state.pressed, ['jump', 'attack'])
  assert.equal(state.lookX, 30)
  const again = reader.read(input({ lookX: 30, counts: { jump: 1, attack: 1 } }))
  assert.deepEqual([again.pressed, again.lookX], [[], 0])
})

test('emparejar otra vez el móvil no da un giro brusco ni pulsa nada', () => {
  const reader = createPhoneReader()
  reader.read({ ...input({ lookX: 5000, counts: { jump: 9 } }), session: 1 })
  const state = reader.read({ ...input({ lookX: 10, counts: { jump: 20 } }), session: 2 })
  assert.deepEqual([state.lookX, state.pressed], [0, []])
})
