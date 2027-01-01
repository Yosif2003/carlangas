import * as THREE from 'three'
import { createFaceMap, FACE } from './faceMap.js'
import { texture } from './textures.js'

const WIDTH = 384
const HEIGHT = 480
const BRUSH = 2 // píxeles de cada pincelada

const cache = new Map()
const MOST = 16 // al retocar una foto sale una textura por cada cambio

const smooth = (value, from, to) => {
  const t = Math.min(Math.max((value - from) / (to - from), 0), 1)
  return t * t * (3 - 2 * t)
}
const light = (pixels, i) => pixels[i] * 0.3 + pixels[i + 1] * 0.59 + pixels[i + 2] * 0.11

// La foto colocada sobre la cabeza, y cuánto se ve de ella en cada punto.
function project(image, points, jaw) {
  const canvas = document.createElement('canvas')
  canvas.width = image.naturalWidth
  canvas.height = image.naturalHeight
  const context = canvas.getContext('2d', { willReadFrequently: true })
  context.drawImage(image, 0, 0)
  const { data } = context.getImageData(0, 0, canvas.width, canvas.height)
  const place = createFaceMap(points, jaw)
  const pixels = new Float32Array(WIDTH * HEIGHT * 3)
  const mask = new Float32Array(WIDTH * HEIGHT)
  for (let row = 0; row < HEIGHT; row++) {
    const y = FACE.top - ((row + 0.5) / HEIGHT) * (FACE.top - FACE.bottom)
    for (let column = 0; column < WIDTH; column++) {
      const { u, v, side } = place((0.5 - (column + 0.5) / WIDTH) * FACE.width, y)
      const i = row * WIDTH + column
      const x0 = Math.min(Math.max(Math.floor(u), 0), canvas.width - 2)
      const y0 = Math.min(Math.max(Math.floor(v), 0), canvas.height - 2)
      const [dx, dy] = [Math.min(Math.max(u - x0, 0), 1), Math.min(Math.max(v - y0, 0), 1)]
      for (let c = 0; c < 3; c++) {
        const p = (y0 * canvas.width + x0) * 4 + c
        const q = p + canvas.width * 4
        pixels[i * 3 + c] = (data[p] * (1 - dx) + data[p + 4] * dx) * (1 - dy) + (data[q] * (1 - dx) + data[q + 4] * dx) * dy
      }
      mask[i] = (1 - smooth(Math.abs(side), 0.74, 0.96)) * smooth(y, -0.106, -0.09) * (1 - smooth(y, 0.05, 0.066))
    }
  }
  return { pixels, mask }
}

// Media de cada punto con sus vecinos, contando solo lo que pesa.
function blur(values, weights, radius) {
  const pass = (source, step, count, lines, stride) => {
    const result = new Float32Array(source.length)
    for (let l = 0; l < lines; l++) {
      let sum = 0
      const at = (n) => l * stride + Math.min(Math.max(n, 0), count - 1) * step
      for (let n = -radius; n <= radius; n++) sum += source[at(n)]
      for (let n = 0; n < count; n++) {
        result[at(n)] = sum / (radius * 2 + 1)
        sum += source[at(n + radius + 1)] - source[at(n - radius)]
      }
    }
    return result
  }
  const both = (source) => pass(pass(source, 1, WIDTH, HEIGHT, WIDTH), WIDTH, HEIGHT, WIDTH, 1)
  const total = both(values.map((value, i) => value * weights[i]))
  return both(weights).map((weight, i) => total[i] / Math.max(weight, 0.001))
}

// Quita las sombras de la foto y lleva el tono de la piel al del cuerpo.
function relight({ pixels, mask }, skin) {
  const bright = Float32Array.from(mask, (_, i) => light(pixels, i * 3))
  const average = (weights) => {
    let [sum, total] = [0, 0]
    weights.forEach((weight, i) => { sum += bright[i] * weight; total += weight })
    return sum / total
  }
  // El pelo, las cejas y los ojos no cuentan como piel.
  const middle = average(mask)
  const skinOnly = mask.map((weight, i) => weight * smooth(bright[i], middle * 0.5, middle * 0.75))
  const mean = average(skinOnly)
  const around = blur(blur(bright, skinOnly, 34), mask, 20)
  const gains = around.map((value) => (mean / Math.max(value, mean * 0.3)) ** 0.8)
  const tone = [0, 1, 2].map((c) => {
    let [sum, total] = [0, 0]
    skinOnly.forEach((weight, i) => { sum += pixels[i * 3 + c] * gains[i] * weight; total += weight })
    return skin[c] / (sum / total)
  })
  const result = pixels.map((value, i) => value * gains[Math.floor(i / 3)] * tone[i % 3])
  // Iguala también el color: la luz de una lámpara tiñe más unas zonas que otras.
  const level = blur(Float32Array.from(mask, (_, i) => light(result, i * 3)), skinOnly, 30)
  for (let c = 0; c < 3; c++) {
    const tint = blur(Float32Array.from(mask, (_, i) => result[i * 3 + c]), skinOnly, 30)
    const wanted = skin[c] / light(skin, 0)
    tint.forEach((value, i) => {
      if (value > 1) result[i * 3 + c] *= ((wanted * level[i]) / value) ** 0.6
    })
  }
  const glow = light(skin, 0) * 1.08
  const richness = (Math.max(...skin) - Math.min(...skin)) / light(skin, 0)
  for (let i = 0; i < result.length; i += 3) {
    const value = light(result, i)
    // Suaviza los brillos del flash y los colores más vivos que la propia piel.
    const shine = value > glow ? (glow + (value - glow) * 0.3) / value : 1
    const [r, g, b] = [result[i], result[i + 1], result[i + 2]]
    const vivid = (Math.max(r, g, b) - Math.min(r, g, b)) / Math.max(value, 1)
    const calm = Math.min((richness * 1.25) / Math.max(vivid, 0.01), 1)
    for (let c = 0; c < 3; c++) result[i + c] = Math.min((value + (result[i + c] - value) * calm) * shine, 255)
  }
  return result
}

