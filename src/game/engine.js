import * as THREE from 'three'
import { createBattle } from './battle.js'
import { isFighting } from './boss.js'
import { introShot, introTimes } from './bossIntro.js'
import { createBossModel } from './bossModel.js'
import { BOSSES } from './bosses.js'
import { createControls } from './controls.js'
import { releaseFaces } from './faceTexture.js'
import { createGhost } from './ghost.js'
import { createHorde } from './horde.js'
import { buildLandscape } from './landscape.js'
import { createResolution } from './resolution.js'
import { createRunner } from './runner.js'
import { createScatter } from './scatter.js'
import { createShots } from './shots.js'
import { createSparks } from './sparks.js'
import { TOUCH } from '../services/touch.js'
import { createReflections, releaseTextures } from './textures.js'
import { THEMES } from './themes.js'

const DT = 1 / 120
// Vibración del mando según lo que pasa: [fuerza, milisegundos].
const VIBRATION = {
  land: [0.35, 90], climb: [0.25, 120], fall: [0.8, 260], checkpoint: [0.5, 200],
  slash: [0.3, 70], backslash: [0.3, 70], stab: [0.45, 90],
  hit: [0.5, 90], kill: [0.7, 160], hurt: [0.8, 200], down: [1, 320],
  heart: [0.4, 120], ride: [0.6, 180], park: [0.3, 90], empty: [0.6, 260], shout: [1, 350],
  ammo: [0.3, 100], desert: [0.8, 90], spas: [1, 150], ak47: [0.5, 50],
}
// Cuánto se perdona la puntería, en radianes: con los dedos cuesta más que con el ratón.
const ASSIST = TOUCH ? 0.045 : 0.014
// Con la pausa abierta en una partida en red, el mundo sigue y uno se queda quieto.
const STILL = { side: 0, ahead: 0, turn: 0, tilt: 0, jump: false, fire: false, pressed: new Set() }

// Parte de la pantalla de cada jugador: [izquierda, abajo, ancho, alto], de 0 a 1.
const VIEWS = {
  1: [[0, 0, 1, 1]],
  2: [[0, 0, 0.5, 1], [0.5, 0, 0.5, 1]],
  // Con tres, el cuarto hueco es para el marcador.
  3: [[0, 0.5, 0.5, 0.5], [0.5, 0.5, 0.5, 0.5], [0, 0, 0.5, 0.5]],
  4: [[0, 0.5, 0.5, 0.5], [0.5, 0.5, 0.5, 0.5], [0, 0, 0.5, 0.5], [0.5, 0, 0.5, 0.5]],
}

/**
 * Crea un nivel dentro de `container`. looks: el aspecto de cada jugador, [{ skin: manos,
 * body: personaje, bike: moto, si hay, weapons: armas que tiene, name }]. Sin `net`, todos
 * juegan aquí, hasta cuatro, y con más de uno la pantalla se parte. Con `net` (ver lobby.js)
 * aquí solo juega el de net.seat y los demás, hasta ocho, llegan por la red. Avisa con:
 * onPause(), onWin(segundos, jugador, { coins, rode: si ha usado la moto }), onEvent(nombre,
 * volumen de 0 a 1), onBoss(si hay pelea con el jefe), onIntro('start' al presentar al jefe,
 * 'name' con su cartel y null al acabar) y onFrame(segundos, [{ hint, progress, hearts, fuel,
 * arms }], { coins, boss: su vida, de 0 a 1, everyone: [{ progress, here }] }).
 */
