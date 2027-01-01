import { SLOTS } from '../game/weapons'
import { TOUCH } from '../services/touch'

// Las armas que se acaban de abrir, al terminar un nivel.
export default function Unlocked({ weapons }) {
  return weapons.map(({ id, label }) => (
    <span key={id} className="unlocked">
      ¡Nueva arma: {label}! {TOUCH ? 'La tienes en el inventario.' : <>Sácala con <kbd>{SLOTS.indexOf(id) + 1}</kbd>.</>}
    </span>
  ))
}
