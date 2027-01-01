import { useState } from 'react'
import QrCode from '../components/QrCode'
import { BOSSES } from '../game/bosses'
import { LEVELS } from '../game/level'
import { useEscape } from '../hooks/useEscape'
import { useLobby } from '../hooks/useLobby'
import { introduce, removeMember, startMatch } from '../services/lobby'
import { ONLINE } from '../services/relayUrl'
import { playMove, playSelect } from '../services/sound'
import { enterFullscreen, TOUCH } from '../services/touch'
import './Lobby.css'

const LEVEL_KEY = 'carlangas:lan-level'
const savedLevel = () => {
  try {
    return LEVELS.find(({ id }) => id === localStorage.getItem(LEVEL_KEY))?.id ?? LEVELS[0].id
  } catch {
    return LEVELS[0].id
  }
}

function statusOf({ online, playing, ready, body }, leads) {
  if (!online) return 'Sin conexión'
  if (playing) return 'Jugando'
  if (leads) return body
  return ready ? `${body} · Listo` : 'Preparándose'
}

// Sala de espera: aparece sola la gente que abre el juego en la misma red.
export default function Lobby({ onCharacter, onBack }) {
  const { you, code, links, host, members, busy, status } = useLobby()
  const [level, setLevel] = useState(savedLevel)
  const me = members.find(({ id }) => id === you)
  const [name, setName] = useState(null) // lo que se está escribiendo
  useEscape(onBack)

  const leading = you === host
  const others = members.filter(({ id, online, ready }) => id !== you && online && ready).length
  const boss = members.find(({ id }) => id === host)
  const link = links[0] && `${links[0]}/?sala=${code}`

  const choose = (id) => {
    playMove()
    setLevel(id)
    try {
      localStorage.setItem(LEVEL_KEY, id)
    } catch {
      // Sin almacenamiento, se vuelve a elegir la próxima vez.
    }
  }

  if (!me) return <main className="screen"><p className="hint" role="status">Buscando a gente en tu red…</p></main>

  return (
    <main className="screen lobby">
      <h1 className="panel-title">Sala {code}</h1>
      <div className="lobby-room">
        <section className="lobby-people" aria-label="En la sala">
          <ol>
            {members.map((member, i) => (
              <li key={member.id} className={`player-${i + 1}`} data-ready={member.ready}>
                <span className="player-name">{member.name}</span>
                {member.id === you && <small>Tú</small>}
                {member.id === host && <small>Dirige</small>}
                <span className="lobby-status">{statusOf(member, member.id === host)}</span>
                {leading && member.id !== you && (
                  <button className="lobby-remove" aria-label={`Quitar a ${member.name}`} onClick={() => removeMember(member.id)}>×</button>
                )}
              </li>
            ))}
          </ol>
          <p role="status">
            {status === 'connecting' && 'Se ha perdido la conexión. Reintentando…'}
            {status === 'ready' && members.length === 1 && `Aún no hay nadie más. Que abran Carlangas ${ONLINE ? 'en la misma Wi‑Fi' : 'en su móvil, en esta Wi‑Fi,'} y entren en Multijugador: aparecerán aquí.`}
            {status === 'ready' && members.length > 1 && (busy
              ? 'Hay una partida en marcha. Entras en la siguiente.'
              : leading ? 'Empieza cuando quieras: juega quien esté listo.' : `${boss?.name} elige el nivel y empieza.`)}
          </p>
        </section>
        <section className="lobby-side">
          <label className="option">
            <span>Tu nombre</span>
            <input
              className="lobby-name" maxLength={12} value={name ?? me.name} autoComplete="off"
              onChange={(event) => {
                setName(event.target.value)
                introduce({ name: event.target.value })
              }}
              onBlur={() => setName(null)}
            />
          </label>
          {leading && (
            <label className="option">
              <span>Nivel</span>
              <select value={level} onChange={(event) => choose(event.target.value)}>
                {LEVELS.map(({ id, name: label, boss: rival }, i) => (
                  <option key={id} value={id}>{i + 1}. {label}{rival ? ` · ${BOSSES[rival.id].name}` : ''}</option>
                ))}
              </select>
            </label>
          )}
          {link ? (
            <div className="lobby-invite">
              <QrCode text={link} label={`QR para entrar en la sala ${code}`} />
              <p>Para que entre alguien más, que escanee el QR o abra <strong>{links[0].replace(/^https?:\/\//, '')}</strong></p>
            </div>
          ) : <p>El juego solo está abierto en este equipo. Arráncalo con <kbd>npm run lan</kbd> para que entren los demás.</p>}
        </section>
      </div>
      <div className="lobby-buttons">
        {leading ? (
          <button
            className="menu-item" disabled={!others || busy}
            onClick={() => {
              playSelect()
              if (TOUCH) enterFullscreen()
              startMatch(level)
            }}
          >
            {others ? `Empezar (${others + 1})` : 'Esperando a los demás'}
          </button>
        ) : (
          <button
            className="menu-item" aria-pressed={me.ready}
            onClick={() => {
              playSelect()
              // Aprovecha el toque: la partida la empieza otra persona.
              if (TOUCH && !me.ready) enterFullscreen()
              introduce({ ready: !me.ready })
            }}
          >
            {me.ready ? 'Ya no' : 'Estoy listo'}
          </button>
        )}
        <button className="menu-item" onClick={onCharacter}>Mi personaje</button>
        <button className="menu-item" onClick={onBack}>Salir</button>
      </div>
    </main>
  )
}
