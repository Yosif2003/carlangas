import { useSyncExternalStore } from 'react'
import { listPads, padName } from '../services/gamepad'

function subscribe(onChange) {
  window.addEventListener('gamepadconnected', onChange)
  window.addEventListener('gamepaddisconnected', onChange)
  return () => {
    window.removeEventListener('gamepadconnected', onChange)
    window.removeEventListener('gamepaddisconnected', onChange)
  }
}

const snapshot = () => listPads().map(padName).join('|')

/** Nombres de los mandos conectados, en orden. */
export function usePads() {
  const names = useSyncExternalStore(subscribe, snapshot)
  return names ? names.split('|') : []
}
