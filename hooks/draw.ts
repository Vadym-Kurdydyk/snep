import type { Mood } from '../types'

// The snep is drawn in pixels, two to a character: `▀` with one colour above and one below.
const COLORS: Record<string, string> = {
  f: '#c3c0c8', // fur
  g: '#9b97a3', // fur in shadow
  w: '#f4f1ec', // muzzle, chest, paws
  s: '#4d4856', // spots, tail bands, closed eyes
  p: '#e39aa6', // ears, nose
  k: '#26222c', // pupils, mouth
  e: '#8fdcc8', // eyes
}

const HEIGHT = 10
const BODY = 25 // columns before the tail starts
const CAPTION = 22
const SHORTEST = 4
const LONGEST = 60

const EARS = ['.gg.......gg.', 'gppg.....gppg', 'gpfffsfsfffpg']
const HEAD: Record<Mood | 'blink' | 'grin' | 'grinBlink', string[]> = {
  blink: [...EARS, '.fffffsfffff.', 'fffffffffffff', 'fffkkwpwkkfff', 'ffwwwwkwwwwff', '.gfwwwwwwwfg.'],
  grin: [...EARS, '.fffffsfffff.', 'fffkefffkefff', 'fffkkwpwkkfff', 'ffpwwwkwwwpff', '.gfwwwwwwwfg.'],
  grinBlink: [...EARS, '.fffffsfffff.', 'fffffffffffff', 'fffkkwpwkkfff', 'ffpwwwkwwwpff', '.gfwwwwwwwfg.'],
  awake: [...EARS, '.fffffsfffff.', 'fffkefffkefff', 'fffkkwpwkkfff', 'ffwwwwkwwwwff', '.gfwwwwwwwfg.'],
  happy: [...EARS, '.fffffsfffff.', 'fffkfffffkfff', 'ffkfkwpwkfkff', 'ffpwwwkwwwpff', '.gfwwwwwwwfg.'],
  nom: [...EARS, '.fkfffsfffkf.', 'fffkffpffkfff', 'ffkfwwwwwfkff', 'ffpwwwwwwwpff', '.gfwwwwwwwfg.'],
  asleep: [...EARS, '.fffffsfffff.', 'ffkfkfffkfkff', 'fffkwwpwwkfff', 'ffwwwwkwwwwff', '.gfwwwwwwwfg.'],
}

const SITTING = [
  '...............',
  '...............',
  '...fffffffff...',
  '.ffsffssffsfff.',
  'ffffsffffsffsff',
  'fsffffsfffffffg',
  'fffsffffsffsffg',
  'ffffffffffffffg',
  'wwfgg.....gffwg',
  'www.......gwww.',
]
const LYING = [
  '...............',
  '...............',
  '...............',
  '...............',
  '..fffffffffff..',
  'ffsfssffsffsff.',
  'fffsfffsffsfffg',
  'fsffffsffffsffg',
  'ffffsfffffsfffg',
  'wwwggggggggwwwg',
]

const CURLED = [
  '.................',
  '.................',
  '...fffffffffff...',
  '..fsffssffsffsff.',
  '.ffffsffffsfffsff',
  'fsfffffsffffsfffg',
  'ffggggggggggggggg',
  'fffffffffffffffgg',
  '.ffffffffffffffg.',
  '..gggggggggggg...',
]

/**
 * What moves. `swish` runs from 0 to 1 through one burst of tail waving, and `curl` from 0 (lying
 * down) to 1 (a ball, with the tail round its nose).
 */
export type Pose = { head: keyof typeof HEAD; swish: number; isChewing: boolean; curl: number }

export const TICK = 130 // milliseconds

const SWISH_EVERY = 54 // ticks, about 7 seconds
const SWISH_FOR = 20
const BLINK_EVERY = 31
const CURL_AFTER = 12
export const CURLED_BY = 36

export const stillPose = (mood: Mood): Pose => ({ head: mood, swish: 0, isChewing: false, curl: mood === 'asleep' ? 1 : 0 })

/** Mostly still, with a blink or a swish now and then, so it does not distract. */
export function poseAt(mood: Mood, tick: number): Pose {
  const pose = stillPose(mood)
  if (mood === 'asleep') {
    const curl = (tick - CURL_AFTER) / (CURLED_BY - CURL_AFTER)
    return { ...pose, curl: Math.max(0, Math.min(1, curl)) }
  }
  if (mood === 'nom') return { ...pose, isChewing: tick % 24 < 12 && tick % 4 < 2 }

  const isBlinking = tick % BLINK_EVERY === BLINK_EVERY - 1
  // Happy starts with its eyes shut, then opens them.
  if (mood === 'happy' && tick % 90 >= 30) pose.head = isBlinking ? 'grinBlink' : 'grin'
  if (mood === 'awake' && isBlinking) pose.head = 'blink'

  const t = (tick % SWISH_EVERY) - 8
  if (t > 0 && t < SWISH_FOR) pose.swish = t / SWISH_FOR
  return pose
}

/** How far this slice of tail is up or down. The root stays put and the tip moves most. */
function lift(i: number, swish: number): number {
  const reach = Math.min(1, i / 8) * 2 * Math.sin(Math.PI * swish)
  return Math.round(reach * Math.sin(4 * Math.PI * swish - i * 0.3))
}

