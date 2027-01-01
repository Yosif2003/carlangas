import { encodeInput } from '../services/phoneInput'
import { NO_ROOM, relayUrl, REPLACED } from '../services/relayUrl'

const RETRY = 1500

/**
 * Conexión del móvil con el juego. Avisa con onChange({ status, playing }); status es
 * 'connecting', 'ready', 'offline' (el juego se ha cerrado), 'missing' (esa sala no
 * existe) o 'replaced' (otro móvil ha escaneado el mismo QR).
 */
export function openPhoneLink({ code, player, onChange }) {
  let socket
  let retry
  let frame = null
  let latest = null
  let closed = false

  function flush() {
    cancelAnimationFrame(frame)
    frame = null
    if (latest && socket.readyState === 1) socket.send(JSON.stringify(encodeInput(latest)))
  }

  function connect() {
    socket = new WebSocket(relayUrl({ rol: 'mando', sala: code, jugador: player + 1 }))
    socket.onopen = flush
    socket.onmessage = ({ data }) => {
      const message = JSON.parse(data)
      if (message.type === 'game') onChange({ status: message.online ? 'ready' : 'offline' })
      if (message.type === 'playing') onChange({ playing: message.value })
      if (message.type === 'vibrate') navigator.vibrate?.(message.ms)
    }
    socket.onclose = ({ code: reason }) => {
      if (closed) return
      if (reason === REPLACED) {
        onChange({ status: 'replaced' })
        return
      }
      onChange({ status: reason === NO_ROOM ? 'missing' : 'connecting' })
      retry = setTimeout(connect, RETRY)
    }
  }
  connect()

  return {
    /** Envía el estado, como mucho una vez por fotograma. */
    send(input) {
      latest = input
      frame ??= requestAnimationFrame(flush)
    },
    flush,
    close() {
      closed = true
      clearTimeout(retry)
      cancelAnimationFrame(frame)
      socket.close()
    },
  }
}
