import type { Earned, Settings, Stats } from '../types'
import { BADGES, progress } from './badges'
import { dayOf, WEEKDAYS, weekday } from './days'
import { countOf, totals, type LoggedSet } from './sets'
import { restsOn } from './settings'

/** Everything the stats view shows, worked out once per change. */
export function statsFrom(all: readonly LoggedSet[], earned: Earned, mine: Settings, now: number): Stats {
  const today = dayOf(now)
  return {
    ...totals(all, now, mine.restPlan),
    goal: mine.goal,
    isRestDay: restsOn(mine.restPlan, today),
    sets: countOf(all),
    reps: all.reduce((sum, one) => sum + (one.reps ?? 0), 0),
    minutes: Math.round(all.reduce((sum, one) => sum + one.seconds, 0) / 60),
    week: Array.from({ length: 7 }, (_, at) => {
      const day = today - 6 + at
      return {
        label: day === today ? 'Today' : WEEKDAYS[weekday(day)]!,
        count: countOf(all.filter(one => dayOf(one.at) === day)),
        isRest: restsOn(mine.restPlan, day),
      }
    }),
    badges: BADGES.map(badge => {
      const isEarned = earned[badge.id] !== undefined
      const { have, need } = progress(badge.id, all, mine, now)
      const isSecret = badge.isHidden === true && !isEarned
      return {
        id: badge.id,
        name: isSecret ? 'Hidden badge' : badge.name,
        how: isSecret ? 'Keep moving to find it' : badge.how,
        group: badge.group,
        isEarned,
        isSecret,
        status: isEarned ? 'Earned' : isSecret ? 'Locked' : need === 1 ? 'Not yet' : `${Math.min(have, need)} of ${need}`,
      }
    }),
  }
}
