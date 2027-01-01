const SYMBOLS = {
  triangle: 'M0-5 5 4H-5Z',
  circle: 'M0-5A5 5 0 1 0 .01-5Z',
  cross: 'M-4-4 4 4M4-4-4 4',
  square: 'M-4-4H4V4H-4Z',
}
const FACE = { triangle: [228, 56], circle: [248, 76], cross: [228, 96], square: [208, 76] }
const CROSS = { up: [72, 62, 0], right: [86, 76, 90], down: [72, 90, 180], left: [58, 76, 270] }
const TOP = { l2: [50, 3, 48, 13], l1: [50, 20, 48, 9], r2: [202, 3, 48, 13], r1: [202, 20, 48, 9] }

// Dibujo de un DualSense que se ilumina con lo que se pulsa.
export default function PadView({ state: { buttons, left, right } }) {
  const lit = (name) => (buttons[name] ? 'pad-lit' : undefined)
  const sticks = [['l3', 112, 112, left], ['r3', 188, 112, right]]

  return (
    <svg className="pad" viewBox="0 0 300 200" aria-hidden="true">
      {Object.entries(TOP).map(([name, [x, y, width, height]]) => (
        <rect key={name} className={lit(name) ?? 'pad-part'} {...{ x, y, width, height }} rx="4" />
      ))}
      <path
        className="pad-body"
        d="M66 38Q84 31 106 33H194Q216 31 234 38 254 50 264 95 276 146 270 172 263 194 244 186 228 178 214 146 208 134 195 134H105Q92 134 86 146 72 178 56 186 37 194 30 172 24 146 36 95 46 50 66 38Z"
      />
      <rect className={lit('touchpad') ?? 'pad-part'} x="112" y="38" width="76" height="42" rx="6" />
      <rect className={lit('create') ?? 'pad-part'} x="98" y="42" width="6" height="14" rx="3" />
      <rect className={lit('options') ?? 'pad-part'} x="196" y="42" width="6" height="14" rx="3" />
      <circle className={lit('ps') ?? 'pad-part'} cx="150" cy="106" r="7" />
      {Object.entries(CROSS).map(([name, [x, y, turn]]) => (
        <path
          key={name} className={lit(name) ?? 'pad-part'}
          transform={`translate(${x} ${y}) rotate(${turn})`} d="M-6-9H6V3L0 9-6 3Z"
        />
      ))}
      {Object.entries(FACE).map(([name, [x, y]]) => (
        <g key={name} transform={`translate(${x} ${y})`}>
          <circle className={lit(name) ?? 'pad-part'} r="10" />
          <path className="pad-symbol" d={SYMBOLS[name]} />
        </g>
      ))}
      {sticks.map(([name, x, y, { x: dx, y: dy }]) => (
        <g key={name}>
          <circle className="pad-part" cx={x} cy={y} r="18" />
          <circle
            className={lit(name) ?? (dx || dy ? 'pad-lit' : 'pad-stick')}
            cx={x + dx * 7} cy={y + dy * 7} r="12"
          />
        </g>
      ))}
    </svg>
  )
}
