import { describe, expect, test } from 'claude-code/testing'

import { allowed, circuit, library, plan, resized, SETUP_SECONDS, totalSeconds } from '../hooks/exercises'
import { countOf, totals } from '../hooks/history'
import { parseOwn, withOwn } from '../hooks/own'
import { groups } from '../hooks/pane'
import { AREAS, DEFAULTS, hushed, INTENSITIES, inQuietHours, pauseEnd, settingsFrom, untilText } from '../hooks/settings'
import type { OwnExercise, Settings } from '../types'

const at = (day: number, hour: number, minute = 0) => new Date(2026, 11, day, hour, minute).getTime()
const own = (text: string): OwnExercise => {
  const one = parseOwn(text)
  if (typeof one === 'string') throw new Error(one)
  return one
}
const names = (mine: Settings) => allowed(mine).map(one => one.name)

describe('quiet hours', () => {
  test('run past midnight, include the start and leave out the end', () => {
    const night = { isOn: true, from: 22, to: 8 }
    const inside = Array.from({ length: 24 }, (_, hour) => hour).filter(hour => inQuietHours(night, hour))
    expect(inside).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 22, 23])
    expect(inQuietHours({ isOn: true, from: 12, to: 14 }, 14)).toBe(false)
    expect(inQuietHours({ isOn: true, from: 12, to: 14 }, 12)).toBe(true)
    expect(inQuietHours({ ...night, isOn: false }, 23)).toBe(false)
  })
  test('start and end can never meet', () => {
    let mine: Settings = { ...DEFAULTS, quietHours: { isOn: true, from: 22, to: 8 } }
    for (const key of ['quiet-from-less', 'quiet-from-more', 'quiet-to-less', 'quiet-to-more']) {
      for (let press = 0; press < 30; press++) {
        const choice = groups(mine, at(25, 12)).flatMap(group => group.choices).find(one => one.key === key)!
        mine = settingsFrom({ ...mine, ...choice.edit(mine, at(25, 12)) })
        expect(mine.quietHours.from === mine.quietHours.to).toBe(false)
        expect(mine.quietHours.isOn).toBe(true)
      }
    }
  })
  test('damaged hours fall back', () => {
    for (const quietHours of [null, 5, { from: 3, to: 3, isOn: true }, { from: -1, to: 30 }]) {
      expect(settingsFrom({ quietHours }).quietHours).toEqual(DEFAULTS.quietHours)
    }
  })
})

describe('pause', () => {
  test('reads times, and refuses what it cannot read', () => {
    const now = at(25, 15)
    expect(pauseEnd('', now)).toBe(at(25, 16))
    expect(pauseEnd('45', now)).toBe(at(25, 15, 45))
    expect(pauseEnd('30m', now)).toBe(at(25, 15, 30))
    expect(pauseEnd('1.5 hours', now)).toBe(at(25, 16, 30))
    expect(pauseEnd('today', now)).toBe(at(26, 0))
    for (const bad of ['0', '25h', '-5', 'soon', '30 days']) expect(pauseEnd(bad, now)).toBe(null)
  })
  test('says when it ends, and ends by itself', () => {
    expect(untilText(at(25, 15, 30), at(25, 15))).toBe('until 15:30')
    expect(untilText(at(26, 0), at(25, 15))).toBe('until tomorrow')
    expect(untilText(at(26, 1), at(25, 23))).toBe('until 01:00 tomorrow')
    const mine = { ...DEFAULTS, pausedUntil: at(25, 16) }
    expect(hushed(mine, at(25, 15, 59))).toBe('Paused until 16:00.')
    expect(hushed(mine, at(25, 16))).toBe(null)
  })
})

