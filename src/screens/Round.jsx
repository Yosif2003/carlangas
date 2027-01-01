import { useEffect, useRef, useState } from 'react'
import BossIntro from '../components/BossIntro'
import Controls from '../components/Controls'
import Hearts from '../components/Hearts'
import Menu from '../components/Menu'
import Panel from '../components/Panel'
import TouchPad from '../components/TouchPad'
import { BOSSES } from '../game/bosses'
import { createGame } from '../game/engine'
import { useEscape } from '../hooks/useEscape'
import { formatTime, getBestTime, saveTime } from '../services/bestTime'
import { getLook } from '../services/bodySkin'
import { addCoins, affordable, getBike, getCoins } from '../services/garage'
import { getHandSkin } from '../services/handSkin'
import { duckMusic, playMusic } from '../services/music'
import { blockPadMenu } from '../services/padMenu'
import { setPhonesPlaying } from '../services/phones'
import { playGameSound, playSelect, playShout } from '../services/sound'
import { enterFullscreen, leaveFullscreen, tapTouch, TOUCH, touchActions, touchInput } from '../services/touch'
import './Game.css'

const MENUS = {
  ready: [{ id: 'play', label: 'Empezar' }, { id: 'exit', label: 'Volver' }],
  paused: [
    { id: 'play', label: 'Continuar' },
    { id: 'restart', label: 'Reiniciar' },
    { id: 'exit', label: 'Niveles' },
  ],
  won: [{ id: 'restart', label: 'Otra vez' }, { id: 'exit', label: 'Niveles' }],
}
const LAYOUTS = ['hud', 'hud hud-duo', 'hud hud-trio', 'hud hud-trio hud-quad']
const NEXT = { id: 'next', label: 'Siguiente nivel' }

function titleOf(status, level, players, result) {
  if (status === 'paused') return 'Pausa'
  if (status !== 'won') return level.name
  return players > 1 ? `¡Gana J${result.player + 1}!` : '¡Meta!'
}

// Un destello rojo en la vista de quien pierde un corazón.
const flash = (view) => view.animate(
  [{ boxShadow: 'inset 0 0 6rem 1rem rgb(214 40 40 / 70%)' }, { boxShadow: 'inset 0 0 6rem 1rem rgb(214 40 40 / 0%)' }],
  { duration: 450, easing: 'ease-out' },
)

