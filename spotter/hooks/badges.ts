import type { BadgeId, Settings, Works } from '../types'
import { dayOf } from './days'
import { allowed, worksOf } from './exercises'
import { idsOf, type LoggedSet } from './sets'
import { restsOn } from './settings'

export type Badge = { id: BadgeId; name: string; how: string; group: 'wait' | 'general'; isHidden?: true }

export const BADGES: readonly Badge[] = [
  { id: 'photo-finish', name: 'Photo finish', how: 'Finish within 5 s of Claude', group: 'wait' },
  { id: 'beat-the-bot', name: 'Beat the bot', how: 'Finish first 10 times', group: 'wait' },
  { id: 'long-haul', name: 'Long haul', how: 'Log a set in a 10+ min wait', group: 'wait' },
  { id: 'week-one', name: 'Week one', how: 'Move on 7 days', group: 'general' },
  { id: 'smart-rest', name: 'Smart rest', how: 'Take a planned rest day', group: 'general' },
  { id: 'all-rounder', name: 'All-rounder', how: 'Work every body area in a week', group: 'general' },
  { id: 'century', name: 'Century', how: 'Log 100 reps', group: 'general' },
  { id: 'comeback', name: 'Welcome back', how: 'Return after a week or more away', group: 'general', isHidden: true },
]

const PHOTO_MS = 5_000
const LONG_SECONDS = 600

/** How far along one badge is. It is earned once `have` reaches `need`. */
export function progress(id: BadgeId, all: readonly LoggedSet[], mine: Settings, now: number): { have: number; need: number } {
  const today = dayOf(now)
  const days = [...new Set(all.map(one => dayOf(one.at)))].sort((a, b) => a - b)
  const once = (isMet: boolean) => ({ have: isMet ? 1 : 0, need: 1 })
  switch (id) {
    case 'photo-finish':
      return once(all.some(one => one.gapMs !== undefined && one.gapMs <= PHOTO_MS))
    case 'beat-the-bot':
      return { have: all.filter(one => one.finishedFirst).length, need: 10 }
    case 'long-haul':
      return once(all.some(one => (one.wait ?? 0) >= LONG_SECONDS))
    case 'week-one':
      return { have: days.length, need: 7 }
    case 'smart-rest':
      // A finished rest day with no set on it, taken within a week of moving.
      return once(days.some(day => {
        for (let next = day + 1; next < today && next <= day + 7; next++) {
          if (days.includes(next)) return false
          if (restsOn(mine.restPlan, next)) return true
        }
        return false
      }))
    case 'all-rounder': {
      // Only areas that the filters leave reachable are asked for.
      const reachable = new Set(allowed(mine).flatMap(one => one.works ?? []))
      const worked = new Set<Works>()
      for (const one of all) {
        if (dayOf(one.at) <= today - 7) continue
        for (const works of idsOf(one).map(worksOf)) {
          if (works && reachable.has(works)) worked.add(works)
        }
      }
      return { have: worked.size, need: Math.max(1, reachable.size) }
    }
    case 'century':
      return { have: all.reduce((sum, one) => sum + (one.reps ?? 0), 0), need: 100 }
    case 'comeback':
      return once(days.some((day, at) => at > 0 && day - days[at - 1]! > 7))
  }
}

export function met(all: readonly LoggedSet[], mine: Settings, now: number): BadgeId[] {
  return BADGES.map(badge => badge.id).filter(id => {
    const { have, need } = progress(id, all, mine, now)
    return have >= need
  })
}
