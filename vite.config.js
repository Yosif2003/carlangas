import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { attachLobby } from './server/lobby.js'
import { attachRelay } from './server/relay.js'

// Los móviles que hacen de mando y el multijugador también funcionan al desarrollar.
const attach = ({ httpServer }) => {
  attachRelay(httpServer)
  attachLobby(httpServer)
}
const phones = { name: 'carlangas-moviles', configureServer: attach, configurePreviewServer: attach }

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), phones],
})
