import { useState } from 'react'
import { getBodySkin, getFace } from '../services/bodySkin'

// El trozo cuadrado de la foto que ocupa la cara, con aire alrededor y sin salirse de ella.
function frameOf({ eyes: [left, right], hairline, chin }, { width, height }) {
  const tall = chin[1] - hairline[1]
  const side = Math.min(tall * 1.5, width, height)
  const inside = (start, room) => Math.min(Math.max(start, 0), room - side)
  const x = inside((left[0] + right[0]) / 2 - side / 2, width)
  const y = inside((hairline[1] + chin[1]) / 2 - side / 2, height)
  return [x, y, side, side].map(Math.round).join(' ')
}

/** La cara que ha elegido cada jugador. Sin foto, la inicial de su personaje. */
export default function PlayerFace({ player }) {
  const face = getFace(player)
  const [size, setSize] = useState(null)
  const name = face?.label ?? getBodySkin(player).label
  return (
    <figure className={`duelist player-${player + 1}`}>
      {face ? (
        <>
          <img src={face.photo} alt="" hidden onLoad={({ target }) => setSize({ width: target.naturalWidth, height: target.naturalHeight })} />
          <svg viewBox={size ? frameOf(face.points, size) : '0 0 1 1'} role="img" aria-label={name}>
            {size && <image href={face.photo} {...size} />}
          </svg>
        </>
      ) : <span className="duelist-initial" aria-hidden="true">{name[0]}</span>}
      <figcaption>{name}</figcaption>
    </figure>
  )
}
