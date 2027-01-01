# Carlangas

Juego de plataformas y parkour en 3D y en primera persona, para el navegador. A solas contra el reloj o a pantalla partida entre dos, tres o cuatro, a ver quién llega antes a la bandera. Por el camino hay enanos vikingos, monedas para comprar motos voladoras y, al final, un jefe.

Hecho con React, Vite y three.js. Las texturas, los sonidos y la música se generan por código: en el repositorio no hay archivos de imagen ni de audio.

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
2. Entra en **Mandos > Móvil**. Hay un QR para cada jugador, hasta cuatro.
3. Escanea cada QR con la cámara de un móvil conectado a la misma Wi-Fi.

Si Windows pregunta, permite a Node.js el acceso a redes privadas. Si el móvil no abre la página, comprueba que la Wi-Fi no aísla los dispositivos entre sí, como hacen muchas redes de invitados.

La sala de los móviles vive en el propio servidor y nada sale de la red local. Cualquiera que esté en ella puede abrir el juego, así que úsalo en una red de confianza.

## Personajes

Antes de cada partida se elige entre seis: Bisonte, Coyote y Cuervo (hombres) y Cobra, Lince y Jaguar (mujeres). Con más de un jugador cada uno elige el suyo, y es el que ven los demás. El brazalete y los parches llevan el color del jugador: naranja el 1, azul el 2, verde el 3 y morado el 4.

Para añadir otro basta con una entrada más en `src/services/bodySkin.js`.

### Vuestras caras

Después de elegir personaje, el juego puede preguntar quién eres y ponerle tu cara. Las fotos van en `src/caras/`, junto a un `caras.json` que dice dónde están los rasgos de cada una; el formato está explicado en `src/services/faces.js`. Esa carpeta no se sube al repositorio. Sin ella, el juego no pregunta nada.

Lo que compila `npm run lan` sí lleva las fotos dentro, así que no publiques la carpeta `dist/`.

## Niveles

| | Nivel | Dificultad | Paisaje |
| --- | --- | --- | --- |
| 1 | Cumbres | Para aprender | Montañas verdes |
| 2 | Glaciar | Difícil | Nieve |
| 3 | Bosque | Medio | Otoño |
| 4 | Cañón | Medio alto | Desierto |
| 5 | Volcán | Difícil | Lava |
| 6 | Aurora | Muy difícil | Noche polar |
| 7 | Estadio | Jefe final | Campo de fútbol |

Se puede entrar en cualquiera desde el principio. Cada uno tiene su música.

## Combate

- Cada jugador tiene cinco corazones. Los corazones rojos del camino devuelven uno; sin ninguno, vuelve al último punto de control, donde se recuperan todos.
- Los enanos del hacha guardan su plataforma y persiguen a quien la pisa. Caen con dos cuchilladas, o con una si los tira al vacío.
- Los enanos del arco disparan de lejos y caen con una. Una roca por medio para las flechas.
- En el Estadio espera el Bicho. Persigue, chuta balones y, al celebrar, lanza una onda por el suelo que hay que saltar. Mientras posa es cuando mejor se le golpea. Con media vida menos se enfada, y la bandera no cuenta hasta que se rinde. Con más jugadores aguanta más.
- Las cuchilladas también alcanzan a los demás jugadores.

## Monedas y motos

En todos los niveles hay monedas. Cada enano vencido da 2 y el Bicho, 60. Se guardan al llegar a la bandera, y con varios jugadores son de todos.

En **Garaje** se compran las motos: Avispa (60), Halcón (160) y Trueno (320). Cada una es más rápida y tiene más depósito que la anterior. Dentro de un nivel, cada jugador sube y baja de la suya cuando quiere. Manteniendo el salto, sube; avanza hacia donde se mira. El depósito se gasta en el aire y se llena en el suelo.

Las mejores marcas son solo para quien llega a pie.

## Controles

| | 1 jugador | Jugador 1 | Jugador 2 | DualSense |
| --- | --- | --- | --- | --- |
| Correr | W A S D | W A S D | ↑ ↓ | Stick izquierdo |
| Mirar | Ratón o flechas | Ratón | ← → y O L | Stick derecho |
| Saltar y trepar | Espacio | Espacio | Enter | ✕ |
| Atacar | Clic o E | Clic o E | I | □ o R2 |
| Truco de cuchillo | F | F | P | △ |
| Moto: subir o bajar | Q | Q | U | ○ o L2 |
| Pausa | Esc | Esc | Esc | Options |

Los jugadores 3 y 4 no tienen teclas: juegan con un móvil o con un DualSense. Los primeros mandos que se conectan son los suyos.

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
- `src/game/`: motor, física, niveles, paisaje, personajes, enanos, jefe, motos, combate, manos y cuchillo.
- `src/phone/`: el mando que se abre en el móvil.
- `src/services/`: sonido, música, mandos, aspecto de los personajes y datos guardados, como las monedas.
- `src/screens/` y `src/components/`: menús y pantallas.
