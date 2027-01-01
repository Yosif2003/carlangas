import { inputsOf, readPad, vibrate } from '../services/gamepad.js'
import { createPhoneReader } from '../services/phoneInput.js'
import { getPhoneInput, getPhones, phoneSlots, subscribePhones, vibratePhone } from '../services/phones.js'
import { getTouchInput, TOUCH } from '../services/touch.js'
import { SLOTS } from './weapons.js'

const MOUSE_SPEED = 0.0024
const KEY_TURN = 2.6 // radianes por segundo
const KEY_TURN_START = 0.9 // empieza despacio para poder apuntar
const STICK_TURN = { x: 3.4, y: 2.2 }
const PHONE_TURN = 0.0065 // radianes por píxel arrastrado

// Teclas de cada jugador, por posición en el teclado. Se evitan Mayús y Control:
// Windows y el navegador tienen atajos con ellas.
const SOLO = {
  forward: ['KeyW'], back: ['KeyS'], left: ['KeyA'], right: ['KeyD'], jump: ['Space'],
  attack: ['KeyE'], trick: ['KeyF', 'KeyR'], ride: ['KeyQ'], swap: ['KeyC'],
  turnLeft: ['ArrowLeft'], turnRight: ['ArrowRight'], lookUp: ['ArrowUp'], lookDown: ['ArrowDown'],
}
const FIRST = { ...SOLO, turnLeft: [], turnRight: [], lookUp: [], lookDown: [] }
const SECOND = {
  forward: ['ArrowUp'], back: ['ArrowDown'], left: [], right: [], jump: ['Enter', 'Numpad0', 'NumpadEnter'],
  attack: ['KeyI'], trick: ['KeyP'], ride: ['KeyU'], swap: ['KeyK'],
  turnLeft: ['ArrowLeft'], turnRight: ['ArrowRight'], lookUp: ['KeyO'], lookDown: ['KeyL'],
}
// El tercero y el cuarto juegan con el móvil o con un mando.
const KEYLESS = Object.fromEntries(Object.keys(SOLO).map((name) => [name, []]))
const ACTIONS = ['jump', 'attack', 'trick', 'ride', 'swap']
// El jugador 1 saca cada arma con su número.
const DIGITS = Object.fromEntries(SLOTS.flatMap((id, i) => [[`Digit${i + 1}`, id], [`Numpad${i + 1}`, id]]))
const WHEEL_WAIT = 180 // ms entre un arma y la siguiente al girar la rueda
const PAD_ACTIONS = {
  jump: ['cross'], attack: ['square', 'r2'], trick: ['triangle', 'l1'], ride: ['circle', 'l2'], swap: ['r1', 'left', 'right'], pause: ['options'],
}

