import assert from 'node:assert/strict'
import { once } from 'node:events'
import { createServer } from 'node:http'
import { test } from 'node:test'
import { WebSocket } from 'ws'
import { attachRelay, lanAddresses, NO_ROOM, RELAY_PATH, REPLACED } from './relay.js'

async function start(t) {
  const server = createServer()
  attachRelay(server)
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const sockets = []
  t.after(() => {
    for (const socket of sockets) socket.terminate()
    server.close()
  })
  const host = `127.0.0.1:${server.address().port}`

  // Conecta y guarda los mensajes, para poder esperarlos en orden.
  return (query, origin = `http://${host}`) => {
    const socket = new WebSocket(`ws://${host}${RELAY_PATH}?${query}`, { origin })
    sockets.push(socket)
    socket.on('error', () => {})
    const inbox = []
    const waiting = []
    socket.on('message', (data) => {
      const message = JSON.parse(data)
      if (waiting.length) waiting.shift()(message)
      else inbox.push(message)
    })
    const next = () => (inbox.length ? inbox.shift() : new Promise((resolve) => { waiting.push(resolve) }))
    return {
      socket,
      next,
      async until(type) {
        for (;;) {
          const message = await next()
          if (message.type === type) return message
        }
      },
      send: (message) => socket.send(JSON.stringify(message)),
      closed: new Promise((resolve) => { socket.on('close', resolve) }),
    }
  }
}

test('cuatro móviles se emparejan y cada uno maneja a su jugador', async (t) => {
  const connect = await start(t)
  const game = connect('rol=juego')
  const { code } = await game.until('room')
  const first = connect(`rol=mando&sala=${code}&jugador=1`)
  assert.equal((await game.until('join')).player, 0)
  const second = connect(`rol=mando&sala=${code}&jugador=2`)
  assert.equal((await game.until('join')).player, 1)
  const third = connect(`rol=mando&sala=${code}&jugador=3`)
  assert.equal((await game.until('join')).player, 2)
  const fourth = connect(`rol=mando&sala=${code}&jugador=4`)
  assert.equal((await game.until('join')).player, 3)

  assert.equal((await first.until('game')).online, true)
  second.send([0, -1, 0, 0, 1, 1, 0, 0, 0])
  assert.deepEqual(await game.until('input'), { type: 'input', player: 1, input: [0, -1, 0, 0, 1, 1, 0, 0, 0] })

  await first.until('playing')
  game.send({ type: 'playing', value: true })
  assert.equal((await first.until('playing')).value, true)
  game.send({ type: 'vibrate', player: 1, ms: 9999 })
  assert.equal((await second.until('vibrate')).ms, 500)
  third.send([1, 0, 0, 0, 0, 0, 0, 0, 0, 0])
  assert.equal((await game.until('input')).player, 2)
  fourth.send([0, 1, 0, 0, 0, 0, 0, 0, 0, 0])
  assert.equal((await game.until('input')).player, 3)

  first.socket.close()
  assert.equal((await game.until('leave')).player, 0)
})

test('sin sala no se entra, y el último móvil sustituye al anterior', async (t) => {
  const connect = await start(t)
  assert.equal(await connect('rol=mando&sala=AAAAAA&jugador=1').closed, NO_ROOM)

  const game = connect('rol=juego')
  const { code } = await game.until('room')
  const old = connect(`rol=mando&sala=${code}&jugador=1`)
  await old.until('game')
  const current = connect(`rol=mando&sala=${code}&jugador=1`)
  assert.equal(await old.closed, REPLACED)
  await current.until('game')
  current.send([1, 0, 0, 0, 0, 0, 0, 0, 0, 0])
  assert.equal((await game.until('input')).input[0], 1)
})

test('al recargar, el juego recupera su sala con los móviles dentro', async (t) => {
  const connect = await start(t)
  const game = connect('rol=juego')
  const { code } = await game.until('room')
  const phone = connect(`rol=mando&sala=${code}&jugador=2`)
  assert.equal((await phone.until('game')).online, true)
  game.socket.close()
  assert.equal((await phone.until('game')).online, false)
  const room = await connect(`rol=juego&sala=${code}`).until('room')
  assert.deepEqual([room.code, room.phones], [code, [false, true, false, false]])
  // Con el juego dentro, otra pestaña recibe una sala distinta.
  assert.notEqual((await connect(`rol=juego&sala=${code}`).until('room')).code, code)
})

test('rechaza páginas de otros sitios y aguanta mensajes rotos', async (t) => {
  const connect = await start(t)
  const stranger = connect('rol=juego', 'https://otro-sitio.example')
  const [, response] = await once(stranger.socket, 'unexpected-response')
  assert.equal(response.statusCode, 403)

  const game = connect('rol=juego')
  const { code, addresses } = await game.until('room')
  assert.deepEqual(addresses, [], 'escuchando solo en este equipo no ofrece direcciones')
  const phone = connect(`rol=mando&sala=${code}&jugador=1`)
  await phone.until('game')
  phone.socket.send('{roto')
  assert.equal((await game.until('input')).input, null)
})

test('la dirección de la Wi-Fi va antes que las virtuales', () => {
  const address = (value, internal = false) => [{ family: 'IPv4', internal, address: value }]
  assert.deepEqual(lanAddresses({
    'vEthernet (WSL)': address('172.20.0.1'),
    'Wi-Fi': address('192.168.1.5'),
    Ethernet: address('169.254.3.4'),
    lo: address('127.0.0.1', true),
  }), ['192.168.1.5', '172.20.0.1'])
})
