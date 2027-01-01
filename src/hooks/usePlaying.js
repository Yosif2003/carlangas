import { useEffect } from 'react'
import { duckMusic, playMusic } from '../services/music'
import { blockPadMenu } from '../services/padMenu'
import { setPhonesPlaying } from '../services/phones'
import { keepAwake, leaveFullscreen, TOUCH } from '../services/touch'

/** Lo que rodea a una partida: su música, los mandos y la pantalla del móvil. */
export function usePlaying(levelId, { playing, paused }) {
  useEffect(() => {
    playMusic(levelId)
    return () => playMusic('menu')
  }, [levelId])

  useEffect(() => {
    duckMusic(paused)
    blockPadMenu(playing)
    setPhonesPlaying(playing)
    return () => {
      duckMusic(false)
      blockPadMenu(false)
      setPhonesPlaying(false)
    }
  }, [playing, paused])

  useEffect(() => {
    if (!TOUCH) return
    const sleep = keepAwake()
    return () => {
      sleep()
      leaveFullscreen()
    }
  }, [])
}
