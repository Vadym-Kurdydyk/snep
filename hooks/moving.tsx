import type { ClientModule } from 'claude-code'

import type { Doing, Mood } from '../types'
import { follow, isBusy, isFrozen, startClock, step, stillClock, type Clock } from './doings'
import { CURLED_BY, TICK } from './draw'
import { nextDepth } from './hiding'
import { look } from './look'
import { picture } from './picture'

type Props = { mood: Mood; passes: number; columns: number; who: 'snep' | 'psnep'; isHiding: boolean; doing: Doing }
type State = { tick: number; depth: number; isHiding: boolean; clock: Clock }

const isSameDoing = (a: Doing, b: Doing) => JSON.stringify(a) === JSON.stringify(b)

/** Draws the snep and moves it. Each mood is its own instance, so `mood` never changes here. */
const Moving: ClientModule<Props, State> = ({ mood, passes, columns, who, isHiding, doing }, surface) => {
  if (surface.state === undefined) {
    let tick = 0
    let shown = ''
    surface.setState({ tick, depth: 0, isHiding, clock: startClock(doing) })
    surface.every(TICK, () => {
      const state = surface.state
      if (!surface.isWindowFocused || surface.isMotionReduced || !state) return
      const clock = step(state.clock)
      if (!isFrozen(clock)) tick += 1
      const depth = nextDepth(state.depth, state.isHiding)
      const isCurledUp = who === 'snep' && mood === 'asleep' && tick > CURLED_BY
      if (isCurledUp && depth === 0 && state.depth === 0 && !isBusy(state.clock)) return // it only sleeps
      const next = JSON.stringify(look(who, mood, passes, columns, tick, depth, clock))
      const isSame = next === shown && depth === state.depth && !isBusy(state.clock)
      if (isSame) return // nothing moved, so nothing is redrawn
      shown = next
      surface.setState({ ...state, tick, depth, clock })
    })
  } else if (surface.state.isHiding !== isHiding || !isSameDoing(surface.state.clock.doing, doing))
    surface.setState({ ...surface.state, isHiding, clock: follow(surface.state.clock, doing) })

  if (surface.isMotionReduced) return picture(surface.elements, look(who, mood, passes, columns, undefined, isHiding ? 1 : 0, stillClock(doing)))
  const { tick, depth, clock } = surface.state ?? { tick: 0, depth: 0, clock: startClock(doing) }
  return picture(surface.elements, look(who, mood, passes, columns, tick, depth, clock))
}

export default Moving
