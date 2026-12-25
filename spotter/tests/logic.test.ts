import { describe, expect, test } from 'claude-code/testing'

import { budgetFor, estimate, range } from '../hooks/estimate'
import { stepLine, stepsAfter, stepsOf, type Steps } from '../hooks/steps'
import { allowed, EXERCISES, fitting, pick, SETUP_SECONDS, sized } from '../hooks/exercises'
import { dayOf } from '../hooks/days'
import { totals } from '../hooks/history'
import { AREAS, DEFAULTS, FOCUSES, GEAR, INTENSITIES, settingsFrom } from '../hooks/settings'
import type { Settings } from '../types'

const set = (at: number) => ({ id: String(at), at, name: 'x', seconds: 30, finishedFirst: false })
const noon = (day: number) => new Date(2026, 11, day, 12).getTime()

describe('estimate', () => {
  test('uses the starting guess until there are 5 long turns', () => {
    const start = estimate([])
    expect(start.isLearning).toBe(true)
    expect(estimate(Array(500).fill(10))).toEqual(start)
    expect(estimate(Array(4).fill(100))).toEqual(start)
    expect(estimate(Array(5).fill(100)).isLearning).toBe(false)
  })
  test('past turns pull the estimate toward them, more so as they add up', () => {
    const typical = (count: number, seconds: number) => estimate(Array(count).fill(seconds)).typical
    const start = estimate([]).typical
    expect([typical(5, 1000) > start, typical(50, 1000) > typical(5, 1000), typical(5, 40) < start]).toEqual([true, true, true])
  })
  test('grows with the time already worked', () => {
    expect(estimate([], 480).typical > estimate([], 60).typical).toBe(true)
  })
  test('shrinks with every step done, and is tighter with a list than without', () => {
    const list = (done: number): Steps => Array.from({ length: 5 }, (_, i) => (i < done ? 'done' : 'todo'))
    const typical = [0, 1, 2, 3, 4, 5].map(done => estimate([], 60, list(done)).typical)
    expect(typical).toEqual([...typical].sort((a, b) => b - a))
    const [with5, without] = [estimate([], 60, list(0)), estimate([], 60)]
    expect(with5.high / with5.low < without.high / without.low).toBe(true)
    for (const one of [with5, without]) expect(one.low < one.typical && one.typical < one.high).toBe(true)
  })
  test('a set always gets enough time, and no circuit comes before a long wait', () => {
    expect([budgetFor(10, 25), budgetFor(60, 25), budgetFor(300, 25)]).toEqual([45, 60, 89])
    expect([budgetFor(10, 240), budgetFor(300, 240)]).toEqual([108, 300])
  })
  test('reads as a range', () => {
    expect(range(45, 360)).toBe('45 s to 6 min')
    expect(range(60, 240)).toBe('1–4 min')
    expect(range(75, 75)).toBe('about 1 min')
  })
})

const subsets = <T>(all: readonly T[]): T[][] =>
  Array.from({ length: 2 ** all.length }, (_, bits) => all.filter((_, at) => bits & (1 << at)))

describe('exercises', () => {
  test('have unique ids and a tip, and stay short and even at every intensity', () => {
    expect(new Set(EXERCISES.map(one => one.id)).size).toBe(EXERCISES.length)
    for (const one of EXERCISES) {
      for (const intensity of INTENSITIES) {
        const { title, seconds } = sized(one, intensity)
        if (!one.tip || seconds < 5 || seconds > 50) throw new Error(`${title}: ${seconds} s`)
        if (one.isPaired && parseInt(title) % 2) throw new Error(`odd: ${title}`)
      }
    }
  })

  test('every combination of filters lets through only what it allows', () => {
    let checked = 0
    for (const focus of FOCUSES) for (const avoid of subsets(AREAS)) for (const gear of subsets(GEAR))
      for (const [seatedOnly, quietOnly, noFloor] of subsets([0, 1, 2]).map(on => [0, 1, 2].map(n => on.includes(n)))) {
        const mine: Settings = { ...DEFAULTS, focus, avoid, gear, seatedOnly: seatedOnly!, quietOnly: quietOnly!, noFloor: noFloor! }
        const through = new Set(allowed(mine))
        if (through.size === 0) throw new Error(`nothing left: ${JSON.stringify(mine)}`)
        for (const one of EXERCISES) {
          const isBarred = one.areas!.some(area => avoid.includes(area)) || (one.gear && !gear.includes(one.gear)) ||
            (seatedOnly && !one.isSeated) || (quietOnly && one.isLoud) || (noFloor && one.isFloor) ||
            (focus !== 'mixed' && one.kind !== focus)
          if (through.has(one) === Boolean(isBarred)) throw new Error(`${one.id} ${JSON.stringify(mine)}`)
        }
        checked++
      }
    expect(checked).toBe(4 * 64 * 4 * 8)
  })

  test('each area can be avoided and still leave a choice', () => {
    for (const area of AREAS) expect(fitting(45, { ...DEFAULTS, avoid: [area] }).length > 3).toBe(true)
    expect(fitting(45, { ...DEFAULTS, avoid: [...AREAS] }).length > 1).toBe(true)
  })

  test('fit the wait, or fall back to the shortest', () => {
    for (const intensity of INTENSITIES) for (const low of [30, 45, 60, 120]) {
      for (const one of fitting(low, { ...DEFAULTS, intensity })) {
        expect(sized(one, intensity, low).isFitting).toBe(true)
        expect(sized(one, intensity, low).seconds + SETUP_SECONDS <= low + 2).toBe(true)
      }
    }
    expect(fitting(5, DEFAULTS).length).toBe(1)
  })

  test('hard asks for at least as much as normal, and drops nothing that normal has', () => {
    const ids = (intensity: Settings['intensity']) => fitting(45, { ...DEFAULTS, intensity }).map(one => one.id)
    expect(ids('hard')).toEqual(ids('normal'))
    for (const one of fitting(45, DEFAULTS)) {
      expect(parseInt(sized(one, 'hard', 45).title) >= parseInt(sized(one, 'normal', 45).title)).toBe(true)
    }
    expect(sized(EXERCISES[0]!, 'hard', 120).title).toBe('17 desk push-ups')
  })

  test('rotate through every option before repeating', () => {
    const options = fitting(45, DEFAULTS)
    const seen: Record<string, number> = {}
    let last: string | undefined
    for (let at = 1; at <= options.length; at++) {
      last = pick(options, seen, last)!.id
      seen[last] = at
    }
    expect(Object.keys(seen).length).toBe(options.length)
    expect(pick([], {})).toBe(undefined)
  })
})

