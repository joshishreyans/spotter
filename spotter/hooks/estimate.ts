import { stepsLeft, type Steps } from './steps'

/** Seconds of Claude working before a set is offered. */
export const OFFER_AFTER = 25
/** Seconds of work that mark a long wait. */
export const LONG_AFTER = 240
/** Long turns needed before the person's own history is used. */
export const ENOUGH = 5
/** How often the estimate on an open card is worked out again, besides at every step. */
export const FOLLOW_MS = 30_000

export type Estimate = { low: number; typical: number; high: number; isLearning: boolean }

// Fitted on logarithms of seconds in 450 past turns of one person, checked at
// 25 s to 15 min. The three spreads give the 25%, 50% and 75% points.
// Counting tools as well improved it by only 2%, so that is left out.
const WITH_LIST = [-0.65, 0.08, 0.7] as const
const NO_LIST = [-0.92, 0.14, 1.1] as const
/** What the fit takes as usual: the mean logarithm of seconds left at OFFER_AFTER. */
const USUAL = 4.57
/** Long turns at which the person's own history counts for half. */
const HALF = 20
/** Longer lists than the fit has seen say no more than this. */
const MOST_STEPS = 12

/** How far this person's long turns run from the usual, on the same scale. */
function lean(turns: readonly number[]): number {
  const own = turns.filter(seconds => seconds > OFFER_AFTER).map(seconds => Math.log(Math.max(1, seconds - OFFER_AFTER)))
  if (own.length < ENOUGH) return 0
  const mean = own.reduce((sum, one) => sum + one, 0) / own.length
  return ((mean - USUAL) * own.length) / (own.length + HALF)
}

/** Likely seconds left after `worked` seconds, from the steps left, the time worked and past turns. */
export function estimate(turns: readonly number[], worked = OFFER_AFTER, steps: Steps = []): Estimate {
  const time = Math.log(Math.max(OFFER_AFTER, worked))
  const left = Math.min(MOST_STEPS, stepsLeft(steps))
  const hasList = steps.length > 0
  const middle = lean(turns) + (hasList
    ? 0.28 + 0.36 * time + 2.18 * Math.log(1 + left) - (left === 0 ? 0.79 : 0)
    : 3.54 + 0.32 * time)
  const [low, typical, high] = (hasList ? WITH_LIST : NO_LIST).map(part => Math.exp(middle + part)) as [number, number, number]
  return { low, typical, high, isLearning: turns.filter(seconds => seconds > OFFER_AFTER).length < ENOUGH }
}

/** Seconds a set may take: never too few for a short one, and no circuit before a long wait. */
export const budgetFor = (low: number, worked: number): number =>
  worked < LONG_AFTER ? Math.min(89, Math.max(45, low)) : Math.max(108, low)

export function duration(seconds: number): string {
  if (seconds < 57.5) return `${Math.max(5, Math.round(seconds / 5) * 5)} s`
  return `${Math.max(1, Math.round(seconds / 60))} min`
}

export function range(low: number, high: number): string {
  const from = duration(low)
  const to = duration(high)
  if (from === to) return `about ${from}`
  return from.endsWith('min') && to.endsWith('min')
    ? `${from.slice(0, -4)}–${to}`
    : `${from} to ${to}`
}
