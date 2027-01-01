import { expect, mock, test } from 'claude-code/testing'

import type { Mood } from '../types'
import { TICK, draw } from '../hooks/draw'
import { ARRIVE_FOR, companyAt, friends, MILESTONES, REACT_FOR, type Moment } from '../hooks/friends'
import { GHOSTS, ghostPixels } from '../hooks/ghosts'
import { haunt, reactionAt } from '../hooks/haunt'
import { toPixels } from '../hooks/pixels'

const MOODS = ['awake', 'happy', 'nom', 'asleep'] as const
const ROOM = { margin: 14, pet: 19 }
const CALM: Moment = { reaction: 'calm', tick: 0, since: 0, arrived: 0 }
const BAND = {
  plugin: 'snep',
  component: 'AbovePrompt',
  surface: 'terminal',
  props: {
    hasSurvey: false, isCollapsed: false, isWorking: false, maxRows: 20, bodyColumns: 120,
    scroll: { offset: 0, bodyRows: 20 }, view: {},
  },
} as const

test('every ghost is a clean grid, fully coloured, and like no other', () => {
  const shapes = new Set<string>()
  for (const ghost of GHOSTS) {
    for (const face of [ghost.calm, ghost.worried]) {
      expect(face.length).toBe(ghost.calm.length)
      expect(face.length <= 5).toBe(true)
      for (const line of face) {
        expect(line.length).toBe(ghost.calm[0]!.length)
        for (const pixel of line) if (pixel !== '.') expect(ghost.colors[pixel]).toMatch(/^#[0-9a-f]{6}$/)
      }
      // Nothing adrift: each pixel touches another, if only by a corner.
      face.forEach((line, y) =>
        [...line].forEach((pixel, x) => {
          if (pixel === '.') return
          const around = [-1, 0, 1].flatMap(dy => [-1, 0, 1].map(dx => (dx || dy ? face[y + dy]?.[x + dx] : '.')))
          expect(around.some(p => p !== undefined && p !== '.')).toBe(true)
        }),
      )
    }
    expect(JSON.stringify(ghostPixels(ghost, 'calm'))).not.toBe(JSON.stringify(ghostPixels(ghost, 'worried')))
    shapes.add(ghost.calm.join('/').replace(/[^./]/g, '#'))
  }
  expect(shapes.size).toBe(GHOSTS.length)
  expect(new Set(GHOSTS.map(g => g.bobEvery)).size).toBe(GHOSTS.length)
  expect(new Set(GHOSTS.map(g => g.manner)).size).toBe(4)
})

test('ghosts come at each milestone and never leave', () => {
  expect(MILESTONES.map(m => m.passes)).toEqual([0, 1, 5, 10, 25, 50, 100])
  expect([0, 1, 4, 5, 9, 10, 25, 49, 50, 99, 100, 9999].map(n => companyAt(n).ghosts)).toEqual([0, 1, 1, 2, 2, 3, 3, 3, 5, 5, 8, 8])
  expect([9, 10].map(n => companyAt(n).hasOrbit)).toEqual([false, true])
  expect([24, 25].map(n => companyAt(n).hasAura)).toEqual([false, true])
  expect([49, 50].map(n => companyAt(n).hasMotes)).toEqual([false, true])
  for (let n = 0; n < 300; n++) expect(companyAt(n + 1).ghosts >= companyAt(n).ghosts).toBe(true)
})

test('each ghost keeps its own habits', () => {
  const at = (index: number, moment: Partial<Moment>) => friends(100, { ...CALM, ...moment }, ROOM)[index]!
  const ticks = Array.from({ length: 400 }, (_, tick) => tick)
  const [drip, hush, zip, doze] = [0, 1, 2, 3]

  // The follower goes round to the far side and comes home.
  const xs = ticks.map(tick => at(drip, { tick }).x)
  expect(Math.min(...xs) < ROOM.margin && Math.max(...xs) > ROOM.margin + 12).toBe(true)
  // The shy one is sometimes behind an ear, and mostly not.
  const hidden = ticks.filter(tick => at(hush, { tick }).x < ROOM.margin + ROOM.pet - 3).length
  expect(hidden > 20 && hidden < 250).toBe(true)
  // The excited one turns when a test passes.
  const spins = new Set(ticks.slice(0, 20).map(since => JSON.stringify(at(zip, { reaction: 'happy', since }).pixels)))
  expect(spins.size > 2).toBe(true)
  // The sleepy one settles over its sleeping friend, in front.
  const asleep = at(doze, { reaction: 'asleep', since: 60 })
  expect(asleep.x > ROOM.margin && asleep.x < ROOM.margin + ROOM.pet && asleep.y <= 1 && !asleep.isBehind).toBe(true)
})

test('a new ghost makes an entrance, then is simply there', () => {
  const newest = (since: number, arrived: number) =>
    JSON.stringify(friends(1, { reaction: 'happy', tick: 50, since, arrived }, ROOM)[0])
  expect(newest(2, 1)).not.toBe(newest(2, 0))
  expect(newest(ARRIVE_FOR, 1)).toBe(newest(ARRIVE_FOR, 0))
})

test('reactions are short, and change nothing that lasts', () => {
  expect(reactionAt('nom', 0)).toBe('upset')
  expect(reactionAt('happy', 0)).toBe('happy')
  for (const mood of ['nom', 'happy', 'awake'] as const) expect(reactionAt(mood, REACT_FOR)).toBe('calm')
  expect(reactionAt('asleep', 9999)).toBe('asleep')

  const upset = friends(50, { ...CALM, reaction: 'upset', since: 10 }, ROOM)
  expect(upset.length).toBe(5)
  upset.forEach((p, i) => expect(JSON.stringify(p.pixels)).toBe(JSON.stringify(ghostPixels(GHOSTS[i]!, 'worried'))))
})

for (const isTogether of [false, true])
  test(`Tuffet${isTogether ? ' with the snep' : ''} is five rows that fit, and it moves`, () => {
    for (const mood of MOODS)
      for (const columns of [75, 80, 120, 200]) {
        const looks = new Set<string>()
        for (let tick = 0; tick < 120; tick++) {
          const pet = { mood, passes: 100_000, tick, since: tick }
          const rows = haunt({ tuffet: { ...pet, arrived: 3 }, ...(isTogether && { snep: pet }), columns })
          const widths = rows.map(runs => runs.map(r => r.text).join('').length)
          expect(widths.length).toBe(5)
          expect(Math.max(...widths) <= columns).toBe(true)
          looks.add(JSON.stringify(rows))
        }
        expect(looks.size > 5).toBe(true)
      }
  })

test('side by side, each pet follows its own feelings and its own count', () => {
  const scene = (mood: Mood, passes: number, snepMood: Mood, snepPasses: number) => {
    const rows = haunt({
      tuffet: { mood, passes, tick: 5, since: 5, arrived: 0 },
      snep: { mood: snepMood, passes: snepPasses, tick: 0, since: 0 },
      columns: 200,
    })
    const pixels = toPixels(rows)
    return [pixels.map(l => l.slice(0, 58)), pixels.map(l => l.slice(60))].map(p => JSON.stringify(p))
  }
  const [tuffet, snep] = scene('happy', 5, 'awake', 30)
  expect(scene('nom', 50, 'awake', 30)[1]).toBe(snep)
  expect(scene('nom', 50, 'awake', 30)[0]).not.toBe(tuffet)
  expect(scene('happy', 5, 'asleep', 90)[0]).toBe(tuffet)
  expect(scene('happy', 5, 'asleep', 90)[1]).not.toBe(snep)
  // And the snep is the very one it is on its own.
  expect(snep).toBe(JSON.stringify(toPixels(draw('awake', 30, 200).map(runs => runs.filter(r => !r.isNote)))))
})

test('three modes, two counts, and both outlive the session', async ($, on) => {
  const clock = mock.clock(on)
  const disk = new Map<string, unknown>([['project:/app', { passes: 7, lastRun: 'pass' }]])
  on('store.get', (_, e) => ({ value: disk.get(e.key) }) as never)
  on('store.set', (_, e) => {
    disk.set(e.key, e.value)
    return { value: undefined } as never
  })
  let answer: { result: unknown; text: string; isError?: true } = { result: {}, text: '1 passed' }
  on('session.root', () => ({ value: '/app' }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('command.register', () => ({ value: { command: 'snep' } }))
  on('prompt.submit', (_, e) => ({ text: e.text }))
  on('tool.call', () => answer as never)
  const start = () => $.session.start({ cwd: '/app', surface: 'terminal', isInteractive: true })
  const mode = (args: string) => $.command.run({ command: 'snep', args } as never)
  const pytest = () => $.tool.call({ tool: 'Bash', command: 'pytest' })
  const saved = () => [disk.get('project:/app'), disk.get('tuffet:/app')]

  await start()
  const ui = await $.ui.mount({ ...BAND })
  const shows = async (where: string, text: RegExp) =>
    (await ui.find({ type: 'Text', text, in: where } as never)) !== undefined

  await mode('snep')
  await pytest()
  expect(await shows('snep-happy', /^ 8 passing runs/)).toBe(true)
  expect(saved()).toEqual([{ passes: 8, lastRun: 'pass' }, undefined]) // Tuffet was not out

  await mode('tuffet')
  await pytest()
  expect(await shows('tuffet', /^ 1 passing run$/)).toBe(true)
  expect(await shows('tuffet', /a friend came!/)).toBe(true)
  await ui.advance(TICK * (REACT_FOR + 2))
  expect(await shows('tuffet', /passing/)).toBe(false) // calm again, by itself

  await pytest() // the same mood twice still gets its own small party
  expect(await shows('tuffet', /^ 2 passing runs$/)).toBe(true)
  expect(await shows('tuffet', /friend/)).toBe(false)

  answer = { result: {}, text: '1 failed', isError: true }
  await pytest()
  expect(await shows('tuffet', /squelch/)).toBe(true)
  await ui.advance(TICK * (REACT_FOR + 2))
  expect(await shows('tuffet', /squelch/)).toBe(false)
  expect(saved()[1]).toEqual({ passes: 2 }) // a failure takes nothing

  answer = { result: {}, text: '1 passed' }
  await mode('together')
  await pytest()
  expect(await ui.find({ type: 'Client', key: 'together' } as never)).toBeDefined()
  expect(saved()).toEqual([{ passes: 11, lastRun: 'pass' }, { passes: 3 }])

  await clock.advance(11 * 60_000)
  await ui.unmount()

  await start() // another day
  await mode('tuffet')
  const later = await $.ui.mount({ ...BAND })
  await pytest()
  expect(await later.find({ type: 'Text', text: /^ 4 passing runs$/, in: 'tuffet' } as never)).toBeDefined()
  await later.unmount()
})

test('it draws on every surface', async ($, on) => {
  mock.clock(on)
  mock.store(on, { who: 'together', 'tuffet:/app': { passes: 99 } })
  on('session.root', () => ({ value: '/app' }))
  on('tool.call', () => ({ result: {}, text: '1 passed' }) as never)
  for (const who of ['tuffet', 'together']) {
    await $.command.run({ command: 'snep', args: who } as never)
    await $.tool.call({ tool: 'Bash', command: 'pytest' })
    for (const surface of ['terminal', 'desktop', 'vscode', 'mobile'] as const) {
      const ui = await $.ui.mount({ ...BAND, surface } as never)
      const where = surface === 'terminal' || surface === 'desktop' ? { in: who } : {}
      expect(await ui.find({ type: 'Text', text: /▀/, ...where } as never)).toBeDefined()
      await ui.unmount()
    }
  }
})
