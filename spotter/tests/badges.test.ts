import { describe, expect, test } from 'claude-code/testing'

import { met, progress } from '../hooks/badges'
import { dayOf, weekday } from '../hooks/days'
import { totals, type LoggedSet } from '../hooks/history'
import { DEFAULTS, replan, restsOn, settingsFrom } from '../hooks/settings'
import { statsFrom } from '../hooks/stats'
import { TONES } from '../hooks/tones'
import type { Settings } from '../types'

// 25 December 2026 is a Friday.
const at = (day: number, hour = 12) => new Date(2026, 11, day, hour).getTime()
const set = (when: number, more: Partial<LoggedSet> = {}): LoggedSet =>
  ({ id: String(when), at: when, name: 'x', seconds: 30, finishedFirst: false, ...more })
const resting = (from: number, days: number[]): Settings => ({ ...DEFAULTS, restPlan: [{ from: dayOf(at(from)), days }] })
const has = (id: string, all: LoggedSet[], mine = DEFAULTS, now = at(25)) => (met(all, mine, now) as string[]).includes(id)

describe('rest days', () => {
  test('weekdays line up with the calendar', () => {
    for (let day = 1; day < 60; day++) expect(weekday(dayOf(at(day)))).toBe(new Date(at(day)).getDay())
  })
  test('bridge a streak without adding to it; a missed plain day still ends it', () => {
    const all = [set(at(22)), set(at(24)), set(at(25))]
    expect(totals(all, at(25)).streak).toBe(2)
    expect(totals(all, at(25), resting(1, [3]).restPlan).streak).toBe(3)
    expect(totals(all, at(25), resting(1, [1]).restPlan).streak).toBe(2)
  })
  test('a plan made today cannot rescue a day already missed', () => {
    const plan = replan([], dayOf(at(25)), [3])
    expect(totals([set(at(22)), set(at(24)), set(at(25))], at(25), plan).streak).toBe(2)
  })
  test('dropping a rest day keeps the past, and two edits on one day keep the last', () => {
    let plan = resting(1, [3]).restPlan
    plan = replan(plan, dayOf(at(25)), [1])
    plan = replan(plan, dayOf(at(25)), [])
    expect(plan.length).toBe(2)
    expect(restsOn(plan, dayOf(at(23)))).toBe(true)
    expect(restsOn(plan, dayOf(at(30)))).toBe(false)
  })
  test('damaged or greedy saved plans are cut down', () => {
    expect(settingsFrom({ restPlan: [{ from: 5, days: [0, 1, 2, 3, 4, 5, 6] }, { from: 'x' }, null, 4] }).restPlan)
      .toEqual([{ from: 5, days: [0, 1, 2] }])
  })
})

describe('badges', () => {
  test('nothing is earned by an empty history', () => {
    expect(met([], DEFAULTS, at(25))).toEqual([])
  })
  test('photo finish: 5 s and no more', () => {
    expect(has('photo-finish', [set(at(25), { gapMs: 5000 })])).toBe(true)
    expect(has('photo-finish', [set(at(25), { gapMs: 5001 })])).toBe(false)
    expect(has('photo-finish', [set(at(25))])).toBe(false)
  })
  test('beat the bot, long haul and century sit exactly on their lines', () => {
    const first = (count: number) => Array.from({ length: count }, (_, i) => set(at(25) + i, { finishedFirst: true }))
    expect(has('beat-the-bot', first(9))).toBe(false)
    expect(has('beat-the-bot', first(10))).toBe(true)
    expect(has('long-haul', [set(at(25), { wait: 599 })])).toBe(false)
    expect(has('long-haul', [set(at(25), { wait: 600 })])).toBe(true)
    expect(has('century', [set(at(25), { reps: 99 })])).toBe(false)
    expect(has('century', [set(at(25), { reps: 60 }), set(at(24), { reps: 40 })])).toBe(true)
  })
  test('week one counts days, not sets', () => {
    expect(has('week-one', [1, 3, 5, 7, 9, 11].flatMap(day => [set(at(day)), set(at(day, 13))]))).toBe(false)
    expect(has('week-one', [1, 3, 5, 7, 9, 11, 13].map(day => set(at(day))))).toBe(true)
  })
  test('smart rest needs a planned, finished, set-free day', () => {
    const mine = resting(1, [3])
    expect(has('smart-rest', [set(at(22))], mine, at(24))).toBe(true)
    expect(has('smart-rest', [set(at(22))], mine, at(23))).toBe(false)
    expect(has('smart-rest', [set(at(22)), set(at(23))], mine, at(24))).toBe(false)
    expect(has('smart-rest', [set(at(22))], DEFAULTS, at(24))).toBe(false)
    expect(has('smart-rest', [], mine, at(24))).toBe(false)
  })
  test('all-rounder asks for every reachable area within 7 days', () => {
    const five = ['neck-tilts', 'desk-push-ups', 'seated-twists', 'seated-march', 'slow-squats']
    const all = five.map((exercise, i) => set(at(25 - i), { exercise }))
    expect(has('all-rounder', all)).toBe(true)
    expect(has('all-rounder', all, DEFAULTS, at(28))).toBe(false)
    expect(progress('all-rounder', all.slice(0, 3), DEFAULTS, at(25))).toEqual({ have: 3, need: 5 })
    expect(has('all-rounder', all.slice(1), { ...DEFAULTS, avoid: ['neck'] })).toBe(true)
  })
  test('welcome back needs a full week away', () => {
    expect(has('comeback', [set(at(10)), set(at(17))])).toBe(false)
    expect(has('comeback', [set(at(10)), set(at(18))])).toBe(true)
  })
})

describe('stats', () => {
  test('sum up the week and keep the hidden badge secret', () => {
    const now = statsFrom([set(at(25), { reps: 12 }), set(at(24)), set(at(10))], {}, resting(1, [3]), at(25))
    expect(now.week.map(day => day.label)).toEqual(['Sat', 'Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Today'])
    expect(now.week.map(day => day.count)).toEqual([0, 0, 0, 0, 0, 1, 1])
    expect(now.week[4]!.isRest).toBe(true)
    expect(now.reps).toBe(12)
    expect(JSON.stringify(now).includes('Welcome back')).toBe(false)
    expect(now.badges.at(-1)).toMatchObject({ name: 'Hidden badge', status: 'Locked' })
    const later = statsFrom([], { comeback: { at: 1, setId: null } }, DEFAULTS, at(25))
    expect(later.badges.at(-1)).toMatchObject({ name: 'Welcome back', status: 'Earned' })
  })
  test('every tone keeps the time left and says when Claude is ready', () => {
    for (const lines of Object.values(TONES)) {
      expect(lines.offer('1–4 min', '').includes('1–4 min')).toBe(true)
      expect(/Claude is ready/.test(lines.early)).toBe(true)
    }
  })
})
