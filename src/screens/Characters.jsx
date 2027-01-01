import { useEffect, useRef, useState } from 'react'
import Menu from '../components/Menu'
import { createShowroom } from '../game/showroom'
import { useEscape } from '../hooks/useEscape'
import { BODY_SKINS, getBodySkin, setBodySkin } from '../services/bodySkin'
import { getHandSkin } from '../services/handSkin'
import { playMove } from '../services/sound'
import './Characters.css'

const ITEMS = [{ id: 'next', label: 'Elegir nivel' }, { id: 'back', label: 'Volver' }]
// Cada jugador cambia con sus teclas de siempre. A solas valen las dos parejas.
const KEYS = { KeyA: [0, -1], KeyD: [0, 1], ArrowLeft: [1, -1], ArrowRight: [1, 1] }

// Cada jugador elige su personaje antes de jugar.
export default function Characters({ players, onNext, onBack }) {
  const container = useRef(null)
  const showroom = useRef(null)
  const [bodies, setBodies] = useState(() => Array.from({ length: players }, (_, player) => getBodySkin(player)))
  const current = useRef(bodies)

  useEscape(onBack)

  useEffect(() => {
    try {
      showroom.current = createShowroom(container.current, players)
      current.current.forEach((body, player) => showroom.current.show(player, body, getHandSkin(player)))
    } catch (error) {
      // Sin 3D se puede elegir igual por el nombre; el aviso llega al entrar en el nivel.
      console.error(error)
    }
    return () => {
      showroom.current?.dispose()
      showroom.current = null
    }
  }, [players])

  const change = (player, step) => {
    const index = BODY_SKINS.indexOf(current.current[player])
    const body = BODY_SKINS[(index + step + BODY_SKINS.length) % BODY_SKINS.length]
    current.current = current.current.map((old, i) => (i === player ? body : old))
    setBodies(current.current)
    setBodySkin(player, body.id)
    showroom.current?.show(player, body, getHandSkin(player))
    playMove()
  }

  useEffect(() => {
    const onKeyDown = (event) => {
      const [player, step] = KEYS[event.code] ?? []
      if (step === undefined) return
      event.preventDefault()
      change(Math.min(player, players - 1), step)
    }
    // Con mando o móvil, de lado a lado.
    const onPadStep = ({ detail }) => change(Math.min(detail.player, players - 1), detail.step)
    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('padstep', onPadStep)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('padstep', onPadStep)
    }
  })

  return (
    <main className="screen characters">
      <h1 className="panel-title">{players === 2 ? 'Personajes' : 'Personaje'}</h1>
      <div className={players === 2 ? 'cast cast-duo' : 'cast'}>
        <div className="cast-view" ref={container} />
        {bodies.map((body, player) => (
          <section key={player} className={`cast-player player-${player + 1}`}>
            <button className="cast-arrow" aria-label={`Personaje anterior del jugador ${player + 1}`} onClick={() => change(player, -1)}>‹</button>
            <div role="status">
              <h2 className="player-name">{players === 2 && `J${player + 1} `}{body.label}</h2>
              <p>{body.detail}</p>
            </div>
            <button className="cast-arrow" aria-label={`Personaje siguiente del jugador ${player + 1}`} onClick={() => change(player, 1)}>›</button>
          </section>
        ))}
      </div>
      <p className="hint">
        {players === 2
          ? <>J1 cambia con <kbd>A</kbd> <kbd>D</kbd> y J2 con <kbd>←</kbd> <kbd>→</kbd></>
          : <><kbd>←</kbd> <kbd>→</kbd> para cambiar, arrastra para girarlo</>}
      </p>
      <Menu items={ITEMS} label="Personajes" onSelect={(id) => (id === 'next' ? onNext() : onBack())} />
    </main>
  )
}
