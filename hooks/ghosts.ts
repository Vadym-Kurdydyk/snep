// The little ghosts that keep a lonely pet company. Each has its own shape, colours and habits.

/** How a ghost spends its time. See `friends.ts` for what each one does. */
export type Manner = 'follower' | 'shy' | 'excited' | 'sleepy'

export type Ghost = {
  name: string
  manner: Manner
  colors: Record<string, string>
  calm: string[]
  worried: string[]
  /** Where it likes to be: which side, how far out (0 to 1) and how high. */
  home: { side: 'left' | 'right'; out: number; y: number }
  /** Ticks for one bob, and between blinks. All different, so they never move as one. */
  bobEvery: number
  blinkEvery: number
}

const INK = '#2b2638'

/** In the order they arrive. */
export const GHOSTS: Ghost[] = [
  {
    name: 'Drip',
    manner: 'follower',
    colors: { a: '#a9dccb', b: '#6fa898', h: '#e2f7ee', e: INK },
    calm: ['..h..', '.haa.', 'aeaea', 'aaaab', 'a.a.b'],
    worried: ['.....', '.haa.', 'aaaaa', 'aeaeb', '.a.b.'],
    home: { side: 'left', out: 0.05, y: 1 },
    bobEvery: 34,
    blinkEvery: 41,
  },
  {
    name: 'Hush',
    manner: 'shy',
    colors: { a: '#c3b1e6', b: '#8d7bb8', h: '#e6dcf8', r: '#e39ab8', e: INK },
    calm: ['.haa.', 'aeaea', 'raaar', '.a.b.'],
    worried: ['.haa.', 'aaaaa', 'hhahh', '.a.b.'], // hands over its eyes
    home: { side: 'right', out: 0.05, y: 0 },
    bobEvery: 46,
    blinkEvery: 29,
  },
  {
    name: 'Zip',
    manner: 'excited',
    colors: { a: '#f2b48a', b: '#c07a58', h: '#ffe0c2', m: '#8a3f3a', e: INK },
    calm: ['h.aaa.h', 'aaeaeaa', '.aamaa.', '..aab..', '...b...'],
    worried: ['..aaa..', '.aeaea.', '.aamaa.', 'h.aab.h', '...b...'],
    home: { side: 'right', out: 0.2, y: 5 },
    bobEvery: 13,
    blinkEvery: 37,
  },
  {
    name: 'Doze',
    manner: 'sleepy',
    colors: { a: '#93b8e4', b: '#5f80b4', h: '#cfe2f8', e: INK },
    calm: ['..haa..', '.haaaa.', 'aeeaeeb', '.aaaab.'],
    worried: ['..haa..', '.haaaa.', 'aaeaeab', '.aaaab.'],
    home: { side: 'left', out: 0.05, y: 6 },
    bobEvery: 62,
    blinkEvery: 53,
  },
  {
    name: 'Sprig',
    manner: 'follower',
    colors: { a: '#ece0a6', b: '#b8a566', h: '#fbf5d6', l: '#86bf6c', e: INK },
    calm: ['.ll..', '.hal.', 'aeaea', 'aaaab', '.a.b.'],
    worried: ['.....', 'lhaa.', 'laaaa', 'aeaeb', '.a.b.'],
    home: { side: 'right', out: 0.95, y: 0 },
    bobEvery: 39,
    blinkEvery: 47,
  },
  {
    name: 'Ribbon',
    manner: 'shy',
    colors: { a: '#eba6bf', b: '#b56d8c', h: '#fbd9e5', r: '#d8507e', e: INK },
    calm: ['r.r..', '.raa.', 'aeaea', 'aaaab', '.a.ab'],
    worried: ['.....', 'rraa.', 'aaaaa', 'aeaeb', '.a.b.'],
    home: { side: 'left', out: 1, y: 5 },
    bobEvery: 51,
    blinkEvery: 33,
  },
  {
    name: 'Pip',
    manner: 'excited',
    colors: { a: '#f5e27a', b: '#c4a640', h: '#fff6c4', e: INK },
    calm: ['.ha.', 'aeea', 'aaab', 'a..b'], // one big eye
    worried: ['....', '.ha.', 'aeea', '.ab.'],
    home: { side: 'right', out: 1, y: 6 },
    bobEvery: 17,
    blinkEvery: 23,
  },
  {
    name: 'Gran',
    manner: 'follower',
    colors: { a: '#cfcbd6', b: '#918b9e', h: '#f7f5fa', e: INK },
    calm: ['..aaa..', '.aaaaa.', 'aaeaeaa', 'hhhbhhh', '.aa.ab.'],
    worried: ['.......', '.aaaaa.', 'aaeaeaa', '.hbbbh.', 'haa.abh'],
    home: { side: 'left', out: 1, y: 0 },
    bobEvery: 71,
    blinkEvery: 59,
  },
]

export type Pixels = string[][] // a colour, or '' for nothing

/** One ghost in colour. `turn` runs from 0 to 1 through one spin on the spot. */
export function ghostPixels(ghost: Ghost, face: 'calm' | 'worried', isBlinking = false, turn = 0): Pixels {
  const facing = Math.cos(2 * Math.PI * turn)
  return ghost[face].map(line => {
    const width = line.length
    const middle = (width - 1) / 2
    return Array.from({ length: width }, (_, x) => {
      // Squeezed towards its middle as it turns, so it looks round and not flat.
      const from = Math.round(middle + (x - middle) / (Math.abs(facing) < 0.3 ? 0.3 : facing))
      const pixel = line[from] ?? '.'
      const isHidden = pixel === 'e' && (isBlinking || facing < 0)
      return ghost.colors[isHidden ? (facing < 0 ? 'a' : 'b') : pixel] ?? ''
    })
  })
}
