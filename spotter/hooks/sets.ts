import type { RestPlan } from '../types'
import { dayOf } from './days'
import { restsOn } from './settings'

export type LoggedSet = {
  id: string
  at: number
  name: string
  seconds: number
  finishedFirst: boolean
  // Missing on sets that earlier versions logged.
  exercise?: string
  /** Every exercise of a circuit; each counts as a set. */
  moves?: string[]
  reps?: number
  /** Seconds Claude worked in the turn the set belongs to. */
  wait?: number
  /** Milliseconds between logging the set and Claude finishing, either way round. */
  gapMs?: number
}
export const idsOf = (one: LoggedSet): string[] => one.moves ?? (one.exercise ? [one.exercise] : [])
/** How many sets the entries stand for. */
export const countOf = (all: readonly LoggedSet[]): number => all.reduce((sum, one) => sum + (one.moves?.length ?? 1), 0)
export type Totals = { setsToday: number; streak: number; firsts: number }

/** The streak counts days with a set. Planned rest days neither add to it nor end it. */
export function totals(all: readonly LoggedSet[], now: number, plan: RestPlan = []): Totals {
  const today = dayOf(now)
  const days = new Set(all.map(one => dayOf(one.at)))
  const first = Math.min(...days)
  let streak = 0
  for (let day = today; day >= first; day--) {
    if (days.has(day)) streak++
    else if (day !== today && !restsOn(plan, day)) break
  }
  return {
    setsToday: countOf(all.filter(one => dayOf(one.at) === today)),
    streak,
    firsts: all.filter(one => one.finishedFirst).length,
  }
}
