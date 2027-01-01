import type { Act, Doing } from '../types'
import type { Run } from './draw'
import { toRows } from './draw'
import type { Pixels } from './ghosts'
import { toPixels } from './pixels'

// Small things they do when something happens: ask when Claude waits for you, stamp a
// commit, wave a paper plane off, and so on. All of it is drawn over the pet, and none of it stays.

export type Doer = 'snep' | 'psnep' | 'tuffet'

/** Ticks each act takes. A tick is 130 ms. */
export const ACT_TICKS: Record<Act, number> = { commit: 26, push: 30, stop: 16, search: 34, edit: 24, stretch: 26, hat: 90, wave: 30 }

export const IDLE: Doing = { act: null, beat: 0, hat: 0, isWorking: false, isAsking: false, helpers: 0 }

/** What is going on, with the ticks since each part of it began. */
export type Clock = { doing: Doing; act: number; work: number; ask: number; help: number }

const LONG_AGO = 9999
export const startClock = (doing: Doing): Clock => ({ doing, act: 0, work: 0, ask: 0, help: LONG_AGO })

/** The same clock with the latest news. Only what changed starts again. */
export function follow(clock: Clock, doing: Doing): Clock {
  const was = clock.doing
  return {
    doing,
    act: doing.beat === was.beat ? clock.act : 0,
    work: doing.isWorking === was.isWorking ? clock.work : 0,
    ask: doing.isAsking === was.isAsking ? clock.ask : 0,
    help: doing.helpers > was.helpers || (doing.helpers === 0 && was.helpers > 0) ? 0 : clock.help,
  }
}

export const step = (c: Clock): Clock => ({ ...c, act: c.act + 1, work: c.work + 1, ask: c.ask + 1, help: c.help + 1 })

/** With nothing moving, one picture from the middle of each act. */
export const stillClock = (doing: Doing): Clock => ({ doing, act: 12, work: 40, ask: 0, help: LONG_AGO })

export const actNow = ({ doing, act }: Clock): Act | null => (doing.act && act < ACT_TICKS[doing.act] ? doing.act : null)
/** Caught in the middle of something: for a moment nothing at all moves. */
export const isFrozen = (clock: Clock) => actNow(clock) === 'stop'
const HELPER_RUNS = 26
export const isBusy = (clock: Clock) =>
  clock.doing.isAsking || clock.doing.isWorking || actNow(clock) !== null || clock.help < HELPER_RUNS

const COLORS: Record<string, string> = {
  w: '#f4f1ec', k: '#2b2638', y: '#f2cf63', l: '#fff0b0', b: '#7fb2e5', r: '#e0737a', g: '#8cc48a',
  t: '#a67f58', s: '#a9a5b2', o: '#eda05f', v: '#9a7fc4', n: '#43386b', e: '#9ff0d0', a: '#c3c0c8', m: '#7fa65a', c: '#8fa3b5',
}

/** A speech bubble, asking. */
const SIGN = ['.wvvvw.', 'wwwwvww', 'wwwvwww', 'wwwwwww', '.wwvww.', 'ww.....']
const PAW = ['.o.o.', 'o.o.o', '.ooo.', 'ooooo', '.o.o.']
const PLANE = ['www.....', '.wwwww..', '..wwwwww', '.sss....', 'ss......']
const TELESCOPE = ['......oo', '....ttoo', '..ttt...', 'ttt.....', 't.......']
const PENCIL = ['...r', '..y.', '.y..', 'k...']
const HATS = [
  ['...y...', '..bwb..', '.bwbwb.'], // a party hat
  ['..vvv..', '..yyy..', 'vvvvvvv'], // a top hat
  ['...w...', '..ggg..', '.wwwww.'], // a woolly one
  ['..yyy..', '..rrr..', 'yyyyyyy'], // a straw one
]
const HELPERS: Record<Doer, string[]> = {
  snep: ['...w.w', '.wwwkw', 's.w.w.'], // a mouse made of snow
  psnep: ['.cc..', '.rr..', '.cccr'], // a loose sock
  tuffet: ['.y.', 'yly', '.y.'], // a light from the bog
}
const WAVING: Record<Doer, string> = { snep: 'a', psnep: 'n', tuffet: 't' }
const WIDE_EYES: Record<Doer, string[]> = { snep: ['eee', 'eke', 'eee'], psnep: ['ee'], tuffet: ['lll', 'lkl', 'lll'] }

