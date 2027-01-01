import { GHOSTS, ghostPixels, type Ghost, type Pixels } from './ghosts'

/** Passing runs needed for each step, and how many ghosts have come by then. They never leave. */
export const MILESTONES = [
  { passes: 0, ghosts: 0 },
  { passes: 1, ghosts: 1 },
  { passes: 5, ghosts: 2 },
  { passes: 10, ghosts: 3, hasOrbit: true },
  { passes: 25, ghosts: 3, hasOrbit: true, hasAura: true },
  { passes: 50, ghosts: 5, hasOrbit: true, hasAura: true, hasMotes: true },
  { passes: 100, ghosts: GHOSTS.length, hasOrbit: true, hasAura: true, hasMotes: true },
] as const

export type Company = { ghosts: number; hasOrbit: boolean; hasAura: boolean; hasMotes: boolean }

/** Who and what has gathered after this many passing runs. */
export function companyAt(passes: number): Company {
  const reached = MILESTONES.findLast(m => passes >= m.passes) ?? MILESTONES[0]
  return { hasOrbit: false, hasAura: false, hasMotes: false, ...reached }
}

/** `reaction` is short and is never saved. Everything permanent comes from the number of passes. */
export type Reaction = 'calm' | 'happy' | 'upset' | 'asleep'

export const REACT_FOR = 32 // ticks, about 4 seconds
export const ARRIVE_FOR = 26
const ARRIVE_APART = 7

export type Moment = {
  reaction: Reaction
  tick: number // since the pet was first drawn
  since: number // since this reaction began
  arrived: number // how many of the ghosts came with the last passing run
}

/**
 * The room there is: `margin` pixels of air, the pet, its tail if it has one, and `margin` again.
 * `hideY` is how high the shy ones are when they hide behind it.
 */
export type Room = { margin: number; pet: number; tail?: number; hideY?: number }

export type Placed = { ghost: Ghost; pixels: Pixels; x: number; y: number; isBehind: boolean }

const HEIGHT = 10
const wave = (tick: number, every: number, offset = 0) => Math.sin(2 * Math.PI * (tick / every + offset))
const mix = (from: number, to: number, amount: number) => from + (to - from) * amount
const within = (n: number, most: number) => Math.max(0, Math.min(most, n))
/** In over a few ticks, and out again before the reaction ends. */
const swell = (since: number) => within(Math.min(since / 6, (REACT_FOR - since) / 6), 1)

const SPIN_EVERY = 10
const ORBIT_EVERY = 300
const ORBIT_FOR = 70
const HIDE_EVERY = 170
const HIDE_FOR = 60

function place(ghost: Ghost, index: number, company: Company, moment: Moment, room: Room): Placed {
  const { reaction, tick, since } = moment
  const width = ghost.calm[0]!.length
  const height = ghost.calm.length
  const { tail = 0, hideY = 0 } = room
  const all = room.margin * 2 + room.pet + tail
  const middle = room.margin + room.pet / 2 - width / 2
  const isLeft = ghost.home.side === 'left'

  // Low on the right there may be a tail in the way. Above it there is room.
  const beyond = ghost.home.y >= 4 ? tail : 0
  const near = isLeft ? room.margin - width : room.margin + room.pet + beyond
  const homeX = mix(near, isLeft ? 0 : all - width, ghost.home.out)
  const offset = index * 0.37
  let x = homeX
  let y = ghost.home.y + 0.8 * wave(tick, ghost.bobEvery * (reaction === 'asleep' ? 2 : 1), offset)
  let turn = 0
  let isBehind = true

  if (reaction === 'calm') {
    if (ghost.manner === 'follower') {
      x += 1.2 * wave(tick, ghost.bobEvery * 2.3, offset)
      // Now and then, all the way round the back of the pet and home again.
      const t = (tick + index * 75) % ORBIT_EVERY
      if (company.hasOrbit && t < ORBIT_FOR) {
        const angle = (2 * Math.PI * t) / ORBIT_FOR
        x = middle + (x - middle) * Math.cos(angle)
        y -= 3 * Math.max(0, Math.sin(angle))
      }
    }
    if (ghost.manner === 'shy') {
      // Behind the nearer ear, and out again once it feels brave.
      const t = (tick + index * 60) % HIDE_EVERY
      const hidden = t < HIDE_FOR ? within(Math.min(t / 8, (HIDE_FOR - t) / 16), 1) : 0
      x = mix(x, isLeft ? room.margin + 2 : room.margin + room.pet - width - 2, hidden)
      y = mix(y, hideY, hidden)
    }
    if (ghost.manner === 'excited') x += 0.9 * wave(tick, ghost.bobEvery * 1.7, offset)
  }

  if (reaction === 'happy') {
    const joy = swell(since)
    if (ghost.manner === 'excited') {
      turn = since < SPIN_EVERY * 3 ? (since % SPIN_EVERY) / SPIN_EVERY : 0
      y -= 2 * joy * Math.abs(wave(since, 16))
    } else if (ghost.manner !== 'sleepy') y -= 1.5 * joy * Math.abs(wave(since + index * 3, 12))
  }

  if (reaction === 'upset') {
    x += (isLeft ? 1 : -1) * 2 * swell(since) // closer, to comfort it
    x += since % 4 < 2 ? 0 : isLeft ? -1 : 1
  }

  if (reaction === 'asleep' && ghost.manner === 'sleepy') {
    const settled = within(since / 20, 1)
    x = mix(x, middle, settled)
    y = mix(y, 0.5 + 0.5 * wave(tick, 40), settled)
    isBehind = false
  }

  const isBlinking = reaction === 'asleep' || tick % ghost.blinkEvery >= ghost.blinkEvery - 2
  let pixels = ghostPixels(ghost, reaction === 'upset' ? 'worried' : 'calm', isBlinking && reaction !== 'upset', turn)

  // A new friend: a spark that drops in from above, turning, and grows into itself.
  const order = index - (company.ghosts - moment.arrived)
  const age = since - order * ARRIVE_APART
  if (reaction === 'happy' && order >= 0 && age < ARRIVE_FOR) {
    const grown = within(age / ARRIVE_FOR, 1)
    const away = (1 - grown) ** 2
    x += (isLeft ? -1 : 1) * 8 * away * Math.cos(grown * 3 * Math.PI)
    y = mix(y, 0, away)
    if (grown < 0.35) pixels = spark(ghost, age)
    else pixels = ghostPixels(ghost, 'calm', false, ((grown - 0.35) / 0.65) * 2)
  }

  return {
    ghost,
    pixels,
    x: Math.round(within(x, all - (pixels[0]?.length ?? width))),
    y: Math.round(within(y, HEIGHT - height)),
    isBehind,
  }
}

function spark(ghost: Ghost, age: number): Pixels {
  if (age < 0) return []
  const light = ghost.colors.h ?? ''
  const edge = ghost.colors.a ?? ''
  return age % 4 < 2 ? [['', edge, ''], [edge, light, edge], ['', edge, '']] : [['', '', ''], ['', light, ''], ['', '', '']]
}

/** Every ghost that has come so far, where it is at this moment. */
export function friends(passes: number, moment: Moment, room: Room): Placed[] {
  const company = companyAt(passes)
  return GHOSTS.slice(0, company.ghosts).map((ghost, i) => place(ghost, i, company, moment, room))
}
