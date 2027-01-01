import { useEffect, useRef, useState } from 'react'

const WANTED = { audio: false, video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 960 } } }
const PROBLEMS = {
  NotAllowedError: 'El navegador no tiene permiso para usar la cámara. Dáselo en el icono junto a la dirección y vuelve a intentarlo.',
  NotFoundError: 'No hay ninguna cámara conectada. Puedes elegir una foto que ya tengas.',
  NotReadableError: 'Otro programa está usando la cámara. Ciérralo y vuelve a intentarlo.',
}
const OTHER = 'No se puede abrir la cámara. Puedes elegir una foto que ya tengas.'
// Fuera de este equipo, los navegadores solo prestan la cámara a las páginas con https.
const INSECURE = 'El navegador solo presta la cámara en localhost o con https. Puedes elegir una foto que ya tengas.'

/**
 * La cámara en directo, para hacerse la foto sin salir del juego. onShot(lienzo) la entrega;
 * onFail(mensaje) dice por qué no se puede. Al quitarla de la pantalla, la cámara se apaga.
 */
export default function Camera({ onShot, onFail, onCancel }) {
  const video = useRef(null)
  const shoot = useRef(null)
  const fail = useRef(onFail)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    let stream = null
    let gone = false
    const stop = () => stream?.getTracks().forEach((track) => track.stop())
    const open = async () => {
      if (!navigator.mediaDevices?.getUserMedia) {
        fail.current(INSECURE)
        return
      }
      try {
        stream = await navigator.mediaDevices.getUserMedia(WANTED)
        // El permiso puede llegar cuando ya se ha salido de aquí.
        if (gone) stop()
        else video.current.srcObject = stream
      } catch (error) {
        if (!gone) fail.current(PROBLEMS[error.name] ?? OTHER)
      }
    }
    open()
    return () => {
      gone = true
      stop()
    }
  }, [])

  useEffect(() => {
    if (ready) shoot.current.focus()
  }, [ready])

  const take = () => {
    const { videoWidth: width, videoHeight: height } = video.current
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    canvas.getContext('2d').drawImage(video.current, 0, 0)
    onShot(canvas)
  }

  return (
    <div className="face-editor">
      <div className="face-camera">
        <video ref={video} autoPlay playsInline muted aria-label="Lo que ve la cámara" onLoadedData={() => setReady(true)} />
        <span className="face-oval" aria-hidden="true" />
      </div>
      <div className="face-side">
        <p role="status">{ready ? 'Pon la cara dentro del óvalo, de frente y con luz.' : 'Abriendo la cámara. Si el navegador pide permiso, acéptalo.'}</p>
        <div className="face-buttons">
          <button ref={shoot} className="menu-item" disabled={!ready} onClick={take}>Disparar</button>
          <button className="menu-item" onClick={onCancel}>Atrás</button>
        </div>
      </div>
    </div>
  )
}
