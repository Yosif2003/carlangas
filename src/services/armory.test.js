import assert from 'node:assert/strict'
import { test } from 'node:test'
import { LEVELS } from '../game/level.js'
import { getPassed, getWeapons, passLevel, unlockedAt } from './armory.js'

test('las armas se abren en orden y se quedan', () => {
  assert.deepEqual([0, 1, 3, 4, 6, 7, 15].map((passed) => unlockedAt(passed).length), [0, 1, 1, 2, 2, 3, 3])
  assert.deepEqual(getWeapons(), [])
  assert.deepEqual(passLevel(LEVELS[0].id).map(({ id }) => id), ['desert'])
  // Repetir un nivel no abre nada nuevo.
  assert.deepEqual(passLevel(LEVELS[0].id), [])
  assert.deepEqual(passLevel(LEVELS[6].id).map(({ id }) => id), ['spas', 'ak47'])
  assert.equal(getPassed(), 7)
  passLevel(LEVELS[1].id)
  assert.equal(getPassed(), 7)
})
