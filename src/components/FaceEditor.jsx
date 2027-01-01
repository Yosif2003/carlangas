import { useEffect, useRef, useState } from 'react'
import { getOwnFaces, removeOwnFace, saveOwnFace } from '../services/faces'
import {
  eyeLine, guessColors, guessPoints, HAIR_STYLES, headFrame, middle, MOST_FACES, movePoints, NAME_LENGTH,
} from '../services/ownFaces'
import { TOUCH } from '../services/touch'
import Camera from './Camera'
import './FaceEditor.css'

const LARGE = 1800 // píxeles del lado mayor mientras se señala la cara
const SAVED = 640 // y del recorte que se guarda
const CHIN = 0.48 // anchura de la barbilla respecto a la de la boca
const TAPS = ['el ojo que queda a la izquierda', 'el ojo que queda a la derecha', 'el centro de la boca', 'la punta de la barbilla']

function toCanvas(image, { x, y, width, height }, scale) {
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(width * scale)
  canvas.height = Math.round(height * scale)
  canvas.getContext('2d').drawImage(image, x, y, width, height, 0, 0, canvas.width, canvas.height)
  return canvas
}

async function openPhoto(file) {
  const url = URL.createObjectURL(file)
  try {
    const image = new Image()
    image.src = url
    await image.decode()
    const { naturalWidth: width, naturalHeight: height } = image
    return toCanvas(image, { x: 0, y: 0, width, height }, Math.min(LARGE / Math.max(width, height), 1))
  } finally {
    URL.revokeObjectURL(url)
  }
}

// Puntos que se pueden arrastrar: cómo se llaman, dónde están y qué cambian.
function handlesOf(points) {
  const { axis } = eyeLine(points.eyes)
  const edge = (name, label, center, side) => ({
    id: `${name}${side}`, label, edge: true,
    at: [0, 1].map((i) => center[i] + axis[i] * points.width[name][side] * (side ? 1 : -1)),
    move: ([x, y]) => {
      const wide = Math.max(((x - center[0]) * axis[0] + (y - center[1]) * axis[1]) * (side ? 1 : -1), 8)
      const sides = points.width[name].map((old, i) => (i === side ? wide : old))
      const width = { ...points.width, [name]: sides, ...(name === 'mouth' && { chin: sides.map((value) => value * CHIN) }) }
      return { ...points, width }
    },
  })
  const spot = (name, label) => ({ id: name, label, at: points[name], move: (at) => ({ ...points, [name]: at }) })
  const eyes = middle(...points.eyes)
  return [
    ...[0, 1].map((i) => ({
      id: `eye${i}`, label: 'Ojo', at: points.eyes[i], move: (at) => ({ ...points, eyes: points.eyes.map((old, n) => (n === i ? at : old)) }),
    })),
    spot('hairline', 'Frente'), spot('nose', 'Nariz'), spot('mouth', 'Boca'), spot('chin', 'Barbilla'),
    ...[0, 1].flatMap((side) => [edge('eyes', 'Borde', eyes, side), edge('mouth', 'Borde', points.mouth, side)]),
  ]
}

const STEPS = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }

