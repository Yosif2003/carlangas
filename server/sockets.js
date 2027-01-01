// Lo que comparten los mandos y el multijugador: abrir WebSockets solo a las páginas de este
// servidor y darse cuenta de quién se ha ido sin avisar.
import { WebSocketServer } from 'ws'

const PING = 4000

export const isLoopback = (address) => address === '::1' || Boolean(address?.startsWith('127.'))

export function parse(data) {
  try {
    return JSON.parse(data)
  } catch {
    return null
  }
}

export const send = (socket, message) => {
  if (socket?.readyState === 1) socket.send(JSON.stringify(message))
}

/** Atiende una ruta de un servidor HTTP que ya existe. onClient(socket, request, url) recibe a cada uno. */
export function listenOn(httpServer, path, maxPayload, onClient) {
  const server = new WebSocketServer({ noServer: true, maxPayload })

  // Un móvil que se apaga o pierde la Wi-Fi no avisa: se descubre preguntando.
  const pulse = setInterval(() => {
    for (const socket of server.clients) {
      if (socket.alive === false) {
        socket.terminate()
        continue
      }
      socket.alive = false
      socket.ping()
    }
  }, PING)
  pulse.unref()

  httpServer.on('upgrade', (request, socket, head) => {
    const url = new URL(request.url, 'http://local')
    if (url.pathname !== path) return
    // Solo entran páginas servidas por este mismo servidor.
    const { origin, host } = request.headers
    if (!origin || !URL.canParse(origin) || new URL(origin).host !== host) {
      socket.end('HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n')
      return
    }
    server.handleUpgrade(request, socket, head, (client) => {
      client.on('pong', () => { client.alive = true })
      client.on('error', () => client.terminate())
      onClient(client, request, url)
    })
  })

  httpServer.on('close', () => {
    clearInterval(pulse)
    for (const client of server.clients) client.terminate()
    server.close()
  })
}
