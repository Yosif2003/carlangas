import assert from 'node:assert/strict'
import { test } from 'node:test'
import { BODY_SKINS, getBodySkin, getLook, setBodySkin } from '../services/bodySkin.js'
import { withFace } from '../services/faces.js'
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

// Una cara inventada, con los rasgos donde los tendría una foto de 900 × 1600.
const FACE = {
  id: 'prueba', label: 'Prueba', photo: 'prueba.jpg', skin: 0xc8946f, hair: 0x1a1414,
  points: {
    eyes: [[370, 640], [530, 640]], hairline: [450, 440], nose: [450, 760], mouth: [450, 860], chin: [450, 1000],
    width: { eyes: [170, 170], mouth: [140, 140], chin: [70, 70] },
  },
}
const STYLES = ['quiff', 'curtains', 'curls']

test('la cara de una persona cambia la cabeza, pero no el uniforme', () => {
  const [body] = BODY_SKINS
  const look = withFace(body, { ...FACE, hairStyle: 'quiff' })
  assert.deepEqual([look.photo, look.beard, look.face], ['prueba.jpg', false, null])
  assert.deepEqual([look.camo, look.vest, look.build, look.head], [body.camo, body.vest, body.build, body.head])
  assert.equal(withFace(body, null), body)
  // Sin la carpeta de fotos, cada jugador lleva la cara del personaje.
  assert.equal(getLook(0), getBodySkin(0))
})

const LOOKS = [
  ...BODY_SKINS,
  ...BODY_SKINS.flatMap((body) => STYLES.map((hairStyle) => ({
    ...withFace(body, { ...FACE, hairStyle }), label: `${body.label} con cara y peinado ${hairStyle}`,
  }))),
]

for (const body of LOOKS) {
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
    // Detallado, pero sin ahogar a una gráfica modesta con varios en pantalla.
    assert.ok(triangles > 30_000 && triangles < 95_000, `${triangles} triángulos`)
  })
}
