// Cada capa mide 1600 y se dibuja dos veces para que el desplazamiento se
// repita sin saltos: empieza y termina a la misma altura.
const PEAKS = [[0, 90], [170, 235], [330, 120], [520, 290], [700, 130], [860, 210], [1010, 110], [1230, 270], [1430, 140], [1600, 90]]
const HILLS = [[0, 70], [260, 115], [560, 60], [880, 125], [1230, 65], [1600, 70]]
// Pinos: [x, altura de la base, tamaño]
const PINES = [
  [60, 76, 1], [130, 88, 0.7], [250, 108, 1.2], [330, 98, 0.8], [470, 72, 1], [640, 66, 0.9],
  [720, 86, 1.2], [860, 118, 1], [940, 110, 0.7], [1080, 84, 1.1], [1260, 60, 0.9], [1390, 62, 1.2], [1500, 64, 0.8],
]

const outline = (points) => `M0 300${points.map(([x, y]) => `L${x} ${300 - y}`).join('')}L1600 300Z`

function Layer({ className, children }) {
  return (
    <svg className={`layer ${className}`} viewBox="0 0 3200 300">
      {[0, 1600].map((offset) => <g key={offset} transform={`translate(${offset} 0)`}>{children}</g>)}
    </svg>
  )
}

export default function Scenery() {
  return (
    <div className="scenery" aria-hidden="true">
      <div className="sun" />
      <Layer className="layer-far">
        <path d={outline(PEAKS)} />
        {PEAKS.filter(([, y]) => y > 200).map(([x, y]) => (
          <path key={x} className="snow" d={`M${x} ${300 - y}l26 32-14-5-12 13-13-12-13 5Z`} />
        ))}
      </Layer>
      <Layer className="layer-near">
        <path d={outline(HILLS)} />
        {PINES.map(([x, y, size]) => (
          <path
            key={x}
            transform={`translate(${x} ${306 - y}) scale(${size})`}
            d="M-4 0V-12H-24L-9-34H-18L-5-54H-12L0-78 12-54H5L18-34H9L24-12H4V0Z"
          />
        ))}
      </Layer>
    </div>
  )
}
