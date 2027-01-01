import { toRows, type Run } from './draw'
import type { Pixels } from './ghosts'

/** Rows of half-blocks back into pixels, all rows the same width, so more can be drawn over them. */
export function toPixels(rows: Run[][]): Pixels {
  const pixels: Pixels = Array.from({ length: rows.length * 2 }, () => [])
  rows.forEach((runs, y) => {
    for (const { text, color = '', backgroundColor = '', isNote } of runs)
      for (const character of isNote ? '' : text) {
        pixels[y * 2]!.push(character === '▀' ? color : '')
        pixels[y * 2 + 1]!.push(character === '▀' ? backgroundColor : character === '▄' ? color : '')
      }
  })
  const width = Math.max(...pixels.map(line => line.length))
  return pixels.map(line => [...line, ...Array<string>(width - line.length).fill('')])
}

/** Pixels that are already colours, as rows of half-blocks. */
export function fromPixels(pixels: Pixels, notes: string[] = []): Run[][] {
  return toRows(pixels, Object.fromEntries(pixels.flat().filter(Boolean).map(c => [c, c])), notes)
}
