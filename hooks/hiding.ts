import type { Pixels } from './ghosts'

// While the conversation is compacted, everyone finds somewhere to hide: Tuffet sinks into its bog,
// the snep is snowed in, and Psnep gets into a box. Each is drawn over the pet, whatever its mood.

export type Hider = 'snep' | 'psnep' | 'tuffet'

const IN_TICKS = 18
const OUT_TICKS = 12

/** From 0, out in the open, to 1, well hidden. One tick nearer to where it should be. */
export const nextDepth = (depth: number, isHiding: boolean) =>
  Math.max(0, Math.min(1, isHiding ? depth + 1 / IN_TICKS : depth - 1 / OUT_TICKS))

export const HIDING_NOTES: Record<Hider, string> = { snep: ' brrr', psnep: ' nobody here', tuffet: ' blub' }

const HEIGHT = 10

export function hide(who: Hider, pixels: Pixels, depth: number, tick: number): Pixels {
  if (depth <= 0) return pixels
  return { snep: snow, psnep: box, tuffet: bog }[who](pixels, depth, tick)
}

const blank = (width: number): Pixels => Array.from({ length: HEIGHT }, () => Array<string>(width).fill(''))

function dot(pixels: Pixels, x: number, y: number, color: string) {
  const row = pixels[y]
  if (row && x >= 0 && x < row.length) row[x] = color
}

const WATER = '#3d6a66'
const RIPPLE = '#76aca0'
const DEEP = '#2d4d4c'
const LAMPS = '#ffd977' // Tuffet's eyes

/** Down it goes, until only the twigs and the flower show. Two lamps look up through the water. */
function bog(pet: Pixels, depth: number, tick: number): Pixels {
  const width = pet[0]!.length
  const pixels = blank(width)
  // It opens under the body, and spreads to take the tail.
  const spread = Math.min(1, depth * 5)
  const left = Math.round(6 * (1 - spread))
  const right = Math.round(13 + (width - 14) * spread)
  const isPool = (x: number, y: number) => x >= left + (y === 8 ? 0 : 2) && x <= right - (y === 8 ? 0 : 2)

  for (let x = 0; x < width; x++) if (isPool(x, 7)) dot(pixels, x, 7, DEEP)
  const sunk = Math.round(depth * 6)
  for (let y = sunk; y < HEIGHT; y++)
    for (let x = 0; x < width; x++) {
      const color = pet[y - sunk]![x]
      if (color && (y < 8 || !isPool(x, y))) dot(pixels, x, y, color)
    }
  for (const y of [8, 9])
    for (let x = 0; x < width; x++) {
      if (!isPool(x, y)) continue
      const isRipple = y === 8 ? (x + Math.floor(tick / 7)) % 9 < 2 : (x + 30 - Math.floor(tick / 11)) % 11 === 0
      dot(pixels, x, y, isRipple ? RIPPLE : y === 8 ? WATER : DEEP)
    }

  if (depth === 1 && tick % 52 < 36) for (const x of [5, 6, 10, 11]) dot(pixels, x, 8, LAMPS)
  if (depth > 0.4)
    [8, 17, 23].forEach((x, i) => {
      const age = (tick + i * 13) % 37
      if (age < 12) dot(pixels, x + (age % 6 < 3 ? 0 : 1), 7 - Math.floor(age / 4), RIPPLE)
    })
  return pixels
}

const SNOW = ['#f7fafc', '#dfe8f1', '#c3d1e0', '#a9bbd0']
const BODY = 26

/** It snows until there is only a drift, two ears and the tip of a tail. */
function snow(pet: Pixels, depth: number, tick: number): Pixels {
  const pixels = pet.map(line => [...line])
  const width = pet[0]!.length

  const flakes = Math.ceil(width / 5)
  for (let i = 0; i < flakes; i++) {
    const fallen = Math.floor(tick / 2) + i * 7
    const drift = Math.floor(fallen / HEIGHT) * 5
    dot(pixels, (i * 11 + drift + (fallen % 4 < 2 ? 0 : 1)) % width, fallen % HEIGHT, SNOW[i % 2]!)
  }

  for (let x = 0; x < width; x++) {
    const isTip = x >= width - 3
    const full = x < BODY ? Math.min(7, 5 + x) : isTip ? 2 : Math.max(4, 7 - (x - BODY) * 0.6)
    const lump = x > 14 && x < BODY ? 0.6 * Math.sin(x * 0.9) + 0.4 : isTip ? 0 : 0.5 * Math.sin(x * 0.7)
    const top = HEIGHT - Math.round(Math.min(8, full + lump) * depth)
    for (let y = top; y < HEIGHT; y++) {
      const shade = y === top ? 0 : Math.min(3, Math.floor((y - top + ((x * 3 + y) % 4 === 0 ? 1 : 0)) / 2.5) + 1)
      dot(pixels, x, y, SNOW[shade]!)
    }
  }

  // Two eyes, now and then, to see whether it is over.
  if (depth === 1 && tick % 56 < 36)
    for (const x of [3, 8]) {
      dot(pixels, x, 5, '#26222c')
      dot(pixels, x + 1, 5, '#6fc9b2')
    }
  return pixels
}

const CARD = '#b98b5c'
const CARD_LIGHT = '#dab27f'
const CARD_DARK = '#8c6440'
const TAPE = '#eadcb8'
const DARK = '#2a2024'
const BOX_WIDTH = 19
const PSNEP_BODY = 17

/** A box comes up round it, it ducks in, and the lid shuts. The tail does not fit. */
function box(pet: Pixels, depth: number, tick: number): Pixels {
  const width = Math.max(BOX_WIDTH, pet[0]!.length)
  const pixels = blank(width)
  const tall = Math.round(7 * Math.min(1, depth * 2))
  const ducked = Math.round(9 * Math.max(0, depth * 2 - 1))
  const top = HEIGHT - tall

  pet.forEach((line, y) =>
    line.forEach((color, x) => {
      if (color) dot(pixels, x, x < PSNEP_BODY ? y + ducked : y, color)
    }),
  )
  for (let y = top; y < HEIGHT; y++)
    for (let x = 0; x < BOX_WIDTH; x++) {
      const isEdge = x === BOX_WIDTH - 1 || y === HEIGHT - 1
      dot(pixels, x, y, isEdge ? CARD_DARK : x === 0 ? CARD_LIGHT : CARD)
    }

  if (depth < 1) {
    // The flaps stand open.
    for (const x of [0, 1, BOX_WIDTH - 2, BOX_WIDTH - 1]) dot(pixels, x, top - 1, CARD_LIGHT)
    for (const x of [0, BOX_WIDTH - 1]) dot(pixels, x, top - 2, CARD_LIGHT)
  } else {
    for (let x = 0; x < BOX_WIDTH; x++) dot(pixels, x, top - 1, CARD_LIGHT)
    for (const y of [top - 1, top, top + 1]) for (const x of [8, 9, 10]) dot(pixels, x, y, TAPE)
  }
  if (tall < 7) return pixels

  // A handle to look out of.
  for (const y of [6, 7]) for (let x = y === 6 ? 5 : 6; x <= (y === 6 ? 13 : 12); x++) dot(pixels, x, y, DARK)
  const glance = [0, 1, 0, -1][Math.floor(tick / 18) % 4]!
  if (depth === 1 && tick % 41 < 38) for (const x of [7, 11]) dot(pixels, x + glance, 6, '#9ff0d0')
  return pixels
}
