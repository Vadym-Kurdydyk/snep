import type { Mood } from '../types'
import { paintDoing, type Clock } from './doings'
import { draw, poseAt, stillPose, type Grid, type Run } from './draw'
import { companyAt, friends, REACT_FOR, type Moment, type Reaction } from './friends'
import type { Pixels } from './ghosts'
import { hide, HIDING_NOTES } from './hiding'
import { fromPixels, toPixels } from './pixels'
import { drawTuffet, TUFFET_TAIL } from './tuffet'

// Tuffet is drawn in its own file. Here it gets its friends, its glow and its place.

const HEIGHT = 10
const AIR = 14 // pixels for ghosts on each side
const CAPTION = 22
const GAP = 2
const SNEP_BODY = 30 // the least a snep takes, with a stub of tail

const GLOW = ['#4a4166', '#5f5385', '#7c6da8']
const MOTES = ['#8f81bb', '#e6d9a4', '#8cc4b4']

/** One pet's feelings, and how long it has had them. Without `tick` it holds still. */
export type Feeling = { mood: Mood; passes: number; tick?: number; since?: number }
/** `depth` is how well hidden they are, from 0 to 1. See `hiding.ts`. */
export type Scene = { tuffet: Feeling & { arrived: number }; snep?: Feeling; columns: number; depth?: number; clock?: Clock }

/** Passing and failing are felt for a few seconds, and then it is itself again. */
export function reactionAt(mood: Mood, since = 0): Reaction {
  if (mood === 'asleep') return 'asleep'
  if (mood === 'awake' || since >= REACT_FOR) return 'calm'
  return mood === 'happy' ? 'happy' : 'upset'
}

function put(grid: Grid, pixels: Pixels, left: number, top: number) {
  pixels.forEach((line, y) =>
    line.forEach((color, x) => {
      const row = grid[top + y]
      if (color && row && left + x >= 0 && left + x < row.length) row[left + x] = color
    }),
  )
}

/** A broken line of light round the pet, always running. */
function paintAura(grid: Grid, pet: Pixels, left: number, tick: number) {
  const isPet = (x: number, y: number) => !!pet[y]?.[x]
  for (let y = 0; y < HEIGHT; y++)
    for (let x = -1; x <= (pet[0]?.length ?? 0); x++) {
      if (isPet(x, y) || !(isPet(x - 1, y) || isPet(x + 1, y) || isPet(x, y - 1) || isPet(x, y + 1))) continue
      const light = (x * 3 + y * 5 + Math.floor(tick / 5)) % 9
      const color = GLOW[light < 0 ? light + 9 : light]
      const row = grid[y]
      if (color && row && left + x >= 0 && left + x < row.length) row[left + x] = color
    }
}

/** Single pixels of light, drifting up. */
function paintMotes(grid: Grid, tick: number) {
  const width = grid[0]!.length
  for (let i = 0; i < 7; i++) {
    const life = Math.floor((tick + i * 23) / (5 + (i % 3)))
    const y = HEIGHT - 1 - (life % (HEIGHT + 4))
    const x = (i * 17 + 5 + Math.floor(life / (HEIGHT + 4)) * 11) % width
    if (y >= 0) grid[y]![x] = MOTES[i % MOTES.length]!
  }
}

function paintTuffet({ mood, passes, arrived, tick = 0, since }: Scene['tuffet'], space: number, depth: number, clock?: Clock): Grid {
  const isStill = since === undefined
  const felt = reactionAt(mood, since)
  const reaction = depth > 0 && felt !== 'asleep' ? 'calm' : felt
  const pet = hide('tuffet', drawTuffet(reaction, tick, since ?? REACT_FOR / 2), depth, tick)
  const width = pet[0]!.length
  const air = Math.max(0, Math.min(AIR, Math.floor((space - width) / 2)))
  const company = companyAt(passes)
  const room = { margin: air, pet: width - TUFFET_TAIL, tail: TUFFET_TAIL, hideY: 3 }
  const grid: Grid = Array.from({ length: HEIGHT }, () => Array<string>(air * 2 + width).fill(''))
  // When nothing may move, show how things end up.
  const moment: Moment = { reaction, tick, since: since ?? REACT_FOR / 2, arrived: isStill ? 0 : arrived }

  if (company.hasMotes) paintMotes(grid, tick)
  if (company.hasAura && depth === 0) paintAura(grid, pet, air, tick)
  const placed = friends(passes, moment, room).reverse() // old friends in front
  for (const { pixels, x, y } of placed.filter(p => p.isBehind)) put(grid, pixels, x, y)
  put(grid, pet, air, 0)
  for (const { pixels, x, y } of placed.filter(p => !p.isBehind)) put(grid, pixels, x, y)
  if (clock && depth === 0 && (mood !== 'asleep' || clock.doing.isAsking))
    paintDoing(grid, { who: 'tuffet', left: air, tick, clock, hasRoom: true })
  return grid
}

/** Tuffet and its ghosts as five rows, with the snep beside them if it is there. */
export function haunt({ tuffet, snep, columns, depth = 0, clock }: Scene): Run[][] {
  const grid = paintTuffet(tuffet, columns - (snep ? GAP + SNEP_BODY : CAPTION), depth, clock)

  if (!snep) {
    const { mood, passes, arrived, since } = tuffet
    const reaction = reactionAt(mood, since)
    const runs = ` ${passes} passing ${passes === 1 ? 'run' : 'runs'}`
    const notes = {
      calm: [],
      happy: ['', '', '', arrived ? (arrived === 1 ? ' a friend came!' : ` ${arrived} friends came!`) : '', runs],
      upset: ['', '', '', '', ' squelch'],
      asleep: ['  z Z'],
    }[reaction]
    return fromPixels(grid, depth > 0.5 ? ['', '', '', '', HIDING_NOTES.tuffet] : notes)
  }

  const rows = fromPixels(grid)
  const room = columns - grid[0]!.length - GAP
  const pose = snep.since === undefined ? stillPose(snep.mood) : poseAt(snep.mood, snep.since)
  // No captions here, so the tail may have their place.
  const pixels = hide('snep', toPixels(draw(snep.mood, snep.passes, room + CAPTION, pose)), depth, snep.tick ?? 0)
  // Tuffet has the sign and the other things to hold. The snep only joins in with its face.
  if (clock && depth === 0 && snep.mood !== 'asleep' && !clock.doing.isAsking)
    paintDoing(pixels, { who: 'snep', left: 0, tick: snep.tick ?? 0, clock, hasRoom: false })
  const beside = fromPixels(pixels)
  return rows.map((runs, y) => [...runs, { text: ' '.repeat(GAP) }, ...beside[y]!])
}
