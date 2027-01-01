// Multijugador en la misma red. Quien abre el juego desde la misma Wi-Fi cae en la misma sala
// sin escribir nada: desde casa todos llegan por la red local y, si el juego está en
// internet, todos salen por la misma dirección pública. El servidor solo junta a la gente y
// reenvía mensajes: no guarda ninguna foto ni sabe nada del juego.
import { lanAddresses, newCode } from './relay.js'
import { isLoopback, listenOn, parse, send } from './sockets.js'

export const LOBBY_PATH = '/ws/sala'
export const SEATS = 8
// Motivos de cierre que el juego sabe explicar.
export const REPLACED = 4001
export const REMOVED = 4002
export const FULL = 4003

const BIGGEST = 400_000 // bytes: cabe la foto de una cara, recortada
const MOST_STATE = 16_000 // bytes de un mensaje de la partida
const MOST_PER_SECOND = 220
const SLOW = 64_000 // bytes sin salir: a ese móvil no le llega el ritmo y se salta posiciones
const LOADING = 25_000 // ms que se espera a que todos carguen el nivel
const KEEP_SEAT = 45_000 // ms que se guarda el sitio de quien pierde la conexión jugando

const PRIVATE = /^(10\.|127\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[01])\.|100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.|::1$|f[cd]|fe[89ab])/i
const plain = (address) => (address ?? '').trim().replace(/^::ffff:(?=\d+\.)/i, '')

// Los cuatro primeros grupos de una IPv6: la parte que comparten los equipos de una casa.
function prefix(address) {
  const [head, tail = ''] = address.toLowerCase().split('::')
  const [before, after] = [head, tail].map((part) => part.split(':').filter(Boolean))
  const zeros = address.includes('::') ? Array(Math.max(8 - before.length - after.length, 0)).fill('0') : []
  return [...before, ...zeros, ...after].slice(0, 4).map((group) => group.replace(/^0+(?=.)/, '')).join(':')
}

/** De qué red viene alguien: la misma respuesta para todos los que comparten Wi-Fi. */
export function networkOf({ headers, socket }) {
  const direct = plain(socket.remoteAddress)
  // Detrás de un proxy, como en Render, la dirección de verdad llega en una cabecera.
  const told = PRIVATE.test(direct) && (headers['cf-connecting-ip'] ?? headers['x-forwarded-for']?.split(',')[0])
  const address = plain(told || direct)
  if (!address || PRIVATE.test(address)) return 'local'
  return address.includes(':') ? prefix(address) : address
}

const text = (value, longest, fallback) =>
  (typeof value === 'string' && value.replace(/\s+/g, ' ').trim().slice(0, longest)) || fallback

