// Quién golpea a quién: cuchilladas, balas, enanos, jefe y lo que se recoge. En una partida
// en red, cada dispositivo manda sobre su propio jugador, y uno de ellos (net.leader) mueve a
// los enanos y al jefe para todos.
import { canHurt, createBoss, endIntro, hurtBoss, inStrike, isFighting, steadyBoss, stepBoss, stepWaves, strikeBoss, surrender } from './boss.js'
import { HEARTS, inReach } from './combat.js'
import { glideBoss, hearBoss, packBoss, packPlayer } from './netplay.js'
import { hitBody, hitRock, lookingAt, scatterFrom, SLOTS, weaponOf } from './weapons.js'

// Monedas por vencer a cada uno.
const REWARD = { dwarf: 2, boss: 60 }
const PERSON = { radius: 0.42, height: 1.75 }
const BOSS_RADIUS = 0.8
const CLOSE = 5 // perdigones que tienen que dar para quitar dos corazones
const HEARD = 40 // metros a los que deja de oírse lo de los demás
const PACE = { self: 1 / 20, world: 1 / 15 } // segundos entre una noticia y la siguiente
const AWAY = { x: 0, y: -900, z: 900 } // quien no está en la partida no estorba

const round = (value) => Math.round(value * 100) / 100
const spot = ({ x, y, z }) => ({ x: round(x), y: round(y), z: round(z) })

/**
 * people: todos los jugadores por su sitio; runners: los que se manejan en este dispositivo.
 * on: { announce(nombre, runner), sound(nombre, volumen de 0 a 1), boss(si hay pelea),
 * roar(), shake() }.
 */
