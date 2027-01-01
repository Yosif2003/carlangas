import assert from 'node:assert/strict'
import { test } from 'node:test'
import { ownerOf, padName, readPad, setPadOwner } from './gamepad.js'

const button = (pressed) => ({ pressed, value: pressed ? 1 : 0 })
const buttons = (count, ...down) => Array.from({ length: count }, (_, i) => button(down.includes(i)))

test('DualSense traducido por el navegador', () => {
  const pad = {
    id: 'DualSense Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 0ce6)',
    mapping: 'standard', axes: [1, 0, 0, -1], buttons: buttons(18, 0, 7),
  }
  const state = readPad(pad)
  assert.equal(padName(pad), 'DualSense')
  assert.ok(state.buttons.cross && state.buttons.r2 && !state.buttons.square)
  assert.equal(state.left.x, 1)
  assert.equal(state.right.y, -1)
})

test('DualSense sin traducir: otro orden de botones y cruceta como eje', () => {
  const pad = {
    id: '054c-0ce6-Wireless Controller', mapping: '',
    axes: [0, -1, 0.5, -1, -1, 0, 0, 0, 0, -1 + 2 / 3.5], buttons: buttons(14, 1),
  }
  const state = readPad(pad)
  assert.equal(padName(pad), 'DualSense')
  assert.ok(state.buttons.cross && !state.buttons.circle)
  assert.ok(state.buttons.right && !state.buttons.up && !state.buttons.down)
  assert.equal(state.left.y, -1)
  assert.ok(state.right.x > 0.3)
})

test('el temblor del stick no mueve al jugador', () => {
  const pad = { id: 'x', mapping: 'standard', axes: [0.08, -0.1, 0.05, 0], buttons: [] }
  assert.deepEqual(readPad(pad).left, { x: 0, y: 0 })
})

test('reparto de mandos', () => {
  assert.equal(ownerOf(0, 1), 0)
  setPadOwner(1)
  assert.deepEqual([ownerOf(0, 2), ownerOf(1, 2)], [1, 0])
  setPadOwner(0)
  assert.deepEqual([ownerOf(0, 2), ownerOf(1, 2)], [0, 1])
  // Los primeros mandos son para los jugadores 3 y 4, que no tienen teclas.
  assert.deepEqual([0, 1, 2].map((order) => ownerOf(order, 3)), [2, 0, 1])
  assert.deepEqual([0, 1, 2, 3].map((order) => ownerOf(order, 4)), [2, 3, 0, 1])
})
