import type { Mood } from '../types'
import { withDoing, type Clock } from './doings'
import { draw, poseAt, stillPose, toRows, type Grid, type Run } from './draw'
import { hide, HIDING_NOTES } from './hiding'
import { fromPixels, toPixels } from './pixels'
import { PSNEP_COLORS, paintPsnep, sockLength } from './psnep'

/**
 * Whoever is chosen, as five rows. Without a `tick` they hold still. `depth` is how well hidden they
 * are, from 0 to 1.
 */
export function look(who: 'snep' | 'psnep', mood: Mood, passes: number, columns: number, tick?: number, depth = 0, clock?: Clock): Run[][] {
  const rows = inTheOpen(who, mood, passes, columns, tick)
  // Nobody does anything while asleep, except to say that Claude is waiting.
  const isUp = mood !== 'asleep' || clock?.doing.isAsking
  if (depth <= 0) return clock && isUp ? withDoing(rows, who, clock, tick ?? 0, columns) : rows
  const notes = depth > 0.5 ? ['', '', '', '', HIDING_NOTES[who]] : []
  return fromPixels(hide(who, toPixels(rows), depth, tick ?? 0), notes)
}

function inTheOpen(who: 'snep' | 'psnep', mood: Mood, passes: number, columns: number, tick?: number): Run[][] {
  const pose = tick === undefined ? stillPose(mood) : poseAt(mood, tick)
  if (who === 'snep') return draw(mood, passes, columns, pose)

  const grid: Grid = Array.from({ length: 10 }, () => [])
  paintPsnep(grid, mood, sockLength(passes, columns), pose, tick ?? 999)
  const caption = { awake: '', happy: ` ${passes} passing ${passes === 1 ? 'run' : 'runs'}`, nom: ' rrrip', asleep: '' }[mood]
  return toRows(grid, PSNEP_COLORS, mood === 'asleep' ? ['  z Z'] : ['', '', '', '', caption])
}
