import type { Reaction } from './friends'
import type { Pixels } from './ghosts'

// Tuffet is a lump of moss from a lonely bog, with two crooked twigs, one in flower, and a tail of
// braided grass. It has a dark peaty face and eyes like lamps.
export const TUFFET_COLORS: Record<string, string> = {
  m: '#7fa65a', // moss
  l: '#b9d47e', // moss in the light
  d: '#4f7542', // moss in shadow
  p: '#4a382e', // peat, its face
  e: '#ffd977', // eyes
  s: '#d2b873', // dry grass, its tail
  t: '#a67f58', // twigs, toes, closed eyes
  w: '#f2b9cf', // the flower
  k: '#d98a78', // mouth
}

export const TUFFET_WIDTH = 19
const HEIGHT = 10

/** Every picture of it, whole. Nothing is shared, as its outline changes with its mood. */
export const TUFFET = {
  awake: [
    '..t..t.........w...',
    '...tt.........wew..',
    '....t.mllm...t.w...',
    '..mmtllllmmmmtmm...',
    '.mmllllmmmmmmmmmd..',
    '.mmllpppppppmmmmd..',
    'mmmppeepppeeppmmdd.',
    'mmmppeepppeeppmmdd.',
    'mdmmppppkppppmmdmd.',
    'd.mdttmmdmmttdmd.d.',
  ],
  // Breathing in: the twigs lean out and the moss fluffs up.
  breath: [
    '.t..t...........w..',
    '..tt..mllm.....wew.',
    '...tmlllllmmm.t.w..',
    '..mmtlllmmmmmtmmm..',
    '.mmllllmmmmmmmmmdd.',
    'mmmllpppppppmmmmdd.',
    'mmmppeepppeeppmmdd.',
    'mmmppeepppeeppmmddd',
    'mdmmppppkppppmmdmdd',
    'd.mdttmmdmmttdmd.d.',
  ],
  blink: [
    '..t..t.........w...',
    '...tt.........wew..',
    '....t.mllm...t.w...',
    '..mmtllllmmmmtmm...',
    '.mmllllmmmmmmmmmd..',
    '.mmllpppppppmmmmd..',
    'mmmpppppppppppmmdd.',
    'mmmpptttpptttpmmdd.',
    'mdmmppppkppppmmdmd.',
    'd.mdttmmdmmttdmd.d.',
  ],
  crouch: [
    '...................',
    '...................',
    '...................',
    '.t...t.........w...',
    '..ttt.mlllm...wew..',
    '.mmmtllllmmmmtmwm..',
    'mmlllppppppppmmmdd.',
    'mmmppeppppppeppmmdd',
    'mmmpepeppkpepepmddd',
    'dmttttmmdmmttttmddd',
  ],
  stretch: [
    '..t.t..mll.....w...',
    '...tt.llllmm..wew..',
    '....tlllmmmmmt.w...',
    '...mmllmmmmmmmm....',
    '..mmlpppppppmmmd...',
    '..mppeppppeppmmd...',
    '..mpepeppepepmmd...',
    '..mmpppkkppppmmd...',
    '..dmmppppppmmmdd...',
    '...dttmdmmdttmd....',
  ],
  hop: [
    't..t...mllm.....w..',
    '.ttt.llllmmmm..wew.',
    '..mmtllmmmmmmtmmw..',
    '.mmllpppppppppmmdd.',
    'mmmppeppppppeppmmdd',
    'mmmpepeppppepepmmdd',
    '.dmmpppkkkkpppmmdd.',
    '..ddmmmmkkmmmmddd..',
    '....tt.d..d.tt.....',
    '...................',
  ],
  upset: [
    '...................',
    '...................',
    '.....mlmm..........',
    '...mllllmmmm.......',
    '..tmlllmmmmmmm.....',
    '.tmmpppppppmmmmt...',
    't.mpppeppeppppmmt..',
    't.mppeeppeeppmmmdw.',
    'mmmmpppkkpppppmdwew',
    'dmdmmpkppkppmmdmdw.',
  ],
  shiver: [
    '...................',
    '...................',
    '...................',
    '....mlllmm.........',
    '..tmllllmmmmmm.....',
    '.tmmpppppppmmmmt...',
    't.mpppeppeppppmmt..',
    't.mppeeppeeppmmmdw.',
    'mmmmpppkkpppppmdwew',
    'dmdmmpkppkppmmdmdw.',
  ],
  asleep: [
    '...................',
    '...................',
    '...................',
    '...................',
    '...................',
    '.......mllmm.......',
    '....mlllllmmmmm....',
    'tt.mmllppppppmmmdw.',
    '.ttmmlpttppttpmmwew',
    'mmdmmmmppppppmdmdw.',
  ],
  sigh: [
    '...................',
    '...................',
    '...................',
    '...................',
    '......mlllmm.......',
    '....mlllllmmmmm....',
    '..mmmllllmmmmmmmd..',
    'ttmmmllppppppmmmdw.',
    '.ttmmlpttppttpmmwew',
    'mmdmmmmppppppmdmdw.',
  ],
} satisfies Record<string, string[]>

