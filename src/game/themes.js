// Colores de cada paisaje. Además, un tema puede cambiar la luz ([color, fuerza]), la de relleno
// ([cielo, suelo, fuerza]), la niebla ([desde, hasta]), las nubes ([color, brillo propio]), lo
// que hay debajo de ellas (floor), los montes y el halo del sol;
// y poner estrellas, una rejilla de luz en el suelo (grid), un astro en el cielo (disc), otra
// planta en lugar de los pinos (plants.js) y el decorado del campo del jefe (arenas.js).
export const THEMES = {
  meadow: {
    sky: 0xbfe0ee, zenith: 0x3f8fc9, stone: 0xb3a493, ground: 0x8cc456, groundTexture: 'grass', edge: 0xf3e6c8,
    tuft: 0x86bd4c, leaves: [0x3c8a5a, 0x4c9c64], tufts: 2.6, flowers: 0.14, snowLine: 0.62,
  },
  snow: {
    sky: 0xc8dbeb, zenith: 0x5d8fc4, stone: 0x8396aa, ground: 0xdbe8f2, groundTexture: 'snow', edge: 0xffc233,
    tuft: 0xb5c0a0, leaves: [0x3f7f78, 0xeaf3f8], tufts: 0.5, flowers: 0, snowLine: 0.35,
  },
  autumn: {
    sky: 0xf1e3cb, zenith: 0x6d9fc4, stone: 0x9a9088, ground: 0xb9a352, groundTexture: 'grass', edge: 0xf3e6c8,
    tuft: 0xc29a48, leaves: [0xc96a2c, 0xe3a738], tufts: 2, flowers: 0.1, snowLine: 0.72, mountains: 0x8d8f96,
    light: [0xffe6bd, 3.1], fill: [0xf6e9d2, 0x8a7350, 1.6],
  },
  desert: {
    sky: 0xf4e2c0, zenith: 0x5c9fc9, stone: 0xd8bd92, ground: 0xe6cd9d, groundTexture: 'snow', edge: 0x8f6d4b,
    tuft: 0x93a05a, leaves: [0x6f8f4a, 0x86a356], tufts: 0.3, flowers: 0.05, snowLine: 9, mountains: 0xc7a274,
    light: [0xfff0cf, 3.5], fill: [0xfbeccd, 0xb08a5c, 1.6], clouds: [0xf6e6c6, 0xa08a62], floor: 0xefdcb4, plant: 'cactus',
  },
  volcano: {
    sky: 0x94422c, zenith: 0x1d1620, stone: 0x6a6468, ground: 0x8a8486, groundTexture: 'rock', edge: 0xffb13d,
    tuft: 0x8d6a4c, leaves: [0x4b3f3a, 0x5d4a3f], tufts: 0.25, flowers: 0, snowLine: 9, mountains: 0x54464c, glow: 0xffa35c,
    light: [0xffdcb8, 3.2], fill: [0xc0a6a4, 0xc2501c, 1.7], clouds: [0x4a3634, 0x2b1310], floor: 0xff6a1f, fog: [60, 400], arena: 'disco',
  },
  night: {
    sky: 0x2f5876, zenith: 0x0b1434, stone: 0x77859c, ground: 0xb9cde4, groundTexture: 'snow', edge: 0xffc233,
    tuft: 0x7f93a0, leaves: [0x2c5f63, 0xc9dcec], tufts: 0.4, flowers: 0, snowLine: 0.3, mountains: 0x4d6484, glow: 0xcfe2ff,
    light: [0xc7dcff, 2.3], fill: [0xa9c4ec, 0x3a4668, 1.5], clouds: [0x8fa6c6, 0x1d2c48], floor: 0x2b4464, stars: true, aurora: true, arena: 'drums',
  },
  stadium: {
    sky: 0xbfe0ee, zenith: 0x2f7fc0, stone: 0xa9a29a, ground: 0x74c04e, groundTexture: 'grass', edge: 0xf3e6c8,
    tuft: 0x6fb548, leaves: [0x3c8a5a, 0x4c9c64], tufts: 0.5, flowers: 0, snowLine: 0.55, arena: 'stadium',
  },
  dawn: {
    sky: 0xffc9b0, zenith: 0x6f7fc8, stone: 0xb59aa4, ground: 0x9fc866, groundTexture: 'grass', edge: 0xfff1d0,
    tuft: 0x9ac25c, leaves: [0x4f8f6a, 0xe79aa0], tufts: 1.2, flowers: 0.2, snowLine: 0.55, mountains: 0x9a84a8, glow: 0xfff0b8,
    light: [0xffd9b8, 3.2], fill: [0xffdfe0, 0x8d8a78, 1.6], clouds: [0xffdccf, 0xb98a92], floor: 0xffd9c4, arena: 'stadium',
  },
  ranch: {
    sky: 0xffd79a, zenith: 0x4f9ad0, stone: 0xc58e62, ground: 0xc9a65a, groundTexture: 'grass', edge: 0xf3e6c8,
    tuft: 0xb9a24a, leaves: [0xffffff, 0xd9efe0], tufts: 1.3, flowers: 0.16, snowLine: 9, mountains: 0x9c7a86, glow: 0xffe0a0,
    light: [0xffe2b0, 3.4], fill: [0xffe9c8, 0xa87c4c, 1.6], clouds: [0xffe6c2, 0xa8825c], floor: 0xf6d6a0, plant: 'agave', arena: 'ranch',
  },
  sakura: {
    sky: 0xf7dfe8, zenith: 0x7fb2dc, stone: 0xa39aa2, ground: 0x94c070, groundTexture: 'grass', edge: 0xc8372d,
    tuft: 0x8dbb60, leaves: [0xffffff, 0xffe3ec], tufts: 2, flowers: 0.2, snowLine: 0.58, mountains: 0x8794b4,
    light: [0xfff0e6, 3.1], fill: [0xffeaf0, 0x8a946a, 1.7], clouds: [0xffeaf0, 0xb79aa8], floor: 0xf9e3ea, plant: 'blossom', arena: 'torii',
  },
  jungle: {
    sky: 0x1f4a46, zenith: 0x07141f, stone: 0x5d6b62, ground: 0x4f8a4c, groundTexture: 'grass', edge: 0xffc46a,
    tuft: 0x4f9a4a, leaves: [0x1f5a3a, 0x2c7248], tufts: 2.2, flowers: 0.06, snowLine: 9, mountains: 0x23443f, glow: 0xd8ffcf,
    light: [0xd8f0dc, 2.9], fill: [0xa4dcc0, 0x4a5a3c, 2.1], clouds: [0x5f8a84, 0x12302e], floor: 0x1d3f3d, stars: true, fog: [55, 380], arena: 'lanterns',
  },
  reef: {
    sky: 0xb8f0ea, zenith: 0x1f8fc6, stone: 0xd9b48c, ground: 0xf0dca6, groundTexture: 'snow', edge: 0xff8f6b,
    tuft: 0x6fbf8a, leaves: [0xffffff, 0xeaffea], tufts: 0.4, flowers: 0.12, snowLine: 9, mountains: 0x4fa6a0,
    light: [0xfff6de, 3.4], fill: [0xd8fff8, 0xc9a878, 1.7], clouds: [0xf4fffd, 0x86c9c6], floor: 0x35c4c0, plant: 'palm', arena: 'beach',
  },
  neon: {
    sky: 0x7a2fb0, zenith: 0x0a0524, stone: 0x3c3560, ground: 0x5a4a92, groundTexture: 'paver', edge: 0xff3fd0,
    tuft: 0x6fe3ff, leaves: [0xff6ad8, 0x6fe3ff], tufts: 0.25, flowers: 0, snowLine: 9, mountains: 0x3a2070, glow: 0xff8ae0,
    light: [0xf0e0ff, 3], fill: [0xd0a8ff, 0x7a3fb0, 2.2], clouds: [0x5a3a9a, 0x2a1258], floor: 0x150a38, stars: true, grid: 0xff3fd0, disc: 'retro', plant: 'crystal', arena: 'stage',
  },
  moon: {
    sky: 0x54699c, zenith: 0x0a1030, stone: 0x8a93ac, ground: 0x93a7c4, groundTexture: 'grass', edge: 0xffd98a,
    tuft: 0x8fa6cc, leaves: [0x34507c, 0x4d6c9a], tufts: 1.8, flowers: 0.08, snowLine: 0.5, mountains: 0x485a86, glow: 0xe6ecff,
    light: [0xd6e0ff, 2.6], fill: [0xb4c6f2, 0x434f78, 1.5], clouds: [0x9fb2dc, 0x25335c], floor: 0x33456f, stars: true, disc: 'moon', arena: 'wolves',
  },
  heaven: {
    sky: 0xfff0cc, zenith: 0x7fb6ec, stone: 0xf1e4c8, ground: 0xa9d47c, groundTexture: 'grass', edge: 0xe7b43a,
    tuft: 0xa6d070, leaves: [0xffffff, 0xfff6e0], tufts: 1.2, flowers: 0.25, snowLine: 0.2, mountains: 0xc9bfae, glow: 0xffffff,
    light: [0xfff4d6, 3.3], fill: [0xfffaf0, 0xc9b98a, 1.8], clouds: [0xffffff, 0xc2b494], floor: 0xfff3d8, plant: 'pillar', arena: 'stadium',
  },
}
