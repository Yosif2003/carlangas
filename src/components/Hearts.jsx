import { HEARTS } from '../game/combat'

const HEART = 'M12 21 C3 14 1 9 3.5 5.5 C6 2 10.5 3 12 7 C13.5 3 18 2 20.5 5.5 C23 9 21 14 12 21 Z'

// Corazones de un jugador. Los que quedan se cambian en data-left, sin repintar React.
export default function Hearts() {
  return (
    <span className="hearts" data-left={HEARTS} role="img" aria-label="Corazones">
      {Array.from({ length: HEARTS }, (_, i) => (
        <svg key={i} viewBox="0 0 24 24" aria-hidden="true"><path d={HEART} /></svg>
      ))}
    </span>
  )
}