export function createBattle({ level, people, runners, horde, shots, pickups, bossModel, sparks, assist, net, on }) {
  const { boxes } = level
  let boss = null
  let coins = 0
  let led = false
  const since = { self: 0, world: 0 }

  const leads = () => !net || net.leader() === net.seat
  const own = (seat) => runners.find((runner) => runner.seat === seat)
  const present = (seat) => !net || seat === net.seat || net.here(seat)
  const places = () => people.map(({ feet }, seat) => (present(seat) ? feet : AWAY))
  const loudness = (at) => (net && at
    ? Math.max(1 - Math.hypot(at.x - runners[0].feet.x, at.z - runners[0].feet.z) / HEARD, 0) ** 1.5 : 1)
  const sound = (name, at) => on.sound(name, loudness(at))

  // Algo que oyen todos: lo cuenta quien dirige.
  function tellAll(name, at) {
    sound(name, at)
    net?.tell({ t: 'sound', name, at: at && spot(at) })
  }

  function pay(amount) {
    coins += amount
    net?.tell({ t: 'pay', amount })
  }

  function wound(seat, from, kind, amount) {
    const runner = own(seat)
    if (!runner) {
      net.tell({ t: 'hurt', from: spot(from), kind, amount }, seat)
      return 'hurt'
    }
    const harm = runner.hurt(from, kind, amount)
    if (harm) {
      on.announce(harm, runner)
      net?.tell({ t: 'ouch' })
    }
    return harm
  }

  function hurtDwarf(index, amount, runner) {
    const outcome = horde.hurt(index, amount, runner.feet)
    if (!leads()) net.tell({ t: 'dwarf', index, amount, from: spot(runner.feet) }, net.leader())
    else if (outcome === 'kill') pay(REWARD.dwarf)
    return outcome
  }

  function defeat() {
    pay(REWARD.boss)
    on.boss(false)
    tellAll('beaten')
    net?.tell({ t: 'beaten' })
  }

  // Golpea al jefe, con el cuchillo de alguien (`by`) o de un tiro. Devuelve lo que se oye.
  function strikeThe(amount, by) {
    if (!boss || !(by ? inStrike(boss, by.feet, by.yaw) : canHurt(boss))) return null
    bossModel.flash()
    if (!leads()) {
      // Cuándo se rinde lo decide quien lo dirige.
      boss.health = Math.max(boss.health - amount, 0.01)
      net.tell({ t: 'boss', amount }, net.leader())
    } else if ((by ? strikeBoss(boss, by.feet, by.yaw) : hurtBoss(boss, amount)) === 'beaten') defeat()
    return 'hit'
  }

  /** La cuchillada alcanza a los enanos, al jefe y también a los demás jugadores. */
  function swing(runner) {
    const heard = new Set(horde.within(runner.feet, runner.yaw).map((index) => hurtDwarf(index, 1, runner)))
    heard.add(strikeThe(1, runner))
    people.forEach((other, seat) => {
      if (other === runner || !present(seat) || !inReach(runner.feet, runner.yaw, other.feet)) return
      if (wound(seat, runner.feet)) heard.add('hit')
    })
    tellHits(heard, runner)
  }

  function tellHits(heard, runner) {
    const name = heard.has('kill') ? 'kill' : heard.has('hit') ? 'hit' : null
    if (!name) return
    runner.mark(name)
    on.announce(name, runner)
  }

  // A qué le da una bala: lo primero que encuentra en su camino.
  function trace(runner, dir, weapon) {
    const { eye } = runner
    const rock = hitRock(boxes, eye, dir, weapon.range)
    let best = { distance: rock?.distance ?? weapon.range, normal: rock?.normal ?? null, target: null }
    const nearer = (distance, target) => {
      if (distance !== null && distance < best.distance) best = { distance, normal: null, target }
    }
    const dwarf = horde.aim(eye, dir, best.distance, assist)
    if (dwarf) nearer(dwarf.distance, `dwarf:${dwarf.index}`)
    if (boss && isFighting(boss)) nearer(hitBody(eye, dir, boss.pos, BOSS_RADIUS, bossModel.face * 1.15, assist), 'boss')
    people.forEach((other, seat) => {
      if (other !== runner && present(seat)) nearer(hitBody(eye, dir, other.feet, PERSON.radius, PERSON.height, assist / 2), `player:${seat}`)
    })
    return best
  }

  /** Dispara el arma que lleva en la mano. */
  function shoot(runner) {
    const { weapon, eye } = runner
    const ahead = lookingAt(runner.aim)
    const ends = []
    const struck = new Map()
    for (let i = 0; i < weapon.pellets; i++) {
      const dir = scatterFrom(ahead, weapon.spread)
      const { distance, normal, target } = trace(runner, dir, weapon)
      const end = { x: eye.x + dir.x * distance, y: eye.y + dir.y * distance, z: eye.z + dir.z * distance }
      ends.push({ end, normal, soft: target !== null })
      if (target) struck.set(target, (struck.get(target) ?? 0) + 1)
    }
    sparks.shot(runner.muzzle, ends)
    const heard = new Set()
    for (const [target, count] of struck) {
      const [kind, index] = target.split(':')
      if (kind === 'dwarf') heard.add(hurtDwarf(Number(index), weapon.damage * count, runner))
      else if (kind === 'boss') heard.add(strikeThe(weapon.boss * count))
      else if (wound(Number(index), runner.feet, 'bullet', count >= CLOSE ? 2 : 1)) heard.add('hit')
    }
    tellHits(heard, runner)
    net?.tell({
      t: 'gun', weapon: SLOTS.indexOf(weapon.id), from: spot(runner.muzzle),
      ends: ends.map(({ end, normal, soft }) => [round(end.x), round(end.y), round(end.z), normal ? normal.x * 1 + normal.y * 2 + normal.z * 3 : 0, soft ? 1 : 0]),
    })
  }

  // Solo quien dirige: los enanos y el jefe deciden.
  function stepFoes(where, dt) {
    for (const { growl, hit, shot, from } of horde.step(where, dt)) {
      if (growl) tellAll('growl', from)
      if (shot) fire({ kind: 'arrow', ...shot }, 'shot')
      if (hit !== undefined) wound(hit, from)
    }
    if (!boss) return
    for (const { event, ball, hit, from, wave } of stepBoss(boss, where, dt)) {
      if (event === 'roar') {
        on.boss(true)
        on.roar()
        net?.tell({ t: 'roar' })
      }
      if (event && event !== 'ball') tellAll(event, boss.pos)
      if (event === 'shout') on.shake()
      if (ball) fire(ball)
      if (event === 'ball') tellAll('ball', boss.pos)
      // Las ondas las mira cada quien en su pantalla, como las flechas.
      if (hit !== undefined && (!wave || own(hit))) wound(hit, from)
    }
  }

  function fire(shot, name) {
    shots.fire(shot)
    net?.tell({ t: 'fire', shot: { kind: shot.kind, turn: shot.turn ?? 0, from: spot(shot.from), to: spot(shot.to) } })
    if (name) tellAll(name, shot.from)
  }

  const HEAR = {
    s: ({ b }, person) => person.hear?.(b),
    w({ d, b }) {
      if (leads()) return
      horde.hear(d)
      if (boss && b) hearBoss(boss, b)
    },
    hurt: ({ from, kind, amount }) => wound(net.seat, from, kind, amount),
    ouch: (_, person) => person.character.flinch(),
    strike: (_, person) => person.character.strike(),
    gun({ weapon, from, ends }, person) {
      const id = SLOTS[weapon]
      if (!weaponOf(id)) return
      person.character.shoot()
      sparks.shot(from, ends.map(([x, y, z, side, soft]) => {
        const axis = ['x', 'y', 'z'][Math.abs(side) - 1]
        return { end: { x, y, z }, normal: axis ? { x: 0, y: 0, z: 0, [axis]: Math.sign(side) } : null, soft: Boolean(soft) }
      }))
      sound(id, from)
    },
    dwarf({ index, amount, from }) {
      if (leads() && horde.hurt(index, amount, from) === 'kill') pay(REWARD.dwarf)
    },
    boss({ amount }) {
      if (!leads() || !boss) return
      const outcome = hurtBoss(boss, amount)
      if (outcome) bossModel.flash()
      if (outcome === 'beaten') defeat()
    },
    fire: ({ shot }) => shots.fire(shot),
    sound({ name, at }) {
      sound(name, at)
      if (name === 'shout') on.shake()
    },
    roar() {
      if (!boss || boss.state !== 'wait') return
      Object.assign(boss, { state: 'intro', time: 0 })
      on.boss(true)
      on.roar()
    },
    beaten() {
      if (!boss) return
      surrender(boss)
      on.boss(false)
    },
    take({ index }) {
      const item = pickups.items[index]
      if (!item || item.taken) return
      item.taken = true
      if (item.kind === 'coin') coins += 1
    },
    pay({ amount }) {
      coins += amount
    },
    // Alguien ha vuelto tras perder la conexión: se le cuenta lo que se perdió.
    back(_, person) {
      if (!leads()) return
      net.tell({
        t: 'sync', coins, taken: pickups.items.flatMap(({ taken, kind }, i) => (taken && kind !== 'ammo' ? [i] : [])),
        fighting: Boolean(boss && isFighting(boss)),
      }, person.seat)
    },
    sync(data) {
      coins = data.coins
      for (const index of data.taken) pickups.items[index].taken = true
      if (boss && data.fighting && boss.state === 'wait') {
        boss.state = 'chase'
        on.boss(true)
      }
    },
  }

  return {
    get boss() {
      return boss
    },
    get coins() {
      return coins
    },
    present,
    reset() {
      horde.reset()
      shots.reset()
      pickups.reset()
      coins = 0
      led = leads()
      if (level.boss) boss = createBoss(level.boss, boxes, people.length)
    },
    swing,
    shoot,
    /** Ha terminado la presentación del jefe. */
    endIntro: () => endIntro(boss),
    /** Avanza un instante. */
    step(dt) {
      const where = places()
      if (leads()) {
        if (!led && boss) steadyBoss(boss)
        stepFoes(where, dt)
      } else {
        horde.glide(dt)
        if (boss) {
          glideBoss(boss, dt)
          for (const { hit, from } of stepWaves(boss, where, dt)) if (own(hit)) wound(hit, from)
        }
      }
      led = leads()
      // Los proyectiles vuelan igual en todos los dispositivos; cada quien mira si le dan.
      for (const { hit, from, kind } of shots.step(where, dt)) if (own(hit)) wound(hit, from, kind)
    },
    collect(dt) {
      for (const { kind, index, player } of pickups.collect(
        runners.map(({ feet, hearts, full }) => ({ pos: feet, full: { heart: hearts === HEARTS, ammo: full } })), dt,
      )) {
        if (kind === 'coin') coins += 1
        else if (kind === 'heart') runners[player].heal()
        else runners[player].refill()
        on.announce(kind, runners[player])
        if (kind !== 'ammo') net?.tell({ t: 'take', index })
      }
    },
    /** Cuenta a los demás dónde está cada cosa. dt: segundos desde la última vez. */
    share(dt) {
      if (!net) return
      since.self += dt
      since.world += dt
      if (since.self >= PACE.self) {
        since.self = 0
        const [runner] = runners
        net.show({ t: 's', b: packPlayer(runner.body, { yaw: runner.yaw, pitch: runner.pitch }, { hearts: runner.hearts, checkpoint: runner.checkpoint, weapon: runner.holding }) })
      }
      if (since.world >= PACE.world && leads()) {
        since.world = 0
        const others = places().filter((place, seat) => place !== AWAY && seat !== net.seat)
        net.show({ t: 'w', d: horde.pack(others), b: boss && packBoss(boss) })
      }
    },
    /** Atiende lo que ha llegado de los demás. */
    listen() {
      for (const { seat, data } of net?.take() ?? []) {
        const person = people[seat]
        if (!person || person === own(seat) || typeof data?.t !== 'string' || !Object.hasOwn(HEAR, data.t)) continue
        try {
          HEAR[data.t](data, person)
        } catch (error) {
          // Un mensaje raro no debe parar la partida.
          console.warn(error)
        }
      }
    },
    /** Una cuchillada, para que los demás la vean. */
    gesture: () => net?.tell({ t: 'strike' }),
  }
}
