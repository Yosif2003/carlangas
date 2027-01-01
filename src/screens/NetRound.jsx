import { useEffect, useRef, useState } from 'react'
import BossIntro from '../components/BossIntro'
import Controls from '../components/Controls'
import Hud from '../components/Hud'
import { createHudWriter } from '../components/hudWriter'
import Menu from '../components/Menu'
import TouchPad from '../components/TouchPad'
import Unlocked from '../components/Unlocked'
import { BOSSES } from '../game/bosses'
import { createGame } from '../game/engine'
import { LEVELS } from '../game/level'
import { useLobby } from '../hooks/useLobby'
import { usePlaying } from '../hooks/usePlaying'
import { passLevel, unlockedAt } from '../services/armory'
import { formatTime } from '../services/bestTime'
import { addCoins, getCoins } from '../services/garage'
import { closeMatch, createNet, matchLoaded } from '../services/lobby'
import { readLook } from '../services/look'
import { playMusic } from '../services/music'
import { playGameSound, playMove, playSelect, playShout } from '../services/sound'
import { enterFullscreen, TOUCH, touchActions, touchInput } from '../services/touch'
import './Game.css'

const PATIENCE = 12_000 // ms que se esperan las caras de los demás
const COUNT = 3
const PAUSED = [{ id: 'play', label: 'Continuar' }, { id: 'exit', label: 'Salir de la partida' }]
const OVER = [{ id: 'exit', label: 'Volver a la sala' }]

