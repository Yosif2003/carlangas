import { useEffect, useRef, useState } from 'react'
import Controls from '../components/Controls'
import Menu from '../components/Menu'
import Panel from '../components/Panel'
import { createGame } from '../game/engine'
import { useEscape } from '../hooks/useEscape'
import { formatTime, getBestTime, saveTime } from '../services/bestTime'
import { getBodySkin } from '../services/bodySkin'
import { getHandSkin } from '../services/handSkin'
import { duckMusic, playMusic } from '../services/music'
import { blockPadMenu } from '../services/padMenu'
import { setPhonesPlaying } from '../services/phones'
import { playGameSound, playSelect } from '../services/sound'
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
  return players === 2 ? `¡Gana J${result.player + 1}!` : '¡Meta!'
}

// Una partida en un nivel, a solas o en carrera. onNext falta en el último nivel.
export default function Round({ level, players, onExit, onNext }) {
  const container = useRef(null)
  const hud = useRef(null)
  const game = useRef(null)
  const [status, setStatus] = useState('ready')
  const [result, setResult] = useState(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    if (failed) return
    const clock = hud.current.querySelector('.clock')
    const hints = hud.current.querySelectorAll('.game-hint')
    const bars = hud.current.querySelectorAll('progress')
    try {
      const looks = Array.from({ length: players }, (_, player) => ({
        skin: getHandSkin(player), body: getBodySkin(player),
      }))
      game.current = createGame(container.current, level, looks, {
        onPause: () => setStatus('paused'),
        onWin: (seconds, player) => {
          playGameSound('win')
          // Las mejores marcas solo cuentan a solas.
          setResult({ seconds, player, record: players === 1 && saveTime(level.id, seconds) })
          setStatus('won')
        },
        onEvent: playGameSound,
        // Se escribe directamente para no repintar React en cada fotograma.
        onFrame: (seconds, runners) => {
          clock.textContent = formatTime(seconds)
          runners.forEach(({ hint, progress }, i) => {
            if (hints[i].textContent !== hint) hints[i].textContent = hint
            if (bars[i]) bars[i].value = progress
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
  }, [failed, level, players])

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
    if (id === 'next') {
      onNext()
      return
    }
    if (id === 'restart') game.current.reset()
    document.activeElement?.blur()
    setStatus('playing')
    game.current.play()
  }

  const best = players === 1 && getBestTime(level.id)
  const title = titleOf(status, level, players, result)
  const items = status === 'won' && onNext ? [NEXT, ...MENUS.won] : MENUS[status]

  return (
    <div className="game">
      <div className="game-view" ref={container} />
      <div className={players === 2 ? 'hud hud-duo' : 'hud'} ref={hud} hidden={status !== 'playing'}>
        {Array.from({ length: players }, (_, i) => (
          <div key={i} className={`hud-player player-${i + 1}`}>
            {players === 2 && (
              <div className="race">
                <span className="player-name">J{i + 1}</span>
                <progress max="1" value="0" aria-label={`Recorrido del jugador ${i + 1}`} />
              </div>
            )}
            <p className="game-hint" />
          </div>
        ))}
        <p className="clock" />
      </div>
      {status !== 'playing' && (
        <main className="screen overlay">
          <h1 className="panel-title">{title}</h1>
          <div className={players === 2 && status !== 'won' ? 'panel-body panel-wide' : 'panel-body'}>
            {status === 'won' ? (
              <p className="result">
                {formatTime(result.seconds)}
                {players === 1 && (
                  <span>{result.record ? 'Nueva mejor marca' : `Mejor marca: ${formatTime(best)}`}</span>
                )}
              </p>
            ) : (
              <>
                {players === 2 && status === 'ready' && <p>Gana quien llegue antes a la bandera amarilla.</p>}
                <Controls players={players} />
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
