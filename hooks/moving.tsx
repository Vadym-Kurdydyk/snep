import type { ClientModule } from 'claude-code'

import type { Mood, Who } from '../types'
import { CURLED_BY, TICK } from './draw'
import { look } from './look'
import { picture } from './picture'

type Props = { mood: Mood; passes: number; columns: number; who: Who }

/** Draws the snep and moves it. Each mood is its own instance, so `mood` never changes here. */
const Moving: ClientModule<Props, { tick: number }> = ({ mood, passes, columns, who }, surface) => {
  if (surface.state === undefined) {
    let tick = 0
    let shown = ''
    surface.setState({ tick })
    const stop = surface.every(TICK, () => {
      if (!surface.isWindowFocused || surface.isMotionReduced) return
      tick += 1
      if (who !== 'psnep' && mood === 'asleep' && tick >= CURLED_BY) stop() // curled up, and now it only sleeps
      const next = JSON.stringify(look(who, mood, passes, columns, tick))
      if (next === shown) return // nothing moved, so nothing is redrawn
      shown = next
      surface.setState({ tick })
    })
  }

  const tick = surface.isMotionReduced ? undefined : (surface.state?.tick ?? 0)
  return picture(surface.elements, look(who, mood, passes, columns, tick))
}

export default Moving