export type Run = { text: string; color?: string; backgroundColor?: string; isNote?: boolean }

/** Grows fast at first, then slower: 4 at birth, 14 after 10 passing runs, 36 after 100. */
export function tailLength(passes: number, columns: number): number {
  const grown = SHORTEST + Math.floor(3.2 * Math.sqrt(passes))
  return Math.max(SHORTEST, Math.min(grown, LONGEST, columns - BODY - CAPTION))
}

export type Grid = string[][]

export function stamp(grid: Grid, picture: string[], left: number, top: number) {
  picture.forEach((line, y) =>
    [...line].forEach((pixel, x) => {
      const row = grid[top + y]
      if (pixel !== '.' && row) row[left + x] = pixel
    }),
  )
}

/** One slice of tail, three pixels thick. Banded with a dark tip, as a snow leopard's is. */
function fluff(grid: Grid, x: number, top: number, i: number, length: number) {
  const isDark = i >= length - 2 || i % 4 === 3
  const isEnd = i === length - 1
  const slice = isDark ? ['s', 's', 's'] : ['f', 'f', 'g']
  slice.forEach((pixel, y) => {
    if (!(isEnd && y !== 1)) grid[top + y]![x] = pixel
  })
}

function paint(mood: Mood, length: number, pose: Pose): Grid {
  const grid: Grid = Array.from({ length: HEIGHT }, () => [])

  if (mood === 'asleep' && pose.curl > 0) {
    // The tail is drawn in from behind, and comes round the front to the nose.
    const nose = 4
    const round = Math.round((BODY - nose) * pose.curl)
    const behind = Math.round(length * (1 - pose.curl))
    for (let i = 0; i < behind; i++) fluff(grid, BODY + i, 7, i, behind)
    stamp(grid, CURLED, 9, 0)
    stamp(grid, HEAD.asleep, 0, 1)
    for (let i = 0; i < round; i++) fluff(grid, BODY - 1 - i, 7, i, round)
    return grid
  }

  stamp(grid, mood === 'asleep' ? LYING : SITTING, 10, 0)

  if (mood === 'nom') {
    // Out from the back, round, and home to the mouth.
    const tip = 7
    const turn = Math.max(BODY + 4, Math.ceil((length + BODY + tip) / 2))
    const total = turn - BODY + turn - tip
    for (let x = BODY - 1; x < turn; x++) fluff(grid, x, 2, x - BODY + 1, total)
    for (const y of [3, 4, 5, 6, 7]) grid[y]![turn] = 'g'
    stamp(grid, HEAD.nom, 0, 0)
    for (let x = 13; x < BODY - 1; x++) grid[5]![x] = 'g' // the tail's shadow on its belly
    for (let x = turn - 1; x >= tip; x--) fluff(grid, x, 6, turn - BODY + turn - 1 - x, total)
    for (const y of pose.isChewing ? [6, 7, 8] : [6, 7]) grid[y]![tip - 1] = 'k' // the bite
    if (pose.isChewing) grid[6]![tip - 2] = 'k'
    for (const x of [10, 11, 15, 16]) grid[8]![x] = 'w' // two paws hold it
    return grid
  }

  for (let i = 0; i < length; i++) fluff(grid, BODY - 1 + i, (mood === 'asleep' ? 7 : 5) + lift(i, pose.swish), i, length)
  stamp(grid, HEAD[pose.head], 0, mood === 'asleep' ? 2 : 0)
  return grid
}

/** Always five rows, so the prompt under it never jumps. */
export function draw(mood: Mood, passes: number, columns: number, pose = stillPose(mood)): Run[][] {
  const grid = paint(mood, tailLength(passes, columns), pose)
  const notes: Record<Mood, string[]> = {
    awake: [],
    happy: ['', '', '', '', ` ${passes} passing ${passes === 1 ? 'run' : 'runs'}`],
    nom: ['', '', '', '', ' nom nom'],
    asleep: pose.curl === 1 ? ['  z Z'] : [],
  }

  return toRows(grid, COLORS, notes[mood])
}

/** Ten rows of pixels as five rows of text, each with a note after it. */
export function toRows(grid: Grid, colors: Record<string, string>, notes: string[]): Run[][] {
  return Array.from({ length: HEIGHT / 2 }, (_, y) => {
    const above = grid[y * 2]!
    const below = grid[y * 2 + 1]!
    const runs: Run[] = []

    for (let x = 0; x < Math.max(above.length, below.length); x++) {
      const top = colors[above[x] ?? '']
      const bottom = colors[below[x] ?? '']
      const cell: Run =
        top && bottom
          ? { text: '▀', color: top, backgroundColor: bottom }
          : top
            ? { text: '▀', color: top }
            : bottom
              ? { text: '▄', color: bottom }
              : { text: ' ' }
      const last = runs.at(-1)
      const isSame =
        last && last.color === cell.color && last.backgroundColor === cell.backgroundColor && last.text.endsWith(cell.text)
      if (isSame) last.text += cell.text
      else runs.push(cell)
    }

    const note = notes[y]
    if (note) runs.push({ text: note, isNote: true })
    return runs
  })
}
