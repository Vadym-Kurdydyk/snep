import type { ClientModule } from 'claude-code'

import type { Mood } from '../types'
import { CURLED_BY, TICK } from './draw'
import { nextDepth } from './hiding'
import { look } from './look'
import { picture } from './picture'

type Props = { mood: Mood; passes: number; columns: number; who: 'snep' | 'psnep'; isHiding: boolean }
type State = { tick: number; depth: number; isHiding: boolean }

/** Draws the snep and moves it. Each mood is its own instance, so `mood` never changes here. */
const Moving: ClientModule<Props, State> = ({ mood, passes, columns, who, isHiding }, surface) => {
  if (surface.state === undefined) {
    let tick = 0
    let shown = ''
    surface.setState({ tick, depth: 0, isHiding })
    surface.every(TICK, () => {
      const state = surface.state
      if (!surface.isWindowFocused || surface.isMotionReduced || !state) return
      tick += 1
      const depth = nextDepth(state.depth, state.isHiding)
      const isCurledUp = who === 'snep' && mood === 'asleep' && tick > CURLED_BY
      if (isCurledUp && depth === 0 && state.depth === 0) return // it only sleeps
      const next = JSON.stringify(look(who, mood, passes, columns, tick, depth))
      if (next === shown && depth === state.depth) return // nothing moved, so nothing is redrawn
      shown = next
      surface.setState({ ...state, tick, depth })
    })
  } else if (surface.state.isHiding !== isHiding) surface.setState({ ...surface.state, isHiding })

  if (surface.isMotionReduced) return picture(surface.elements, look(who, mood, passes, columns, undefined, isHiding ? 1 : 0))
  const { tick, depth } = surface.state ?? { tick: 0, depth: 0 }
  return picture(surface.elements, look(who, mood, passes, columns, tick, depth))
}

export default Moving
