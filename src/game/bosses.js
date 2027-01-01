// Los jefes: cómo se llaman, qué gritan y cómo pelean. Son caricaturas hechas por código.
// No depende de three.js. Su aspecto está en bossLooks.js y sus movimientos, en boss.js.
//
// - moves: lo que va haciendo, en orden; calm al principio y angry con media vida menos.
//   chase persigue, windup lanza algo, crouch salta (o canta, con leaps: false) y suelta
//   ondas, ready embiste, spin baila girando y dive se hunde en el suelo.
// - shot: qué lanza (ver shots.js). fan: cuántos a la vez; desde seis, en todas direcciones.
// - waves: ondas por grito. speed y rush: metros por segundo. high: desde qué altura lanza.
// - half: salta dando media vuelta y cae de espaldas. music: el tema de su pelea (tracks.js).
// - say es lo que dice una voz en español; sin él, o sin voces, se canta con las vocales de
//   says (ver sound.js). pitch y rate: tono y velocidad de esa voz;
//   female: si conviene que sea de mujer.
export const BOSSES = {
  abelito: {
    name: 'El Abelito', title: 'El rey de la pista', shout: '¡Épale!', say: '¡Épale!', says: 'eae', pitch: 1.25, rate: 1.15,
    tip: 'Gira bailando por la pista: apártate y golpéalo cuando se canse.',
    music: 'fiesta', health: 16, more: 6, speed: { calm: 3.1, angry: 4.1 }, rush: 10.5, shot: 'disc', high: 1.1,
    fan: { calm: 1, angry: 3 }, waves: { calm: 1, angry: 1 },
    moves: { calm: ['chase', 'spin', 'windup', 'crouch'], angry: ['spin', 'windup', 'crouch', 'spin', 'chase'] },
  },
  tengue: {
    name: 'Tengue Tengue', title: 'El tambor que nunca para', shout: '¡Tengue tengue!', say: '¡Tengue, tengue, tengue!', says: 'eeee', pitch: 1.1, rate: 1.5,
    tip: 'Cada tamborazo suelta dos ondas seguidas: salta dos veces.',
    music: 'fiesta', health: 17, more: 6, speed: { calm: 3, angry: 4.2 }, rush: 10.5, shot: 'note', high: 1.1,
    fan: { calm: 1, angry: 6 }, waves: { calm: 2, angry: 2 },
    moves: { calm: ['spin', 'crouch', 'chase', 'windup'], angry: ['spin', 'crouch', 'windup', 'spin', 'crouch', 'chase'] },
  },
  bicho: {
    name: 'El Bicho', title: 'El dueño del siete', shout: '¡Siuuu!', says: 'iu', pitch: 1,
    tip: 'Salta la onda de su «¡Siuuu!» y golpéalo mientras posa.',
    music: 'bicho', health: 20, more: 7, speed: { calm: 3.3, angry: 4.5 }, rush: 11.5, shot: 'ball', half: true,
    fan: { calm: 1, angry: 3 }, waves: { calm: 1, angry: 1 },
    moves: { calm: ['chase', 'windup', 'chase', 'crouch'], angry: ['ready', 'windup', 'crouch', 'chase', 'windup', 'crouch'] },
  },
  mbappe: {
    name: 'Mbappé', title: 'Más rápido que tu Wi-Fi', shout: '¡Zuuum!', say: '¡Zuuum!', says: 'u', pitch: 0.95, rate: 0.9,
    tip: 'Embiste a toda velocidad en línea recta: hazte a un lado en el último momento.',
    music: 'bicho', health: 18, more: 7, speed: { calm: 4.1, angry: 5 }, rush: 15, shot: 'ball',
    fan: { calm: 1, angry: 3 }, waves: { calm: 1, angry: 1 },
    moves: { calm: ['ready', 'windup', 'chase', 'ready', 'crouch'], angry: ['ready', 'ready', 'windup', 'crouch', 'ready', 'windup'] },
  },
  angela: {
    name: 'Ángela Aguilar', title: 'La voz que mueve montañas', shout: '¡Amooor!', say: '¡Amooooor!', says: 'amo', female: true, pitch: 1.45, rate: 0.7,
    tip: 'Su «¡Amooor!» suelta varias ondas y sus corazones te siguen: no te pares.',
    music: 'ranchera', health: 20, more: 7, speed: { calm: 3.2, angry: 4.2 }, rush: 10.5, shot: 'heart', high: 1.9, leaps: false,
    fan: { calm: 2, angry: 4 }, waves: { calm: 2, angry: 3 },
    moves: { calm: ['crouch', 'windup', 'chase'], angry: ['crouch', 'windup', 'spin', 'crouch', 'windup', 'chase'] },
  },
  cheems: {
    name: 'Cheems', title: 'El de la amsiedad', shout: '¡Bonk!', say: '¡Bonk!', says: 'o', pitch: 0.8, rate: 0.85,
    tip: 'Su bate llega lejos: entra, golpea y sal antes del «¡Bonk!».',
    music: 'meme', health: 20, more: 7, speed: { calm: 3.7, angry: 4.8 }, rush: 12, shot: 'bone', reach: 3.3,
    fan: { calm: 1, angry: 3 }, waves: { calm: 1, angry: 2 },
    moves: { calm: ['chase', 'chase', 'windup', 'crouch'], angry: ['chase', 'ready', 'chase', 'crouch', 'windup'] },
  },
  tung: {
    name: 'Tung Tung Tung', title: 'El tronco de la medianoche', shout: '¡Tung tung tung!', say: '¡Tung! ¡Tung! ¡Tung!', says: 'uuu', pitch: 0.5, rate: 1.1,
    tip: 'Golpea tres veces el suelo: tres ondas, tres saltos.',
    music: 'meme', health: 22, more: 8, speed: { calm: 3.3, angry: 4.5 }, rush: 11.5, shot: 'log', reach: 3.3, leaps: false,
    fan: { calm: 1, angry: 3 }, waves: { calm: 3, angry: 3 },
    moves: { calm: ['chase', 'crouch', 'windup', 'chase'], angry: ['chase', 'crouch', 'ready', 'crouch', 'windup'] },
  },
  tralalero: {
    name: 'Tralalero Tralalá', title: 'Tres patas y cero miedo', shout: '¡Tralalá!', say: '¡Tralalero tralalá!', says: 'aaa', pitch: 0.7, rate: 1.2,
    tip: 'Cuando se hunda, mira la aleta y no te quedes encima.',
    music: 'meme', health: 22, more: 8, speed: { calm: 3.5, angry: 4.6 }, rush: 13, shot: 'shoe',
    fan: { calm: 1, angry: 3 }, waves: { calm: 1, angry: 2 },
    moves: { calm: ['dive', 'windup', 'chase'], angry: ['dive', 'ready', 'windup', 'dive', 'chase'] },
  },
  bunny: {
    name: 'Bad Bunny', title: 'El conejo que no duerme', shout: '¡Yeh yeh yeh!', say: '¡Ye, ye, ye!', says: 'eee', pitch: 0.7, rate: 1.1,
    tip: 'Lanza discos a los lados: quédate entre dos y avanza.',
    music: 'perreo', health: 24, more: 8, speed: { calm: 3.5, angry: 4.6 }, rush: 12, shot: 'disc', high: 1.1,
    fan: { calm: 3, angry: 8 }, waves: { calm: 1, angry: 2 },
    moves: { calm: ['windup', 'chase', 'crouch', 'spin'], angry: ['windup', 'spin', 'crouch', 'windup', 'ready'] },
  },
  shakira: {
    name: 'Shakira', title: 'La loba que factura', shout: '¡Auuuu!', says: 'au', female: true, pitch: 1.6,
    tip: 'Gira muy rápido y reparte facturas: espera a que aúlle para atacar.',
    music: 'perreo', health: 24, more: 8, speed: { calm: 3.6, angry: 4.8 }, rush: 12.5, shot: 'bill', high: 1.4,
    fan: { calm: 3, angry: 5 }, waves: { calm: 2, angry: 2 },
    moves: { calm: ['spin', 'windup', 'crouch', 'chase'], angry: ['spin', 'crouch', 'windup', 'spin', 'windup'] },
  },
  messi: {
    name: 'Messi', title: 'El jefe de todos los jefes', shout: '¿Qué mirás, bobo?', say: '¿Qué mirás, bobo?', says: 'eiaoo', pitch: 1, rate: 1.15,
    tip: 'Sabe hacer de todo. Salta las ondas, esquiva los balones y golpea cuando descanse.',
    music: 'bicho', health: 30, more: 10, speed: { calm: 3.8, angry: 5 }, rush: 13.5, shot: 'ball',
    fan: { calm: 3, angry: 5 }, waves: { calm: 2, angry: 3 },
    moves: {
      calm: ['chase', 'windup', 'ready', 'crouch', 'windup'],
      angry: ['ready', 'windup', 'crouch', 'spin', 'ready', 'windup', 'crouch', 'chase'],
    },
  },
}
