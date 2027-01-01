// Direcciones del servidor que une a los jugadores con sus móviles (server/relay.js) y de
// las salas del multijugador (server/lobby.js).
export const NO_ROOM = 4004
export const REPLACED = 4001
export const REMOVED = 4002
export const FULL = 4003
export const PHONE_PATH = '/mando'

const { protocol, host, hostname, origin } = window.location
const socketUrl = (path, params) => `${protocol === 'https:' ? 'wss' : 'ws'}://${host}${path}?${new URLSearchParams(params)}`

export const relayUrl = (params) => socketUrl('/ws/mando', params)
export const lobbyUrl = (params) => socketUrl('/ws/sala', params)

// En localhost hay que buscar por qué dirección entran los demás. Con cualquier otra, como
// la de un servidor en internet, sirve la misma que ya está abierta aquí.
const shared = !/^(localhost|127\.|\[::1\]|.*\.localhost$)/.test(hostname)
/** ¿Se juega desde internet? Entonces los móviles no necesitan la misma Wi-Fi. */
export const ONLINE = shared && protocol === 'https:'

/** Por dónde pueden entrar los demás, como http://192.168.1.20:4173. */
export const linksFrom = ({ addresses, port }) =>
  (shared ? [origin] : addresses.map((address) => `http://${address}:${port}`))
