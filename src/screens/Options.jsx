import { useEffect, useState } from 'react'
import Panel from '../components/Panel'
import { getHandSkin, HAND_SKINS, setHandSkin } from '../services/handSkin'
import { getMusicVolume, setMusicVolume } from '../services/music'
import { getVolume, playMove, setVolume } from '../services/sound'

function HandPreview({ palm, fingers, tips, strap = palm }) {
  return (
    <svg viewBox="0 0 44 52" aria-hidden="true">
      {[[8, 8], [16, 3], [24, 4], [32, 10]].map(([x, y]) => (
        <g key={x}>
          <rect x={x} y={y} width="7" height="20" rx="3.5" fill={tips} />
          <rect x={x} y={y + 11} width="7" height="20" fill={fingers} />
        </g>
      ))}
      <path d="M12 42 3 30" stroke={fingers} strokeWidth="7" strokeLinecap="round" />
      <rect x="8" y="26" width="31" height="23" rx="6" fill={palm} />
      <rect x="8" y="29" width="31" height="5" fill={strap} />
    </svg>
  )
}

export default function Options({ onBack }) {
  const [volume, setVolumeState] = useState(getVolume)
  const [music, setMusicState] = useState(getMusicVolume)
  const [hands, setHands] = useState(() => getHandSkin().id)
  const [fullscreen, setFullscreen] = useState(Boolean(document.fullscreenElement))

  useEffect(() => {
    const sync = () => setFullscreen(Boolean(document.fullscreenElement))
    document.addEventListener('fullscreenchange', sync)
    return () => document.removeEventListener('fullscreenchange', sync)
  }, [])

  const changeVolume = (event) => {
    const value = Number(event.target.value)
    setVolumeState(value)
    setVolume(value)
    playMove()
  }

  const changeMusic = (event) => {
    const value = Number(event.target.value)
    setMusicState(value)
    setMusicVolume(value)
  }

  const changeHands = (id) => {
    setHands(id)
    setHandSkin(id)
    playMove()
  }

  const toggleFullscreen = () => {
    const request = document.fullscreenElement
      ? document.exitFullscreen()
      : document.documentElement.requestFullscreen()
    // Si el navegador lo rechaza, la casilla se queda como estaba.
    request.catch(() => {})
  }

  return (
    <Panel title="Opciones" onBack={onBack}>
      <label className="option">
        <span>Volumen de música</span>
        <output>{music}</output>
        <input type="range" min="0" max="100" step="5" value={music} onChange={changeMusic} />
      </label>
      <label className="option">
        <span>Volumen de efectos</span>
        <output>{volume}</output>
        <input type="range" min="0" max="100" step="5" value={volume} onChange={changeVolume} />
      </label>
      {document.fullscreenEnabled && (
        <label className="option">
          <span>Pantalla completa</span>
          <input type="checkbox" checked={fullscreen} onChange={toggleFullscreen} />
        </label>
      )}
      <fieldset className="skins">
        <legend>Manos</legend>
        {HAND_SKINS.map((skin) => (
          <label key={skin.id} className="skin">
            <input
              type="radio" name="hands" value={skin.id}
              checked={hands === skin.id} onChange={() => changeHands(skin.id)}
            />
            <HandPreview {...skin} />
            <span>{skin.label}</span>
          </label>
        ))}
      </fieldset>
    </Panel>
  )
}
