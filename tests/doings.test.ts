import { expect, mock, test } from 'claude-code/testing'

import type { Act, Doing } from '../types'
import { ACT_TICKS, actNow, follow, IDLE, isFrozen, startClock, step, type Clock } from '../hooks/doings'
import { haunt } from '../hooks/haunt'
import { look } from '../hooks/look'

const ACTS = Object.keys(ACT_TICKS) as Act[]
const BAND = {
  plugin: 'snep',
  component: 'AbovePrompt',
  surface: 'terminal',
  props: {
    hasSurvey: false, isCollapsed: false, isWorking: false, maxRows: 20, bodyColumns: 120,
    scroll: { offset: 0, bodyRows: 20 }, view: {},
  },
} as const

const clockAt = (doing: Partial<Doing>, ticks: number): Clock => ({ doing: { ...IDLE, ...doing }, act: ticks, work: ticks, ask: ticks, help: doing.helpers ? ticks : 9999 })
const scene = (who: 'snep' | 'psnep' | 'tuffet' | 'together', columns: number, clock?: Clock) => {
  const pet = { mood: 'awake', passes: 30, tick: 5, since: 60 } as const
  if (who === 'snep' || who === 'psnep') return look(who, 'awake', 30, columns, 5, 0, clock)
  return haunt({ tuffet: { ...pet, arrived: 0 }, ...(who === 'together' && { snep: pet }), columns, ...(clock && { clock }) })
}
const PETS = ['snep', 'psnep', 'tuffet', 'together'] as const

test('every act shows on every pet, fits, and is over in time', () => {
  for (const who of PETS)
    for (const columns of [75, 120]) {
      const plain = JSON.stringify(scene(who, columns))
      const doings: Partial<Doing>[] = [...ACTS.map(act => ({ act })), { isAsking: true }, { isWorking: true }, { helpers: 1 }, {}]
      for (const doing of doings)
        for (let t = 0; t < 92; t += 4) {
          const rows = scene(who, columns, clockAt(doing, t))
          expect(rows.length).toBe(5)
          expect(Math.max(...rows.map(runs => runs.map(r => r.text).join('').length)) <= columns).toBe(true)
        }
      for (const act of ACTS) {
        expect(JSON.stringify(scene(who, columns, clockAt({ act }, 8)))).not.toBe(plain)
        expect(JSON.stringify(scene(who, columns, clockAt({ act }, ACT_TICKS[act])))).toBe(plain)
      }
    }
})

test('a question comes before everything else, and hiding before that', () => {
  const asking = clockAt({ isAsking: true }, 20)
  const both = clockAt({ isAsking: true, act: 'hat', isWorking: true }, 20)
  expect(JSON.stringify(scene('snep', 120, both))).toBe(JSON.stringify(scene('snep', 120, asking)))
  expect(JSON.stringify(look('snep', 'awake', 30, 120, 5, 1, both))).toBe(JSON.stringify(look('snep', 'awake', 30, 120, 5, 1)))
  // Asleep, it does nothing but ask.
  expect(JSON.stringify(look('snep', 'asleep', 30, 120, 50, 0, clockAt({ act: 'hat' }, 20)))).toBe(JSON.stringify(look('snep', 'asleep', 30, 120, 50)))
  expect(JSON.stringify(look('snep', 'asleep', 30, 120, 50, 0, asking))).not.toBe(JSON.stringify(look('snep', 'asleep', 30, 120, 50)))
})

test('the clock restarts only what is new, and a stop holds still', () => {
  let clock = startClock(IDLE)
  for (let i = 0; i < 50; i++) clock = step(clock)
  clock = follow(clock, { ...IDLE, act: 'stop', beat: 1 })
  expect([clock.act, clock.work]).toEqual([0, 50])
  expect(isFrozen(clock)).toBe(true)
  for (let i = 0; i < ACT_TICKS.stop; i++) clock = step(clock)
  expect(isFrozen(clock)).toBe(false)
  expect(actNow(follow(clock, { ...clock.doing, beat: 2 }))).toBe('stop') // the same again
})