/** Where things are on each pet, in pixels from its left edge. */
const PLACES: Record<Doer, { middle: number; body: number; side: number; eyes: [number, number][]; mouth: [number, number]; wave: number }> = {
  snep: { middle: 6, body: 25, side: 27, eyes: [[2, 3], [8, 3]], mouth: [5, 6], wave: 15 },
  psnep: { middle: 6, body: 17, side: 21, eyes: [[6, 8], [9, 8]], mouth: [5, 6], wave: 17 },
  tuffet: { middle: 10, body: 19, side: 27, eyes: [[4, 5], [10, 5]], mouth: [7, 7], wave: 9 },
}

const SKY = 6 // rows of pixels above the tail, where there is room
const ROOM_FOR_PROPS = 14

type Canvas = { put: (picture: string[], x: number, y: number) => void; dot: (x: number, y: number, pixel: string) => void; pixels: Pixels; width: number }

function canvasOf(pixels: Pixels): Canvas {
  const width = pixels[0]!.length
  const dot = (x: number, y: number, pixel: string) => {
    const color = COLORS[pixel]
    if (color && pixels[y] && x >= 0 && x < width) pixels[y][x] = color
  }
  const put = (picture: string[], x: number, y: number) =>
    picture.forEach((line, dy) => [...line].forEach((pixel, dx) => dot(Math.round(x) + dx, Math.round(y) + dy, pixel)))
  return { put, dot, pixels, width }
}

/** Presses the body down by some rows, as before a good stretch. */
function squash({ pixels }: Canvas, left: number, body: number, rows: number) {
  for (let n = 0; n < rows; n++)
    for (let x = left; x < left + body; x++) {
      for (let y = 7; y > 0; y--) pixels[y]![x] = pixels[y - 1]![x]!
      pixels[0]![x] = ''
    }
}

type Stage = { who: Doer; left: number; tick: number; clock: Clock; hasRoom: boolean }

function paintAct(canvas: Canvas, act: Act, { who, left, clock, hasRoom }: Stage) {
  const { put, dot, width } = canvas
  const place = PLACES[who]
  const side = left + place.side
  const t = clock.act
  const end = ACT_TICKS[act]

  if (act === 'hat') {
    // Drops on, is worn for a while, and is gone again.
    const y = t < 4 ? t - 3 : t > end - 4 ? end - t - 4 : 0
    put(HATS[clock.doing.hat % HATS.length]!, left + place.middle - 3, y)
  }
  if (act === 'stretch') {
    squash(canvas, left, place.body, t < 3 || (t >= 9 && t < 11) ? 1 : t < 9 ? 2 : 0)
    if (t >= 11 && t < 23) {
      const [x, y] = place.mouth
      put(['rrr', 'rrr'], left + x, y)
    }
  }
  if (act === 'stop') {
    for (const [x, y] of place.eyes) put(WIDE_EYES[who], left + x, y)
    if (hasRoom) put(['rr', 'rr', 'rr', '..', 'rr'], side, 0)
  }
  if (act === 'wave') {
    const lean = t % 8 < 4 ? 0 : 1
    const paw = WAVING[who]
    const y = Math.max(0, 4 - t, t - end + 5)
    put([`${paw}.${paw}`, paw.repeat(3), paw.repeat(3)], left + place.wave + lean, y)
    put([`.${paw}${paw}`], left + place.wave, y + 3)
  }
  if (!hasRoom) return

  if (act === 'commit') {
    // Down it comes, and leaves its mark.
    put(PAW, side, t < 4 ? t - 4 : 0)
    if (t >= 4 && t < 9) for (const [x, y] of [[-2, 0], [6, 0], [-2, 4], [6, 4]] as const) dot(side + x, y, 'l')
  }
  if (act === 'push') {
    const gone = Math.max(0, t - 6)
    const x = side + (gone * gone) / 14
    put(PLANE, x, t < 6 ? 1 : Math.max(0, 1 - gone / 10) + (t % 6 < 3 ? 0 : 1))
    for (let i = 1; i < 4; i++) if (gone > i * 3) dot(Math.round(x - i * 3), 3, 's')
  }
  if (act === 'search') {
    const sweep = Math.round(Math.sin(t / 5))
    put(TELESCOPE, side, sweep < 0 ? 1 : 0)
    const star = side + 11
    if (t % 10 < 6 && star < width) put(['.l.', 'lwl', '.l.'], star - 1, sweep < 0 ? 1 : 0)
  }
  if (act === 'edit') {
    const written = Math.min(9, Math.floor(t / 2))
    for (let i = 0; i <= written; i++) dot(side + i, i % 4 < 2 ? 3 : 2, 'w')
    put(PENCIL, side + written, t % 4 < 2 ? 0 : -1)
  }
}

