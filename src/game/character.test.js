import assert from 'node:assert/strict'
import { test } from 'node:test'
import { BODY_SKINS, getBodySkin, setBodySkin } from '../services/bodySkin.js'
import { addArm, addLeg, addTorso, addVest, BUILDS } from './bodyParts.js'
import { addHead } from './headParts.js'

test('hay hombres y mujeres, y cada jugador empieza con uno distinto', () => {
  assert.equal(new Set(BODY_SKINS.map(({ id }) => id)).size, BODY_SKINS.length)
  for (const build of ['male', 'female']) assert.ok(BODY_SKINS.filter((body) => body.build === build).length >= 3)
  assert.notEqual(getBodySkin(0), getBodySkin(1))
})

test('cada jugador cambia solo el suyo, y uno desconocido vuelve al de siempre', () => {
  setBodySkin(1, 'lince')
  assert.deepEqual([getBodySkin(0).id, getBodySkin(1).id], ['bisonte', 'lince'])
  setBodySkin(1, 'nadie')
  assert.equal(getBodySkin(1).id, 'cobra')
})

for (const body of BODY_SKINS) {
  test(`las piezas de ${body.label} están bien formadas`, () => {
    const size = BUILDS[body.build]
    let triangles = 0
    const add = (name, { attributes, index }) => {
      for (const key of ['position', 'normal', 'uv']) {
        assert.ok(attributes[key].array.every(Number.isFinite), `${name}: ${key}`)
      }
      triangles += (index ?? attributes.position).count / 3
    }
    addTorso(add, body, size)
    addVest(add, body, size)
    addHead(add, body, size.face)
    for (const side of [-1, 1]) {
      addArm(add, add, size, side)
      addLeg(add, add, body, size, side)
    }
    // Detallado, pero sin ahogar a una gráfica modesta con dos en pantalla.
    assert.ok(triangles > 30_000 && triangles < 85_000, `${triangles} triángulos`)
  })
}
