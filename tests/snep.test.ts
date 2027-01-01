import { expect, mock, test } from 'claude-code/testing'

import { CURLED_BY, TICK, draw, poseAt, tailLength } from '../hooks/draw'
import { look } from '../hooks/look'

const BAND = {
  plugin: 'snep',
  component: 'AbovePrompt',
  props: {
    hasSurvey: false, isCollapsed: false, isWorking: false, maxRows: 20, bodyColumns: 100,
    scroll: { offset: 0, bodyRows: 20 }, view: {},
  },
} as const

test('every mood is five rows that fit', () => {
  for (const mood of ['happy', 'nom', 'asleep', 'awake'] as const)
    for (const passes of [0, 1, 50, 100_000])
      for (const columns of [60, 80, 200]) {
        const rows = draw(mood, passes, columns)
        expect(rows.length).toBe(5)
        for (const runs of rows) expect(runs.map(r => r.text).join('').length <= columns).toBe(true)
      }
})

test('the tail only ever grows, and a narrow window keeps a stub', () => {
  for (let n = 0; n < 500; n++) expect(tailLength(n + 1, 200) >= tailLength(n, 200)).toBe(true)
  expect(tailLength(1, 200) > tailLength(0, 200)).toBe(true)
  expect(tailLength(500, 20)).toBe(4)
})

test('it blinks, swishes and rests, and never jumps out of its rows', () => {
  const heads = new Set<string>()
  let moving = 0
  for (let tick = 0; tick < 1000; tick++) {
    const pose = poseAt('awake', tick)
    heads.add(pose.head)
    if (pose.swish > 0) moving++
    const rows = draw('awake', 100_000, 200, pose)
    expect(rows.length).toBe(5)
    if (tick >= CURLED_BY) expect(poseAt('asleep', tick).curl).toBe(1)
  }
  expect([...heads].sort()).toEqual(['awake', 'blink'])
  expect(moving > 100 && moving < 500).toBe(true)
  expect(JSON.stringify(draw('awake', 30, 100, poseAt('awake', 15)))).not.toBe(JSON.stringify(draw('awake', 30, 100)))
})

test('it moves by itself, and holds still when nobody looks', async ($, on) => {
  mock.clock(on)
  mock.store(on)
  on('session.root', () => ({ value: '/app' }))
  on('tool.call', () => ({ result: {}, text: '1 passed' }) as never)
  await $.tool.call({ tool: 'Bash', command: 'pytest' })
  const ui = await $.ui.mount({ ...BAND, surface: 'terminal' })
  const look = async () => JSON.stringify(await ui.drawn({ in: 'snep-happy' }))

  const first = await look()
  await ui.advance(TICK * 15)
  const later = await look()
  expect(later).not.toBe(first)

  await ui.setWindowFocused(false)
  await ui.advance(TICK * 40)
  expect(await look()).toBe(later)
  await ui.unmount()
})

test('/snep turns it off and on, and off means it does nothing', async ($, on) => {
  mock.clock(on)
  mock.store(on)
  on('session.root', () => ({ value: '/app' }))
  on('tool.call', () => ({ result: {}, text: '1 passed' }) as never)
  const ui = await $.ui.mount({ ...BAND, surface: 'terminal' })
  const isShown = async () => (await ui.findAll({ type: 'Client' })).length > 0
  const pytest = () => $.tool.call({ tool: 'Bash', command: 'pytest' })
  const toggle = () => $.command.run({ command: 'snep', args: '' } as never)

  await pytest()
  expect(await isShown()).toBe(true)
  await toggle()
  expect(await isShown()).toBe(false)
  await pytest() // not counted
  await toggle()
  expect(await isShown()).toBe(true)
  await pytest()
  expect(await ui.find({ type: 'Text', text: /^ 2 passing runs/, in: 'snep-happy' })).toBeDefined()
  await ui.unmount()
})

test('the longest tail still draws on every surface', async ($, on) => {
  mock.clock(on)
  mock.store(on, { 'project:/app': { passes: 100_000, lastRun: 'pass' } })
  on('session.root', () => ({ value: '/app' }))
  on('tool.call', () => ({ result: {}, text: '1 passed' }) as never)
  await $.tool.call({ tool: 'Bash', command: 'pytest' })
  for (const surface of ['terminal', 'desktop', 'vscode', 'mobile'] as const) {
    const ui = await $.ui.mount({ ...BAND, surface, props: { ...BAND.props, bodyColumns: 200 } } as never)
    const where = surface === 'terminal' || surface === 'desktop' ? { in: 'snep-happy' } : {}
    expect(await ui.find({ type: 'Text', text: /100001 passing runs/, ...where } as never)).toBeDefined()
    await ui.unmount()
  }
})

