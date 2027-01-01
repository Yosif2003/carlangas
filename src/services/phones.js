// Móviles que hacen de mando, vistos desde el juego.
import { decodeInput } from './phoneInput.js'
import { PHONE_PATH, relayUrl } from './relayUrl.js'

const KEY = 'carlangas:sala'
const RETRY = 2000

// En localhost hay que buscar por qué dirección entran los móviles. Con cualquier otra, como
// la de un servidor en internet, sirve la misma que ya está abierta aquí.
const LOOPBACK = /^(localhost|127\.|\[::1\]|.*\.localhost$)/
const { hostname, protocol, origin } = window.location
const shared = !LOOPBACK.test(hostname)
/** ¿Se juega desde internet? Entonces los móviles no necesitan la misma Wi-Fi. */
export const ONLINE = shared && protocol === 'https:'

// status: 'off', 'connecting', 'ready' o 'unavailable' (este servidor no admite móviles).
// addresses: por dónde pueden entrar los móviles, como http://192.168.1.20:4173.
let state = { status: 'off', code: null, addresses: [], connected: [false, false, false, false] }
const inputs = [null, null, null, null]
const sessions = [0, 0, 0, 0]
const listeners = new Set()
let socket = null
let playing = false

function update(changes) {
  state = { ...state, ...changes }
  for (const listener of listeners) listener()
}

const savedCode = () => {
  try {
    return sessionStorage.getItem(KEY)
  } catch {
    return null
  }
}

function setConnected(player, value) {
  inputs[player] = null
  sessions[player] += 1
  update({ connected: state.connected.map((old, i) => (i === player ? value : old)) })
}

const send = (message) => {
  if (socket?.readyState === 1) socket.send(JSON.stringify(message))
}

function receive(message) {
  if (message.type === 'room') {
    const { code, port, addresses, phones } = message
    try {
      sessionStorage.setItem(KEY, code)
    } catch {
      // Sin almacenamiento, al recargar habrá que escanear otra vez.
    }
    update({
      status: 'ready', code, connected: phones,
      addresses: shared ? [origin] : addresses.map((address) => `http://${address}:${port}`),
    })
    send({ type: 'playing', value: playing })
  } else if (message.type === 'join') setConnected(message.player, true)
  else if (message.type === 'leave') setConnected(message.player, false)
  else if (message.type === 'input') {
    const input = decodeInput(message.input)
    if (input) inputs[message.player] = { ...input, session: sessions[message.player] }
  }
}

/** Abre la sala. Si después se corta, lo sigue intentando con el mismo código. */
export function connectPhones() {
  if (socket) return
  if (state.status === 'off') update({ status: 'connecting' })
  socket = new WebSocket(relayUrl({ rol: 'juego', sala: state.code ?? savedCode() ?? '' }))
  socket.onmessage = ({ data }) => receive(JSON.parse(data))
  socket.onclose = () => {
    socket = null
    inputs.fill(null)
    update({ status: state.code ? 'connecting' : 'unavailable', connected: [false, false, false, false] })
    if (state.code) setTimeout(connectPhones, RETRY)
  }
}

/** Al recargar la página, vuelve a la sala que ya estaba abierta. */
export function resumePhones() {
  if (savedCode()) connectPhones()
}

export const getPhones = () => state

export function subscribePhones(listener) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export const getPhoneInput = (slot) => inputs[slot]

/** Móviles que maneja cada jugador. Jugando solo, todos son suyos. */
export const phoneSlots = (player, players) => (players === 1 ? [0, 1, 2, 3] : [player])

/** El móvil cambia sus botones según se esté jugando o en un menú. */
export function setPhonesPlaying(value) {
  playing = value
  send({ type: 'playing', value })
}

export const vibratePhone = (player, ms) => send({ type: 'vibrate', player, ms })

/** Dirección que lleva el QR de un jugador. */
export const phoneLink = ({ code }, address, player) =>
  `${address}${PHONE_PATH}?sala=${code}&jugador=${player + 1}`
