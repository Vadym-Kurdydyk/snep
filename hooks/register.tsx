import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register } from 'claude-code'

import type { Saved, Snep } from '../types'
import { outcome } from './detect'
import { draw } from './draw'
import { picture } from './picture'

const NAP_AFTER = 10 * 60_000
const NEWBORN: Snep = { passes: 0, lastRun: null, mood: 'asleep' }

const snep = atom({ plugin: 'snep', key: 'snep' } as const, NEWBORN)

const isOff = atom({ plugin: 'snep', key: 'isOff' } as const, false)

/** One switch for every project. Read from disk, as another session may have flipped it. */
async function checkSwitch($: EngineInterface): Promise<boolean> {
  const off = (await $.store.get('isOff')) === true
  if (off !== (await read($, isOff))) await update($, isOff, () => off)
  return off
}

async function storeKey($: EngineInterface) {
  return `project:${await $.session.root()}`
}

async function load($: EngineInterface): Promise<Saved> {
  const saved = (await $.store.get(await storeKey($))) as Partial<Saved> | undefined
  const passes = Number(saved?.passes)
  return {
    passes: Number.isSafeInteger(passes) && passes > 0 ? passes : 0,
    lastRun: saved?.lastRun === 'pass' || saved?.lastRun === 'fail' ? saved.lastRun : null,
  }
}

let lastActive = 0

/** Any sign of life wakes it. It is still upset if the last test run failed. */
async function wake($: EngineInterface) {
  lastActive = await $.clock.now()
  if ((await read($, snep)).mood !== 'asleep') return
  await update($, snep, (s): Snep => ({ ...s, mood: s.lastRun === 'fail' ? 'nom' : 'awake' }))
}

async function react($: EngineInterface, result: 'pass' | 'fail') {
  const before = await load($) // read again: another session may have fed it
  const saved: Saved = { passes: before.passes + (result === 'pass' ? 1 : 0), lastRun: result }
  await $.store.set(await storeKey($), saved)
  await update($, snep, () => ({ ...saved, mood: result === 'pass' ? 'happy' : 'nom' }))
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    const started = await next(e)
    await $.command.register({
      name: 'snep',
      description: 'Turn the snep off or on, in every project',
      immediate: true,
    })
    await checkSwitch($)
    const saved = await load($)
    await update($, snep, s => ({ ...saved, mood: s.mood }))
    lastActive = await $.clock.now()

    $.clock.every(60_000, async () => {
      if (await checkSwitch($)) return
      if ((await $.clock.now()) - lastActive < NAP_AFTER) return
      if ((await read($, snep)).mood === 'asleep') return
      await update($, snep, (s): Snep => ({ ...s, mood: 'asleep' }))
    })

    return started
  })

  on('command.run', { command: 'snep' }, async $ => {
    const off = !(await checkSwitch($))
    await $.store.set('isOff', off)
    await update($, isOff, () => off)
    if (!off) await wake($)
    return { text: off ? 'The snep is off everywhere. /snep brings it back.' : 'The snep is back.', isTextDisplayOnly: true }
  })

  on('prompt.submit', async ($, e, next) => {
    if (!(await checkSwitch($))) await wake($)
    return next(e)
  })

  on('tool.call', { tool: 'Bash' }, async ($, e, next) => {
    if (await read($, isOff)) return next(e)
    await wake($)
    const ran = await next(e)
    // A command moved to the background has no outcome yet.
    const isOngoing = e.run_in_background || (ran.result as { backgroundTaskId?: string } | undefined)?.backgroundTaskId
    if (ran.deny === undefined && !isOngoing) {
      const result = outcome(e.command, ran.text ?? '', ran.isError === true)
      if (result) await react($, result)
    }
    lastActive = await $.clock.now()
    return ran
  })

  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    if (e.props.hasSurvey || (await read($, isOff))) return next(e)

    const { mood, passes } = await read($, snep)
    const columns = e.props.bodyColumns

    if (e.surface === 'terminal' || e.surface === 'desktop') {
      const { Client } = $.ui.resolve(e)
      return <Client key={`snep-${mood}`} module="./moving.tsx" props={{ mood, passes, columns }} height={5} />
    }

    return picture($.ui.resolve(e), draw(mood, passes, columns))
  })
}
