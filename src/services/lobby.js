// Multijugador en red, visto desde un dispositivo: quién más está en la misma Wi-Fi, la
// partida en marcha y los mensajes que van y vienen. El otro lado es server/lobby.js.
import { packLook, readLook } from './look.js'
import { FULL, linksFrom, lobbyUrl, REMOVED, REPLACED } from './relayUrl.js'

const KEY = 'carlangas:red'
const RETRY = 1200
const ENDED = { [REMOVED]: 'removed', [FULL]: 'full', [REPLACED]: 'replaced' }

// status: 'off', 'connecting', 'ready', 'unavailable' (este servidor no tiene multijugador),
// 'removed', 'full' o 'replaced'. match: la partida, mientras no se cierre (ver receive).
const INITIAL = { status: 'off', you: null, code: null, links: [], host: null, members: [], busy: false, match: null }
let state = INITIAL
let socket = null
let me = {} // cómo me presento: { name, body, passed, ready }
const listeners = new Set()

function update(changes) {
  state = { ...state, ...changes }
  for (const listener of listeners) listener()
}
const updateMatch = (changes) => update({ match: { ...state.match, ...changes } })
const updateSeat = (seat, changes) => updateMatch({
  seats: state.match.seats.map((old, i) => (i === seat ? { ...old, ...changes } : old)),
})

// La misma clave mientras dure la pestaña: así, al volver, se recupera el sitio.
function ownKey() {
  const fresh = Array.from(crypto.getRandomValues(new Uint8Array(12)), (byte) => byte.toString(16).padStart(2, '0')).join('')
  try {
    const key = sessionStorage.getItem(KEY) ?? fresh
    sessionStorage.setItem(KEY, key)
    return key
  } catch {
    return fresh
  }
}
const key = ownKey()

const send = (message) => {
  if (socket?.readyState === 1) socket.send(JSON.stringify(message))
}

function receive(message) {
  const { type, seat } = message
  if (type === 'room') {
    const { you, code, host, members, busy } = message
    update({ status: 'ready', you, code, host, members, busy, links: linksFrom(message) })
    return
  }
  if (type === 'start') {
    const look = packLook()
    update({
      match: {
        level: message.level, seat, leader: 0, live: false, over: null, inbox: [],
        seats: message.seats.map((one, i) => ({ ...one, here: true, look: i === seat ? readLook(look) : null })),
      },
    })
    send({ type: 'look', look })
    return
  }
  if (!state.match) return
  if (type === 'look') updateSeat(seat, { look: readLook(message.look) })
  else if (type === 'go') updateMatch({ live: true, leader: message.leader })
  else if (type === 'leader') updateMatch({ leader: seat })
  else if (type === 'here') updateSeat(seat, { here: message.here })
  else if (type === 'over') updateMatch({ over: { seat, seconds: message.seconds ?? 0 } })
  else if (type === 'game') state.match.inbox.push({ seat, data: message.data })
  else if (type === 'back') {
    updateMatch({
      leader: message.leader, live: message.live || state.match.live,
      seats: state.match.seats.map((old, i) => ({ ...old, here: message.here[i] })),
    })
  }
}

function connect(code) {
  const playing = Boolean(state.match && !state.match.over)
  const current = new WebSocket(lobbyUrl(code ? { sala: code } : {}))
  socket = current
  current.onopen = () => send({ type: 'hello', key, playing, ...me })
  current.onmessage = ({ data }) => current === socket && receive(JSON.parse(data))
  current.onclose = ({ code: reason }) => {
    if (current !== socket) return
    socket = null
    if (ENDED[reason]) {
      update({ status: ENDED[reason], match: null })
      return
    }
    update({ status: state.code ? 'connecting' : 'unavailable' })
    if (state.code) setTimeout(() => state.status === 'connecting' && !socket && connect(state.code), RETRY)
  }
}

const onVisibility = () => send({ type: 'away', away: document.hidden })

/** Entra en la sala de esta red, o en la de un código. who: { name, body, passed, ready }. */
export function joinLobby(who, code) {
  me = who
  update({ ...INITIAL, status: 'connecting' })
  connect(code)
  document.addEventListener('visibilitychange', onVisibility)
}

export function leaveLobby() {
  document.removeEventListener('visibilitychange', onVisibility)
  const old = socket
  socket = null
  old?.close()
  update(INITIAL)
}

/** Cambia cómo me ven en la sala. */
export function introduce(changes) {
  me = { ...me, ...changes }
  send({ type: 'me', ...me })
}

/** Quien dirige la sala empieza la partida o quita a alguien. */
export const startMatch = (level) => send({ type: 'start', level })
export const removeMember = (id) => send({ type: 'remove', id })

/** Ya se ha cargado el nivel. */
export const matchLoaded = () => send({ type: 'loaded' })

/** Cierra la partida en este dispositivo y vuelve a la sala. */
export function closeMatch() {
  if (state.match && !state.match.over) send({ type: 'quit' })
  me = { ...me, ready: false }
  update({ match: null })
}

/** Lo que necesita el motor para jugar en red (ver engine.js). */
export const createNet = () => ({
  seat: state.match.seat,
  leader: () => state.match?.leader,
  here: (seat) => Boolean(state.match?.seats[seat].here),
  /** Lo que ha llegado desde la última vez: [{ seat, data }]. */
  take: () => state.match?.inbox.splice(0) ?? [],
  /** Algo que ha pasado, para todos o solo para `to`. */
  tell: (data, to) => send({ type: 'game', data, to }),
  /** Dónde está cada cosa. Si la red va lenta, alguno se puede perder. */
  show: (data) => send({ type: 'state', data }),
  win: (seconds) => send({ type: 'win', seconds }),
})

export const getLobby = () => state
export function subscribeLobby(listener) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

/** Mira quién espera en esta red sin entrar. Devuelve cómo dejar de mirar. */
export function watchLobby(onMembers) {
  const spy = new WebSocket(lobbyUrl({ mirar: 1 }))
  spy.onmessage = ({ data }) => onMembers(JSON.parse(data).members)
  return () => {
    spy.onmessage = null
    spy.close()
  }
}
