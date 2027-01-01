import assert from 'node:assert/strict'
import { test } from 'node:test'
import { WEAPONS } from '../game/weapons.js'
import { gunSamples } from './gunSounds.js'

const RATE = 8000
const loudness = (samples) => Math.sqrt(samples.reduce((sum, value) => sum + value * value, 0) / samples.length)

test('cada arma suena fuerte al principio, se apaga y no satura', () => {
  for (const { id, magazine } of WEAPONS) {
    const shot = gunSamples(id, RATE)
    assert.ok(shot.every((value) => Math.abs(value) <= 1), id)
    assert.ok(loudness(shot.slice(0, RATE * 0.05)) > 0.3, id)
    assert.ok(loudness(shot.slice(-RATE * 0.05)) < 0.1, id)
    assert.ok(magazine > 0 && gunSamples(`reload-${id}`, RATE).some((value) => Math.abs(value) > 0.1), id)
  }
  assert.equal(gunSamples('jump', RATE), null)
})
