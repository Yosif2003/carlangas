import { useEffect, useRef, useState } from 'react'
import FaceEditor from '../components/FaceEditor'
import Menu from '../components/Menu'
import { createShowroom } from '../game/showroom'
import { useEscape } from '../hooks/useEscape'
import { BODY_SKINS, getBodySkin, getFace, setBodySkin, setFace } from '../services/bodySkin'
import { getFaces, withFace } from '../services/faces'
import { ownerOf } from '../services/gamepad'
import { getHandSkin } from '../services/handSkin'
import { playBack, playMove, playSelect } from '../services/sound'
import './Characters.css'

const ITEMS = [{ id: 'next', label: 'Continuar' }, { id: 'back', label: 'Volver' }]
// Cada jugador cambia con sus teclas de siempre. A solas valen las dos parejas.
const KEYS = { KeyA: [0, -1], KeyD: [0, 1], ArrowLeft: [1, -1], ArrowRight: [1, 1] }
const CLASSES = ['cast', 'cast cast-duo', 'cast cast-trio', 'cast cast-quad']

const faceOf = (id) => getFaces().find((face) => face.id === id)
// Caras que ya han cogido los jugadores anteriores.
const takenBefore = (player) => Array.from({ length: player }, (_, i) => getFace(i)?.id)
/** La que se señala al preguntar: la última vez que jugó o, si no, la primera libre. */
const suggested = (player) => {
  const free = getFaces().filter(({ id }) => !takenBefore(player).includes(id))
  return free.find((face) => face === getFace(player)) ?? free[0]
}

// Cada jugador elige su personaje y dice quién es para llevar su cara, que puede salir de una
// foto suya.
export default function Characters({ players, onNext, onBack }) {
  const container = useRef(null)
  const showroom = useRef(null)
  const [bodies, setBodies] = useState(() => Array.from({ length: players }, (_, player) => getBodySkin(player)))
  const [who, setWho] = useState(null) // jugador al que se le pregunta quién es
  const [editing, setEditing] = useState(false) // si está preparando una foto
  const current = useRef(bodies)

  const show = (player, face) =>
    showroom.current?.show(player, withFace(current.current[player], face), getHandSkin(player))

  const ask = (player) => {
    setEditing(false)
    if (player !== null) show(player, suggested(player))
    showroom.current?.focus(player)
    setWho(player)
  }

  const goBack = () => {
    if (editing) {
      playBack()
      ask(who)
      return
    }
    if (who === null) {
      onBack()
      return
    }
    playBack()
    show(who, null)
    ask(who === 0 ? null : who - 1)
  }
  useEscape(goBack)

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
    show(player, null)
    playMove()
  }

  useEffect(() => {
    if (who !== null) return
    const onKeyDown = (event) => {
      const [player, step] = KEYS[event.code] ?? []
      if (step === undefined) return
      event.preventDefault()
      change(Math.min(player, players - 1), step)
    }
    // Con mando o móvil, de lado a lado.
    const onPadStep = ({ detail: { phone, pad, step } }) =>
      change(Math.min(phone ?? ownerOf(pad, players), players - 1), step)
    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('padstep', onPadStep)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('padstep', onPadStep)
    }
  })

  const select = (id) => {
    if (id === 'back') goBack()
    else if (who === null) {
      playSelect()
      ask(0)
    } else if (id === 'photo') {
      playSelect()
      show(who, null)
      setEditing(true)
    } else {
      setFace(who, id)
      if (who === players - 1) {
        onNext()
        return
      }
      playSelect()
      ask(who + 1)
    }
  }

  const taken = takenBefore(who ?? 0)
  const people = [
    ...getFaces().map(({ id, label }) => ({ id, label, disabled: taken.includes(id) })),
    { id: 'photo', label: '+ Tu foto' },
    { id: 'none', label: 'Sin foto' },
    { id: 'back', label: 'Volver' },
  ]
  const asking = who !== null
  const title = asking ? `${players > 1 ? `J${who + 1}, ` : ''}${editing ? 'tu cara' : '¿quién eres?'}` : players > 1 ? 'Personajes' : 'Personaje'

  return (
    <main className={['screen characters', editing ? 'characters-editing' : players === 1 && 'characters-solo'].filter(Boolean).join(' ')}>
      <h1 className="panel-title">{title}</h1>
      <div className={CLASSES[players - 1]}>
        <div className="cast-view" ref={container} />
        {bodies.map((body, player) => (
          <section key={player} className={`cast-player player-${player + 1}`} data-waiting={asking && who !== player}>
            {!asking && <button className="cast-arrow" aria-label={`Personaje anterior del jugador ${player + 1}`} onClick={() => change(player, -1)}>‹</button>}
            <div role="status">
              <h2 className="player-name">{players > 1 && `J${player + 1} `}{body.label}</h2>
              <p>{body.detail}</p>
            </div>
            {!asking && <button className="cast-arrow" aria-label={`Personaje siguiente del jugador ${player + 1}`} onClick={() => change(player, 1)}>›</button>}
          </section>
        ))}
      </div>
      {!asking && (
        <p className="hint">
          {players === 1
            ? <><kbd>←</kbd> <kbd>→</kbd> para cambiar, arrastra para girarlo</>
            : <>J1 cambia con <kbd>A</kbd> <kbd>D</kbd> y J2 con <kbd>←</kbd> <kbd>→</kbd>{players > 2 && `. ${players === 3 ? 'J3' : 'J3 y J4'}, con su móvil, su mando o el ratón`}</>}
        </p>
      )}
      {editing ? (
        <FaceEditor
          onPreview={(face) => show(who, face)}
          onSave={({ id }) => {
            playSelect()
            setFace(who, id)
            ask(who)
          }}
          onCancel={goBack}
        />
      ) : (
        <Menu
          key={who ?? 'skins'}
          items={asking ? people : ITEMS}
          label={title}
          initialItem={asking ? suggested(who)?.id ?? 'none' : undefined}
          onHighlight={asking ? (id) => id !== 'back' && show(who, faceOf(id)) : undefined}
          onSelect={select}
        />
      )}
    </main>
  )
}
