import { formatTime } from '../services/bestTime'

// Un destello rojo en la vista de quien pierde un corazón.
const flash = (view) => view.animate(
  [{ boxShadow: 'inset 0 0 6rem 1rem rgb(214 40 40 / 70%)' }, { boxShadow: 'inset 0 0 6rem 1rem rgb(214 40 40 / 0%)' }],
  { duration: 450, easing: 'ease-out' },
)
const pop = (mark) => mark.animate(
  [{ opacity: 1, transform: 'scale(1.5)' }, { opacity: 1, transform: 'scale(1)', offset: 0.35 }, { opacity: 0, transform: 'scale(1)' }],
  { duration: 280, easing: 'ease-out' },
)

/** Escribe un texto solo si cambia: tocar la página en cada fotograma la frena. Devuelve si ha cambiado. */
const write = (element, text) => {
  if (element.textContent === text) return false
  element.textContent = text
  return true
}
// En el móvil y con tres o cuatro vistas, los avisos tapan demasiado: se van al rato.
const fade = (hint) => hint.animate([{ opacity: 1 }, { opacity: 1, offset: 0.9 }, { opacity: 0 }], { duration: 7000, fill: 'forwards' })

// La parte del marcador de un jugador.
function createPlayerWriter(view) {
  const find = (name) => view.querySelector(name)
  const [hint, tank, foe, lives, ammo, crosshair, mark] = ['.game-hint', '.tank', '.foe', '.hearts', '.ammo', '.crosshair', '.hit-mark'].map(find)
  const slots = [...view.querySelectorAll('.slot')]
  const game = view.closest('.game-touch')
  const small = view.closest('.game-touch, .hud-trio')
  let fading = null
  let hearts = null
  let weapon = null
  let marks = 0

  return ({ hint: text, hearts: left, fuel, arms }, health, seconds) => {
    // La cuenta empieza al jugar, no mientras se leen los controles.
    if (write(hint, text) || seconds === 0) {
      fading?.cancel()
      fading = null
    }
    if (small && seconds > 0) fading ??= fade(hint)
    foe.hidden = health === null
    foe.lastChild.value = health ?? 0
    tank.hidden = fuel === null
    tank.lastChild.value = fuel ?? 0
    if (left !== hearts) {
      if (hearts !== null && left < hearts) flash(view)
      hearts = left
      ;[...lives.children].forEach((heart, n) => heart.toggleAttribute('data-lost', n >= left))
      lives.setAttribute('aria-label', `Corazones: ${left}`)
    }
    if (arms.weapon !== weapon) {
      weapon = arms.weapon
      for (const slot of slots) slot.toggleAttribute('data-held', slot.dataset.slot === weapon)
      ammo.hidden = arms.loaded === null
    }
    if (arms.loaded !== null) {
      write(ammo.firstChild, arms.reloading ? '···' : String(arms.loaded))
      write(ammo.lastChild, ` / ${arms.spare}`)
      ammo.toggleAttribute('data-low', arms.loaded + arms.spare === 0)
    }
    crosshair.hidden = !arms.ready
    // Los botones táctiles cambian de nombre con un arma en la mano (ver Hud.css).
    game?.toggleAttribute('data-armed', arms.ready)
    if (arms.marked.count === marks) return
    marks = arms.marked.count
    mark.dataset.kind = arms.marked.name
    if (arms.ready) pop(mark)
  }
}

/** Prepara el marcador que hay en `root` (ver Hud.jsx). Devuelve con qué escribirlo: el onFrame del motor. */
export function createHudWriter(root) {
  const time = root.querySelector('.time')
  const coins = root.querySelector('.coins')
  const views = [...root.querySelectorAll('.hud-player')].map(createPlayerWriter)
  const ranking = [...root.querySelectorAll('.ranking li')]
  const routes = ranking.length ? ranking.map((row) => row.lastChild) : [...root.querySelectorAll('.route')]
  return (seconds, runners, { coins: pot, boss, everyone }) => {
    write(time, formatTime(seconds))
    write(coins, String(pot))
    runners.forEach((runner, i) => views[i](runner, boss, seconds))
    routes.forEach((bar, i) => { bar.value = everyone[i].progress })
    ranking.forEach((row, i) => row.toggleAttribute('data-gone', !everyone[i].here))
  }
}
