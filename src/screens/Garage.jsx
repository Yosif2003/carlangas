import { useEffect, useRef, useState } from 'react'
import Menu from '../components/Menu'
import { createBikeShow } from '../game/bikeShow'
import { useEscape } from '../hooks/useEscape'
import { BIKES, buyBike, chooseBike, getBike, getCoins, getOwned } from '../services/garage'
import { playBack, playGameSound, playSelect } from '../services/sound'
import './Garage.css'

// Se compran motos con las monedas de los niveles y se elige con cuál jugar.
export default function Garage({ onBack }) {
  const container = useRef(null)
  const show = useRef(null)
  const [seen, setSeen] = useState(() => getBike() ?? BIKES[0])
  const [garage, setGarage] = useState(() => ({ coins: getCoins(), owned: getOwned(), current: getBike()?.id }))
  useEscape(onBack)

  useEffect(() => {
    try {
      show.current = createBikeShow(container.current)
    } catch (error) {
      // Sin 3D se puede comprar igual por el nombre.
      console.error(error)
    }
    return () => {
      show.current?.dispose()
      show.current = null
    }
  }, [])
  useEffect(() => show.current?.show(seen), [seen])

  const { coins, owned, current } = garage
  const statusOf = ({ id, price }) => {
    if (id === current) return 'En uso'
    if (owned.includes(id)) return 'Comprada: elegir'
    return coins >= price ? `Comprar por ${price}` : `${price} monedas: faltan ${price - coins}`
  }

  const select = (id) => {
    if (id === 'back') {
      onBack()
      return
    }
    if (owned.includes(id)) {
      chooseBike(id)
      playSelect()
    } else if (buyBike(id)) playGameSound('win')
    else playBack()
    setGarage({ coins: getCoins(), owned: getOwned(), current: getBike()?.id })
  }

  return (
    <main className="screen garage">
      <h1 className="panel-title">Garaje</h1>
      <div className="garage-room">
        <div className="garage-view" ref={container} />
        <div className="garage-card" role="status">
          <p className="garage-coins">{coins} {coins === 1 ? 'moneda' : 'monedas'}</p>
          <h2 className="player-name">{seen.label}</h2>
          <p>{seen.detail}</p>
          <label>Velocidad<meter min="8" max="20" value={seen.speed} /></label>
          <label>Depósito<meter min="0" max="13" value={seen.fuel} /></label>
          <p className="garage-tip">Dentro de un nivel, súbete con <kbd>Q</kbd> (J2, <kbd>U</kbd>), con ○ en el DualSense o con Moto en el móvil.</p>
        </div>
      </div>
      <Menu
        items={[...BIKES.map((bike) => ({ id: bike.id, label: bike.label, detail: statusOf(bike) })), { id: 'back', label: 'Volver' }]}
        label="Garaje"
        initialItem={seen.id}
        onHighlight={(id) => id !== 'back' && setSeen(BIKES.find((bike) => bike.id === id))}
        onSelect={select}
      />
    </main>
  )
}
