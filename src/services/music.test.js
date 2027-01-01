import assert from 'node:assert/strict'
import { test } from 'node:test'
import { BOSSES } from '../game/bosses.js'
import { LEVELS } from '../game/level.js'
import { TRACKS } from './tracks.js'

test('cada nivel tiene su tema, y hay uno para el menú', () => {
  for (const id of ['menu', ...LEVELS.map((level) => level.id)]) assert.ok(TRACKS[id], id)
})

test('cada jefe pelea con un tema que entra con todo', () => {
  for (const { name, music } of Object.values(BOSSES)) assert.ok(TRACKS[music]?.urgent, name)
})

for (const [id, { arp, bass, drums, a, b }] of Object.entries(TRACKS)) {
  test(`la partitura de ${id} está completa`, () => {
    for (const steps of [arp, bass, ...Object.values(drums)]) assert.equal(steps.length, 16, steps)
    for (const { chords, lead } of [a, b]) {
      assert.deepEqual([chords.length, lead.length], [4, 4])
      assert.ok(chords.every((chord) => chord.length === 4))
      assert.ok(lead.every((bar) => bar.length === 8 && bar.every((note) => note === 0 || (note > 55 && note < 92))))
    }
  })
}