test('a day with a snep', async ($, on) => {
  const clock = mock.clock(on)
  mock.store(on, { 'project:/other': { passes: 99, lastRun: 'pass' } })
  let root = '/app'
  let answer: { result: unknown; text: string; isError?: true } = { result: {}, text: '' }
  on('session.root', () => ({ value: root }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('command.register', () => ({ value: { command: 'snep' } }))
  on('prompt.submit', (_, e) => ({ text: e.text }))
  on('tool.call', () => answer as never)

  await $.session.start({ cwd: '/app', surface: 'terminal', isInteractive: true })
  const ui = await $.ui.mount({ ...BAND, surface: 'terminal' })
  const shows = async (mood: string, text: RegExp) =>
    expect(await ui.find({ type: 'Text', text, in: `snep-${mood}` } as never)).toBeDefined()

  await ui.advance(TICK * CURLED_BY)
  await shows('asleep', /z Z$/) // born asleep

  answer = { result: {}, text: '3 passed' }
  await $.tool.call({ tool: 'Bash', command: 'pytest' })
  await shows('happy', /^ 1 passing run$/)

  answer = { result: {}, text: '1 failed', isError: true }
  await $.tool.call({ tool: 'Bash', command: 'pytest' })
  await shows('nom', /nom nom/)

  answer = { result: {}, text: 'a.txt' }
  await $.tool.call({ tool: 'Bash', command: 'ls' })
  await shows('nom', /nom nom/) // other commands do not cheer it up

  await clock.advance(11 * 60_000)
  await ui.advance(TICK * CURLED_BY)
  await shows('asleep', /z Z$/)

  await $.tool.call({ tool: 'Bash', command: 'ls' })
  await shows('nom', /nom nom/) // awake again, still upset

  answer = { result: { backgroundTaskId: 'b1' }, text: 'running' }
  await $.tool.call({ tool: 'Bash', command: 'pytest' })
  await shows('nom', /nom nom/) // no outcome yet

  answer = { result: {}, text: '4 passed' }
  await $.tool.call({ tool: 'Bash', command: 'pytest' })
  await shows('happy', /2 passing runs/)
  await ui.unmount()

  root = '/other'
  await $.tool.call({ tool: 'Bash', command: 'pytest' })
  const other = await $.ui.mount({ ...BAND, surface: 'desktop' } as never)
  expect(await other.find({ type: 'Text', text: /100 passing runs/, in: 'snep-happy' } as never)).toBeDefined()

  root = '/app' // its own count is untouched
  await $.tool.call({ tool: 'Bash', command: 'pytest' })
  expect(await other.find({ type: 'Text', text: /^ 3 passing runs/, in: 'snep-happy' } as never)).toBeDefined()
  await other.unmount()
})

test('psnep fits in five rows and moves', () => {
  for (const who of ['psnep'] as const)
    for (const mood of ['happy', 'nom', 'asleep', 'awake'] as const) {
      for (const columns of [75, 200])
        for (let tick = 0; tick < 100; tick++) {
          const widths = look(who, mood, 100_000, columns, tick).map(runs => runs.map(r => r.text).join('').length)
          expect(widths.length).toBe(5)
          expect(Math.max(...widths) <= columns).toBe(true)
        }
      const looks = new Set(Array.from({ length: 60 }, (_, tick) => JSON.stringify(look(who, mood, 3, 100, tick))))
      if (mood !== 'asleep') expect(looks.size > 1).toBe(true)
    }
})

test('/snep <name> switches, keeps the count, and turns it on', async ($, on) => {
  mock.clock(on)
  mock.store(on)
  on('session.root', () => ({ value: '/app' }))
  on('tool.call', () => ({ result: {}, text: '1 passed' }) as never)
  const ui = await $.ui.mount({ ...BAND, surface: 'terminal' })
  const snep = (args: string) => $.command.run({ command: 'snep', args } as never)
  await $.tool.call({ tool: 'Bash', command: 'pytest' })
  for (const who of ['psnep', 'snep']) {
    await snep('') // off
    await snep(who)
    expect(await ui.find({ type: 'Text', text: /^ 1 passing run/, in: `${who}-happy` } as never)).toBeDefined()
  }
  expect(((await snep('dog')) as { text?: string }).text).toContain('/snep tuffet')
  await ui.unmount()
})
