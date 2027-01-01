import Menu from '../components/Menu'

const ITEMS = [
  { id: 'solo', label: '1 jugador' },
  { id: 'duo', label: '2 jugadores' },
  { id: 'trio', label: '3 jugadores' },
  { id: 'quad', label: '4 jugadores' },
  { id: 'garage', label: 'Garaje' },
  { id: 'pads', label: 'Mandos' },
  { id: 'options', label: 'Opciones' },
  { id: 'credits', label: 'Créditos' },
]

export default function MainMenu({ initialItem, onSelect }) {
  return (
    <main className="screen home">
      <h1 className="logo" aria-label="Carlangas">
        {[...'Carlangas'].map((letter, i) => (
          <span key={i} aria-hidden="true">{letter}</span>
        ))}
      </h1>
      <Menu items={ITEMS} label="Menú de inicio" initialItem={initialItem} onSelect={onSelect} />
      <p className="hint"><kbd>↑</kbd> <kbd>↓</kbd> para moverte, <kbd>Enter</kbd> para elegir</p>
    </main>
  )
}
