import * as THREE from 'three'
import { inReach } from './combat.js'
import { createControls } from './controls.js'
import { releaseFaces } from './faceTexture.js'
import { createHorde } from './horde.js'
import { buildLandscape, THEMES } from './landscape.js'
import { createResolution } from './resolution.js'
import { createRunner } from './runner.js'
import { createReflections, releaseTextures } from './textures.js'

const DT = 1 / 120
// Vibración del mando según lo que pasa: [fuerza, milisegundos].
const VIBRATION = {
  land: [0.35, 90], climb: [0.25, 120], fall: [0.8, 260], checkpoint: [0.5, 200],
  slash: [0.3, 70], backslash: [0.3, 70], stab: [0.45, 90],
  hit: [0.5, 90], kill: [0.7, 160], hurt: [0.8, 200], down: [1, 320],
}

// Parte de la pantalla de cada jugador: [izquierda, abajo, ancho, alto], de 0 a 1.
const VIEWS = {
  1: [[0, 0, 1, 1]],
  2: [[0, 0, 0.5, 1], [0.5, 0, 0.5, 1]],
  // Con tres, el cuarto hueco es para el marcador.
  3: [[0, 0.5, 0.5, 0.5], [0.5, 0.5, 0.5, 0.5], [0, 0, 0.5, 0.5]],
}

/**
 * Crea un nivel dentro de `container`. looks: el aspecto de cada jugador,
 * [{ skin: manos, body: personaje }], de uno a tres.
 * Con más de uno, la pantalla se parte. Avisa con: onPause(), onWin(segundos, jugador),
 * onEvent(nombre) y onFrame(segundos, [{ hint, progress, hearts }]).
 */
export function createGame(container, level, looks, { onPause, onWin, onEvent, onFrame }) {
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
  scene.fog = new THREE.Fog(theme.sky, 70, 460)
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches

  scene.add(new THREE.HemisphereLight(0xdff1ff, 0x7d8a63, 1.7))
  const light = new THREE.DirectionalLight(0xfff0d2, 3.2)
  light.castShadow = true
  light.shadow.mapSize.setScalar(players > 1 ? 1024 : 2048)
  light.shadow.bias = -0.0005
  light.shadow.normalBias = 0.03
  Object.assign(light.shadow.camera, { left: -22, right: 22, top: 22, bottom: -22, far: 90 })
  scene.add(light, light.target)

  const landscape = buildLandscape(scene, level)
  const reflections = createReflections(renderer)
  const runners = looks.map(({ skin, body }, i) => createRunner({
    level, index: i, players, skin, body, reflections, calm,
  }))
  for (const { character } of runners) scene.add(character.group)
  const horde = createHorde(scene, level, reflections)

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

  // Las cuchilladas alcanzan a los enanos y también a los demás jugadores.
  function fight() {
    runners.forEach((runner, i) => {
      if (!runner.takeSwing()) return
      const outcome = horde.strike(runner.feet, runner.yaw)
      if (outcome) announce(outcome, i)
      runners.forEach((other, j) => {
        if (other === runner || !inReach(runner.feet, runner.yaw, other.feet)) return
        const harm = other.hurt(runner.feet)
        if (!harm) return
        announce('hit', i)
        announce(harm, j)
      })
    })
    for (const { growl, hit, from } of horde.step(runners.map(({ feet }) => feet), DT)) {
      if (growl) onEvent('growl')
      const harm = hit !== undefined && runners[hit].hurt(from)
      if (harm) announce(harm, hit)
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
    while (playing && accumulator >= DT) {
      accumulator -= DT
      time += DT
      for (const [i, runner] of runners.entries()) {
        const event = runner.tick(DT)
        if (event === 'goal') {
          stop()
          onWin(time, i)
          break
        }
        if (event === 'checkpoint') {
          landscape.lightCheckpoint(Math.max(...runners.map(({ checkpoint }) => checkpoint)))
        }
        if (event) announce(event, i)
      }
      if (playing) fight()
    }
    for (const runner of runners) runner.animate(dt)
    horde.update(dt)
  }

  function draw(runner, [left, bottom, width, height]) {
    const view = [left * size.width, bottom * size.height, width * size.width, height * size.height]
    renderer.setViewport(...view)
    renderer.setScissor(...view)
    for (const other of runners) {
      // Si el rival está encima, se taparía la vista con su cuerpo por dentro.
      other.character.show(other !== runner && other.position.distanceTo(runner.position) > 0.75)
    }
    // El sol queda detrás: ilumina lo que hay delante y tu sombra te precede.
    const { x, y, z } = runner.position
    light.target.position.set(x, y, z)
    light.position.set(x + landscape.sun.x, y + landscape.sun.y, z + landscape.sun.z)
    landscape.follow(runner.camera.position)
    horde.follow(runner.camera.position)
    runner.updateLens()
    renderer.render(scene, runner.camera)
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
    if (playing) simulate(dt)
    for (const runner of runners) runner.place(accumulator / DT)
    if (!calm) landscape.update(clock)
    runners.forEach((runner, i) => draw(runner, views[i]))
    onFrame(time, runners.map(({ position, progress, hearts }) => ({
      hint: hints.find(({ until }) => position.z > until).text, progress, hearts,
    })))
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

  reset()
  horde.update(0)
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
          if (object.isSprite) object.material.map.dispose()
          object.material?.dispose()
          if (object.isInstancedMesh || object.isLight) object.dispose()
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
