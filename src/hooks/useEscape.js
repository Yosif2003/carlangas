import { useEffect } from 'react'

export function useEscape(onEscape) {
  useEffect(() => {
    const onKeyDown = (event) => {
      // En pantalla completa, Escape solo sale de ella. El ○ del mando sí vuelve.
      if (event.key === 'Escape' && (!event.isTrusted || !document.fullscreenElement)) onEscape()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [onEscape])
}