export function createGame(container, level, looks, { onPause, onWin, onEvent, onBoss, onIntro, onFrame }, net = null) {
  const { hints } = level
  const theme = THEMES[level.theme]
  const everyone = looks.length
  const players = net ? 1 : everyone // los que juegan en esta pantalla
  const renderer = new THREE.WebGLRenderer({ antialias: true })
  const views = VIEWS[players]
  // Con más jugadores todo se dibuja más veces: se parte de menos resolución.
  const adaptResolution = createResolution(
    Math.min(devicePixelRatio, players > 1 ? 1.25 : 1.5), (ratio) => renderer.setPixelRatio(ratio),
  )
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1
  renderer.shadowMap.enabled = true
  renderer.setScissorTest(true)
  const canvas = renderer.domElement
  container.append(canvas)

  const scene = new THREE.Scene()
  scene.fog = new THREE.Fog(theme.sky, ...(theme.fog ?? [70, 460]))
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches

  scene.add(new THREE.HemisphereLight(...(theme.fill ?? [0xdff1ff, 0x7d8a63, 1.7])))
  const light = new THREE.DirectionalLight(...(theme.light ?? [0xfff0d2, 3.2]))
  light.castShadow = true
  light.shadow.mapSize.setScalar(players > 1 || TOUCH ? 1024 : 2048)
  light.shadow.bias = -0.0005
  light.shadow.normalBias = 0.03
  Object.assign(light.shadow.camera, { left: -22, right: 22, top: 22, bottom: -22, far: 90 })
  scene.add(light, light.target)

  // Del cuerpo propio solo se ve la sombra: aparece justo cuando se calcula, después de
  // que el motor haya apuntado lo que hay a la vista.
  const aimShadow = light.shadow.updateMatrices
  const shades = []
  let hidden = null
  light.shadow.updateMatrices = function updateMatrices(...args) {
    aimShadow.apply(this, args)
    if (hidden) hidden.visible = true
    for (const shade of shades) shade.visible = true
  }

  const landscape = buildLandscape(scene, level, TOUCH)
  const reflections = createReflections(renderer)
  const people = looks.map((look, seat) => {
    const about = { level, seat, players: everyone, look, name: look.name, reflections, calm }
    return net && seat !== net.seat ? createGhost(about) : createRunner(about)
  })
  const runners = net ? [people[net.seat]] : people
  for (const { character } of people) scene.add(character.group)
  const horde = createHorde(scene, level, reflections, players > 1)
  const shots = createShots(level.boxes)
  const scatter = createScatter(scene, level, shots, reflections, looks.some(({ weapons }) => weapons.length))
  const sparks = createSparks(scene, calm)
  const bossModel = level.boss && createBossModel(level.boss.id, reflections)
  if (bossModel) scene.add(bossModel.group)
  const battle = createBattle({
    level, people, runners, horde, shots, pickups: scatter.pickups, bossModel, sparks, assist: ASSIST, net,
    on: {
      announce: (name, runner) => announce(name, runners.indexOf(runner)),
      sound: onEvent,
      boss: onBoss,
      roar() {
        onIntro('start')
        cinema = { time: scenes.start, named: false }
      },
      shake: shakeAll,
    },
  })
  // Cámara de la presentación del jefe, y por qué segundo va mientras dura.
  const lens = new THREE.PerspectiveCamera(40, 1, 0.05, 1500)
  const scenes = introTimes(calm)
  let cinema = null

  const events = new AbortController()
  let time = 0
  let clock = 0
  let playing = false
  let idle = false // en red, con la pausa abierta
  let arrived = false // ya ha avisado de que ha llegado a la bandera
  let accumulator = 0
  let lit = 0 // última bandera encendida
  let last = performance.now()
  let frame
  const size = { width: 1, height: 1 }

  const controls = createControls({
    canvas, players, isPlaying: () => playing && !idle, onPause: pause, signal: events.signal,
  })

  function reset() {
    time = 0
    accumulator = 0
    arrived = false
    lit = 0
    landscape.lightCheckpoint(0)
    for (const runner of runners) runner.reset()
    battle.reset()
    sparks.reset()
    if (!level.boss) return
    cinema = null
    onIntro(null)
    onBoss(false)
  }

  function release() {
    controls.clear()
    if (document.pointerLockElement === canvas) document.exitPointerLock()
  }

  function stop() {
    playing = false
    release()
  }

  function pause() {
    if (!playing || idle) return
    if (net) {
      idle = true
      release()
    } else stop()
    onPause()
  }

  function announce(name, player) {
    onEvent(name)
    if (VIBRATION[name]) controls.vibrate(player, ...VIBRATION[name])
  }

  function shakeAll() {
    runners.forEach((_, i) => controls.vibrate(i, ...VIBRATION.shout))
  }

  const keysOf = (i, dt) => (idle ? STILL : controls.read(i, dt))

  // Mientras dura la presentación, todo lo demás espera. Saltando se omite.
  function stepCinema(dt) {
    const pressed = runners.map((_, i) => keysOf(i, dt).pressed)
    if (pressed.some((keys) => keys.has('pause'))) {
      pause()
      return
    }
    cinema.time += dt
    if (!cinema.named && cinema.time >= scenes.name) {
      cinema.named = true
      onIntro('name')
      onEvent('impact')
      onEvent('shout')
      shakeAll()
    }
    // En red no se salta: la pelea empieza a la vez para todos.
    const skipped = !net && cinema.time > scenes.start + 0.7 && pressed.some((keys) => keys.has('jump'))
    const { state, time: held } = introShot(cinema.time, bossModel.face, calm)
    bossModel.update({ ...battle.boss, state, time: held }, dt)
    if (cinema.time < scenes.end && !skipped) return
    cinema = null
    battle.endIntro()
    onIntro(null)
  }

  function simulate(dt) {
    for (const [i, runner] of runners.entries()) {
      const input = keysOf(i, dt)
      if (input.pressed.has('pause')) {
        pause()
        if (!net) return
      }
      for (const move of runner.steer(input, dt)) {
        if (move === 'shot') {
          announce(runner.weapon.id, i)
          battle.shoot(runner)
        } else announce(move, i)
      }
    }
    accumulator += dt
    while (playing && !cinema && accumulator >= DT) {
      accumulator -= DT
      time += DT
      for (const [i, runner] of runners.entries()) {
        const event = runner.tick(DT)
        // Con jefe, la bandera no cuenta hasta vencerlo.
        if (event === 'goal' && battle.boss && battle.boss.state !== 'down') continue
        if (event === 'goal') {
          arrive(runner)
          break
        }
        if (event) announce(event, i)
      }
      if (!playing) break
      for (const runner of runners) {
        if (!runner.takeSwing()) continue
        battle.swing(runner)
        battle.gesture()
      }
      battle.step(DT)
      battle.collect(DT)
    }
    const reached = Math.max(...people.map(({ checkpoint }) => checkpoint))
    if (reached > lit) landscape.lightCheckpoint(lit = reached)
    if (cinema) accumulator = 0
    for (const person of people) person.animate(dt)
    horde.update(dt)
    bossModel?.update(battle.boss, dt)
  }

  const finish = (seat, seconds) => {
    stop()
    onWin(seconds, seat, { coins: battle.coins, rode: runners.some(({ rode }) => rode) })
  }
  // En red, quien llega avisa y el servidor dice quién ha sido el primero.
  function arrive(runner) {
    if (!net) finish(runner.seat, time)
    else if (!arrived) {
      arrived = true
      net.win(time)
    }
  }

  // Luz y cielo alrededor de un punto, vistos desde una cámara.
  function aim({ x, y, z }, camera) {
    light.target.position.set(x, y, z)
    light.position.set(x + landscape.sun.x, y + landscape.sun.y, z + landscape.sun.z)
    landscape.follow(camera.position)
    horde.follow(camera.position)
  }

  // La presentación ocupa toda la pantalla, también con varios jugadores.
  function drawCinema() {
    const { pos, yaw } = battle.boss
    const { angle, distance, height, look, aside, shake } = introShot(cinema.time, bossModel.face, calm)
    const aspect = size.width / size.height
    const turn = yaw + angle
    // En vertical no hay sitio para dejarlo a un lado: se aleja.
    const far = distance * (aspect < 1 ? 1.35 : 1)
    const beside = aspect < 1 ? 0 : -aside
    const jolt = () => (Math.random() - 0.5) * shake
    lens.position.set(pos.x - Math.sin(turn) * far + jolt(), pos.y + height + jolt(), pos.z - Math.cos(turn) * far)
    lens.lookAt(pos.x - Math.cos(turn) * beside, pos.y + look, pos.z + Math.sin(turn) * beside)
    lens.aspect = aspect
    lens.updateProjectionMatrix()
    renderer.setViewport(0, 0, size.width, size.height)
    renderer.setScissor(0, 0, size.width, size.height)
    for (const { character } of people) character.group.visible = false
    for (const shade of shades) shade.visible = false
    aim(pos, lens)
    renderer.render(scene, lens)
  }

  function draw(runner, [left, bottom, width, height]) {
    const view = [left * size.width, bottom * size.height, width * size.width, height * size.height]
    renderer.setViewport(...view)
    renderer.setScissor(...view)
    people.forEach(({ character, position }, seat) => {
      // Si el rival está encima, se taparía la vista con su cuerpo por dentro.
      character.group.visible = battle.present(seat) && position.distanceTo(runner.position) > 0.75
    })
    hidden = runner.character.group
    for (const shade of shades) shade.visible = false
    // El sol queda detrás: ilumina lo que hay delante y tu sombra te precede.
    aim(runner.position, runner.camera)
    runner.updateLens()
    renderer.render(scene, runner.camera)
    hidden = null
    // Las manos se pintan encima para que no se hundan en la roca.
    renderer.autoClear = false
    renderer.clearDepth()
    renderer.render(runner.hands.scene, runner.hands.camera)
    renderer.autoClear = true
  }

  function render(now) {
    frame = requestAnimationFrame(render)
    // Un parón largo no debe convertirse en un salto de la simulación.
    const dt = Math.min(Math.max((now - last) / 1000, 0), 0.1)
    if (playing) adaptResolution(now - last)
    last = now
    clock += dt
    battle.listen()
    if (playing && cinema) stepCinema(dt)
    else if (playing) simulate(dt)
    if (playing) battle.share(dt)
    sparks.update(dt)
    for (const person of people) person.place(accumulator / DT)
    if (!calm) landscape.update(clock)
    const { boss } = battle
    scatter.update(calm ? 0 : clock, boss)
    scatter.hidePickups(cinema !== null)
    if (cinema) drawCinema()
    else runners.forEach((runner, i) => draw(runner, views[i]))
    onFrame(time, runners.map(({ position, progress, hearts, fuel, arms }) => ({
      hint: boss?.state === 'down' ? `¡${BOSSES[level.boss.id].name} se rinde! Corre a la bandera.` : hints.find(({ until }) => position.z > until).text,
      progress, hearts, fuel, arms,
    })), {
      coins: battle.coins, boss: boss && isFighting(boss) ? boss.health / boss.total : null,
      everyone: people.map(({ progress }, seat) => ({ progress, here: battle.present(seat) })),
    })
  }

  function resize() {
    const { clientWidth, clientHeight } = container
    if (!clientWidth || !clientHeight) return
    size.width = clientWidth
    size.height = clientHeight
    renderer.setSize(clientWidth, clientHeight)
    runners.forEach((runner, i) => {
      const [, , width, height] = views[i]
      runner.resize((clientWidth * width) / (clientHeight * height))
    })
  }

  async function lockMouse() {
    if (TOUCH) return
    try {
      await canvas.requestPointerLock()
    } catch {
      // Sin captura del ratón se mira arrastrando, con las teclas o con el mando.
    }
    if ((!playing || idle) && document.pointerLockElement === canvas) document.exitPointerLock()
  }

  document.addEventListener('pointerlockchange', () => {
    if (document.pointerLockElement !== canvas) pause()
  }, { signal: events.signal })
  canvas.addEventListener('click', () => {
    if (playing && !idle && document.pointerLockElement !== canvas) lockMouse()
  }, { signal: events.signal })
  const observer = new ResizeObserver(resize)
  observer.observe(container)

  scene.traverse((object) => object.userData.shade && shades.push(object))
  reset()
  horde.update(0)
  bossModel?.update(battle.boss, 0)
  resize()
  frame = requestAnimationFrame(render)

  return {
    play() {
      controls.clear()
      playing = true
      idle = false
      lockMouse()
    },
    reset,
    /** En red: el servidor ha dicho quién ha ganado, o nadie (-1). */
    finish,
    /** Saca un arma tocando el inventario. */
    choose(player, id) {
      if (playing && !idle && runners[player].choose(id)) announce('draw', player)
    },
    dispose() {
      stop()
      cancelAnimationFrame(frame)
      events.abort()
      observer.disconnect()
      for (const root of [scene, ...runners.map(({ hands }) => hands.scene)]) {
        root.traverse((object) => {
          object.geometry?.dispose()
          object.material?.map?.dispose()
          object.material?.dispose()
          if (object.isInstancedMesh || object.isLight) object.dispose()
          object.skeleton?.dispose()
        })
      }
      horde.dispose()
      reflections.dispose()
      releaseTextures()
      releaseFaces()
      renderer.dispose()
      canvas.remove()
    },
  }
}
