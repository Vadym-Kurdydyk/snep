import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register } from 'claude-code'

import type { Act, Doing, Saved, SavedTuffet, Snep, Tuffet, Who } from '../types'
import { gitDoes, outcome } from './detect'
import { ACT_TICKS, IDLE, stillClock } from './doings'
import { TICK } from './draw'
import { companyAt } from './friends'
import { haunt } from './haunt'
import { look } from './look'
import { picture } from './picture'

const NAP_AFTER = 10 * 60_000
const NEWBORN: Snep = { passes: 0, lastRun: null, mood: 'asleep' }

const snep = atom({ plugin: 'snep', key: 'snep' } as const, NEWBORN)
const ALONE: Tuffet = { passes: 0, mood: 'asleep', beat: 0, arrived: 0 }
const tuffet = atom({ plugin: 'snep', key: 'tuffet' } as const, ALONE)
/** True while the conversation is being compacted. */
const isHiding = atom({ plugin: 'snep', key: 'isHiding' } as const, false)

const doing = atom({ plugin: 'snep', key: 'doing' } as const, IDLE)

const isOff = atom({ plugin: 'snep', key: 'isOff' } as const, false)
const who = atom({ plugin: 'snep', key: 'who' } as const, 'snep' as Who)

const HERE: Record<Who, string> = { snep: 'The snep is', psnep: 'Psnep is', tuffet: 'Tuffet is', together: 'Tuffet and the snep are' }
const isWho = (name: unknown): name is Who => typeof name === 'string' && Object.hasOwn(HERE, name)

/** Tuffet only makes friends while it is out. The snep counts every run, as it always has. */
const isTuffetOut = (chosen: Who) => chosen === 'tuffet' || chosen === 'together'

