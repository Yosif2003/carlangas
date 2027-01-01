import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { attachRelay } from './server/relay.js'

// Los móviles que hacen de mando también funcionan al desarrollar.
const phoneRelay = {
  name: 'carlangas-moviles',
  configureServer: ({ httpServer }) => { attachRelay(httpServer) },
  configurePreviewServer: ({ httpServer }) => { attachRelay(httpServer) },
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), phoneRelay],
})
