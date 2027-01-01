import { useEffect } from 'react'
import { usePhones } from '../hooks/usePhones'
import { connectPhones, phoneLink } from '../services/phones'
import { ONLINE } from '../services/relayUrl'
import QrCode from './QrCode'

// QR para que un jugador sin teclas empareje su móvil sin salir de la partida.
export default function QuickPairing({ player }) {
  const phones = usePhones()
  useEffect(connectPhones, [])

  const [address] = phones.addresses
  if (phones.status === 'unavailable' || (phones.status === 'ready' && !address)) {
    return <p>Para usar un móvil, arranca el juego con <kbd>npm run lan</kbd>.</p>
  }
  if (!phones.code) return <p role="status">Abriendo la sala…</p>
  return (
    <>
      <QrCode text={phoneLink(phones, address, player)} label={`QR para el móvil del jugador ${player + 1}`} />
      <p>{ONLINE ? 'Escanéalo con la cámara.' : 'Escanéalo desde la misma Wi‑Fi.'}</p>
    </>
  )
}