/** One switch for every project. Read from disk, as another session may have flipped it. */
async function checkSwitch($: EngineInterface): Promise<boolean> {
  const off = (await $.store.get('isOff')) === true
  if (off !== (await read($, isOff))) await update($, isOff, () => off)
  const saved = await $.store.get('who')
  const chosen: Who = isWho(saved) ? saved : 'snep'
  if (chosen !== (await read($, who))) await update($, who, (): Who => chosen)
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

/** Kept apart from the snep's own record, so neither can change the other. */
async function tuffetKey($: EngineInterface) {
  return `tuffet:${await $.session.root()}`
}

async function loadTuffet($: EngineInterface): Promise<SavedTuffet> {
  const passes = Number(((await $.store.get(await tuffetKey($))) as Partial<SavedTuffet> | undefined)?.passes)
  return { passes: Number.isSafeInteger(passes) && passes > 0 ? passes : 0 }
}

let lastActive = 0

/** Any sign of life wakes it. It is still upset if the last test run failed. */
async function wake($: EngineInterface) {
  lastActive = await $.clock.now()
  if ((await read($, tuffet)).mood === 'asleep') await update($, tuffet, (t): Tuffet => ({ ...t, mood: 'awake' }))
  if ((await read($, snep)).mood !== 'asleep') return
  await update($, snep, (s): Snep => ({ ...s, mood: s.lastRun === 'fail' ? 'nom' : 'awake' }))
}

async function react($: EngineInterface, result: 'pass' | 'fail') {
  const before = await load($) // read again: another session may have fed it
  const saved: Saved = { passes: before.passes + (result === 'pass' ? 1 : 0), lastRun: result }
  await $.store.set(await storeKey($), saved)
  await update($, snep, () => ({ ...saved, mood: result === 'pass' ? 'happy' : 'nom' }))
}

async function reactTuffet($: EngineInterface, result: 'pass' | 'fail') {
  const { passes: before } = await loadTuffet($)
  const passes = before + (result === 'pass' ? 1 : 0)
  // A failed run is only felt. It writes nothing, so it can never cost a ghost.
  if (result === 'pass') await $.store.set(await tuffetKey($), { passes } satisfies SavedTuffet)
  const arrived = companyAt(passes).ghosts - companyAt(before).ghosts
  await update($, tuffet, (t): Tuffet => ({ passes, mood: result === 'pass' ? 'happy' : 'nom', beat: t.beat + 1, arrived }))
}

const LONG_TURN = 60_000
const EDIT_AGAIN_AFTER = 20_000
const helpers = new Set<string>() // subagents at work
let lastEdit = -EDIT_AGAIN_AFTER

/** Does something once, and then it is over, whether or not anyone saw it. */
async function act($: EngineInterface, name: Act) {
  if (await read($, isOff)) return
  await update($, doing, (d): Doing => ({ ...d, act: name, beat: d.beat + 1, hat: d.hat + (name === 'hat' ? 1 : 0) }))
  const { beat } = await read($, doing)
  await $.clock.after(ACT_TICKS[name] * TICK + 500, async () => {
    await update($, doing, (d): Doing => (d.beat === beat ? { ...d, act: null } : d))
  })
}

/** Only writes when something is new, as these are called a lot. */
async function set($: EngineInterface, news: Partial<Pick<Doing, 'isWorking' | 'isAsking' | 'helpers'>>) {
  const now = await read($, doing)
  if (Object.entries(news).every(([key, value]) => now[key as keyof typeof news] === value)) return
  await update($, doing, (d): Doing => ({ ...d, ...news }))
}

/** Whoever is out, holding up a question. Narrow enough for most windows. */
async function asking($: EngineInterface) {
  const companion = await read($, who)
  const clock = stillClock({ ...IDLE, isAsking: true })
  const columns = 78
  if (isTuffetOut(companion)) {
    const { passes } = await read($, tuffet)
    return haunt({ tuffet: { passes, mood: 'awake', arrived: 0 }, columns, clock })
  }
  const { passes } = await read($, snep)
  return look(companion === 'psnep' ? 'psnep' : 'snep', 'awake', passes, columns, undefined, 0, clock)
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    const started = await next(e)
    await $.command.register({
      name: 'snep',
      description: 'Turn your companion off or on in every project, or choose one',
      argumentHint: '[snep|psnep|tuffet|together]',
      immediate: true,
    })
    await checkSwitch($)
    const saved = await load($)
    await update($, snep, s => ({ ...saved, mood: s.mood }))
    const savedTuffet = await loadTuffet($)
    await update($, tuffet, (t): Tuffet => ({ ...t, ...savedTuffet }))
    await update($, isHiding, () => false)
    helpers.clear()
    await update($, doing, (d): Doing => ({ ...IDLE, beat: d.beat, hat: d.hat, act: d.act }))
    lastActive = await $.clock.now()

    $.clock.every(60_000, async () => {
      if (await checkSwitch($)) return
      if ((await $.clock.now()) - lastActive < NAP_AFTER) return
      if ((await read($, snep)).mood !== 'asleep') await update($, snep, (s): Snep => ({ ...s, mood: 'asleep' }))
      if ((await read($, tuffet)).mood !== 'asleep') await update($, tuffet, (t): Tuffet => ({ ...t, mood: 'asleep' }))
    })

    return started
  })

  on('command.run', { command: 'snep' }, async ($, e) => {
    const name = e.args.trim().toLowerCase()
    if (name && !isWho(name)) return { text: 'Try /snep snep, /snep psnep, /snep tuffet or /snep together. /snep alone turns it off or on.', isTextDisplayOnly: true }

    const wasOff = await checkSwitch($)
    if (isWho(name)) {
      await $.store.set('who', name)
      await update($, who, (): Who => name)
    }
    const off = name ? false : !wasOff // choosing one also turns it on
    await $.store.set('isOff', off)
    await update($, isOff, () => off)
    if (!off) await wake($)
    const here = HERE[await read($, who)]
    return { text: off ? `${here} off everywhere. /snep undoes that.` : `${here} here.`, isTextDisplayOnly: true }
  })

  on('prompt.submit', async ($, e, next) => {
    if (!(await checkSwitch($))) await wake($)
    await set($, { isAsking: false })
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
      if (result) {
        await update($, doing, (d): Doing => ({ ...d, act: null })) // the result is what matters now
        await react($, result)
      }
      if (result && isTuffetOut(await read($, who))) await reactTuffet($, result)
      const git = gitDoes(e.command)
      if (!result && git && !ran.isError) await act($, git)
    }
    lastActive = await $.clock.now()
    return ran
  })

  on('turn.start', async ($, e, next) => {
    if (e.agentId === undefined) await set($, { isWorking: true, isAsking: false })
    return next(e)
  })

  on('turn.complete', async ($, e, next) => {
    if (e.agentId === undefined) {
      await set($, { isWorking: false, isAsking: false })
      if (e.isAborted) await act($, 'stop')
      else if (e.reason === 'answer' && e.durationMs >= LONG_TURN) await act($, 'stretch')
      lastActive = await $.clock.now()
    }
    return next(e)
  })

  // Claude needs a yes. It has one when the tool runs, or is done with, or the turn is over.
  on('classic.PermissionRequest', async ($, e, next) => {
    await wake($)
    await set($, { isAsking: true })
    return next(e)
  })
  on('tool.run', async ($, e, next) => {
    await set($, { isAsking: false })
    return next(e)
  })
  on('tool.call', async ($, e, next) => {
    const ran = await next(e)
    await set($, { isAsking: false })
    if (ran.deny !== undefined || ran.isError) return ran
    if (e.tool === 'Edit' || e.tool === 'Write' || e.tool === 'NotebookEdit') {
      const now = await $.clock.now()
      if (now - lastEdit >= EDIT_AGAIN_AFTER) {
        lastEdit = now
        await act($, 'edit')
      }
    }
    return ran
  })
  // Two hooks and not a loop over both names, as that is more than the type checker can take.
  on('tool.call', { tool: 'WebSearch' }, async ($, e, next) => {
    await act($, 'search')
    return next(e)
  })
  on('tool.call', { tool: 'WebFetch' }, async ($, e, next) => {
    await act($, 'search')
    return next(e)
  })

  on('classic.SubagentStart', async ($, e, next) => {
    helpers.add(e.agent_id)
    await set($, { helpers: helpers.size })
    return next(e)
  })
  on('classic.SubagentStop', async ($, e, next) => {
    helpers.delete(e.agent_id)
    await set($, { helpers: helpers.size })
    return next(e)
  })

  on('classic.PostModelSwitch', async ($, e, next) => {
    if (e.source !== 'resume') await act($, 'hat')
    return next(e)
  })
  on('classic.SessionStart', async ($, e, next) => {
    if (e.source === 'resume') {
      await wake($)
      await act($, 'wave')
    }
    return next(e)
  })

  // Everyone hides while the conversation is compacted, by hand or by itself. Work done ahead of time
  // and a subagent's own compaction are not seen, so they do not count.
  on('session.compact', async ($, e, next) => {
    if (e.trigger === 'precompute' || e.agentId || (await read($, isOff))) return next(e)
    await update($, isHiding, () => true)
    try {
      return await next(e)
    } finally {
      await update($, isHiding, () => false)
      lastActive = await $.clock.now()
    }
  })

  // A question takes the place of the prompt, and of what is above it. So the pet asks from the
  // question itself, in one still picture, as nothing may move there.
  on('ui.render', { component: 'Ask' }, async ($, e, next) => {
    if (await read($, isOff)) return next(e)
    const { Box, Text } = $.ui.resolve(e)
    return (
      <Box flexDirection="column">
        {picture({ Box, Text }, await asking($))}
        {await next(e)}
      </Box>
    )
  })
  on('ui.render', { component: 'AskUserQuestion' }, async ($, e, next) => {
    if (await read($, isOff)) return next(e)
    const { Box, Text } = $.ui.resolve(e)
    return (
      <Box flexDirection="column">
        {picture({ Box, Text }, await asking($))}
        {await next(e)}
      </Box>
    )
  })

  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    if (e.props.hasSurvey || (await read($, isOff))) return next(e)

    const { mood, passes } = await read($, snep)
    const companion = await read($, who)
    const columns = e.props.bodyColumns

    const hiding = await read($, isHiding)
    const now = await read($, doing)
    if (isTuffetOut(companion)) {
      const scene = { tuffet: await read($, tuffet), isHiding: hiding, doing: now, columns, ...(companion === 'together' && { snep: { mood, passes } }) }
      if (e.surface !== 'terminal' && e.surface !== 'desktop') return picture($.ui.resolve(e), haunt({ ...scene, depth: hiding ? 1 : 0, clock: stillClock(now) }))
      const { Client } = $.ui.resolve(e)
      return <Client key={companion} module="./haunting.tsx" props={scene} height={5} />
    }

    const plain = companion === 'psnep' ? 'psnep' : 'snep'
    if (e.surface === 'terminal' || e.surface === 'desktop') {
      const { Client } = $.ui.resolve(e)
      return <Client key={`${plain}-${mood}`} module="./moving.tsx" props={{ mood, passes, columns, who: plain, isHiding: hiding, doing: now }} height={5} />
    }

    return picture($.ui.resolve(e), look(plain, mood, passes, columns, undefined, hiding ? 1 : 0, stillClock(now)))
  })
}
