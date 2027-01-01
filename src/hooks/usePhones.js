import { useSyncExternalStore } from 'react'
import { getPhones, subscribePhones } from '../services/phones'

/** Estado de la sala de móviles: { status, code, addresses, connected }. */
export const usePhones = () => useSyncExternalStore(subscribePhones, getPhones)