// La foto con sus puntos encima. onMove recibe los rasgos nuevos; onDrop, cuando se sueltan.
function Marks({ photo, size, points, onMove, onDrop }) {
  const svg = useRef(null)
  const held = useRef(null)
  const unit = size / 100
  const locate = (event) => {
    const { x, y } = new DOMPoint(event.clientX, event.clientY).matrixTransform(svg.current.getScreenCTM().inverse())
    return [x, y].map((value) => Math.min(Math.max(value, 0), size))
  }
  const handles = handlesOf(points)
  return (
    <svg
      ref={svg} className="face-photo" viewBox={`0 0 ${size} ${size}`}
      onPointerMove={(event) => held.current && onMove(handles.find(({ id }) => id === held.current).move(locate(event)))}
      onPointerUp={() => { if (held.current) onDrop(); held.current = null }}
      onPointerCancel={() => { held.current = null }}
    >
      <image href={photo} width={size} height={size} />
      {handles.map(({ id, label, at: [x, y], edge, move }) => (
        <g
          key={id} className={edge ? 'mark mark-edge' : 'mark'} tabIndex={0} role="slider" aria-label={label}
          aria-valuenow={Math.round(x)} aria-valuetext={`${Math.round(x / unit)}, ${Math.round(y / unit)}`}
          transform={`translate(${x} ${y}) scale(${unit})`}
          onPointerDown={(event) => {
            held.current = id
            svg.current.setPointerCapture(event.pointerId)
          }}
          onKeyDown={(event) => {
            const step = STEPS[event.key]
            if (!step) return
            event.preventDefault()
            onMove(move([x + step[0] * unit, y + step[1] * unit]))
          }}
          onKeyUp={(event) => STEPS[event.key] && onDrop()}
        >
          <circle className="mark-reach" r="6.5" />
          <circle className="mark-dot" r={edge ? 1.5 : 1.9} />
          {!edge && <text y="-3.4">{label}</text>}
        </g>
      ))}
    </svg>
  )
}

/**
 * Hacer una cara con una foto propia, o retocar y borrar las que ya hay. onPreview(cara o
 * null) la enseña puesta; onSave(cara) y onCancel() cierran.
 */
