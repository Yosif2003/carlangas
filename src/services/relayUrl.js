// Dirección del servidor que une el juego y los móviles. Ver server/relay.js.
export const NO_ROOM = 4004
export const REPLACED = 4001
export const PHONE_PATH = '/mando'

export function relayUrl(params) {
  const { protocol, host } = window.location
  return `${protocol === 'https:' ? 'wss' : 'ws'}://${host}/ws/mando?${new URLSearchParams(params)}`
}
