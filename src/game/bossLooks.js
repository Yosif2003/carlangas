// Aspecto de los jefes con forma de persona, en caricatura: cabezones, sonrientes y hechos
// con formas sencillas. Lo lee bossHuman.js. Los demás están en bossMemes.js.
//
// - kit: 'football', 'suit', 'shirt', 'jacket' o 'dress'.
// - hairStyle: 'quiff', 'buzz', 'swept', 'updo' o 'long'. mouth: 'grin', 'smirk' o 'sing'.
// - slim: hombros y cara más estrechos. jaw: ancho de la mandíbula.
// - glasses: 'star' o 'dark'; hat: 'pava'; hold: 'mic'.
export const HUMANS = {
  abelito: {
    kit: 'suit', skin: 0xc98d62, hair: 0x15100e, hairStyle: 'swept', mouth: 'grin', eyes: 0x3a2415, jaw: 0.94,
    top: 0xc9d3e6, sequins: true, trim: 0xff4fa0, bottom: 0x3b2f63, shoes: 0xe0202f, heel: 0.05, glasses: 'star', bow: true,
  },
  bicho: {
    kit: 'football', skin: 0xd09a6e, hair: 0x17120f, hairStyle: 'quiff', mouth: 'grin', eyes: 0x4b2c17, jaw: 1, cleft: true, earrings: 'stud',
    top: 0xc4202b, trim: 0x1f7a45, bottom: 0xf1ede3, sock: 0xc4202b, shoes: 0xe0a92c, metal: true, captain: true, label: 'BICHO', number: '7',
  },
  mbappe: {
    kit: 'football', skin: 0x7c4f33, hair: 0x100c0b, hairStyle: 'buzz', mouth: 'grin', eyes: 0x2a1710, jaw: 0.9,
    top: 0x1d2f6f, trim: 0xe8e2d4, bottom: 0xf1ede3, sock: 0xc32d36, shoes: 0xff6a3d, captain: true, label: 'MBAPPÉ', number: '10',
  },
  messi: {
    kit: 'football', skin: 0xdba98a, hair: 0x5b3620, hairStyle: 'swept', mouth: 'smirk', eyes: 0x4a2c18, jaw: 0.96, beard: 0x7a4524,
    top: 0xffffff, stripes: ['#f6f4ee', '#7fc0ea'], trim: 0x22272e, bottom: 0x1d2127, sock: 0xf3f1ea, shoes: 0xe7b43a, metal: true, captain: true,
    label: 'MESSI', number: '10', ink: '#1b2230',
  },
  angela: {
    kit: 'dress', slim: true, skin: 0xe0ac86, hair: 0x140d0c, hairStyle: 'updo', mouth: 'sing', eyes: 0x3a2214, jaw: 0.84, lips: 0xc22743, earrings: 'hoop',
    top: 0xd81f6b, trim: 0xffc233, bottom: 0xd81f6b, shoes: 0x6b1032, hold: 'mic',
  },
  shakira: {
    kit: 'jacket', slim: true, skin: 0xdba27a, hair: 0xd9a548, hairStyle: 'long', mouth: 'sing', eyes: 0x5a3d1f, jaw: 0.86, lips: 0xb8485a, earrings: 'hoop',
    top: 0xe2b548, sequins: true, trim: 0x17171b, bottom: 0x1b1b21, shoes: 0x121216, heel: 0.035, hold: 'mic',
  },
  bunny: {
    kit: 'shirt', skin: 0xc98f68, hair: 0x1a1210, hairStyle: 'buzz', mouth: 'smirk', eyes: 0x2c1a11, jaw: 0.98, beard: 0x1d1411,
    top: 0xf3e9d2, trim: 0xc9b58d, bottom: 0x7b5a3c, shoes: 0xf7f4ec, glasses: 'dark', hat: 'pava', chain: true,
  },
}