/** Añade las salas del multijugador a un servidor HTTP que ya existe. */
export function attachLobby(httpServer, { loading = LOADING, keepSeat = KEEP_SEAT } = {}) {
  const rooms = new Map() // por código

  function roomFor(network, code) {
    const wanted = rooms.get(code) ?? [...rooms.values()].find((room) => room.network === network)
    if (wanted) return wanted
    let fresh = newCode(4)
    while (rooms.has(fresh)) fresh = newCode(4)
    const room = { code: fresh, network, members: [], watchers: new Set(), arriving: new Set(), removed: new Set(), match: null }
    rooms.set(fresh, room)
    return room
  }

  const online = ({ socket }) => socket !== null
  const seatOf = (room, member) => (member ? room.match?.seats.findIndex((seat) => seat.member === member) ?? -1 : -1)
  const present = (seat) => Boolean(seat?.member) && online(seat.member) && !seat.member.away
  const hostOf = (room) => room.members.find(online) ?? null

  function tellRoom(room) {
    const { address, port } = httpServer.address() ?? {}
    const message = {
      type: 'room', code: room.code, port, host: hostOf(room)?.id, busy: room.match !== null,
      // Por dónde pueden entrar los demás, si este servidor se ve desde fuera del equipo.
      addresses: isLoopback(address) ? [] : lanAddresses(),
      members: room.members.map((member) => ({
        id: member.id, name: member.name, body: member.body, ready: member.ready, playing: seatOf(room, member) >= 0, online: online(member),
      })),
    }
    for (const member of room.members) send(member.socket, { ...message, you: member.id })
    for (const watcher of room.watchers) send(watcher, message)
  }

  const tellMatch = ({ match }, message, except) => match?.seats.forEach(({ member }) => {
    if (member && member !== except) send(member.socket, message)
  })

  // Uno de los que juegan mueve a los enanos y al jefe para todos: el primero que siga ahí.
  function chooseLeader(room) {
    const { match } = room
    if (!match || present(match.seats[match.leader])) return
    const next = match.seats.findIndex(present)
    if (next < 0) return
    match.leader = next
    tellMatch(room, { type: 'leader', seat: next })
  }

  function checkLoaded(room) {
    const { match } = room
    if (!match || match.live || match.seats.some((seat) => present(seat) && !seat.loaded)) return
    clearTimeout(match.timer)
    match.live = true
    chooseLeader(room)
    tellMatch(room, { type: 'go', leader: match.leader })
  }

  function endMatch(room) {
    clearTimeout(room.match.timer)
    for (const { member } of room.match.seats) if (member) member.ready = false
    room.match = null
    room.members = room.members.filter(online)
  }

  function start(room, host, level) {
    if (room.match || host !== hostOf(room) || !/^[a-z]{2,20}$/.test(level)) return
    host.ready = true
    const players = room.members.filter((member) => online(member) && member.ready)
    if (players.length < 2) return
    room.match = {
      live: false, leader: 0, seats: players.map((member) => ({ member, loaded: false, looked: false })),
      timer: setTimeout(() => {
        for (const seat of room.match.seats) seat.loaded = true
        checkLoaded(room)
      }, loading),
    }
    room.match.timer.unref()
    const seats = players.map(({ id, name, passed }) => ({ id, name, passed }))
    players.forEach((member, seat) => send(member.socket, { type: 'start', level, seat, seats }))
    tellRoom(room)
  }

  // Deja la partida, pero no la sala.
  function leaveMatch(room, member) {
    const seat = seatOf(room, member)
    if (seat < 0) return
    room.match.seats[seat].member = null
    member.ready = false
    if (!room.match.seats.some((one) => one.member && online(one.member))) {
      endMatch(room)
      return
    }
    tellMatch(room, { type: 'here', seat, here: false, left: true })
    chooseLeader(room)
    checkLoaded(room)
  }

  function leaveRoom(room, member) {
    clearTimeout(member.expiry)
    leaveMatch(room, member)
    room.members = room.members.filter((other) => other !== member)
    tellRoom(room)
    dropEmpty(room)
  }

  const dropEmpty = (room) => {
    if (!room.members.length && !room.watchers.size && !room.arriving.size) rooms.delete(room.code)
  }

  function setPresence(room, member) {
    const seat = seatOf(room, member)
    if (seat < 0) return
    tellMatch(room, { type: 'here', seat, here: present(room.match.seats[seat]) }, member)
    chooseLeader(room)
    checkLoaded(room)
  }

  const describe = (member, { name, body, passed, ready }) => {
    member.name = text(name, 12, member.name ?? 'Jugador')
    member.body = text(body, 20, member.body ?? '')
    member.passed = Number.isInteger(passed) ? Math.min(Math.max(passed, 0), 99) : member.passed ?? 0
    if (typeof ready === 'boolean') member.ready = ready
  }

  /** Alguien se presenta. Si ya estaba, con la misma clave, recupera su sitio. */
  function enter(room, socket, hello) {
    const key = text(hello.key, 40, null)
    if (!key || room.removed.has(key)) {
      socket.close(key ? REMOVED : 1008)
      return null
    }
    let member = room.members.find((other) => other.key === key)
    if (!member) {
      if (room.members.length >= SEATS) {
        socket.close(FULL)
        return null
      }
      member = { key, id: newCode(8), socket: null, ready: false, away: false }
      room.members.push(member)
    }
    clearTimeout(member.expiry)
    const old = member.socket
    member.socket = socket
    member.away = false
    old?.close(REPLACED)
    describe(member, hello)
    const seat = seatOf(room, member)
    if (hello.playing !== true) leaveMatch(room, member) // ha recargado la página
    else if (seat < 0) send(socket, { type: 'over', seat: -1 }) // la partida acabó sin él
    else {
      const { leader, live, seats } = room.match
      send(socket, { type: 'back', leader, live, here: seats.map(present) })
      setPresence(room, member)
      tellMatch(room, { type: 'game', seat, data: { t: 'back' } }, member)
    }
    tellRoom(room)
    return member
  }

  function hear(room, member, data) {
    const message = parse(data)
    const seat = seatOf(room, member)
    const { match } = room
    switch (message?.type) {
      case 'me':
        describe(member, message)
        tellRoom(room)
        break
      case 'start':
        start(room, member, String(message.level))
        break
      case 'remove': {
        const other = room.members.find(({ id }) => id === message.id)
        if (!other || other === member || member !== hostOf(room)) break
        room.removed.add(other.key)
        other.socket?.close(REMOVED)
        leaveRoom(room, other)
        break
      }
      case 'look':
        // La foto pasa de largo hacia quienes juegan esta partida; aquí no se queda.
        if (seat < 0 || match.seats[seat].looked) break
        match.seats[seat].looked = true
        tellMatch(room, { type: 'look', seat, look: message.look }, member)
        break
      case 'loaded':
        if (seat < 0) break
        match.seats[seat].loaded = true
        checkLoaded(room)
        break
      case 'away':
        member.away = message.away === true
        setPresence(room, member)
        break
      case 'state':
      case 'game':
        if (seat < 0 || data.length > MOST_STATE) break
        match.seats.forEach(({ member: other }, i) => {
          if (!other || other === member || (Number.isInteger(message.to) && message.to !== i)) return
          // Las posiciones se repiten enseguida: a un móvil lento se le saltan en vez de acumularlas.
          if (message.type === 'state' && other.socket?.bufferedAmount > SLOW) return
          send(other.socket, { type: 'game', seat, data: message.data })
        })
        break
      case 'win':
        if (seat < 0 || !match.live) break
        tellMatch(room, { type: 'over', seat, seconds: Number(message.seconds) || 0 })
        endMatch(room)
        tellRoom(room)
        break
      case 'quit':
        leaveMatch(room, member)
        tellRoom(room)
        break
    }
  }

  listenOn(httpServer, LOBBY_PATH, BIGGEST, (socket, request, url) => {
    const room = roomFor(networkOf(request), url.searchParams.get('sala')?.toUpperCase())
    if (url.searchParams.has('mirar')) {
      room.watchers.add(socket)
      socket.on('close', () => {
        room.watchers.delete(socket)
        dropEmpty(room)
      })
      tellRoom(room)
      return
    }
    room.arriving.add(socket)
    let member = null
    let second = 0
    let count = 0
    socket.on('message', (data) => {
      const now = Math.floor(Date.now() / 1000)
      if (now !== second) [second, count] = [now, 0]
      if (++count > MOST_PER_SECOND) {
        socket.close(1008)
        return
      }
      if (member) {
        if (member.socket === socket) hear(room, member, data)
        return
      }
      const hello = parse(data)
      if (hello?.type !== 'hello') return
      member = enter(room, socket, hello)
      room.arriving.delete(socket)
    })
    socket.on('close', () => {
      room.arriving.delete(socket)
      if (!member || member.socket !== socket) {
        dropEmpty(room)
        return
      }
      member.socket = null
      if (seatOf(room, member) < 0) {
        leaveRoom(room, member)
        return
      }
      if (!room.match.seats.some((seat) => seat.member && online(seat.member))) {
        leaveRoom(room, member)
        return
      }
      setPresence(room, member)
      tellRoom(room)
      member.expiry = setTimeout(() => leaveRoom(room, member), keepSeat)
      member.expiry.unref()
    })
  })

  httpServer.on('close', () => {
    for (const { match, members } of rooms.values()) {
      clearTimeout(match?.timer)
      for (const { expiry } of members) clearTimeout(expiry)
    }
  })
}
