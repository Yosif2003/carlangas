import { listPads, readPad } from './gamepad.js'
import { createPhoneReader } from './phoneInput.js'
import { getPhoneInput } from './phones.js'
import { playMove } from './sound.js'

const WAIT = 380 // ms antes de repetir al mantener una dirección
const REPEAT = 130

let blocked = false
let before = new Map()
let direction = null
let nextMove = 0
const phones = [createPhoneReader(), createPhoneReader(), createPhoneReader()]

/** Mientras se juega o se prueba el mando, sus botones no mueven los menús. */
export function blockPadMenu(value) {
  blocked = value
}

function move(name, device) {
  const items = [...document.querySelectorAll('main button, main input, main select, main a')]
  const active = document.activeElement
  const current = items.indexOf(active)
  if (name === 'left' || name === 'right') {
    if (active?.type !== 'range') {
      // Cada pantalla decide qué cambia cada jugador de lado a lado.
      window.dispatchEvent(new CustomEvent('padstep', { detail: { ...device, step: name === 'left' ? -1 : 1 } }))
      return
    }
    if (name === 'left') active.stepDown()
    else active.stepUp()
    active.dispatchEvent(new Event('input', { bubbles: true }))
    return
  }
  const step = name === 'down' ? 1 : -1
  const next = current < 0 ? 0 : (current + step + items.length) % items.length
  items[next]?.focus()
  items[next]?.scrollIntoView({ block: 'nearest' })
  playMove()
}

function tick(now) {
  requestAnimationFrame(tick)
  const states = new Map(listPads().map((pad) => [pad.index, readPad(pad)]))
  let wanted = null
  let device = null // { pad: número de mando } o { phone: jugador de ese móvil }
  const want = (name, by) => {
    wanted = name
    device = by
  }
  const fresh = new Set()
  let order = 0
  for (const [index, { left, buttons }] of states) {
    const by = { pad: order++ }
    if (buttons.up || left.y < -0.6) want('up', by)
    else if (buttons.down || left.y > 0.6) want('down', by)
    else if (buttons.left || left.x < -0.6) want('left', by)
    else if (buttons.right || left.x > 0.6) want('right', by)
    const old = before.get(index)
    for (const name of ['cross', 'circle']) {
      if (old && buttons[name] && !old.buttons[name]) fresh.add(name)
    }
  }
  before = states
  phones.forEach((reader, slot) => {
    const phone = reader.read(getPhoneInput(slot))
    if (!phone) return
    if (Math.abs(phone.y) > 0.6) want(phone.y < 0 ? 'up' : 'down', { phone: slot })
    else if (Math.abs(phone.x) > 0.6) want(phone.x < 0 ? 'left' : 'right', { phone: slot })
    if (phone.pressed.includes('jump')) fresh.add('cross')
    if (phone.pressed.includes('pause')) fresh.add('circle')
  })
  if (blocked) {
    direction = wanted
    nextMove = Infinity
    return
  }
  if (wanted !== direction) {
    direction = wanted
    nextMove = now + WAIT
    if (wanted) move(wanted, device)
  } else if (wanted && now > nextMove) {
    nextMove = now + REPEAT
    move(wanted, device)
  }
  if (fresh.has('cross') && document.activeElement?.closest('main')) document.activeElement.click()
  if (fresh.has('circle')) {
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
  }
}

let started = false

/**
 * Permite moverse por los menús con el mando (cruceta o stick, ✕ elegir y ○ volver)
 * y con el móvil (palanca, Elegir y Volver).
 */
export function startPadMenu() {
  if (started) return
  started = true
  requestAnimationFrame(tick)
}