/** Something very small, as this is on most of the time. */
function paintWork({ put, dot }: Canvas, { who, left, tick, clock, hasRoom }: Stage) {
  if (who === 'tuffet') {
    // A mushroom comes up in the moss.
    const age = clock.work
    const mushroom = age < 8 ? ['', '', '.ww.'] : age < 18 ? ['', '.rr.', '.ww.'] : ['.rr.', 'rwrr', '.ww.']
    return put(mushroom, left + 10, 0)
  }
  if (!hasRoom) return
  const { side } = PLACES[who]
  if (who === 'snep') {
    // A fly that is never caught.
    const x = Math.round(side + 4 + 4 * Math.sin(tick / 9) + 1.5 * Math.sin(tick / 3.1))
    const y = Math.round(2 + 1.6 * Math.sin(tick / 5.3))
    dot(x, y, 's')
    dot(x + (tick % 2 ? 1 : -1), Math.max(0, y - 1), 'w')
    return
  }
  // Whoever is under the blanket looks out at the back.
  const t = tick % 80
  const out = t < 30 ? Math.min(3, t, 30 - t) : 0
  if (out > 0) {
    put(['nnnn'.slice(0, out + 1), 'nnnn'.slice(0, out + 1)], left + 17, 3)
    if (out === 3 && t % 13 > 1) put(['e.e'], left + 17, 3)
  }
}

function paintHelper({ put, width }: Canvas, { who, left, tick, clock }: Stage) {
  if (clock.help >= HELPER_RUNS) return
  const from = left + PLACES[who].side - 4
  const way = (width - from) * (clock.help / HELPER_RUNS)
  const isBack = clock.doing.helpers === 0
  const picture = isBack ? HELPERS[who].map(line => [...line].reverse().join('')) : HELPERS[who]
  put(picture, isBack ? width - way : from + way, tick % 4 < 2 ? 2 : 1)
}

/** Paints on pixels that already have room for it. */
export function paintDoing(pixels: Pixels, stage: Stage) {
  const canvas = canvasOf(pixels)
  const { clock, left, who, hasRoom } = stage
  if (clock.doing.isAsking) {
    // Before all the others, as Claude is waiting. The bubble winks, so it is seen.
    const sign = clock.ask % 14 < 10 ? SIGN : SIGN.map(line => line.replaceAll('w', 'l'))
    const x = hasRoom ? left + PLACES[who].side : left + PLACES[who].body - 8
    return canvas.put(sign, x, clock.ask < 5 && clock.ask > 0 ? 5 - clock.ask : 0)
  }
  const act = actNow(clock)
  if (act) return paintAct(canvas, act, stage)
  if (hasRoom && clock.help < HELPER_RUNS) return paintHelper(canvas, stage)
  if (clock.doing.isWorking) paintWork(canvas, stage)
}

/** The same rows with the doing drawn in. Notes stay where they are, and rows by the tail keep their length. */
export function withDoing(rows: Run[][], who: Doer, clock: Clock, tick: number, columns: number): Run[][] {
  if (!isBusy(clock)) return rows
  const lengths = rows.map(runs => runs.filter(r => !r.isNote).map(r => r.text).join('').length)
  const hasRoom = columns >= PLACES[who].side + ROOM_FOR_PROPS
  const wide = Math.max(...lengths, hasRoom ? Math.min(columns - 6, PLACES[who].side + 34) : 0)
  const pixels = toPixels(rows).map(line => [...line, ...Array<string>(wide - line.length).fill('')])
  paintDoing(pixels, { who, left: 0, tick, clock, hasRoom })

  const colors = Object.fromEntries(pixels.flat().filter(Boolean).map(c => [c, c]))
  const ragged = pixels.map((line, y) => {
    const row = y >> 1
    const last = y < SKY ? Math.max(pixels[row * 2]!.findLastIndex(Boolean), pixels[row * 2 + 1]!.findLastIndex(Boolean)) + 1 : 0
    return line.slice(0, Math.max(lengths[row]!, last))
  })
  return toRows(ragged, colors, []).map((runs, y) => [...runs, ...rows[y]!.filter(r => r.isNote)])
}