describe('your own exercises', () => {
  test('are read with their tags', () => {
    expect(own('10 pull-ups, back, shoulder')).toMatchObject({ name: 'pull-ups', amount: 10, isHold: false, areas: ['back', 'shoulders'] })
    expect(own('30s side plank, floor')).toMatchObject({ name: 'side plank', amount: 30, isHold: true, isFloor: true, areas: null })
    expect(own('12 x squats, no areas, cardio')).toMatchObject({ name: 'squats', amount: 12, isHold: false, areas: [], kind: 'cardio' })
    expect(own('5 slow stretches')).toMatchObject({ name: 'slow stretches', isHold: false })
  })
  test('explain what is wrong', () => {
    for (const bad of ['', 'pull-ups', '0 rows', '900 rows', '2 s hold', '10 x', '10 rows, elbow', `10 ${'a'.repeat(41)}`]) {
      expect(typeof parseOwn(bad)).toBe('string')
    }
  })
  test('replace one of the same name, and stop at 20', () => {
    let held: Settings['own'] = []
    for (let i = 0; i < 20; i++) held = withOwn(held, own(`5 move${i}`)) as Settings['own']
    expect(typeof withOwn(held, own('5 another'))).toBe('string')
    const again = withOwn(held, own('9 MOVE3')) as Settings['own']
    expect(again.length).toBe(20)
    expect(again.at(-1)!.amount).toBe(9)
  })
  test('never slip past a filter they have no tag for', () => {
    const mine: Settings = { ...DEFAULTS, own: [own('10 mystery'), own('10 rows, back'), own('10 taps, no areas, seated')] }
    expect(names(mine).slice(0, 3)).toEqual(['mystery', 'rows', 'taps'])
    for (const area of AREAS) expect(names({ ...mine, avoid: [area] }).includes('mystery')).toBe(false)
    expect(names({ ...mine, avoid: ['back'] }).includes('rows')).toBe(false)
    expect(names({ ...mine, avoid: ['back'] }).includes('taps')).toBe(true)
    expect(names({ ...mine, seatedOnly: true }).slice(0, 1)).toEqual(['taps'])
    expect(names({ ...mine, focus: 'strength' }).includes('rows')).toBe(false)
  })
  test('damaged ones are dropped, good ones kept', () => {
    const good = own('10 rows, back')
    expect(settingsFrom({ own: [good, null, 4, { name: 'x' }, { name: 'zz', amount: 1e9 }] }).own).toEqual([good])
  })
})

describe('circuits', () => {
  test('fit their time with 2 to 4 different, allowed moves, whatever the settings', () => {
    for (const intensity of INTENSITIES) for (const seatedOnly of [false, true]) for (const avoid of [[], [...AREAS]]) {
      for (const low of [90, 110, 149, 200, 600]) {
        const mine: Settings = { ...DEFAULTS, intensity, seatedOnly, avoid }
        const { moves } = plan(mine, low, {})
        const ids = new Set(moves.map(one => one.id))
        expect(ids.size).toBe(moves.length)
        expect(moves.length >= 2 && moves.length <= 4).toBe(true)
        expect(totalSeconds(moves) + SETUP_SECONDS <= low + 2 * moves.length).toBe(true)
        expect([...ids].every(id => allowed(mine).some(one => one.id === id))).toBe(true)
      }
    }
  })
  test('spread over body areas, and swap to other moves', () => {
    const first = circuit(DEFAULTS, 200, {})
    const works = first.map(one => library(DEFAULTS).find(other => other.id === one.id)!.works)
    expect(new Set(works).size).toBe(first.length)
    const next = circuit(DEFAULTS, 200, {}, first.map(one => one.id))
    expect(next.some(one => first.some(other => other.id === one.id))).toBe(false)
  })
  test('stay out of short waits, and off when turned off', () => {
    expect(plan(DEFAULTS, 89, {}).moves.length).toBe(1)
    expect(plan({ ...DEFAULTS, circuits: false }, 600, {}).moves.length).toBe(1)
  })
  test('drop out when a move is no longer allowed', () => {
    const { moves } = plan(DEFAULTS, 200, {})
    expect(resized(moves, { ...DEFAULTS, avoid: ['wrists'] }, 200)).toBe(null)
    expect(resized(moves, { ...DEFAULTS, intensity: 'gentle' }, 200)!.length).toBe(moves.length)
  })
  test('count one set for each move', () => {
    const one = { id: 'a', at: at(25, 9), name: 'c', seconds: 90, finishedFirst: true, moves: ['a', 'b', 'c'] }
    expect(countOf([one, { ...one, moves: undefined }])).toBe(4)
    expect(totals([one], at(25, 12))).toEqual({ setsToday: 3, streak: 1, firsts: 1 })
  })
})
