import { useEscape } from '../hooks/useEscape'

// Marco común de las pantallas secundarias. Escape vuelve al menú.
export default function Panel({ title, wide, onBack, children }) {
  useEscape(onBack)

  return (
    <main className="screen">
      <h1 className="panel-title">{title}</h1>
      <div className={wide ? 'panel-body panel-wide' : 'panel-body'}>{children}</div>
      <button className="menu-item" onClick={onBack} autoFocus>Volver</button>
    </main>
  )
}
