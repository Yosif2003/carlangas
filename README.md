# Carlangas

Juego de plataformas y parkour en 3D y en primera persona, para el navegador. A solas contra el reloj o a pantalla partida, a ver quién llega antes a la bandera.

Hecho con React, Vite y three.js. Las texturas, los sonidos y la música se generan por código: no hay archivos de imagen ni de audio.

## Empezar

Hace falta Node.js 22 o posterior.

```sh
npm install
npm run dev
```

El juego se abre en <http://localhost:5173>.

## Jugar en la red local, con el móvil como mando

```sh
npm run lan
```

Compila el juego y lo sirve en el puerto 4173 (se cambia con la variable `PORT`). Después:

1. Abre <http://localhost:4173> en el ordenador.
2. Entra en **Mandos > Móvil**. Hay un QR para cada jugador.
3. Escanea cada QR con la cámara de un móvil conectado a la misma Wi-Fi.

Si Windows pregunta, permite a Node.js el acceso a redes privadas. Si el móvil no abre la página, comprueba que la Wi-Fi no aísla los dispositivos entre sí, como hacen muchas redes de invitados.

La sala de los móviles vive en el propio servidor y nada sale de la red local. Cualquiera que esté en ella puede abrir el juego, así que úsalo en una red de confianza.

## Personajes

Antes de cada partida se elige entre seis: Bisonte, Coyote y Cuervo (hombres) y Cobra, Lince y Jaguar (mujeres). A dos jugadores cada uno elige el suyo, y es el que ve el otro. El brazalete y los parches llevan el color del jugador: naranja el 1 y azul el 2.

Para añadir otro basta con una entrada más en `src/services/bodySkin.js`.

## Controles

| | 1 jugador | Jugador 1 | Jugador 2 | DualSense |
| --- | --- | --- | --- | --- |
| Correr | W A S D | W A S D | ↑ ↓ | Stick izquierdo |
| Mirar | Ratón o flechas | Ratón | ← → y O L | Stick derecho |
| Saltar y trepar | Espacio | Espacio | Enter | ✕ |
| Atacar | Clic o E | Clic o E | I | □ o R2 |
| Truco de cuchillo | F | F | P | △ |
| Pausa | Esc | Esc | Esc | Options |

El DualSense se empareja por Bluetooth desde el sistema operativo; los pasos están en **Mandos > DualSense**.

## Comandos

| Comando | Qué hace |
| --- | --- |
| `npm run dev` | Desarrollo, solo en este equipo |
| `npm run dev:lan` | Desarrollo, abierto a la red local |
| `npm run lan` | Compila y sirve el juego en la red local |
| `npm start` | Sirve lo último compilado |
| `npm test` | Pruebas |
| `npm run lint` | Revisión del código |

## Carpetas

- `server/`: servidor de la red local y salas que unen el juego con los móviles.
- `src/game/`: motor, física, niveles, paisaje, personajes, manos y cuchillo.
- `src/phone/`: el mando que se abre en el móvil.
- `src/services/`: sonido, música, mandos, aspecto de los personajes y datos guardados.
- `src/screens/` y `src/components/`: menús y pantallas.
