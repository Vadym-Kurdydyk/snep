import { expect, test } from 'claude-code/testing'

import { REACT_FOR } from '../hooks/friends'
import { drawTuffet, pictureAt, TAIL, TUFFET, TUFFET_COLORS, TUFFET_TAIL, TUFFET_WIDTH } from '../hooks/tuffet'

const pictures = Object.values(TUFFET)

test('every picture of Tuffet is 19 by 10, fully coloured, with nothing adrift', () => {
  const count = Object.keys(TUFFET_COLORS).length
  expect(count >= 6 && count <= 9).toBe(true)
  for (const picture of pictures) {
    expect(picture.length).toBe(10)
    picture.forEach((line, y) => {
      expect(line.length).toBe(TUFFET_WIDTH)
      ;[...line].forEach((pixel, x) => {
        if (pixel === '.') return
        expect(TUFFET_COLORS[pixel]).toMatch(/^#[0-9a-f]{6}$/)
        const around = [-1, 0, 1].flatMap(dy => [-1, 0, 1].map(dx => (dx || dy ? picture[y + dy]?.[x + dx] : '.')))
        expect(around.some(p => p !== undefined && p !== '.')).toBe(true)
      })
    })
  }
})

test('the five poses differ in outline, and blinking only closes the eyes', () => {
  const outline = (picture: string[]) => picture.join('/').replace(/[^./]/g, '#')
  const { awake, hop, upset, asleep, blink } = TUFFET
  expect(new Set([awake, hop, upset, asleep].map(outline)).size).toBe(4)
  expect(outline(blink)).toBe(outline(awake))
  expect(blink.join('')).not.toContain('e'.repeat(2))
  expect(hop.at(-1)).toBe('.'.repeat(19)) // off the ground
  expect(asleep.findIndex(line => /[^.]/.test(line)) >= 5).toBe(true) // flat
})

test('the tail is a 6 by 4 piece, and goes on without a gap', () => {
  expect(TAIL.length).toBe(4)
  for (const line of TAIL) {
    expect(line.length).toBe(6)
    for (const pixel of line) if (pixel !== '.') expect(TUFFET_COLORS[pixel]).toBeDefined()
  }
  for (const y of [1, 2]) expect(TAIL[y]).not.toContain('.') // the plait never breaks
})

test('it breathes, blinks, hops, slumps and sleeps', () => {
  const seen = (reaction: Parameters<typeof pictureAt>[0], from = 0) =>
    [...new Set(Array.from({ length: 200 }, (_, t) => pictureAt(reaction, t, t + from)))].sort()
  expect(seen('calm')).toEqual(['awake', 'blink', 'breath'])
  expect(seen('happy')).toEqual(['awake', 'crouch', 'hop', 'stretch'])
  expect(seen('upset', 2)).toEqual(['shiver', 'upset'])
  expect(seen('asleep', 5)).toEqual(['asleep', 'sigh'])
  // With reduced motion there is one picture for each, and it is the right one.
  const still = (['calm', 'happy', 'upset', 'asleep'] as const).map(r => pictureAt(r, 0, REACT_FOR / 2))
  expect(still).toEqual(['awake', 'hop', 'upset', 'asleep'])
  for (const reaction of ['calm', 'happy', 'upset', 'asleep'] as const)
    for (let t = 0; t < 100; t++) {
      const pixels = drawTuffet(reaction, t, t)
      expect(pixels.length).toBe(10)
      for (const line of pixels) expect(line.length).toBe(TUFFET_WIDTH + TUFFET_TAIL)
    }
})
