import assert from 'node:assert/strict'
import { once } from 'node:events'
import { createServer } from 'node:http'
import { test } from 'node:test'
import { WebSocket } from 'ws'
import { attachLobby, FULL, LOBBY_PATH, networkOf, REMOVED, REPLACED, SEATS } from './lobby.js'

async function open(t, options) {
  const server = createServer()
  attachLobby(server, options)
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const sockets = []
  t.after(() => {
    for (const socket of sockets) socket.terminate()
    server.close()
  })
  const host = `127.0.0.1:${server.address().port}`

  // from: la dirección pública desde la que llega, como si hubiera un proxy delante.
  return (hello, { from, query = '' } = {}) => {
    const socket = new WebSocket(`ws://${host}${LOBBY_PATH}?${query}`, {
      origin: `http://${host}`, headers: from ? { 'x-forwarded-for': from } : {},
    })
    sockets.push(socket)
    socket.on('error', () => {})
    const inbox = []
    let wake = () => {}
    socket.on('message', (data) => {
      inbox.push(JSON.parse(data))
      wake()
    })
    const send = (message) => socket.send(JSON.stringify(message))
    if (hello) socket.on('open', () => send({ type: 'hello', ...hello }))
    return {
      socket,
      send,
      /** Espera un mensaje de ese tipo que cumpla la condición y descarta los anteriores. */
      async until(type, accept = () => true) {
        for (;;) {
          while (inbox.length) {
            const message = inbox.shift()
            if (message.type === type && accept(message)) return message
          }
          await new Promise((resolve) => { wake = resolve })
        }
      },
      pending: () => inbox.map(({ type }) => type),
      closed: new Promise((resolve) => { socket.on('close', resolve) }),
    }
  }
}

const names = ({ members }) => members.map(({ name }) => name)
const count = (n) => ({ members }) => members.length === n

async function play(connect, people = ['Ana', 'Beto']) {
  const phones = people.map((name) => connect({ key: `clave-${name}`, name, ready: true }))
  // Entran por orden para que la primera persona dirija la sala.
  await phones[0].until('room', count(people.length))
  phones[0].send({ type: 'start', level: 'cumbres' })
  const starts = await Promise.all(phones.map((phone) => phone.until('start')))
  return { phones, starts }
}

test('quienes comparten red se encuentran sin escribir nada, y los demás no', async (t) => {
  const connect = await open(t)
  const ana = connect({ key: 'a', name: '  Ana   Lu ', body: 'lobo' }, { from: '203.0.113.7' })
  const first = await ana.until('room')
  assert.deepEqual(names(first), ['Ana Lu'])
  assert.equal(first.host, first.you)
  const beto = connect({ key: 'b', name: 'Beto' }, { from: '203.0.113.7' })
  assert.deepEqual(names(await beto.until('room')), ['Ana Lu', 'Beto'])
  assert.deepEqual(names(await ana.until('room', count(2))), ['Ana Lu', 'Beto'])
  const far = connect({ key: 'c', name: 'Cora' }, { from: '198.51.100.4' })
  assert.deepEqual(names(await far.until('room')), ['Cora'])
  // Con el código de la sala se entra desde otra red.
  const guest = connect({ key: 'd', name: 'Dani' }, { from: '198.51.100.9', query: `sala=${first.code.toLowerCase()}` })
  assert.equal((await guest.until('room')).members.length, 3)
})

test('la red se reconoce detrás de un proxy, en IPv6 y en casa', () => {
  const at = (remoteAddress, headers = {}) => networkOf({ headers, socket: { remoteAddress } })
  assert.equal(at('::ffff:192.168.1.20'), 'local')
  assert.equal(at('::1'), 'local')
  assert.equal(at('10.0.0.3', { 'x-forwarded-for': '203.0.113.7, 10.1.1.1' }), '203.0.113.7')
  assert.equal(at('10.0.0.3', { 'x-forwarded-for': '1.2.3.4', 'cf-connecting-ip': '203.0.113.7' }), '203.0.113.7')
  // Un equipo de fuera no puede decir que viene de otra red.
  assert.equal(at('203.0.113.50', { 'x-forwarded-for': '203.0.113.7' }), '203.0.113.50')
  const home = at('10.0.0.3', { 'x-forwarded-for': '2001:db8:12:0:aaaa::1' })
  assert.equal(home, at('10.0.0.3', { 'x-forwarded-for': '2001:0db8:0012::bbbb:2' }))
  assert.notEqual(home, at('10.0.0.3', { 'x-forwarded-for': '2001:db8:13::1' }))
})

test('quien mira el menú ve quién espera, pero no ocupa sitio', async (t) => {
  const connect = await open(t)
  const menu = connect(null, { query: 'mirar=1' })
  assert.deepEqual(names(await menu.until('room')), [])
  connect({ key: 'a', name: 'Ana' })
  assert.deepEqual(names(await menu.until('room', count(1))), ['Ana'])
})

