export type Mood = 'happy' | 'nom' | 'asleep' | 'awake'

/** Who lives above the prompt. */
export type Who = 'snep' | 'psnep'

/** What one project's snep remembers between sessions. */
export type Saved = { passes: number; lastRun: 'pass' | 'fail' | null }

export type Snep = Saved & { mood: Mood }

declare module 'claude-code' {
  interface PluginState {
    snep: { snep: Snep; isOff: boolean; who: Who }
  }
}