/** Junta teclado, ratón, mandos, móviles y la propia pantalla táctil en una sola entrada por jugador. */
export function createControls({ canvas, players, isPlaying, onPause, signal }) {
  const layouts = players === 1 ? [SOLO] : [FIRST, SECOND, KEYLESS, KEYLESS].slice(0, players)
  const held = new Set()
  const mouse = { x: 0, y: 0 }
  const pressed = layouts.map(() => new Set())
  const turning = layouts.map(() => 0)
  const padBefore = new Map()
  const phones = Array.from({ length: 4 }, createPhoneReader)
  const screen = createPhoneReader()
  const on = (target, name, handler) => target.addEventListener(name, handler, { signal })
  const locked = () => document.pointerLockElement === canvas
  let clicking = false
  let wheeled = 0

  function snapshotPads() {
    padBefore.clear()
    layouts.forEach((_, player) => {
      for (const pad of inputsOf(player, players)) padBefore.set(pad.index, readPad(pad))
    })
  }

  function clear() {
    held.clear()
    clicking = false
    mouse.x = mouse.y = 0
    pressed.forEach((set) => set.clear())
    // Lo que ya estuviera pulsado en el mando no cuenta como una pulsación nueva.
    snapshotPads()
    phones.forEach((phone, slot) => phone.skip(getPhoneInput(slot)))
    screen.skip(getTouchInput())
  }

  on(window, 'keydown', (event) => {
    if (!isPlaying()) return
    if (event.code === 'Escape') onPause()
    if (DIGITS[event.code] && !event.repeat) pressed[0].add(`slot:${DIGITS[event.code]}`)
    layouts.forEach((layout, player) => {
      if (!Object.values(layout).some((codes) => codes.includes(event.code))) return
      event.preventDefault()
      held.add(event.code)
      if (event.repeat) return
      for (const action of ACTIONS) {
        if (layout[action].includes(event.code)) pressed[player].add(action)
      }
    })
  })
  on(window, 'keyup', (event) => held.delete(event.code))
  on(window, 'blur', onPause)
  on(document, 'visibilitychange', () => document.hidden && onPause())
  on(window, 'gamepaddisconnected', onPause)
  let connected = getPhones().connected
  signal.addEventListener('abort', subscribePhones(() => {
    const before = connected
    connected = getPhones().connected
    if (before.some((online, slot) => online && !connected[slot])) onPause()
  }))
  on(document, 'mousemove', (event) => {
    if (!isPlaying() || (!locked() && event.buttons === 0)) return
    mouse.x += event.movementX
    mouse.y += event.movementY
  })
  on(canvas, 'mousedown', (event) => {
    if (!isPlaying() || !locked() || event.button !== 0) return
    pressed[0].add('attack')
    clicking = true
  })
  on(window, 'mouseup', () => { clicking = false })
  on(canvas, 'wheel', () => {
    if (!isPlaying() || performance.now() - wheeled < WHEEL_WAIT) return
    wheeled = performance.now()
    pressed[0].add('swap')
  })

  return {
    clear,
    /** Lo que quiere hacer un jugador en este fotograma. turn y tilt van en radianes. */
    read(player, dt) {
      const layout = layouts[player]
      const down = (name) => layout[name].some((code) => held.has(code))
      const input = {
        side: down('right') - down('left'),
        ahead: down('forward') - down('back'),
        turn: 0,
        tilt: 0,
        jump: down('jump'),
        fire: down('attack') || (player === 0 && clicking),
        pressed: new Set(pressed[player]),
      }
      pressed[player].clear()

      const keyTurn = down('turnLeft') - down('turnRight')
      turning[player] = keyTurn ? turning[player] + dt : 0
      const speed = Math.min(KEY_TURN_START + turning[player] * 6, KEY_TURN)
      input.turn += keyTurn * speed * dt
      input.tilt += (down('lookDown') - down('lookUp')) * 1.4 * dt
      if (player === 0) {
        input.turn -= mouse.x * MOUSE_SPEED
        input.tilt += mouse.y * MOUSE_SPEED
        mouse.x = mouse.y = 0
      }

      for (const pad of inputsOf(player, players)) {
        const now = readPad(pad)
        const before = padBefore.get(pad.index) ?? now
        input.side += now.left.x
        input.ahead -= now.left.y
        // Curva suave: cerca del centro se apunta con precisión.
        input.turn -= now.right.x * Math.abs(now.right.x) * STICK_TURN.x * dt
        input.tilt += now.right.y * Math.abs(now.right.y) * STICK_TURN.y * dt
        input.jump ||= now.buttons.cross
        input.fire ||= PAD_ACTIONS.attack.some((name) => now.buttons[name])
        for (const [action, buttons] of Object.entries(PAD_ACTIONS)) {
          if (buttons.some((name) => now.buttons[name] && !before.buttons[name])) input.pressed.add(action)
        }
        padBefore.set(pad.index, now)
      }

      const touches = phoneSlots(player, players).map((slot) => phones[slot].read(getPhoneInput(slot)))
      if (players === 1) touches.push(screen.read(getTouchInput()))
      for (const phone of touches) {
        if (!phone) continue
        input.side += phone.x
        input.ahead -= phone.y
        input.turn -= phone.lookX * PHONE_TURN
        input.tilt += phone.lookY * PHONE_TURN
        input.jump ||= phone.held
        input.fire ||= phone.fire
        for (const action of phone.pressed) input.pressed.add(action)
      }

      const length = Math.hypot(input.side, input.ahead)
      if (length > 1) {
        input.side /= length
        input.ahead /= length
      }
      return input
    },
    vibrate(player, strength, duration) {
      for (const pad of inputsOf(player, players)) vibrate(pad, strength, duration)
      for (const slot of phoneSlots(player, players)) vibratePhone(slot, duration)
      if (TOUCH && players === 1) navigator.vibrate?.(duration)
    },
  }
}