describe('settings', () => {
  test('damaged values fall back, good ones stay', () => {
    expect(settingsFrom(undefined)).toEqual(DEFAULTS)
    expect(settingsFrom({ goal: 999, intensity: 'max', avoid: ['knees', 'nose'], gear: 3, restMinutes: 7, seatedOnly: 'yes' }))
      .toEqual({ ...DEFAULTS, goal: 20, avoid: ['knees'] })
  })
})

describe('totals', () => {
  test('counts a streak through today or yesterday, across a month end', () => {
    expect(totals([set(noon(23)), set(noon(24)), set(noon(25))], noon(25)).streak).toBe(3)
    expect(totals([set(noon(23)), set(noon(24))], noon(25)).streak).toBe(2)
    expect(totals([set(noon(23))], noon(25)).streak).toBe(0)
    expect(totals([set(noon(30)), set(noon(31)), set(noon(32))], noon(32)).streak).toBe(3)
  })
  test('splits days at local midnight', () => {
    const late = new Date(2026, 11, 24, 23, 59).getTime()
    expect(dayOf(late + 120_000) - dayOf(late)).toBe(1)
    expect(totals([set(late)], late + 120_000).setsToday).toBe(0)
  })
})

describe('steps', () => {
  const plan = 'mcp__ccd_turn__update_plan'
  const items = ['completed', 'in_progress', 'pending'].map(status => ({ content: 'secret', status }))
  const start = stepsAfter([], plan, { items })
  test('keep statuses only', () => {
    expect(start).toEqual(['done', 'doing', 'todo'])
    expect(stepsOf([{ status: 'cancelled' }, null, 5])).toEqual(['done', 'todo', 'todo'])
    expect(stepsOf('nonsense')).toBe(null)
  })
  test('follow the desktop app list', () => {
    expect(stepsAfter(start, plan, { advance: true })).toEqual(['done', 'done', 'doing'])
    expect(stepsAfter(start, plan, { done: [2], start: 3 })).toEqual(['done', 'done', 'doing'])
    expect(stepsAfter(start, 'mcp__ccd_turn__wrap_up', {})).toEqual(['done', 'done', 'done'])
  })
  test('follow Claude Code lists', () => {
    expect(stepsAfter(start, 'TodoWrite', { todos: [{ status: 'pending' }] })).toEqual(['todo'])
    let list = stepsAfter(stepsAfter([], 'TaskCreate', {}), 'TaskCreate', {})
    list = stepsAfter(list, 'TaskUpdate', { status: 'in_progress' })
    expect(list).toEqual(['doing', 'todo'])
    list = stepsAfter(list, 'TaskUpdate', { status: 'completed' })
    expect(list).toEqual(['done', 'todo'])
    expect(stepsAfter(list, 'TaskUpdate', { status: 'deleted' })).toEqual(['done'])
    expect(stepsAfter(list, 'Bash', { command: 'ls' })).toBe(list)
  })
  test('read as a place in the list', () => {
    expect([stepLine(start), stepLine([]), stepLine(['todo']), stepLine(['done', 'done'])]).toEqual(['step 2 of 3', null, null, 'step 2 of 2'])
  })
})
