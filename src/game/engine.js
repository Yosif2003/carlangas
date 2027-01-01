import * as THREE from 'three'
import { createBoss, endIntro, isFighting, stepBoss, strikeBoss } from './boss.js'
import { introShot, introTimes } from './bossIntro.js'
import { createBossModel } from './bossModel.js'
import { BOSSES } from './bosses.js'
import { HEARTS, inReach } from './combat.js'
import { createControls } from './controls.js'
import { releaseFaces } from './faceTexture.js'
import { createHorde } from './horde.js'
import { buildLandscape } from './landscape.js'
import { createResolution } from './resolution.js'
import { createRunner } from './runner.js'
import { createScatter } from './scatter.js'
import { createShots } from './shots.js'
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
}
// Monedas por vencer a cada uno.
const REWARD = { dwarf: 2, boss: 60 }

// Parte de la pantalla de cada jugador: [izquierda, abajo, ancho, alto], de 0 a 1.
const VIEWS = {
  1: [[0, 0, 1, 1]],
  2: [[0, 0, 0.5, 1], [0.5, 0, 0.5, 1]],
  // Con tres, el cuarto hueco es para el marcador.
  3: [[0, 0.5, 0.5, 0.5], [0.5, 0.5, 0.5, 0.5], [0, 0, 0.5, 0.5]],
  4: [[0, 0.5, 0.5, 0.5], [0.5, 0.5, 0.5, 0.5], [0, 0, 0.5, 0.5], [0.5, 0, 0.5, 0.5]],
}

/**
 * Crea un nivel dentro de `container`. looks: el aspecto de cada jugador,
 * [{ skin: manos, body: personaje, bike: moto, si hay }], de uno a cuatro.
 * Con más de uno, la pantalla se parte. Avisa con: onPause(), onWin(segundos, jugador,
 * { coins, rode: si ha usado la moto }), onEvent(nombre), onBoss(si hay pelea con el jefe),
 * onIntro('start' al presentar al jefe, 'name' con su cartel y null al acabar) y
 * onFrame(segundos, [{ hint, progress, hearts, fuel }], { coins, boss: su vida, de 0 a 1 }).
 */
