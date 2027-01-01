import type { ClientModule } from 'claude-code'

import type { Mood, Tuffet } from '../types'
import { TICK } from './draw'
import { haunt } from './haunt'
import { nextDepth } from './hiding'
import { picture } from './picture'

type Props = { tuffet: Tuffet; snep?: { mood: Mood; passes: number }; isHiding: boolean; columns: number }

/** `tuffet` and `snep` are the ticks at which each last felt something new, so neither restarts the other. */
type State = { tick: number; tuffet: number; snep: number; feeling: string; snepMood: string; isHiding: boolean; depth: number }

const feelingOf = ({ mood, beat }: Tuffet) => `${mood} ${beat}`

/** One instance for as long as the pet is out, so its ghosts float on while moods come and go. */
const Haunting: ClientModule<Props, State> = (props, surface) => {
  const now = surface.state ?? { tick: 0, tuffet: 0, snep: 0, feeling: '', snepMood: '', isHiding: false, depth: 0 }
  const feeling = feelingOf(props.tuffet)
  const snepMood = props.snep?.mood ?? ''
  const state: State = {
    tick: now.tick,
    tuffet: now.feeling === feeling ? now.tuffet : now.tick,
    snep: now.snepMood === snepMood ? now.snep : now.tick,
    feeling,
    snepMood,
    isHiding: props.isHiding,
    depth: now.depth,
  }

  if (surface.state === undefined) {
    surface.setState(state)
    surface.every(TICK, () => {
      if (!surface.isWindowFocused || surface.isMotionReduced || !surface.state) return
      const { tick, depth, isHiding } = surface.state
      surface.setState({ ...surface.state, tick: tick + 1, depth: nextDepth(depth, isHiding) })
    })
  } else if (now.feeling !== feeling || now.snepMood !== snepMood || now.isHiding !== props.isHiding) surface.setState(state)

  const { tuffet, snep, columns } = props
  if (surface.isMotionReduced) return picture(surface.elements, haunt({ tuffet, ...(snep && { snep }), columns, depth: props.isHiding ? 1 : 0 }))
  const { tick } = state
  return picture(
    surface.elements,
    haunt({
      tuffet: { ...tuffet, tick, since: tick - state.tuffet },
      ...(snep && { snep: { ...snep, tick, since: tick - state.snep } }),
      columns,
      depth: state.depth,
    }),
  )
}

export default Haunting
