import { expect, mock, test } from 'claude-code/testing'

import { TICK } from '../hooks/draw'
import { haunt } from '../hooks/haunt'
import { nextDepth } from '../hooks/hiding'
import { look } from '../hooks/look'

const BAND = {
  plugin: 'snep',
  component: 'AbovePrompt',
  surface: 'terminal',
  props: {
    hasSurvey: false, isCollapsed: false, isWorking: false, maxRows: 20, bodyColumns: 120,
    scroll: { offset: 0, bodyRows: 20 }, view: {},
  },
} as const
const MESSAGES = [{ role: 'user', text: 'hello', toolUses: [] }]
const MOODS = ['awake', 'happy', 'nom', 'asleep'] as const

test('hiding takes a moment, and so does coming out', () => {
  let depth = 0
  for (let i = 0; i < 9; i++) depth = nextDepth(depth, true)
  expect(depth > 0.3 && depth < 0.7).toBe(true)
  for (let i = 0; i < 30; i++) depth = nextDepth(depth, true)
  expect(depth).toBe(1)
  for (let i = 0; i < 30; i++) depth = nextDepth(depth, false)
  expect(depth).toBe(0)
})

test('hidden or half hidden, in any mood, they stay in five rows that fit', () => {
  for (const mood of MOODS)
    for (const columns of [75, 200])
      for (const depth of [0.05, 0.3, 0.6, 1])
        for (const tick of [0, 17, 45]) {
          const pet = { mood, passes: 900, tick, since: tick }
          const tuffet = { ...pet, arrived: 0 }
          for (const rows of [
            look('snep', mood, 900, columns, tick, depth),
            look('psnep', mood, 900, columns, tick, depth),
            haunt({ tuffet, columns, depth }),
            haunt({ tuffet, snep: pet, columns, depth }),
          ]) {
            expect(rows.length).toBe(5)
            expect(Math.max(...rows.map(runs => runs.map(r => r.text).join('').length)) <= columns).toBe(true)
          }
        }
  expect(JSON.stringify(look('snep', 'awake', 5, 100, 3, 0))).toBe(JSON.stringify(look('snep', 'awake', 5, 100, 3)))
})

for (const [who, where, note] of [['snep', 'snep-awake', /brrr/], ['psnep', 'psnep-awake', /nobody here/], ['tuffet', 'tuffet', /blub/]] as const)
  test(`${who} hides while the conversation is compacted, and comes out after`, async ($, on) => {
    mock.clock(on)
    mock.store(on)
    on('session.root', () => ({ value: '/app' }))
    let finish = () => {}
    let isBroken = false
    on('session.compact', async () => {
      await new Promise<void>(resolve => (finish = resolve))
      if (isBroken) throw new Error('no')
      return { messages: MESSAGES } as never
    })
    const ui = await $.ui.mount({ ...BAND })
    await $.command.run({ command: 'snep', args: who } as never)
    const isHidden = async () => (await ui.find({ type: 'Text', text: note, in: where } as never)) !== undefined
    const settle = async () => {
      await ui.advance(TICK) // the news reaches the drawing first
      await ui.advance(TICK * 30)
    }
    const compact = (more: object) => $.session.compact({ messages: MESSAGES, ...more } as never)

    for (const trigger of ['manual', 'auto']) {
      expect(await isHidden()).toBe(false)
      const done = compact({ trigger })
      await settle()
      expect(await isHidden()).toBe(true)
      finish()
      await done
      await settle()
      expect(await isHidden()).toBe(false)
    }

    // Work nobody sees does not send them running.
    for (const quiet of [{ trigger: 'precompute' }, { trigger: 'auto', agentId: 'a1' }]) {
      const done = compact(quiet)
      await settle()
      expect(await isHidden()).toBe(false)
      finish()
      await done
    }

    // And they come out even if it goes wrong.
    isBroken = true
    const done = Promise.resolve(compact({ trigger: 'manual' })).catch(() => {})
    await settle()
    finish()
    await done
    await settle()
    expect(await isHidden()).toBe(false)
    await ui.unmount()
  })
