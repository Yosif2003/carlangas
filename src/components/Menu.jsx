import { useEffect, useRef } from 'react'
import { playMove } from '../services/sound'

const GUARD_TIME = 600 // ms

// Lista de botones que se recorre con las flechas. items: [{ id, label, detail? }]
// Con `guarded` ignora las primeras pulsaciones: si aparece en plena carrera,
// quien esté saltando no elige nada sin querer. onHighlight avisa del que se señala.
export default function Menu({ items, label, initialItem, guarded, onSelect, onHighlight }) {
  const nav = useRef(null)
  const openedAt = useRef(0)

  useEffect(() => {
    const buttons = [...nav.current.children].filter((button) => !button.disabled)
    const first = nav.current.children[Number(nav.current.dataset.initial)]
    ;(first.disabled ? buttons[0] : first).focus()
    openedAt.current = performance.now()

    const onKeyDown = (event) => {
      // Una tecla que se mantiene pulsada no elige una y otra vez.
      if (event.repeat && (event.key === 'Enter' || event.key === ' ')) event.preventDefault()
      const step = { ArrowDown: 1, ArrowUp: -1 }[event.key]
      if (!step) return
      event.preventDefault()
      const current = buttons.indexOf(document.activeElement)
      const next = current < 0 ? 0 : (current + step + buttons.length) % buttons.length
      buttons[next].focus()
      playMove()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  const initial = Math.max(items.findIndex((item) => item.id === initialItem), 0)

  return (
    <nav className="menu" aria-label={label} ref={nav} data-initial={initial}>
      {items.map((item) => (
        <button
          key={item.id}
          className="menu-item"
          disabled={item.disabled}
          onFocus={() => onHighlight?.(item.id)}
          onClick={() => {
            if (guarded && performance.now() - openedAt.current < GUARD_TIME) return
            onSelect(item.id)
          }}
          onPointerEnter={(event) => {
            if (event.pointerType !== 'mouse' || document.activeElement === event.currentTarget) return
            event.currentTarget.focus()
            playMove()
          }}
        >
          {item.label}
          {item.detail && <small>{item.detail}</small>}
        </button>
      ))}
    </nav>
  )
}
