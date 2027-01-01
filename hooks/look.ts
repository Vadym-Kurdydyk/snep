import type { Mood, Who } from '../types'
import { draw, poseAt, stillPose, toRows, type Grid, type Run } from './draw'
import { PSNEP_COLORS, paintPsnep, sockLength } from './psnep'

/** Whoever is chosen, as five rows. Without a `tick` they hold still. */
export function look(who: Who, mood: Mood, passes: number, columns: number, tick?: number): Run[][] {
  const pose = tick === undefined ? stillPose(mood) : poseAt(mood, tick)
  if (who === 'snep') return draw(mood, passes, columns, pose)

  const grid: Grid = Array.from({ length: 10 }, () => [])
  paintPsnep(grid, mood, sockLength(passes, columns), pose, tick ?? 999)
  const caption = { awake: '', happy: ` ${passes} passing ${passes === 1 ? 'run' : 'runs'}`, nom: ' rrrip', asleep: '' }[mood]
  return toRows(grid, PSNEP_COLORS, mood === 'asleep' ? ['  z Z'] : ['', '', '', '', caption])
}
