import { useEffect, useState } from 'react'
import Menu from '../components/Menu'
import { watchLobby } from '../services/lobby'
import { TOUCH } from '../services/touch'

// La pantalla partida es para un ordenador: en un móvil, cada quien juega en el suyo.
const SPLIT = [
  { id: 'duo', label: '2 jugadores' },
  { id: 'trio', label: '3 jugadores' },
  { id: 'quad', label: '4 jugadores' },
]
const ITEMS = [
  { id: 'solo', label: '1 jugador' },
  { id: 'lan', label: 'Multijugador' },
  ...(TOUCH ? [] : SPLIT),
  { id: 'armory', label: 'Armas' },
  { id: 'garage', label: 'Garaje' },
  { id: 'pads', label: 'Mandos' },
  { id: 'options', label: 'Opciones' },
  { id: 'credits', label: 'Créditos' },
]

const list = (names) => (names.length > 2 ? `${names.slice(0, 2).join(', ')} y ${names.length - 2} más` : names.join(' y '))

export default function MainMenu({ initialItem, onSelect }) {
  const [waiting, setWaiting] = useState([]) // quién hay ya en el multijugador de esta red
  useEffect(() => watchLobby((members) => setWaiting(members.map(({ name }) => name))), [])

  const items = ITEMS.map((item) => (item.id === 'lan'
    ? { ...item, detail: waiting.length ? `En tu red: ${list(waiting)}` : 'Cada quien en su pantalla' }
    : item))
  return (
    <main className="screen home">
      <h1 className="logo" aria-label="Carlangas">
        {[...'Carlangas'].map((letter, i) => (
          <span key={i} aria-hidden="true">{letter}</span>
        ))}
      </h1>
      <Menu items={items} label="Menú de inicio" initialItem={initialItem} onSelect={onSelect} />
      <p className="hint"><kbd>↑</kbd> <kbd>↓</kbd> para moverte, <kbd>Enter</kbd> para elegir</p>
    </main>
  )
}
