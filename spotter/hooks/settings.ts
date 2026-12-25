import type { Area, Gear, Kind, OwnExercise, RestPlan, Settings } from '../types'
import { dayOf, weekday } from './days'

export const DEFAULTS: Settings = {
  goal: 6, intensity: 'normal', focus: 'mixed',
  seatedOnly: false, quietOnly: false, noFloor: true,
  avoid: [], gear: [], restMinutes: 5,
  restPlan: [], tone: 'calm',
  quietHours: { isOn: false, from: 22, to: 8 }, pausedUntil: 0,
  circuits: true, own: [],
}

export const INTENSITIES: readonly Settings['intensity'][] = ['gentle', 'normal', 'hard']
export const FOCUSES: readonly Settings['focus'][] = ['mixed', 'mobility', 'strength', 'cardio']
export const KINDS: readonly Kind[] = ['mobility', 'strength', 'cardio']
export const AREAS: readonly Area[] = ['neck', 'shoulders', 'wrists', 'back', 'knees', 'ankles']
export const GEAR: readonly Gear[] = ['band', 'dumbbell']
export const RESTS: readonly number[] = [0, 5, 10, 20, 30]
export const TONE_NAMES: readonly Settings['tone'][] = ['calm', 'hype', 'sergeant', 'silent']
export const MOST = 20
export const MOST_REST_DAYS = 3
export const MOST_OWN = 20

/** The rest weekdays now in force. */
export const restDays = (plan: RestPlan): number[] => plan.at(-1)?.days ?? []

export function restsOn(plan: RestPlan, day: number): boolean {
  const held = plan.findLast(entry => entry.from <= day)
  return held !== undefined && held.days.includes(weekday(day))
}

/** The plan with new rest weekdays from `today` on; earlier days keep theirs. */
export function replan(plan: RestPlan, today: number, days: number[]): RestPlan {
  return [...plan.filter(entry => entry.from < today), { from: today, days }].slice(-200)
}

function planFrom(saved: unknown): RestPlan {
  if (!Array.isArray(saved)) return []
  return saved
    .filter(entry => Number.isInteger(entry?.from) && Array.isArray(entry?.days))
    .map(entry => ({
      from: entry.from as number,
      days: [0, 1, 2, 3, 4, 5, 6].filter(day => entry.days.includes(day)).slice(0, MOST_REST_DAYS),
    }))
    .sort((a, b) => a.from - b.from)
}

export const inQuietHours = ({ isOn, from, to }: Settings['quietHours'], hour: number): boolean =>
  isOn && (from < to ? hour >= from && hour < to : hour >= from || hour < to)

const two = (part: number) => String(part).padStart(2, '0')
export const hourText = (hour: number) => `${two(hour)}:00`
export function timeText(at: number): string {
  const date = new Date(at)
  return `${two(date.getHours())}:${two(date.getMinutes())}`
}
export function midnightAfter(at: number): number {
  const date = new Date(at)
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + 1).getTime()
}
/** "until 15:30", or "until tomorrow" when it ends at midnight. */
export const untilText = (until: number, at: number) => until === midnightAfter(at) ? 'until tomorrow'
  : `until ${timeText(until)}${dayOf(until) === dayOf(at) ? '' : ' tomorrow'}`

/** Why nothing is offered right now, or null when offers may come. */
export function hushed(mine: Settings, at: number): string | null {
  if (mine.pausedUntil > at) return `Paused ${untilText(mine.pausedUntil, at)}.`
  if (restsOn(mine.restPlan, dayOf(at))) return 'Rest day today.'
  if (inQuietHours(mine.quietHours, new Date(at).getHours())) return `Quiet hours until ${hourText(mine.quietHours.to)}.`
  return null
}

const DAY_MS = 86_400_000

/** When a pause such as "30m", "2h" or "today" ends; null when it cannot be read. */
export function pauseEnd(text: string, at: number): number | null {
  const word = text.trim().toLowerCase()
  if (word === '') return at + 3_600_000
  if (word === 'today') return midnightAfter(at)
  const parts = /^(\d+(?:\.\d+)?)\s*(m|mins?|minutes?|h|hrs?|hours?)?$/.exec(word)
  if (!parts) return null
  const ms = Number(parts[1]) * (parts[2]?.startsWith('h') ? 3_600_000 : 60_000)
  return ms >= 60_000 && ms <= DAY_MS ? at + ms : null
}

function quietFrom(saved: unknown): Settings['quietHours'] {
  const held = (saved ?? {}) as Record<string, unknown>
  const hour = (value: unknown) => Number.isInteger(value) && (value as number) >= 0 && (value as number) < 24
  return hour(held.from) && hour(held.to) && held.from !== held.to
    ? { isOn: held.isOn === true, from: held.from as number, to: held.to as number }
    : DEFAULTS.quietHours
}

function ownFrom(saved: unknown): OwnExercise[] {
  if (!Array.isArray(saved)) return []
  return saved
    .filter(one => typeof one?.name === 'string' && one.name.length >= 2 && one.name.length <= 40 &&
      Number.isInteger(one.amount) && one.amount >= 1 && one.amount <= 300)
    .slice(0, MOST_OWN)
    .map(one => ({
      name: one.name, amount: one.amount, isHold: one.isHold === true,
      areas: Array.isArray(one.areas) ? some(AREAS, one.areas) : null,
      kind: KINDS.includes(one.kind) ? one.kind : null,
      isSeated: one.isSeated === true, isLoud: one.isLoud === true, isFloor: one.isFloor === true,
    }))
}

const one = <T>(options: readonly T[], value: unknown, otherwise: T): T =>
  options.includes(value as T) ? (value as T) : otherwise
const some = <T>(options: readonly T[], value: unknown): T[] =>
  Array.isArray(value) ? options.filter(option => value.includes(option)) : []
const flag = (value: unknown, otherwise: boolean) => (typeof value === 'boolean' ? value : otherwise)

/** Saved settings made safe: anything missing or unknown takes its default. */
export function settingsFrom(saved: unknown): Settings {
  const s = (typeof saved === 'object' && saved !== null ? saved : {}) as Record<string, unknown>
  const goal = Number.isInteger(s.goal) ? (s.goal as number) : DEFAULTS.goal
  return {
    goal: Math.min(MOST, Math.max(1, goal)),
    intensity: one(INTENSITIES, s.intensity, DEFAULTS.intensity),
    focus: one(FOCUSES, s.focus, DEFAULTS.focus),
    seatedOnly: flag(s.seatedOnly, DEFAULTS.seatedOnly),
    quietOnly: flag(s.quietOnly, DEFAULTS.quietOnly),
    noFloor: flag(s.noFloor, DEFAULTS.noFloor),
    avoid: some(AREAS, s.avoid),
    gear: some(GEAR, s.gear),
    restMinutes: one(RESTS, s.restMinutes, DEFAULTS.restMinutes),
    restPlan: planFrom(s.restPlan),
    tone: one(TONE_NAMES, s.tone, DEFAULTS.tone),
    quietHours: quietFrom(s.quietHours),
    pausedUntil: typeof s.pausedUntil === 'number' && Number.isFinite(s.pausedUntil) ? s.pausedUntil : 0,
    circuits: flag(s.circuits, DEFAULTS.circuits),
    own: ownFrom(s.own),
  }
}

export function toggled<T>(list: readonly T[], value: T): T[] {
  return list.includes(value) ? list.filter(held => held !== value) : [...list, value]
}