export function createGame(container, level, looks, { onPause, onWin, onEvent, onBoss, onIntro, onFrame }) {
  const { hints } = level
  const theme = THEMES[level.theme]
  const players = looks.length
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
  const runners = looks.map(({ skin, body, bike }, i) => createRunner({
    level, index: i, players, skin, body, bike, reflections, calm,
  }))
  for (const { character } of runners) scene.add(character.group)
  const horde = createHorde(scene, level, reflections, players > 1)
  const shots = createShots(level.boxes)
  const scatter = createScatter(scene, level, shots, reflections)
  const bossModel = level.boss && createBossModel(level.boss.id, reflections)
  if (bossModel) scene.add(bossModel.group)
  let boss = null
  let coins = 0
  // Cámara de la presentación del jefe, y por qué segundo va mientras dura.
  const lens = new THREE.PerspectiveCamera(40, 1, 0.05, 1500)
  const scenes = introTimes(calm)
  let cinema = null

  const events = new AbortController()
  let time = 0
  let clock = 0
  let playing = false
  let accumulator = 0
  let last = performance.now()
  let frame
  const size = { width: 1, height: 1 }

  const controls = createControls({
    canvas, players, isPlaying: () => playing, onPause: pause, signal: events.signal,
  })

  function reset() {
    time = 0
    accumulator = 0
    landscape.lightCheckpoint(0)
    for (const runner of runners) runner.reset()
    horde.reset()
    shots.reset()
    scatter.pickups.reset()
    coins = 0
    if (!level.boss) return
    boss = createBoss(level.boss, level.boxes, players)
    cinema = null
    onIntro(null)
    onBoss(false)
  }

  function stop() {
    playing = false
    controls.clear()
    if (document.pointerLockElement === canvas) document.exitPointerLock()
  }

  function pause() {
    if (!playing) return
    stop()
    onPause()
  }

  function announce(name, player) {
    onEvent(name)
    if (VIBRATION[name]) controls.vibrate(player, ...VIBRATION[name])
  }

  function wound(player, from, kind) {
    const harm = runners[player].hurt(from, kind)
    if (harm) announce(harm, player)
    return harm
  }

  // Las cuchilladas alcanzan a los enanos, al jefe y también a los demás jugadores.
  function swing(runner, i) {
    if (!runner.takeSwing()) return
    const { kill, hit } = horde.strike(runner.feet, runner.yaw)
    coins += kill * REWARD.dwarf
    if (kill || hit) announce(kill ? 'kill' : 'hit', i)
    const outcome = boss && strikeBoss(boss, runner.feet, runner.yaw)
    if (outcome) {
      bossModel.flash()
      announce(outcome, i)
      if (outcome === 'beaten') {
        coins += REWARD.boss
        onBoss(false)
      }
    }
    runners.forEach((other, j) => {
      if (other === runner || !inReach(runner.feet, runner.yaw, other.feet)) return
      if (wound(j, runner.feet)) announce('hit', i)
    })
  }

  function stepFoes() {
    const feet = runners.map((runner) => runner.feet)
    for (const { growl, hit, shot, from } of horde.step(feet, DT)) {
      if (growl) onEvent('growl')
      if (shot) {
        shots.fire({ kind: 'arrow', ...shot })
        onEvent('shot')
      }
      if (hit !== undefined) wound(hit, from)
    }
    if (boss) {
      for (const { event, ball, hit, from } of stepBoss(boss, feet, DT)) {
        if (event === 'roar') {
          onBoss(true)
          onIntro('start')
          cinema = { time: scenes.start, named: false }
        }
        if (event) onEvent(event)
        if (event === 'shout') shakeAll()
        if (ball) shots.fire(ball)
        if (hit !== undefined) wound(hit, from)
      }
    }
    for (const { hit, from, kind } of shots.step(feet, DT)) wound(hit, from, kind)
  }

  const shakeAll = () => runners.forEach((_, i) => controls.vibrate(i, ...VIBRATION.shout))

  // Mientras dura la presentación, todo lo demás espera. Saltando se omite.
  function stepCinema(dt) {
    const pressed = runners.map((_, i) => controls.read(i, dt).pressed)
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
    const skipped = cinema.time > scenes.start + 0.7 && pressed.some((keys) => keys.has('jump'))
    const { state, time: held } = introShot(cinema.time, bossModel.face, calm)
    bossModel.update({ ...boss, state, time: held }, dt)
    if (cinema.time < scenes.end && !skipped) return
    cinema = null
    endIntro(boss)
    onIntro(null)
  }

  function collect() {
    for (const { kind, player } of scatter.pickups.collect(
      runners.map(({ feet, hearts }) => ({ pos: feet, full: hearts === HEARTS })),
    )) {
      if (kind === 'coin') coins += 1
      else runners[player].heal()
      announce(kind, player)
    }
  }

  function simulate(dt) {
    for (const [i, runner] of runners.entries()) {
      const input = controls.read(i, dt)
      if (input.pressed.has('pause')) {
        pause()
        return
      }
      const move = runner.steer(input)
      if (move) announce(move, i)
    }
    accumulator += dt
    while (playing && !cinema && accumulator >= DT) {
      accumulator -= DT
      time += DT
      for (const [i, runner] of runners.entries()) {
        const event = runner.tick(DT)
        // Con jefe, la bandera no cuenta hasta vencerlo.
        if (event === 'goal' && boss && boss.state !== 'down') continue
        if (event === 'goal') {
          stop()
          onWin(time, i, { coins, rode: runner.rode })
          break
        }
        if (event === 'checkpoint') {
          landscape.lightCheckpoint(Math.max(...runners.map(({ checkpoint }) => checkpoint)))
        }
        if (event) announce(event, i)
      }
      if (!playing) break
      runners.forEach(swing)
      stepFoes()
      collect()
    }
    if (cinema) accumulator = 0
    for (const runner of runners) runner.animate(dt)
    horde.update(dt)
    bossModel?.update(boss, dt)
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
    const { pos, yaw } = boss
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
    for (const { character } of runners) character.group.visible = false
    for (const shade of shades) shade.visible = false
    aim(pos, lens)
    renderer.render(scene, lens)
  }

  function draw(runner, [left, bottom, width, height]) {
    const view = [left * size.width, bottom * size.height, width * size.width, height * size.height]
    renderer.setViewport(...view)
    renderer.setScissor(...view)
    for (const { character, position } of runners) {
      // Si el rival está encima, se taparía la vista con su cuerpo por dentro.
      character.group.visible = position.distanceTo(runner.position) > 0.75
    }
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
    if (playing && cinema) stepCinema(dt)
    else if (playing) simulate(dt)
    for (const runner of runners) runner.place(accumulator / DT)
    if (!calm) landscape.update(clock)
    scatter.update(calm ? 0 : clock, boss)
    scatter.hidePickups(cinema !== null)
    if (cinema) drawCinema()
    else runners.forEach((runner, i) => draw(runner, views[i]))
    onFrame(time, runners.map(({ position, progress, hearts, fuel }) => ({
      hint: boss?.state === 'down' ? `¡${BOSSES[level.boss.id].name} se rinde! Corre a la bandera.` : hints.find(({ until }) => position.z > until).text,
      progress, hearts, fuel,
    })), { coins, boss: boss && isFighting(boss) ? boss.health / boss.total : null })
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
    if (!playing && document.pointerLockElement === canvas) document.exitPointerLock()
  }

  document.addEventListener('pointerlockchange', () => {
    if (document.pointerLockElement !== canvas) pause()
  }, { signal: events.signal })
  canvas.addEventListener('click', () => {
    if (playing && document.pointerLockElement !== canvas) lockMouse()
  }, { signal: events.signal })
  const observer = new ResizeObserver(resize)
  observer.observe(container)

  scene.traverse((object) => object.userData.shade && shades.push(object))
  reset()
  horde.update(0)
  bossModel?.update(boss, 0)
  resize()
  frame = requestAnimationFrame(render)

  return {
    play() {
      controls.clear()
      playing = true
      lockMouse()
    },
    reset,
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
