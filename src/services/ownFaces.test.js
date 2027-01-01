import assert from 'node:assert/strict'
import test from 'node:test'
import { colorAt, exposure, guessColors, guessPoints, headFrame, isFace, movePoints } from './ownFaces.js'

const TAPS = { eyes: [[400, 300], [300, 300]], mouth: [350, 415], chin: [350, 475] }

test('con cuatro toques salen todos los rasgos, en su orden', () => {
  const points = guessPoints(TAPS)
  assert.deepEqual(points.eyes, [[300, 300], [400, 300]], 'ojos de izquierda a derecha')
  const heights = ['hairline', 'nose', 'mouth', 'chin'].map((name) => points[name][1])
  assert.deepEqual([...heights].sort((a, b) => a - b), heights, 'de la frente a la barbilla')
  assert.ok(points.width.eyes[0] > points.width.mouth[0] && points.width.mouth[0] > points.width.chin[0])
})

test('con la cabeza ladeada, la frente queda enfrente de la barbilla', () => {
  const { hairline } = guessPoints({ eyes: [[300, 300], [370, 370]], mouth: [255, 415], chin: [215, 455] })
  assert.ok(hairline[0] > 335 && hairline[1] < 335)
})

test('el recorte cabe en la foto y contiene la cara', () => {
  const points = guessPoints(TAPS)
  for (const [width, height] of [[1200, 900], [700, 1400], [480, 480]]) {
    const { x, y, side } = headFrame(points, width, height)
    assert.ok(x >= 0 && y >= 0 && x + side <= width && y + side <= height)
    for (const [px, py] of [...points.eyes, points.mouth, points.chin]) {
      assert.ok(px >= x && px <= x + side && py >= y && py <= y + side)
    }
  }
})

test('los rasgos siguen al recorte', () => {
  const moved = movePoints(guessPoints(TAPS), { x: 100, y: 50 }, 2)
  assert.deepEqual(moved.eyes, [[400, 500], [600, 500]])
  assert.deepEqual(moved.chin, [500, 850])
  assert.equal(moved.width.eyes[0], 196)
})

// Foto inventada: pelo oscuro arriba y piel clara debajo.
function paint(width, height, line) {
  const data = new Uint8ClampedArray(width * height * 4)
  for (let i = 0; i < width * height; i++) data.set(i < line * width ? [40, 25, 20, 255] : [200, 150, 120, 255], i * 4)
  return { data, width, height }
}

// El blanco de los ojos, con la luz que haya.
function addEyes({ data, width }, value) {
  for (const [x, y] of TAPS.eyes) {
    for (let row = y - 5; row <= y + 5; row++) for (let column = x - 20; column <= x + 20; column++) data.set([value, value, value], (row * width + column) * 4)
  }
}

test('una foto oscura se aclara por el blanco de los ojos, y una clara se deja igual', () => {
  const image = paint(700, 700, 200)
  addEyes(image, 99)
  assert.ok(exposure(image, TAPS.eyes).every((gain) => Math.abs(gain - 156 / 99) < 0.01))
  addEyes(image, 230)
  assert.deepEqual(exposure(image, TAPS.eyes), [1, 1, 1])
})

test('saca de la foto el color de la piel y el del pelo', () => {
  const points = guessPoints(TAPS)
  const image = paint(700, 700, Math.round(points.hairline[1]))
  addEyes(image, 198)
  assert.deepEqual(guessColors(image, points), { skin: '#b4876c', hair: '#281914' })
  assert.equal(colorAt(image, [-500, -500], 10), null)
})

test('descarta lo guardado a medias', () => {
  const face = {
    id: 'own-1', label: 'Yo', photo: 'data:image/jpeg;base64,AAAA', points: guessPoints(TAPS), skin: '#c89678', hair: '#281914', hairStyle: 'short',
  }
  assert.ok(isFace(face))
  assert.ok(!isFace(null))
  assert.ok(!isFace({ ...face, photo: 'https://ejemplo.test/a.jpg' }))
  assert.ok(!isFace({ ...face, hairStyle: 'cresta' }))
  assert.ok(!isFace({ ...face, points: { ...face.points, nose: [1] } }))
})