// Una partida en un nivel, a solas o en carrera. onNext falta en el último nivel.
export default function Round({ level, players, onExit, onNext, onGarage }) {
  const container = useRef(null)
  const hud = useRef(null)
  const game = useRef(null)
  const [status, setStatus] = useState('ready')
  const [result, setResult] = useState(null)
  const [failed, setFailed] = useState(false)
  const [intro, setIntro] = useState(null) // 'start', 'name' o null: la presentación del jefe
  const boss = level.boss && BOSSES[level.boss.id]

  useEffect(() => {
    if (failed) return
    const clock = hud.current.querySelector('.time')
    const purse = hud.current.querySelector('.coins')
    const hints = hud.current.querySelectorAll('.game-hint')
    const bars = hud.current.querySelectorAll('.route')
    const foes = hud.current.querySelectorAll('.foe')
    const tanks = hud.current.querySelectorAll('.tank')
    const views = hud.current.querySelectorAll('.hud-player')
    const lives = hud.current.querySelectorAll('.hearts')
    const before = []
    try {
      const looks = Array.from({ length: players }, (_, player) => ({
        skin: getHandSkin(player), body: getLook(player), bike: getBike(),
      }))
      game.current = createGame(container.current, level, looks, {
        onPause: () => setStatus('paused'),
        onWin: (seconds, player, { coins, rode }) => {
          playGameSound('win')
          addCoins(coins)
          // Las mejores marcas solo cuentan a solas y a pie.
          setResult({ seconds, player, coins, rode, record: players === 1 && !rode && saveTime(level.id, seconds) })
          setStatus('won')
        },
        onEvent: (name) => (name === 'shout' ? playShout(boss) : playGameSound(name)),
        onBoss: (fighting) => playMusic(fighting ? boss.music : level.id),
        onIntro: setIntro,
        // Se escribe directamente para no repintar React en cada fotograma.
        onFrame: (seconds, runners, { coins, boss: health }) => {
          clock.textContent = formatTime(seconds)
          if (purse.textContent !== String(coins)) purse.textContent = coins
          runners.forEach(({ hint, progress, hearts, fuel }, i) => {
            foes[i].hidden = health === null
            foes[i].lastChild.value = health ?? 0
            tanks[i].hidden = fuel === null
            tanks[i].lastChild.value = fuel ?? 0
            if (hints[i].textContent !== hint) hints[i].textContent = hint
            if (bars[i]) bars[i].value = progress
            if (hearts === before[i]) return
            if (hearts < before[i]) flash(views[i])
            before[i] = hearts
            ;[...lives[i].children].forEach((heart, n) => heart.toggleAttribute('data-lost', n >= hearts))
            lives[i].setAttribute('aria-label', `Corazones: ${hearts}`)
          })
        },
      })
    } catch (error) {
      console.error(error)
      // oxlint-disable-next-line react/set-state-in-effect
      setFailed(true)
    }
    return () => {
      game.current?.dispose()
      game.current = null
    }
  }, [boss, failed, level, players])

  useEffect(() => {
    playMusic(level.id)
    return () => playMusic('menu')
  }, [level])

  useEffect(() => {
    duckMusic(status === 'paused')
    blockPadMenu(status === 'playing')
    setPhonesPlaying(status === 'playing')
    return () => {
      duckMusic(false)
      blockPadMenu(false)
      setPhonesPlaying(false)
    }
  }, [status])

  useEffect(() => (TOUCH ? leaveFullscreen : undefined), [])

  useEscape(() => {
    if (status === 'ready' || status === 'won') onExit()
  })

  if (failed) {
    return (
      <Panel title="Jugar" onBack={onExit}>
        <p>
          No se ha podido iniciar el 3D. Activa la aceleración por hardware del navegador y vuelve a entrar.
        </p>
      </Panel>
    )
  }

  const select = (id) => {
    if (id === 'exit') {
      onExit()
      return
    }
    playSelect()
    if (id === 'garage') {
      onGarage()
      return
    }
    if (id === 'next') {
      onNext()
      return
    }
    if (id === 'restart') game.current.reset()
    document.activeElement?.blur()
    if (TOUCH) enterFullscreen()
    setStatus('playing')
    game.current.play()
  }

  const best = players === 1 && getBestTime(level.id)
  const title = titleOf(status, level, players, result)
  const race = (i) => <progress className="route" max="1" value="0" aria-label={`Recorrido del jugador ${i + 1}`} />
  const clock = <p className="clock"><span className="time" /><span className="coins">0</span></p>
  const bike = status === 'won' && affordable()
  const items = status === 'won'
    ? [...(onNext ? [NEXT] : []), ...(bike ? [{ id: 'garage', label: 'Garaje' }] : []), ...MENUS.won]
    : MENUS[status]

  return (
    <div className={TOUCH ? 'game game-touch player-1' : 'game'}>
      <div className="game-view" ref={container} />
      <div className={LAYOUTS[players - 1]} ref={hud} hidden={status !== 'playing' || intro !== null}>
        {Array.from({ length: players }, (_, i) => (
          <div key={i} className={`hud-player player-${i + 1}`}>
            <div className="corner">
              <div className="race">
                {players > 1 && <span className="player-name">J{i + 1}</span>}
                {players % 2 === 0 && race(i)}
                <Hearts />
              </div>
              <div className="gauge tank" hidden>Moto<progress max="1" value="0" aria-label="Combustible" /></div>
              <div className="gauge foe" hidden>{boss?.name}<progress max="1" value="0" aria-label={`Vida de ${boss?.name}`} /></div>
            </div>
            <p className="game-hint" />
          </div>
        ))}
        {players === 3 ? (
          // El cuarto hueco de la pantalla: el tiempo y por dónde va cada uno.
          <div className="board">
            {clock}
            {[0, 1, 2].map((i) => (
              <div key={i} className={`standing player-${i + 1}`}>
                <span className="player-name">J{i + 1}</span>
                {race(i)}
              </div>
            ))}
          </div>
        ) : clock}
      </div>
      {TOUCH && status === 'playing' && (intro
        ? <div className="touch-skip" onPointerDown={() => tapTouch('jump')} />
        : <TouchPad inputRef={touchInput} actions={touchActions()} />)}
      {status === 'playing' && intro && <BossIntro boss={boss} level={level} players={players} named={intro === 'name'} />}
      {status !== 'playing' && (
        <main className="screen overlay">
          <h1 className="panel-title">{title}</h1>
          <div className={players > 1 && status !== 'won' ? 'panel-body panel-wide' : 'panel-body'}>
            {status === 'won' ? (
              <p className="result">
                {formatTime(result.seconds)}
                {players === 1 && result.record && <span>Nueva mejor marca</span>}
                {players === 1 && !result.record && best && <span>Mejor marca: {formatTime(best)}</span>}
                {players === 1 && result.rode && <span>En moto no cuenta para la marca</span>}
                <span>+{result.coins} monedas. En total: {getCoins()}.</span>
                {bike && <span>Ya alcanza para la moto {bike.label}: está en el garaje.</span>}
              </p>
            ) : (
              <>
                {status === 'ready' && (
                  <p>
                    {players > 1 && 'Gana quien llegue antes a la bandera amarilla, y tus cuchilladas también alcanzan a los demás. '}
                    {boss
                      ? `Al final espera ${boss.name}. Salta sus ondas y golpea cuando se canse. `
                      : 'Los enanos del hacha caen con dos golpes y los del arco, con uno. '}
                    Las monedas se guardan al llegar a la bandera.
                  </p>
                )}
                <Controls players={players} bike={Boolean(getBike())} />
                {best && <p>Mejor marca: {formatTime(best)}</p>}
              </>
            )}
          </div>
          <Menu key={status} items={items} label={title} guarded={status !== 'ready'} onSelect={select} />
        </main>
      )}
    </div>
  )
}
