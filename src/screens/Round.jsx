import { useEffect, useRef, useState } from 'react'
import BossIntro from '../components/BossIntro'
import Controls from '../components/Controls'
import Hud from '../components/Hud'
import { createHudWriter } from '../components/hudWriter'
import Menu from '../components/Menu'
import Panel from '../components/Panel'
import Unlocked from '../components/Unlocked'
import TouchPad from '../components/TouchPad'
import { BOSSES } from '../game/bosses'
import { createGame } from '../game/engine'
import { useEscape } from '../hooks/useEscape'
import { usePlaying } from '../hooks/usePlaying'
import { getWeapons, passLevel } from '../services/armory'
import { formatTime, getBestTime, saveTime } from '../services/bestTime'
import { getBodySkin, getFace, getLook } from '../services/bodySkin'
import { addCoins, affordable, getBike, getCoins } from '../services/garage'
import { getHandSkin } from '../services/handSkin'
import { playMusic } from '../services/music'
import { playGameSound, playSelect, playShout } from '../services/sound'
import { enterFullscreen, tapTouch, TOUCH, touchActions, touchInput } from '../services/touch'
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
const NEXT = { id: 'next', label: 'Siguiente nivel' }

function titleOf(status, level, players, result) {
  if (status === 'paused') return 'Pausa'
  if (status !== 'won') return level.name
  return players > 1 ? `¡Gana J${result.player + 1}!` : '¡Meta!'
}

// Una partida en un nivel, a solas o en carrera. onNext falta en el último nivel; onAgain
// la empieza desde cero, con las armas recién abiertas.
export default function Round({ level, players, onExit, onNext, onAgain, onGarage }) {
  const container = useRef(null)
  const hud = useRef(null)
  const game = useRef(null)
  const [status, setStatus] = useState('ready')
  const [result, setResult] = useState(null)
  const [failed, setFailed] = useState(false)
  const [intro, setIntro] = useState(null) // 'start', 'name' o null: la presentación del jefe
  const [weapons] = useState(getWeapons)
  const boss = level.boss && BOSSES[level.boss.id]

  useEffect(() => {
    if (failed) return
    try {
      const looks = Array.from({ length: players }, (_, player) => ({
        skin: getHandSkin(player), body: getLook(player), bike: getBike(), weapons, name: `J${player + 1}`,
      }))
      game.current = createGame(container.current, level, looks, {
        onPause: () => setStatus('paused'),
        onWin: (seconds, player, { coins, rode }) => {
          playGameSound('win')
          addCoins(coins)
          // Antes de guardar la marca: también cuenta como nivel superado y taparía el arma nueva.
          const opened = passLevel(level.id)
          // Las mejores marcas solo cuentan a solas y a pie.
          const record = players === 1 && !rode && saveTime(level.id, seconds)
          setResult({ seconds, player, coins, rode, record, opened })
          setStatus('won')
        },
        onEvent: (name, loud) => (name === 'shout' ? playShout(boss) : playGameSound(name, loud)),
        onBoss: (fighting) => playMusic(fighting ? boss.music : level.id),
        onIntro: setIntro,
        onFrame: createHudWriter(hud.current),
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
  }, [boss, failed, level, players, weapons])

  usePlaying(level.id, { playing: status === 'playing', paused: status === 'paused' })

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
    if (id === 'restart' && result?.opened.length) {
      onAgain()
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
  const bike = status === 'won' && affordable()
  const items = status === 'won'
    ? [...(onNext ? [NEXT] : []), ...(bike ? [{ id: 'garage', label: 'Garaje' }] : []), ...MENUS.won]
    : MENUS[status]

  return (
    <div className={TOUCH ? 'game game-touch player-1' : 'game'}>
      <div className="game-view" ref={container} />
      <Hud
        hudRef={hud} hidden={status !== 'playing' || intro !== null} boss={boss}
        runners={Array.from({ length: players }, (_, seat) => ({ name: `J${seat + 1}`, seat, weapons }))}
        onChoose={(player, id) => game.current.choose(player, id)}
      />
      {TOUCH && status === 'playing' && (intro
        ? <div className="touch-skip" onPointerDown={() => tapTouch('jump')} />
        : <TouchPad inputRef={touchInput} actions={touchActions()} />)}
      {status === 'playing' && intro && (
        <BossIntro
          boss={boss} level={level} named={intro === 'name'} skippable
          faces={Array.from({ length: players }, (_, player) => ({ face: getFace(player), name: getFace(player)?.label ?? getBodySkin(player).label }))}
        />
      )}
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
                <Unlocked weapons={result.opened} />
                {bike && <span>Ya alcanza para la moto {bike.label}: está en el garaje.</span>}
              </p>
            ) : (
              <>
                {status === 'ready' && (
                  <p>
                    {players > 1 && 'Gana quien llegue antes a la bandera amarilla, y tus golpes también alcanzan a los demás. '}
                    {boss
                      ? `Al final espera ${boss.name}. Salta sus ondas y golpea cuando se canse. `
                      : 'Los enanos del hacha caen con dos golpes y los del arco, con uno. '}
                    Las monedas se guardan al llegar a la bandera.
                  </p>
                )}
                <Controls players={players} bike={Boolean(getBike())} armed={weapons.length > 0} />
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