// Filtro de Kuwahara: cada punto toma el color de su vecindad más lisa, como a pincel.
function brush(pixels) {
  const result = new Float32Array(pixels.length)
  const count = (BRUSH + 1) ** 2
  for (let y = 0; y < HEIGHT; y++) {
    for (let x = 0; x < WIDTH; x++) {
      let best = Infinity
      for (const [sx, sy] of [[-BRUSH, -BRUSH], [0, -BRUSH], [-BRUSH, 0], [0, 0]]) {
        let [r, g, b, sum, squares] = [0, 0, 0, 0, 0]
        for (let dy = 0; dy <= BRUSH; dy++) {
          for (let dx = 0; dx <= BRUSH; dx++) {
            const px = Math.min(Math.max(x + sx + dx, 0), WIDTH - 1)
            const i = (Math.min(Math.max(y + sy + dy, 0), HEIGHT - 1) * WIDTH + px) * 3
            r += pixels[i]
            g += pixels[i + 1]
            b += pixels[i + 2]
            const value = light(pixels, i)
            sum += value
            squares += value * value
          }
        }
        const spread = squares / count - (sum / count) ** 2
        if (spread < best) {
          best = spread
          result.set([r / count, g / count, b / count], (y * WIDTH + x) * 3)
        }
      }
    }
  }
  return result
}

function draw(canvas, image, { points, skin }, jaw) {
  const context = canvas.getContext('2d')
  const base = context.getImageData(0, 0, WIDTH, HEIGHT)
  const target = new THREE.Color(skin).convertLinearToSRGB().toArray()
  const plain = [0, 0, 0]
  for (let i = 0; i < base.data.length; i++) if (i % 4 < 3) plain[i % 4] += base.data[i] / (WIDTH * HEIGHT)
  const projected = project(image, points, jaw)
  const painted = brush(brush(relight(projected, target.map((value, c) => plain[c] || value * 255))))
  for (let i = 0; i < projected.mask.length; i++) {
    for (let c = 0; c < 3; c++) {
      base.data[i * 4 + c] += (painted[i * 3 + c] - base.data[i * 4 + c]) * projected.mask[i]
    }
  }
  context.putImageData(base, 0, 0)
}

/**
 * Textura de la cara a partir de una foto, pintada como el resto del juego. Empieza siendo
 * piel lisa y se completa en cuanto carga la imagen.
 */
export function faceTexture(body, jaw) {
  const key = `${jaw} ${body.skin} ${JSON.stringify(body.points)} ${body.photo}`
  if (!cache.has(key)) {
    if (cache.size >= MOST) {
      const [oldest] = cache
      oldest[1].dispose()
      cache.delete(oldest[0])
    }
    const canvas = document.createElement('canvas')
    canvas.width = WIDTH
    canvas.height = HEIGHT
    const context = canvas.getContext('2d', { willReadFrequently: true })
    context.fillStyle = body.skin
    context.fillRect(0, 0, WIDTH, HEIGHT)
    context.globalCompositeOperation = 'multiply'
    context.drawImage(texture('skin').map.image, 0, 0, WIDTH, HEIGHT)
    context.globalCompositeOperation = 'source-over'
    const map = new THREE.CanvasTexture(canvas)
    map.colorSpace = THREE.SRGBColorSpace
    map.anisotropy = 8
    cache.set(key, map)
    const image = new Image()
    image.onload = () => {
      draw(canvas, image, body, jaw)
      map.needsUpdate = true
    }
    image.src = body.photo
  }
  return cache.get(key)
}

/** Libera la memoria de la gráfica. Se vuelven a subir solas si hacen falta. */
export function releaseFaces() {
  for (const map of cache.values()) map.dispose()
}
