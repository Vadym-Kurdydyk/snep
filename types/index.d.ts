export type Mood = 'happy' | 'nom' | 'asleep' | 'awake'

/** Who lives above the prompt. */
export type Who = 'snep' | 'psnep' | 'tuffet' | 'together'

/** What one project's snep remembers between sessions. */
export type Saved = { passes: number; lastRun: 'pass' | 'fail' | null }

export type Snep = Saved & { mood: Mood }

/** What one project's Tuffet remembers between sessions. Its ghosts follow from this number. */
export type SavedTuffet = { passes: number }

/** `beat` goes up with every test run, and `arrived` is how many ghosts came with the last one. */
export type Tuffet = SavedTuffet & { mood: Mood; beat: number; arrived: number }

/** Something short that they do once. */
export type Act = 'commit' | 'push' | 'stop' | 'search' | 'edit' | 'stretch' | 'hat' | 'wave'

/** What Claude is up to. Never saved. `beat` goes up with every act, so the same one can come twice. */
export type Doing = { act: Act | null; beat: number; hat: number; isWorking: boolean; isAsking: boolean; helpers: number }

declare module 'claude-code' {
  interface PluginState {
    snep: { snep: Snep; tuffet: Tuffet; isHiding: boolean; doing: Doing; isOff: boolean; who: Who }
  }
}
