import { lazy, Suspense } from 'react'
import { PHONE_PATH } from './services/relayUrl'

// La misma web sirve el juego y el mando que se abre en el móvil.
const isPhone = window.location.pathname === PHONE_PATH
const Screen = lazy(() => (isPhone ? import('./phone/Phone') : import('./App')))

export default function Root() {
  return <Suspense><Screen /></Suspense>
}