test('la partida empieza cuando todos han cargado y reenvía lo que pasa', async (t) => {
  const connect = await open(t)
  const { phones: [ana, beto], starts } = await play(connect)
  assert.deepEqual(starts.map(({ seat }) => seat), [0, 1])
  assert.deepEqual(starts[1].seats.map(({ name }) => name), ['Ana', 'Beto'])
  const photo = `data:image/jpeg;base64,${'A'.repeat(200_000)}`
  ana.send({ type: 'look', look: { face: { photo } } })
  assert.equal((await beto.until('look')).look.face.photo.length, photo.length)
  ana.send({ type: 'loaded' })
  beto.send({ type: 'loaded' })
  assert.equal((await ana.until('go')).leader, 0)
  await beto.until('go')
  beto.send({ type: 'state', data: { t: 's', p: [1, 2, 3] } })
  assert.deepEqual(await ana.until('game'), { type: 'game', seat: 1, data: { t: 's', p: [1, 2, 3] } })
  beto.send({ type: 'win', seconds: 61.5 })
  for (const phone of [ana, beto]) {
    assert.deepEqual(await phone.until('over'), { type: 'over', seat: 1, seconds: 61.5 })
    assert.equal((await phone.until('room')).busy, false)
  }
})

test('un mensaje con destinatario solo le llega a esa persona', async (t) => {
  const connect = await open(t)
  const { phones } = await play(connect, ['Ana', 'Beto', 'Cora'])
  for (const phone of phones) phone.send({ type: 'loaded' })
  await Promise.all(phones.map((phone) => phone.until('go')))
  phones[0].send({ type: 'game', to: 2, data: { t: 'hurt' } })
  phones[0].send({ type: 'game', data: { t: 'end' } })
  assert.equal((await phones[2].until('game')).data.t, 'hurt')
  assert.equal((await phones[1].until('game')).data.t, 'end')
})

test('si quien dirige bloquea el móvil, dirige otra persona, y al volver recupera su sitio', async (t) => {
  const connect = await open(t)
  const { phones: [ana, beto] } = await play(connect)
  ana.send({ type: 'loaded' })
  beto.send({ type: 'loaded' })
  await beto.until('go')
  ana.send({ type: 'away', away: true })
  assert.deepEqual(await beto.until('here'), { type: 'here', seat: 0, here: false })
  assert.equal((await beto.until('leader')).seat, 1)
  ana.socket.terminate()
  const again = connect({ key: 'clave-Ana', name: 'Ana', playing: true })
  assert.deepEqual(await again.until('back'), { type: 'back', leader: 1, live: true, here: [true, true] })
  assert.equal((await beto.until('here', ({ here }) => here)).seat, 0)
  // Si recarga la página, deja la partida y se queda en la sala.
  const reloaded = connect({ key: 'clave-Ana', name: 'Ana' })
  assert.equal(await again.closed, REPLACED)
  assert.equal((await beto.until('here', ({ here }) => !here)).left, true)
  assert.deepEqual((await reloaded.until('room')).members.map(({ playing }) => playing), [false, true])
})

test('no se espera para siempre a quien no carga, ni a quien se va', async (t) => {
  const connect = await open(t, { loading: 60, keepSeat: 40 })
  const { phones: [ana, beto] } = await play(connect)
  ana.send({ type: 'loaded' })
  await ana.until('go')
  beto.socket.terminate()
  await ana.until('here', ({ left }) => left)
  assert.deepEqual(names(await ana.until('room', count(1))), ['Ana'])
})

test('solo quien dirige la sala empieza y quita a gente, y hace falta alguien más', async (t) => {
  const connect = await open(t)
  const ana = connect({ key: 'a', name: 'Ana' })
  await ana.until('room')
  ana.send({ type: 'start', level: 'cumbres' })
  const beto = connect({ key: 'b', name: 'Beto', ready: true })
  const { members } = await beto.until('room', count(2))
  beto.send({ type: 'start', level: 'cumbres' })
  beto.send({ type: 'remove', id: members[0].id })
  ana.send({ type: 'remove', id: members[1].id })
  assert.equal(await beto.closed, REMOVED)
  assert.ok(!beto.pending().includes('start'))
  // No vuelve a entrar en esta sala.
  assert.equal(await connect({ key: 'b', name: 'Beto' }).closed, REMOVED)
})

test('caben ocho, y los mensajes rotos no tiran nada', async (t) => {
  const connect = await open(t)
  const phones = Array.from({ length: SEATS }, (_, i) => connect({ key: `k${i}`, name: `P${i}` }))
  await phones[0].until('room', count(SEATS))
  assert.equal(await connect({ key: 'otro' }).closed, FULL)
  phones[1].socket.send('{{{')
  phones[1].send({ type: 'start' })
  phones[1].send({ type: 'game', data: 1 })
  phones[1].send({ type: 'me', name: { raro: true }, passed: 'x' })
  assert.equal((await phones[1].until('room', ({ members }) => members.length === SEATS)).members[1].name, 'P1')
})
