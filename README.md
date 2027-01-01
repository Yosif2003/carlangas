# Carlangas

Juego de plataformas y parkour en 3D y en primera persona, para el navegador. A solas contra el reloj o a pantalla partida entre dos, tres o cuatro, a ver quién llega antes a la bandera; y en red, hasta ocho, cada quien en su móvil. Por el camino hay enanos vikingos, monedas para comprar motos voladoras, tres armas que se abren al avanzar y, desde el nivel 5, un jefe distinto en cada uno.

Hecho con React, Vite y three.js. Las texturas, los sonidos y la música se generan por código: en el repositorio no hay archivos de imagen ni de audio.

## Empezar

Hace falta Node.js 22 o posterior.

```sh
npm install
npm run dev
```

El juego se abre en <http://localhost:5173>.

## Abrirlo en la red local

```sh
npm run lan
```

Compila el juego y lo sirve en el puerto 4173 (se cambia con la variable `PORT`). Al arrancar dice la dirección que tienen que abrir los móviles, conectados a la misma Wi-Fi: algo como `http://192.168.1.20:4173`.

Si Windows pregunta, permite a Node.js el acceso a redes privadas. Si el móvil no abre la página, comprueba que la Wi-Fi no aísla los dispositivos entre sí, como hacen muchas redes de invitados.

Las salas viven en el propio servidor y nada sale de la red local. Cualquiera que esté en ella puede abrir el juego, así que úsalo en una red de confianza.

## Multijugador: cada quien en su móvil

1. Cada persona abre el juego en su móvil (o en un ordenador) y entra en **Multijugador**.
2. Elige su personaje y su cara, con una foto si quiere.
3. En la sala aparece sola toda la gente de la misma red, hasta ocho. Cada quien toca **Estoy listo**.
4. Quien entró primero elige el nivel y pulsa **Empezar**.

Cada pantalla enseña lo que ve su jugador, y los enanos, el jefe y las monedas son los mismos para todos. Gana quien llegue antes a la bandera. Si alguien no aparece en la sala, puede escanear su QR o abrir la dirección que enseña.

- Con la pausa abierta la partida sigue para los demás. Si a alguien se le apaga la pantalla o pierde la Wi-Fi, al volver recupera su sitio.
- Todos llevan las armas de quien más niveles ha superado, para jugar en igualdad.
- La cara de cada quien se manda a los móviles de esa partida al empezar. El servidor solo la pasa: no la guarda.

## El móvil como mando

Para jugar de dos a cuatro en la pantalla de un ordenador, entra en **Mandos > Móvil** y escanea el QR de cada jugador. El móvil hace de mando: un dedo mueve, el otro mira y hay botones para lo demás.

## Jugar a solas en el móvil

Al abrir el juego en un teléfono y elegir **1 jugador** se juega allí mismo, con los controles en la pantalla. Va mejor en horizontal.

## Publicarlo en Render

Crea un **Web Service** (no un *Static Site*: los móviles necesitan el servidor) con el repositorio y estos datos:

| Campo | Valor |
| --- | --- |
| Root Directory | vacío |
| Build Command | `npm install --include=dev && npx vite build` |
| Start Command | `npm start` |

El puerto lo pone Render. Los QR llevan la dirección pública del servicio, así que los móviles no tienen que estar en la misma Wi-Fi. En **Multijugador** se juntan solos los que salen a Internet por la misma red; los demás entran con el QR de la sala. Las fotos de `src/caras/` no están en el repositorio y por eso tampoco aparecen ahí; cada quien puede añadir la suya desde el juego.

## Personajes

Antes de cada partida se elige entre catorce. Hombres: Bisonte, Coyote, Cuervo, Gallo (charro), Oso (vikingo), Tigre (luchador) y Puma (futbolista). Mujeres: Cobra, Lince, Jaguar, Pantera (ninja), Iguana (playa), Gata (gamer) y Quetzal (guerrera del sol). Con más de un jugador cada uno elige el suyo, y es el que ven los demás. El brazalete y los parches llevan el color del jugador: naranja el 1, azul el 2, verde el 3 y morado el 4.

Para añadir otro basta con una entrada más en `src/services/bodySkin.js`.

### Tu cara

Después de elegir personaje, el juego pregunta quién eres. Con **+ Tu foto** te tomas una con la cámara o eliges una imagen, tocas los ojos, la boca y la barbilla, y el personaje lleva tu cara. Se pueden ajustar los puntos, el peinado y los colores. La foto se guarda solo en ese navegador; en una partida en red, el recorte de la cara llega a los móviles de quienes juegan, y a nadie más. En un ordenador, la cámara solo funciona en `localhost` o con `https`; en un teléfono se abre su cámara de siempre.

También se pueden dejar caras fijas en `src/caras/`, junto a un `caras.json` que dice dónde están los rasgos de cada una; el formato está explicado en `src/services/faces.js`. Esa carpeta no se sube al repositorio.

Lo que compila `npm run lan` sí lleva las fotos dentro, así que no publiques la carpeta `dist/`.

## Niveles

