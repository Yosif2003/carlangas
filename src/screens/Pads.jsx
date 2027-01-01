import { useState } from 'react'
import DualSense from '../components/DualSense'
import Panel from '../components/Panel'
import PhonePairing from '../components/PhonePairing'
import { listPads } from '../services/gamepad'
import { playMove } from '../services/sound'

const TABS = [{ id: 'phone', label: 'Móvil' }, { id: 'pad', label: 'DualSense' }]

// Usar móviles o mandos en lugar del teclado.
export default function Pads({ onBack }) {
  const [tab, setTab] = useState(() => (listPads().length ? 'pad' : 'phone'))

  return (
    <Panel title="Mandos" wide onBack={onBack}>
      <div className="tabs">
        {TABS.map(({ id, label }) => (
          <button
            key={id} className="tab" aria-pressed={tab === id}
            onClick={() => {
              setTab(id)
              playMove()
            }}
          >
            {label}
          </button>
        ))}
      </div>
      {tab === 'phone' ? <PhonePairing /> : <DualSense onBack={onBack} />}
    </Panel>
  )
}