/** Braided grass. Any number of these in a row make one unbroken plait. */
export const TAIL = [
  '.ll..s', //
  'lsslss',
  'sstslt',
  'tt..tt',
]

const TAIL_FROM = 16 // tucked in under the moss
const TIP = ['..', 'sl', 't.', '..']
const TAIL_LENGTH = TAIL[0]!.length * 2 + TIP[0]!.length
/** How far the tail reaches past the body. */
export const TUFFET_TAIL = TAIL_FROM + TAIL_LENGTH - TUFFET_WIDTH

type Picture = keyof typeof TUFFET

// Two ticks or more each: gather, spring, hang in the air, land.
const HOP: Picture[] = ['crouch', 'crouch', 'stretch', 'stretch', 'hop', 'hop', 'hop', 'hop', 'stretch', 'crouch', 'crouch', 'awake']
const BREATH_EVERY = 26
const BLINK_EVERY = 43

/** Which picture to show. `since` counts from when this feeling began. */
export function pictureAt(reaction: Reaction, tick: number, since: number): Picture {
  if (reaction === 'happy') return HOP[since % HOP.length]!
  if (reaction === 'upset') return since < 2 ? 'crouch' : since % 9 < 3 ? 'shiver' : 'upset'
  if (reaction === 'asleep') return since < 5 ? 'blink' : tick % 32 < 18 ? 'asleep' : 'sigh'
  if (since < 3 || tick % BLINK_EVERY >= BLINK_EVERY - 2) return 'blink' // also as it wakes
  return tick % BREATH_EVERY < 15 ? 'awake' : 'breath'
}

/** How far up each bit of tail is. The root stays put and the tip moves most. */
function tailLift(reaction: Reaction, tick: number, i: number): number {
  if (reaction === 'asleep' || reaction === 'upset') return 0
  const every = reaction === 'happy' ? 10 : 40
  const sway = (1 + Math.sin((2 * Math.PI * tick) / every - i * 0.35)) / 2
  return Math.round(Math.min(1, i / 7) * (reaction === 'happy' ? 2 : 1.4) * sway)
}

/** Tuffet and its tail, as ten rows of colours. */
export function drawTuffet(reaction: Reaction, tick: number, since: number): Pixels {
  const pixels: Pixels = Array.from({ length: HEIGHT }, () => Array<string>(TUFFET_WIDTH + TUFFET_TAIL).fill(''))
  const put = (pixel: string | undefined, x: number, y: number) => {
    const color = TUFFET_COLORS[pixel ?? '.']
    if (color && pixels[y]) pixels[y][x] = color
  }

  const picture = pictureAt(reaction, tick, since)
  const top = HEIGHT - TAIL.length - (picture === 'hop' ? 1 : 0)
  TAIL.forEach((line, y) => {
    const plait = line + line + TIP[y]!
    for (let i = 0; i < plait.length; i++) put(plait[i], TAIL_FROM + i, top + y - tailLift(reaction, tick, i))
  })
  TUFFET[picture].forEach((line, y) => [...line].forEach((pixel, x) => put(pixel, x, y)))
  return pixels
}