export default function FaceEditor({ onPreview, onSave, onCancel }) {
  const [own, setOwn] = useState(getOwnFaces)
  const [photo, setPhoto] = useState(null) // foto entera, mientras se señalan los rasgos
  const [filming, setFilming] = useState(false) // si la cámara está abierta
  const [taps, setTaps] = useState([])
  const [face, setFace] = useState(null) // la cara que se está ajustando, con su tamaño
  const [doubt, setDoubt] = useState(null) // id de la que se ha pedido borrar
  const [message, setMessage] = useState('')
  const canvas = useRef(null)

  useEffect(() => {
    if (!photo || !canvas.current) return
    const target = canvas.current
    target.width = photo.width
    target.height = photo.height
    target.getContext('2d').drawImage(photo, 0, 0)
  }, [photo])

  const point = (picture) => {
    setFilming(false)
    setPhoto(picture)
    setTaps([])
    setFace(null)
  }

  const choose = async (event) => {
    const [file] = event.target.files
    event.target.value = ''
    if (!file) return
    setMessage('')
    try {
      point(await openPhoto(file))
    } catch {
      setMessage('No se puede abrir esa foto. Prueba con otra en JPG o PNG.')
    }
  }

  const change = (values, settled = true) => {
    const next = { ...face, ...values }
    setFace(next)
    if (settled) onPreview(next)
  }

  const tap = (event) => {
    const area = event.currentTarget.getBoundingClientRect()
    const at = [((event.clientX - area.left) / area.width) * photo.width, ((event.clientY - area.top) / area.height) * photo.height]
    const next = [...taps, at]
    setTaps(next)
    if (next.length < TAPS.length) return
    const points = guessPoints({ eyes: next.slice(0, 2), mouth: next[2], chin: next[3] })
    const frame = headFrame(points, photo.width, photo.height)
    const scale = Math.min(SAVED / frame.side, 1)
    const cut = toCanvas(photo, { ...frame, width: frame.side, height: frame.side }, scale)
    const moved = movePoints(points, frame, scale)
    const made = {
      id: `own-${Date.now()}`, label: '', photo: cut.toDataURL('image/jpeg', 0.86), size: cut.width, points: moved,
      ...guessColors(cut.getContext('2d').getImageData(0, 0, cut.width, cut.height), moved), hairStyle: 'short',
    }
    setPhoto(null)
    setFace(made)
    onPreview(made)
  }

  const save = () => {
    const ready = { ...face, label: face.label.trim() || 'Yo' }
    if (saveOwnFace(ready)) {
      onSave(ready)
      return
    }
    setMessage(own.length >= MOST_FACES
      ? `Ya hay ${MOST_FACES} caras guardadas. Borra alguna para añadir otra.`
      : 'El navegador no deja guardar más. Borra alguna cara o sal del modo privado.')
  }

  const remove = (id) => {
    if (doubt !== id) {
      setDoubt(id)
      return
    }
    removeOwnFace(id)
    setOwn(getOwnFaces())
    setDoubt(null)
  }

  const note = message && <p role="alert" className="face-alert">{message}</p>

  if (filming) {
    return (
      <Camera
        onShot={point} onCancel={() => setFilming(false)}
        onFail={(problem) => {
          setFilming(false)
          setMessage(problem)
        }}
      />
    )
  }

  if (photo) {
    return (
      <div className="face-editor">
        <canvas ref={canvas} className="face-whole" onPointerDown={tap} />
        <div className="face-side">
          <p role="status">Toca <strong>{TAPS[taps.length]}</strong> ({taps.length + 1} de {TAPS.length}).</p>
          <div className="face-buttons">
            <button className="menu-item" onClick={() => (taps.length ? setTaps(taps.slice(0, -1)) : setPhoto(null))}>Atrás</button>
          </div>
        </div>
      </div>
    )
  }

  if (face) {
    return (
      <div className="face-editor">
        <Marks
          photo={face.photo} size={face.size} points={face.points}
          onMove={(points) => change({ points }, false)} onDrop={() => onPreview(face)}
        />
        <div className="face-side">
          <p>Arrastra los puntos hasta su sitio y mira cómo queda.</p>
          <label className="face-field">
            <span>Nombre</span>
            <input type="text" value={face.label} maxLength={NAME_LENGTH} placeholder="Yo" autoComplete="off" onChange={({ target }) => change({ label: target.value }, false)} />
          </label>
          <label className="face-field">
            <span>Peinado</span>
            <select value={face.hairStyle} onChange={({ target }) => change({ hairStyle: target.value })}>
              {HAIR_STYLES.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
            </select>
          </label>
          <div className="face-colors">
            {[['hair', 'Pelo'], ['skin', 'Piel']].map(([name, label]) => (
              <label key={name} className="face-field">
                <span>{label}</span>
                <input type="color" value={face[name]} onChange={({ target }) => change({ [name]: target.value }, false)} onBlur={() => onPreview(face)} />
              </label>
            ))}
          </div>
          {note}
          <div className="face-buttons">
            <button className="menu-item" onClick={save}>Guardar</button>
            <button className="menu-item" onClick={() => { setFace(null); onPreview(null) }}>Atrás</button>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="face-editor">
      <div className="face-side">
        <p>Una foto de frente, con buena luz y sin gafas de sol es la que mejor queda. Se guarda solo en este navegador. En una partida multijugador, el recorte de tu cara les llega a quienes juegan contigo.</p>
        <p>Usa fotos tuyas o de quien te dé permiso.</p>
        {note}
        <div className="face-buttons">
          {/* En un teléfono abre su cámara de siempre, que también va sin https. */}
          {TOUCH ? (
            <label className="menu-item face-file">
              Tomar foto
              <input type="file" accept="image/*" capture="user" onChange={choose} />
            </label>
          ) : (
            <button className="menu-item" onClick={() => { setMessage(''); setFilming(true) }}>Tomar foto</button>
          )}
          <label className="menu-item face-file">
            Elegir foto
            <input type="file" accept="image/*" onChange={choose} />
          </label>
          <button className="menu-item" onClick={onCancel}>Volver</button>
        </div>
        {own.length > 0 && (
          <ul className="face-list">
            {own.map((one) => (
              <li key={one.id}>
                <img src={one.photo} alt="" />
                <span>{one.label}</span>
                <button className="tab" onClick={() => { setFace(one); setDoubt(null); onPreview(one) }}>Editar</button>
                <button className="tab" onClick={() => remove(one.id)} onBlur={() => setDoubt(null)}>{doubt === one.id ? '¿Seguro?' : 'Borrar'}</button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}
