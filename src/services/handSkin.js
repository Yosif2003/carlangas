const KEY = 'carlangas:hands'
const SKIN = '#c98558'

// Para añadir una skin basta con otra línea. Colores de cada parte de la mano;
// strap es la tira sobre los nudillos (opcional) y texture, el material de cada parte:
// 'skin', 'leather', 'bandage' o 'cloth'.
export const HAND_SKINS = [
  {
    id: 'bare', label: 'Sin guantes', palm: SKIN, fingers: SKIN, tips: SKIN,
    texture: { palm: 'skin', fingers: 'skin', tips: 'skin' },
  },
  {
    id: 'gloves', label: 'Guantes', palm: '#1f3a44', fingers: '#1f3a44', tips: '#1f3a44', strap: '#ffc233',
    texture: { palm: 'leather', fingers: 'leather', tips: 'leather' },
  },
  {
    id: 'mitts', label: 'Mitones', palm: '#7a3b24', fingers: '#7a3b24', tips: SKIN, strap: '#f3e6c8',
    texture: { palm: 'leather', fingers: 'leather', tips: 'skin' },
  },
  {
    id: 'wraps', label: 'Vendas', palm: '#efe6d2', fingers: SKIN, tips: SKIN, strap: '#d3c4a4',
    texture: { palm: 'bandage', fingers: 'skin', tips: 'skin' },
  },
]

const find = (id) => HAND_SKINS.find((skin) => skin.id === id) ?? HAND_SKINS[0]

function read() {
  try {
    return find(localStorage.getItem(KEY))
  } catch {
    return HAND_SKINS[0]
  }
}

let current = read()

/** La del jugador 1 es la elegida; los demás llevan otras para distinguirse. */
export const getHandSkin = (player = 0) =>
  player === 0 ? current : find(['gloves', 'mitts', 'wraps'].filter((id) => id !== current.id)[player - 1])

export function setHandSkin(id) {
  current = find(id)
  try {
    localStorage.setItem(KEY, id)
  } catch {
    // Sin almacenamiento, la elección dura lo que dure la pestaña.
  }
}
