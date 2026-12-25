import type { EngineInterface } from 'claude-code'

import type { BadgeId, Earned, Settings } from '../types'
import type { LoggedSet } from './sets'
import { settingsFrom } from './settings'

export { countOf, idsOf, totals, type LoggedSet, type Totals } from './sets'

const TURNS = 'turns'
const SETS = 'sets'

const list = <T>(value: unknown): T[] => (Array.isArray(value) ? (value as T[]) : [])

/** Writes only over the version it read, so parallel sessions keep each other's entries. */
async function change<T>($: EngineInterface, key: string, edit: (now: unknown) => T): Promise<T> {
  for (let tries = 0; tries < 8; tries++) {
    const held = await $.store.get(key, { isVersioned: true })
    const next = edit(held.value)
    const { isSet } = await $.store.set(key, next, { ifVersion: held.version })
    if (isSet) return next
  }
  throw new Error(`could not save ${key}`)
}

export async function loadSettings($: EngineInterface): Promise<Settings> {
  return settingsFrom(await $.store.get('settings'))
}
export async function saveSettings($: EngineInterface, edit: (now: Settings) => Partial<Settings>): Promise<Settings> {
  return change($, 'settings', held => {
    const now = settingsFrom(held)
    return settingsFrom({ ...now, ...edit(now) })
  })
}

export async function turns($: EngineInterface): Promise<number[]> {
  return list<number>(await $.store.get(TURNS))
}
export async function sets($: EngineInterface): Promise<LoggedSet[]> {
  return list<LoggedSet>(await $.store.get(SETS))
}

/** Keeps how long the turn worked, in seconds. Never its text. */
export async function addTurn($: EngineInterface, seconds: number): Promise<void> {
  await change($, TURNS, now => [...list<number>(now), Math.round(seconds)].slice(-500))
}
export async function addSet($: EngineInterface, one: LoggedSet): Promise<LoggedSet[]> {
  return change($, SETS, now => [...list<LoggedSet>(now), one].slice(-5000))
}
export async function removeSet($: EngineInterface, id: string): Promise<LoggedSet[]> {
  return change($, SETS, now => list<LoggedSet>(now).filter(one => one.id !== id))
}

/** Adds what only the turn's end can tell to the sets logged during it. */
export async function closeSets($: EngineInterface, ids: readonly string[], ended: { at: number; seconds: number; isAnswer: boolean }): Promise<void> {
  if (ids.length === 0) return
  await change($, SETS, now => list<LoggedSet>(now).map(one => ids.includes(one.id)
    ? { ...one, wait: Math.round(ended.seconds), ...(ended.isAnswer ? { gapMs: Math.abs(ended.at - one.at) } : {}) }
    : one))
}

export async function loadEarned($: EngineInterface): Promise<Earned> {
  return ((await $.store.get('badges')) ?? {}) as Earned
}
/** Records badges, once each, and answers which of them are new. */
export async function earn($: EngineInterface, ids: readonly BadgeId[], at: number, setId: string | null): Promise<BadgeId[]> {
  const held = await loadEarned($)
  if (ids.every(id => held[id])) return []
  let fresh: BadgeId[] = []
  await change($, 'badges', saved => {
    const now = (saved ?? {}) as Earned
    fresh = ids.filter(id => !now[id])
    return { ...now, ...Object.fromEntries(fresh.map(id => [id, { at, setId }])) }
  })
  return fresh
}
/** Takes back the badges that an undone set earned. */
export async function unearn($: EngineInterface, setId: string): Promise<void> {
  const held = Object.values(await loadEarned($))
  if (!held.some(one => one.setId === setId)) return
  await change($, 'badges', saved =>
    Object.fromEntries(Object.entries((saved ?? {}) as Earned).filter(([, one]) => one.setId !== setId)))
}
