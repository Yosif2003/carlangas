// Sirve el juego compilado en la red local, con el multijugador y los móviles como mando.
import { existsSync } from 'node:fs'
import { createServer } from 'node:http'
import { fileURLToPath } from 'node:url'
import sirv from 'sirv'
import { attachLobby } from './lobby.js'
import { attachRelay, lanAddresses } from './relay.js'

const dist = fileURLToPath(new URL('../dist', import.meta.url))
const port = Number(process.env.PORT) || 4173

if (!existsSync(dist)) {
  console.error('Falta compilar el juego. Usa: npm run lan')
  process.exit(1)
}

const serve = sirv(dist, { single: true, etag: true })
const server = createServer((request, response) => serve(request, response))
attachRelay(server)
attachLobby(server)

server.on('error', (error) => {
  console.error(error.code === 'EADDRINUSE'
    ? `El puerto ${port} está ocupado. Cierra lo que lo use o elige otro con la variable PORT.`
    : error.message)
  process.exit(1)
})

server.listen(port, () => {
  console.log(`\n  Carlangas\n\n  En este equipo:  http://localhost:${port}`)
  for (const address of lanAddresses()) console.log(`  En la red local: http://${address}:${port}`)
  console.log('\n  Para jugar cada quien en su móvil: que todos abran la dirección de la red local y entren en Multijugador.')
  console.log('  Para usar un móvil como mando: Mandos > Móvil, y escanea el QR.\n')
})
