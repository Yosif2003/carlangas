import { useSyncExternalStore } from 'react'
import { getLobby, subscribeLobby } from '../services/lobby'

/** Estado del multijugador en red (ver lobby.js). */
export const useLobby = () => useSyncExternalStore(subscribeLobby, getLobby)