test('each event in a session has its own act', async ($, on) => {
  const clock = mock.clock(on)
  mock.store(on)
  let reply: object = { result: {}, text: '' }
  on('session.root', () => ({ value: '/app' }))
  on('tool.call', () => reply as never)
  on('turn.start', (_, e) => ({ turnId: e.turnId }))
  on('turn.complete', () => ({ text: '' }) as never)
  const ui = await $.ui.mount({ ...BAND })
  const now = async () => {
    await ui.advance(1)
    const [client] = (await ui.findAll({ type: 'Client' } as never)) as unknown as { props: { props: { doing: Doing } } }[]
    return client!.props.props.doing
  }
  const bash = (command: string) => $.tool.call({ tool: 'Bash', command } as never)
  const ends = (more: object) =>
    $.turn.complete({ turnId: 't', answer: '', reason: 'answer', isAborted: false, durationMs: 5000, ...more } as never)
  const isOver = async () => {
    await clock.advance(15_000)
    expect((await now()).act).toBe(null)
  }

  await bash('git commit -m x')
  expect((await now()).act).toBe('commit')
  await isOver()
  await bash('git push')
  expect((await now()).act).toBe('push')
  await isOver()
  reply = { result: {}, text: 'rejected', isError: true }
  await bash('git push')
  expect((await now()).act).toBe(null) // it did not go

  reply = { result: {}, text: '' }
  await $.tool.call({ tool: 'WebSearch', query: 'moss' } as never)
  expect((await now()).act).toBe('search')
  await isOver()
  const edit = () => $.tool.call({ tool: 'Edit', file_path: '/app/a', old_string: 'a', new_string: 'b' } as never)
  await edit()
  const { act, beat } = await now()
  expect(act).toBe('edit')
  await edit()
  expect((await now()).beat).toBe(beat) // not for every single one
  await isOver()

  await $.turn.start({ text: 'hi', turnId: 't' } as never)
  expect((await now()).isWorking).toBe(true)
  await ends({})
  expect(await now()).toMatchObject({ isWorking: false, act: null }) // too short to stretch
  await ends({ durationMs: 90_000 })
  expect((await now()).act).toBe('stretch')
  await isOver()
  await ends({ reason: 'aborted', isAborted: true })
  expect((await now()).act).toBe('stop')
  await isOver()

  reply = { result: {}, text: '3 passed' }
  await $.tool.call({ tool: 'WebFetch', url: 'https://example.com', prompt: 'x' } as never)
  await bash('pytest')
  expect((await now()).act).toBe(null) // a test result matters more
  await ui.unmount()
})

test('it asks when Claude does, sends helpers out, and tries on hats', async ($, on) => {
  const clock = mock.clock(on)
  mock.store(on)
  on('session.root', () => ({ value: '/app' }))
  on('tool.call', () => ({ result: {}, text: '' }) as never)
  for (const event of ['PermissionRequest', 'SubagentStart', 'SubagentStop', 'PostModelSwitch', 'SessionStart'] as const)
    on(`classic.${event}` as 'classic.SubagentStart', () => ({}))
  const ui = await $.ui.mount({ ...BAND })
  const now = async () => {
    await ui.advance(1)
    const [client] = (await ui.findAll({ type: 'Client' } as never)) as unknown as { props: { props: { doing: Doing } } }[]
    return client!.props.props.doing
  }
  const raise = $.classic as unknown as Record<string, (e: object) => Promise<unknown>>

  await raise.PermissionRequest!({ tool_name: 'Bash', tool_input: { command: 'ls' } })
  expect((await now()).isAsking).toBe(true)
  await $.tool.call({ tool: 'Bash', command: 'ls' } as never)
  expect((await now()).isAsking).toBe(false)

  await raise.SubagentStart!({ agent_id: 'a', agent_type: 'Explore' })
  await raise.SubagentStart!({ agent_id: 'b', agent_type: 'Explore' })
  expect((await now()).helpers).toBe(2)
  await raise.SubagentStop!({ agent_id: 'a', agent_type: 'Explore', stop_hook_active: false, agent_transcript_path: '' })
  await raise.SubagentStop!({ agent_id: 'b', agent_type: 'Explore', stop_hook_active: false, agent_transcript_path: '' })
  expect((await now()).helpers).toBe(0)

  const model = { from_model: 'a', to_model: 'b', requested_model: 'b', context_tokens: 0, prompt_cache_warm: false, cache_ttl: '5m' }
  await raise.PostModelSwitch!({ ...model, source: 'resume' })
  expect((await now()).act).toBe(null)
  await raise.PostModelSwitch!({ ...model, source: 'command' })
  const { act, hat } = await now()
  expect(act).toBe('hat')
  await clock.advance(15_000)
  expect((await now()).act).toBe(null) // the hat comes off again
  await raise.PostModelSwitch!({ ...model, source: 'picker' })
  expect((await now()).hat).toBe(hat + 1) // and the next one is another
  await clock.advance(15_000)

  await raise.SessionStart!({ source: 'startup' })
  expect((await now()).act).toBe(null)
  await raise.SessionStart!({ source: 'resume' })
  expect((await now()).act).toBe('wave')
  await ui.unmount()
})

test('the question is asked above the permission prompt, where the pet can be seen', async ($, on) => {
  mock.clock(on)
  mock.store(on)
  on('session.root', () => ({ value: '/app' }))
  for (const who of ['snep', 'psnep', 'tuffet', 'together']) {
    await $.command.run({ command: 'snep', args: who } as never)
    const ui = await $.ui.mount({
      plugin: 'snep', component: 'Ask', surface: 'terminal',
      props: { tool: 'Bash', input: { command: 'ls' }, tool_use_id: 't' },
    } as never)
    expect(await ui.find({ type: 'Text', text: /▀/ } as never)).toBeDefined()
    await ui.unmount()
  }
})
