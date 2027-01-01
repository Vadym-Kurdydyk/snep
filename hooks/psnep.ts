import type { Mood } from '../types'
import { type Grid, type Pose, stamp } from './draw'

// Psnep is something small and dark under a blanket, pretending to be a snep. The tail is socks.
export const PSNEP_COLORS: Record<string, string> = {
  c: '#d8c8b4', // blanket
  s: '#a48f7c', // blanket in shadow
  r: '#6d5a52', // spots, painted on from memory
  p: '#dd8f8f', // ears, nose
  l: '#f6ead8', // cloth that never faded, as a button covered it
  k: '#2a2433', // stitches
  b: '#9a5a3c', // the button eye, a wooden one
  v: '#d39a6a', // shine on the button
  t: '#b5473a', // red thread, between the socks
  n: '#43386b', // whoever is under there
  e: '#9ff0d0', // its eyes
  g: '#8fa3b5', // socks
  o: '#d07f5a',
  w: '#f4f0e6',
  d: '#77659c',
}

const BODY = 17
const SOCKS = ['g', 'o', 'w', 'd']

const BLANKET = [
  '.cc........ss....',
  'cppccrcrccspps...',
  'ccccccccccccss...',
  '.cccccccccccsrcc.',
  'ccccccccccccscccs',
  'cccccccccccccrcrs',
  '.ccccccccccscccss',
  'ccrccccccccccrccs',
]
const HEAP = [
  '.cc........ss....',
  'cppccrcrccspps...',
  'cccccccccccccsrc.',
  'cccccccccccccrccs',
  'ccrcccccccccccccs',
]
const BUTTON = ['vbb', 'bkb', 'bbb']
const MISSING = ['lll', 'lkl', 'lll', '.b.', '.b.'] // a button was here once

export const sockLength = (passes: number, columns: number) =>
  Math.max(4, Math.min(4 + Math.floor(3.2 * Math.sqrt(passes)), 60, columns - BODY - 22))

export function paintPsnep(grid: Grid, mood: Mood, length: number, pose: Pose, tick: number) {
  const isAsleep = mood === 'asleep'
  const isRipped = mood === 'nom'
  const isHopping = mood === 'happy' && tick < 70

  // Odd socks, sewn end to end.
  for (let i = 0; i < length; i++) {
    const sway = Math.min(1, i / 8) * 2 * Math.sin(Math.PI * pose.swish) * Math.sin(4 * Math.PI * pose.swish - i * 0.3)
    const droop = isRipped ? Math.min(1, Math.floor(i / 6)) : 0
    const top = Math.max(0, Math.min(7, (isAsleep ? 7 : 6) + droop + Math.round(sway)))
    const isToe = i === length - 1
    for (let y = 0; y < 3; y++) {
      if (isToe && y !== 1) continue
      const isSeam = i % 5 === 4 && !isToe
      grid[top + y]![BODY - 1 + i] = isSeam ? (y === 1 ? 'k' : 't') : SOCKS[Math.floor(i / 5) % 4]!
    }
  }

  if (isAsleep) {
    const isIn = tick % 30 < 15
    const heap = isIn ? HEAP : [...HEAP.slice(0, 3), HEAP[2]!, ...HEAP.slice(3)]
    const top = 10 - heap.length
    stamp(grid, heap, 0, top)
    stamp(grid, ['bbb'], 2, top + 2)
    stamp(grid, ['lkl', '.b.'], 8, top + 2)
    stamp(grid, ['wwpww', '.wkw.'], 4, top + 3)
    return stamp(grid, ['nn.nn'], 5, 9) // toes
  }

  const shiver = isRipped && pose.isChewing ? 1 : 0
  const lifted = isHopping && tick % 10 < 5 ? 1 : 0
  const top = 1 - lifted

  // Underneath: feet, and two eyes that look about.
  stamp(grid, ['nnnnnnnnn', 'nnnnnnnnn', isHopping && tick % 6 < 3 ? '.nn...nn.' : 'nn.....nn'], 4, 7)
  stamp(grid, BLANKET, shiver, top)
  const glance = Math.floor(tick / 20) % 3 === 1 ? 1 : 0
  stamp(grid, ['nnnnnnn'], 5 + shiver, 8 - lifted)
  if (pose.head !== 'blink' && pose.head !== 'grinBlink') for (const x of [6, 9]) grid[8]![x + glance] = 'e'
  if (lifted) stamp(grid, ['nnnnnnnnn'], 4, 9)
  if (lifted) stamp(grid, ['.', '.'], 4, 8)

  // The face is sewn on, not very straight.
  stamp(grid, MISSING, 8 + shiver, top + 2)
  const muzzle = mood === 'happy' ? ['.wpw.', 'kwwwk', '.kkk.'] : isRipped ? ['.wpw.', 'wkkkw', 'kwwwk'] : ['.wpw.', 'wwkww', '.www.']
  stamp(grid, muzzle, 4 + shiver, top + 4)

  // After a failed test the button comes off and hangs by its thread, and something looks out.
  const drop = isRipped ? Math.min(3, Math.floor(tick / 5)) : 0
  if (drop > 0) {
    stamp(grid, ['nnn', 'nen', 'nnn'], 2 + shiver, top + 2)
    for (let y = 2; y < 2 + drop; y++) grid[top + y]![1 + shiver] = 'k'
  }
  stamp(grid, BUTTON, (drop > 0 ? 0 : 2) + shiver, top + 2 + (drop > 0 ? drop + 1 : 0))
}