// Una partida en red, desde un dispositivo: cada quien ve la suya a pantalla completa.
export default function NetRound() {
  const { match, status: connection } = useLobby()
  const { seat: mine, seats, live, over } = match
  const container = useRef(null)
  const hud = useRef(null)
  const game = useRef(null)
  const progress = useRef([])
  const [late, setLate] = useState(false)
  // 'loading', 'waiting' a que carguen los demás, 'counting', 'playing', 'paused', 'over' o 'failed'
  const [status, setStatus] = useState('loading')
  const [count, setCount] = useState(COUNT)
  const [intro, setIntro] = useState(null)
  const [result, setResult] = useState(null)
  // Todos llevan las armas de quien más ha avanzado: así nadie juega en desventaja.
  const [weapons] = useState(() => unlockedAt(Math.max(...seats.map(({ passed }) => passed))))
  const level = LEVELS.find(({ id }) => id === match.level) ?? LEVELS[0]
  const boss = level.boss && BOSSES[level.boss.id]
  const dressed = late || seats.every(({ look, here }) => look || !here)

  usePlaying(level.id, { playing: status === 'playing' || status === 'counting', paused: status === 'paused' })

  useEffect(() => {
    const timer = setTimeout(() => setLate(true), PATIENCE)
    return () => clearTimeout(timer)
  }, [])

  // Con el aspecto de todos ya se puede construir el nivel. Se deja antes un respiro para
  // que se pinte el aviso de que está cargando.
  const start = useRef(null)
  useEffect(() => {
    start.current = () => {
      const write = createHudWriter(hud.current)
      const looks = seats.map(({ look, name }) => ({ ...(look ?? readLook(null)), weapons, name }))
      game.current = createGame(container.current, level, looks, {
        onPause: () => setStatus('paused'),
        onWin: (seconds, seat, { coins }) => {
          const won = seat >= 0
          playGameSound(won ? 'win' : 'down')
          if (coins) addCoins(coins)
          setResult({ seat, seconds, coins, opened: won ? passLevel(level.id) : [], progress: progress.current })
          setStatus('over')
        },
        onEvent: (name, loud) => (name === 'shout' ? playShout(boss) : playGameSound(name, loud)),
        onBoss: (fighting) => playMusic(fighting ? boss.music : level.id),
        onIntro: setIntro,
        onFrame: (seconds, runners, world) => {
          progress.current = world.everyone.map((one) => one.progress)
          write(seconds, runners, world)
        },
      }, createNet())
    }
  })
  useEffect(() => {
    if (!dressed) return
    const timer = setTimeout(() => {
      try {
        start.current()
        setStatus((old) => (old === 'loading' ? 'waiting' : old))
      } catch (error) {
        console.error(error)
        setStatus('failed')
      }
      matchLoaded()
    }, 80)
    return () => {
      clearTimeout(timer)
      game.current?.dispose()
      game.current = null
    }
  }, [dressed])

  // Cuando todos han cargado, tres, dos, uno.
  const ready = live && !over && status === 'waiting'
  useEffect(() => {
    // oxlint-disable-next-line react/set-state-in-effect
    if (ready) setStatus('counting')
  }, [ready])
  useEffect(() => {
    if (status !== 'counting') return
    if (count === 0) {
      playSelect()
      game.current.play()
      // oxlint-disable-next-line react/set-state-in-effect
      setStatus('playing')
      return
    }
    playMove()
    const timer = setTimeout(() => setCount(count - 1), 900)
    return () => clearTimeout(timer)
  }, [status, count])

  useEffect(() => {
    if (!over) return
    if (game.current) game.current.finish(over.seat, over.seconds)
    // oxlint-disable-next-line react/set-state-in-effect
    else setStatus('over')
  }, [over])

  const select = (id) => {
    playSelect()
    if (id === 'exit') {
      closeMatch()
      return
    }
    document.activeElement?.blur()
    if (TOUCH) enterFullscreen()
    setStatus('playing')
    game.current.play()
  }

  const people = seats.map(({ name }, seat) => ({ name, seat }))
  const running = status === 'playing' || status === 'counting'
  const winner = result && seats[result.seat]?.name
  const title = {
    loading: level.name, waiting: level.name, paused: 'Pausa', failed: 'Sin 3D',
    over: winner ? (result.seat === mine ? '¡Ganaste!' : `¡Gana ${winner}!`) : 'Se acabó la partida',
  }[status]
  const ranking = result && people.toSorted((a, b) => (b.seat === result.seat) - (a.seat === result.seat) || result.progress[b.seat] - result.progress[a.seat])
  const missing = seats.filter(({ here }) => !here).length

  return (
    <div className={`${TOUCH ? 'game game-touch' : 'game'} player-${mine + 1}`}>
      <div className="game-view" ref={container} />
      <Hud
        hudRef={hud} hidden={!running || intro !== null} boss={boss} everyone={people}
        runners={[{ name: seats[mine].name, seat: mine, weapons }]}
        onChoose={(player, id) => game.current.choose(player, id)}
      />
      {TOUCH && status === 'playing' && !intro && <TouchPad inputRef={touchInput} actions={touchActions()} />}
      {status === 'playing' && intro && (
        <BossIntro boss={boss} level={level} named={intro === 'name'} faces={seats.map(({ look, name }) => ({ face: look?.face, name }))} />
      )}
      {status === 'counting' && <p key={count} className="countdown" role="status">{count || '¡Ya!'}</p>}
      {running && connection === 'connecting' && <p className="net-notice" role="status">Se ha perdido la conexión. Reintentando…</p>}
      {!running && (
        <main className="screen overlay">
          <h1 className="panel-title">{title}</h1>
          <div className="panel-body">
            {status === 'loading' && <p role="status">Cargando el nivel y las caras de todos…</p>}
            {status === 'waiting' && <p role="status">Listo. Esperando a que carguen los demás…</p>}
            {status === 'failed' && <p>No se ha podido iniciar el 3D en este dispositivo.</p>}
            {(status === 'loading' || status === 'waiting') && (
              <p>
                {boss ? `Al final espera ${boss.name}, y entre todos lo cansan antes. ` : 'Gana quien llegue antes a la bandera amarilla. '}
                Tus golpes también alcanzan a los demás, y las monedas son para todos.
              </p>
            )}
            {status === 'paused' && (
              <>
                <p>La partida sigue para los demás.</p>
                <Controls players={1} bike={Boolean(seats[mine].look?.bike)} armed={weapons.length > 0} />
              </>
            )}
            {status === 'over' && (
              <>
                {result && (
                  <p className="result">
                    {winner && formatTime(result.seconds)}
                    {result.coins > 0 && <span>+{result.coins} monedas. En total: {getCoins()}.</span>}
                    <Unlocked weapons={result.opened} />
                    {!winner && missing > 0 && <span>Los demás se han ido.</span>}
                  </p>
                )}
                {ranking && (
                  <ol className="podium">
                    {ranking.map(({ name, seat }) => (
                      <li key={seat} className={`player-${seat + 1}`}>
                        <span className="player-name">{name}</span>
                        <span>{seat === result.seat ? 'Bandera' : `${Math.round((result.progress[seat] ?? 0) * 100)} %`}</span>
                      </li>
                    ))}
                  </ol>
                )}
              </>
            )}
          </div>
          <Menu
            key={status} label={title} guarded onSelect={select}
            items={status === 'paused' ? PAUSED : status === 'over' ? OVER : [{ id: 'exit', label: 'Salir de la partida' }]}
          />
        </main>
      )}
    </div>
  )
}
