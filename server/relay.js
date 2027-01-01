// Une el juego con los móviles que hacen de mando, dentro de la red local.
// El juego abre una sala y cada móvil entra con el código del QR: lo que se toca
// en el móvil llega aquí y se reenvía al juego.
import { randomInt } from 'node:crypto'
import { networkInterfaces } from 'node:os'
import { WebSocketServer } from 'ws'

export const RELAY_PATH = '/ws/mando'
// Motivos de cierre que el móvil sabe explicar.
export const NO_ROOM = 4004
export const REPLACED = 4001

const LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789' // sin letras que se confundan
const CODE = new RegExp(`^[${LETTERS}]{6}$`)
const MAX_ROOMS = 50
const KEEP_ROOM = 5 * 60_000 // ms que una sala espera a que el juego vuelva
const PING = 4000
const VIRTUAL = /vethernet|virtual|vmware|vbox|wsl|docker|hyper-v|tailscale|zerotier|vpn/i

const newCode = () => Array.from({ length: 6 }, () => LETTERS[randomInt(LETTERS.length)]).join('')

/** Direcciones de este equipo en la red local. Las de adaptadores virtuales van al final. */
export function lanAddresses(interfaces = networkInterfaces()) {
  return Object.entries(interfaces)
    .flatMap(([name, addresses]) => addresses.map((address) => ({ name, ...address })))
    .filter(({ family, internal, address }) => family === 'IPv4' && !internal && !address.startsWith('169.254.'))
    .sort((a, b) => VIRTUAL.test(a.name) - VIRTUAL.test(b.name))
    .map(({ address }) => address)
}

const isLoopback = (address) => address === '::1' || address?.startsWith('127.')

function parse(data) {
  try {
    return JSON.parse(data)
  } catch {
    return null
  }
}

/** Añade las salas de mandos a un servidor HTTP que ya existe. */
export function attachRelay(httpServer) {
  const server = new WebSocketServer({ noServer: true, maxPayload: 512 })
  const rooms = new Map()

  const send = (socket, message) => {
    if (socket?.readyState === 1) socket.send(JSON.stringify(message))
  }

  function openRoom(wanted) {
    const room = rooms.get(wanted)
    // Al recargar, el juego recupera su sala y los móviles no tienen que emparejarse otra vez.
    if (room && !room.host) return room
    if (!room && rooms.size >= MAX_ROOMS) return null
    let code = wanted
    while (!CODE.test(code) || rooms.has(code)) code = newCode()
    const created = { code, host: null, phones: [null, null, null, null], playing: false }
    rooms.set(code, created)
    return created
  }

  function joinAsGame(socket, wanted) {
    const room = openRoom(wanted)
    if (!room) {
      socket.close(1013)
      return
    }
    clearTimeout(room.expiry)
    room.host = socket
    const { address, port } = httpServer.address()
    send(socket, {
      type: 'room', code: room.code, port,
      // Si el servidor solo escucha en este equipo, ningún móvil puede entrar.
      addresses: isLoopback(address) ? [] : lanAddresses(),
      phones: room.phones.map(Boolean),
    })
    for (const phone of room.phones) send(phone, { type: 'game', online: true })

    socket.on('message', (data) => {
      const message = parse(data)
      if (message?.type === 'playing') {
        room.playing = Boolean(message.value)
        for (const phone of room.phones) send(phone, { type: 'playing', value: room.playing })
      }
      if (message?.type === 'vibrate') {
        const ms = Math.min(Math.max(Number(message.ms) || 0, 0), 500)
        send(room.phones[message.player], { type: 'vibrate', ms })
      }
    })
    socket.on('close', () => {
      room.host = null
      for (const phone of room.phones) send(phone, { type: 'game', online: false })
      room.expiry = setTimeout(() => {
        rooms.delete(room.code)
        for (const phone of room.phones) phone?.close(NO_ROOM)
      }, KEEP_ROOM)
      room.expiry.unref()
    })
  }

  function joinAsPhone(socket, code, player) {
    const room = rooms.get(code)
    if (!room) {
      socket.close(NO_ROOM)
      return
    }
    // El último móvil que escanea el QR de un jugador es el que manda.
    const previous = room.phones[player]
    room.phones[player] = socket
    previous?.close(REPLACED)
    send(socket, { type: 'game', online: Boolean(room.host) })
    send(socket, { type: 'playing', value: room.playing })
    send(room.host, { type: 'join', player })

    socket.on('message', (data) => {
      if (room.phones[player] === socket) send(room.host, { type: 'input', player, input: parse(data) })
    })
    socket.on('close', () => {
      if (room.phones[player] !== socket) return
      room.phones[player] = null
      send(room.host, { type: 'leave', player })
    })
  }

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

  function onUpgrade(request, socket, head) {
    const url = new URL(request.url, 'http://local')
    if (url.pathname !== RELAY_PATH) return
    // Solo entran páginas servidas por este mismo servidor.
    const { origin, host } = request.headers
    if (!origin || !URL.canParse(origin) || new URL(origin).host !== host) {
      socket.end('HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n')
      return
    }
    server.handleUpgrade(request, socket, head, (client) => {
      client.on('pong', () => { client.alive = true })
      client.on('error', () => client.terminate())
      const code = url.searchParams.get('sala') ?? ''
      if (url.searchParams.get('rol') === 'juego') joinAsGame(client, code)
      else joinAsPhone(client, code, Math.max(['1', '2', '3', '4'].indexOf(url.searchParams.get('jugador')), 0))
    })
  }

  httpServer.on('upgrade', onUpgrade)
  httpServer.on('close', () => {
    clearInterval(pulse)
    for (const { expiry } of rooms.values()) clearTimeout(expiry)
    for (const client of server.clients) client.terminate()
    server.close()
  })
}
