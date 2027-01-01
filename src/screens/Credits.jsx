import Panel from '../components/Panel'

export default function Credits({ onBack }) {
  return (
    <Panel title="Créditos" onBack={onBack}>
      {/* Añade aquí a las personas que hacen el juego. */}
      <p>Carlangas está hecho con React, Vite y three.js.</p>
      <p>Tipografías: Bungee y Barlow Condensed.</p>
    </Panel>
  )
}
