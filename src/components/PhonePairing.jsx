import { useEffect, useState } from 'react'
import { usePhones } from '../hooks/usePhones'
import { connectPhones, phoneLink } from '../services/phones'
import { ONLINE } from '../services/relayUrl'
import QrCode from './QrCode'

const COMMAND = 'npm run lan'

// Un QR por jugador para usar su móvil como mando.
export default function PhonePairing() {
  const phones = usePhones()
  const [chosen, setChosen] = useState(null)
  const { status, addresses, connected } = phones

  useEffect(connectPhones, [])

  if (status === 'unavailable' || (status === 'ready' && addresses.length === 0)) {
    return (
      <>
        <p>Los móviles no pueden entrar: el juego solo está abierto en este equipo.</p>
        <p>Ciérralo, arráncalo en tu red con <kbd>{COMMAND}</kbd> y vuelve a esta pantalla.</p>
      </>
    )
  }
  if (!phones.code) return <p role="status">Abriendo la sala…</p>

  const address = addresses.includes(chosen) ? chosen : addresses[0]
  return (
    <>
      <p>
        {ONLINE
          ? 'Escanea el QR de cada jugador con la cámara de su móvil. Con una conexión lenta, los botones pueden responder algo más tarde.'
          : 'Conecta los móviles a la misma Wi-Fi que este equipo y escanea el QR de cada jugador con la cámara.'}
      </p>
      <div className="phones">
        {connected.map((online, player) => {
          const link = phoneLink(phones, address, player)
          return (
            <section key={player} className={`phone-card player-${player + 1}`}>
              <h2 className="player-name">Jugador {player + 1}</h2>
              <QrCode text={link} label={`QR para el móvil del jugador ${player + 1}`} />
              <p role="status" className={online ? 'phone-online' : undefined}>
                {online ? 'Móvil conectado' : 'Esperando un móvil'}
              </p>
              <small>{link}</small>
            </section>
          )
        })}
      </div>
      {status === 'connecting' && <p role="status">Se ha perdido la conexión con el servidor. Reintentando…</p>}
      {addresses.length > 1 && (
        <label className="option">
          <span>Si el QR no abre, prueba otra dirección de este equipo</span>
          <select value={address} onChange={(event) => setChosen(event.target.value)}>
            {addresses.map((item) => <option key={item}>{item}</option>)}
          </select>
        </label>
      )}
      {!ONLINE && <p>Si Windows pregunta, permite a Node.js el acceso a redes privadas.</p>}
    </>
  )
}
