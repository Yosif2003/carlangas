// Silueta de cada arma, mirando a la derecha.
const SHAPES = {
  knife: 'M3 19h20v-3h3v3h22c6 0 10-2 13-6H26v-1h-3v1H3c-2 2-2 4 0 6z',
  desert: 'M10 5h44v10H42v3H31c0 4-2 6-7 6h-3l-2 8H7l3-14c-3-1-4-3-4-5zM24 18l-1 3c3 0 5-1 5-3z',
  spas: 'M1 9h14l3-2h17l1 1h26v3H36v2h20v3H52v1H40v-1h-4l-2 2h-8l-2 8h-5l2-8-4-2-1-4H4v6H1z',
  ak47: 'M2 12l15-2 2-2h16l2-2h8l1-3h3l1 4h12v3H50l-1 2H37c0 6 2 10 5 13l-6 3c-4-4-5-10-5-16h-3l-3 8h-5l2-8h-5L3 19z',
}

export default function WeaponIcon({ id }) {
  return <svg className="weapon-icon" viewBox="0 0 64 32" aria-hidden="true"><path fillRule="evenodd" d={SHAPES[id]} /></svg>
}