| | Nivel | Paisaje | Jefe |
| --- | --- | --- | --- |
| 1 | Cumbres | Montañas verdes | |
| 2 | Glaciar | Nieve | |
| 3 | Bosque | Otoño | |
| 4 | Cañón | Desierto | |
| 5 | Volcán | Lava | El Abelito |
| 6 | Aurora | Noche polar | Tengue Tengue |
| 7 | Estadio | Campo de fútbol | El Bicho |
| 8 | Amanecer | Montañas al alba | Mbappé |
| 9 | Rancho | Agaves y cactus | Ángela Aguilar |
| 10 | Cerezos | Flor de cerezo | Cheems |
| 11 | Medianoche | Selva de noche | Tung Tung Tung |
| 12 | Arrecife | Islas y palmeras | Tralalero Tralalá |
| 13 | Neón | Ciudad de luces | Bad Bunny |
| 14 | Luna llena | Bajo la luna | Shakira |
| 15 | Olimpo | Sobre las nubes | Messi |

Se puede entrar en cualquiera desde el principio. Cada uno tiene su música.

## Combate

- Cada jugador tiene cinco corazones. Los corazones rojos del camino devuelven uno; sin ninguno, vuelve al último punto de control, donde se recuperan todos.
- Los enanos del hacha guardan su plataforma y persiguen a quien la pisa. Caen con dos cuchilladas, con un tiro de la Desert o si los tira al vacío.
- Los enanos del arco disparan de lejos y caen con una. Una roca por medio para las flechas.
- Cada jefe se presenta con una escena, que se salta con el botón de salto (en red, no), y tiene su arena, su música, su grito y sus ataques: persigue, dispara lo suyo (balones, discos, corazones…) y lanza ondas por el suelo que hay que saltar. Mientras posa es cuando mejor se le golpea. Con media vida menos se enfada, y la bandera no cuenta hasta que se rinde. Con más jugadores aguanta más.
- Las cuchilladas y los disparos también alcanzan a los demás jugadores.

## Armas

El cuchillo va siempre. Las demás se abren al superar niveles y se quedan en el inventario, que se ve abajo durante la partida:

| | Arma | Se abre al superar | Cargador | Para qué va bien |
| --- | --- | --- | --- | --- |
| 1 | Cuchillo | | | Golpear de cerca y los trucos |
| 2 | Desert | 1, Cumbres | 7 | De lejos y de un tiro |
| 3 | SPAS-12 | 4, Cañón | 8 cartuchos | De cerca: nueve perdigones por disparo |
| 4 | AK-47 | 7, Estadio | 30 | Ráfagas |

Pasado cada punto de control hay una caja de munición, que vuelve a aparecer al rato. Con el cargador vacío se recarga sola. Trepando o en la moto no se dispara. En **Armas**, en el menú, se ven de cerca y se oyen.

Sus números están en `src/game/weapons.js`.

## Monedas y motos

En todos los niveles hay monedas. Cada enano vencido da 2 y cada jefe, 60. Se guardan al llegar a la bandera, y con varios jugadores son de todos.

En **Garaje** se compran las motos: Avispa (60), Halcón (160) y Trueno (320). Cada una es más rápida y tiene más depósito que la anterior. Dentro de un nivel, cada jugador sube y baja de la suya cuando quiere. Manteniendo el salto, sube; avanza hacia donde se mira. El depósito se gasta en el aire y se llena en el suelo.

Las mejores marcas son solo para quien llega a pie.

## Controles

| | 1 jugador | Jugador 1 | Jugador 2 | DualSense |
| --- | --- | --- | --- | --- |
| Correr | W A S D | W A S D | ↑ ↓ | Stick izquierdo |
| Mirar | Ratón o flechas | Ratón | ← → y O L | Stick derecho |
| Saltar y trepar | Espacio | Espacio | Enter | ✕ |
| Atacar o disparar | Clic o E | Clic o E | I | □ o R2 |
| Cambiar de arma | 1 a 4, rueda o C | 1 a 4, rueda o C | K | R1 |
| Truco de cuchillo | F | F | P | △ |
| Recargar | R | R | P | △ |
| Moto: subir o bajar | Q | Q | U | ○ o L2 |
| Pausa | Esc | Esc | Esc | Options |

En un teléfono, los botones salen en la pantalla y las armas se sacan tocándolas en el inventario.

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

## Los jefes

Son caricaturas amistosas hechas por código, sin fotos, escudos ni grabaciones de nadie: los gritos los dice la voz del navegador o un sintetizador. Este juego no tiene relación con las personas ni con las marcas que aparecen. Se cambian en `src/game/bosses.js` (nombre, grito y ataques) y `src/game/bossLooks.js` (aspecto).

## Carpetas

- `server/`: servidor de la red local, sala del multijugador (`lobby.js`) y salas que unen el juego con los móviles que hacen de mando (`relay.js`).
- `src/game/`: motor, física, niveles, paisaje, personajes, enanos, jefes, motos, combate, manos, cuchillo y armas. Lo que pasa en una partida en red está en `battle.js`, `netplay.js` y `ghost.js`.
- `src/phone/`: el mando que se abre en el móvil.
- `src/services/`: sonido, música, mandos, aspecto de los personajes y datos guardados, como las monedas.
- `src/screens/` y `src/components/`: menús y pantallas.
