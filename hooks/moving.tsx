import type { ClientModule } from 'claude-code'

import type { Mood } from '../types'
import { CURLED_BY, TICK, draw, poseAt, stillPose } from './draw'
import { picture } from './picture'

type Props = { mood: Mood; passes: number; columns: number }

/** Draws the snep and moves it. Each mood is its own instance, so `mood` never changes here. */
const Moving: ClientModule<Props, { tick: number }> = ({ mood, passes, columns }, surface) => {
  if (surface.state === undefined) {
    let tick = 0
    let shown = ''
    surface.setState({ tick })
    const stop = surface.every(TICK, () => {
      if (!surface.isWindowFocused || surface.isMotionReduced) return
      tick += 1
      if (mood === 'asleep' && tick >= CURLED_BY) stop() // curled up, and now it only sleeps
      const next = JSON.stringify(poseAt(mood, tick))
      if (next === shown) return // nothing moved, so nothing is redrawn
      shown = next
      surface.setState({ tick })
    })
  }

  const pose = surface.isMotionReduced ? stillPose(mood) : poseAt(mood, surface.state?.tick ?? 0)
  return picture(surface.elements, draw(mood, passes, columns, pose))
}

export default Moving
