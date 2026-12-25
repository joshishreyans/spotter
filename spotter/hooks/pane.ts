import type { Settings } from '../types'
import { allowed, library } from './exercises'
import { dayOf, WEEKDAYS } from './days'
import {
  AREAS, FOCUSES, GEAR, hourText, INTENSITIES, MOST, MOST_REST_DAYS, pauseEnd, replan, restDays, RESTS, toggled,
  TONE_NAMES, untilText,
} from './settings'

export type Choice = { key: string; label: string; isOn: boolean; edit: (now: Settings, at: number) => Partial<Settings> }
export type Group = { id: string; title: string; hint?: string; choices: Choice[] }

/** Moves one end of the quiet hours, stepping over the other end. */
const shifted = (end: 'from' | 'to', by: number) => ({ quietHours: held }: Settings): Partial<Settings> => {
  const step = (hour: number) => (hour + by + 24) % 24
  const other = end === 'from' ? held.to : held.from
  const next = step(held[end])
  return { quietHours: { ...held, [end]: next === other ? step(next) : next } }
}

const capital = (word: string) => word[0]!.toUpperCase() + word.slice(1)

/** Everything the settings pane offers, as data the drawing walks. */
export function groups(now: Settings, at: number): Group[] {
  return [
    {
      id: 'goal',
      title: `Daily goal: ${now.goal} ${now.goal === 1 ? 'set' : 'sets'}`,
      choices: [
        { key: 'goal-less', label: 'Lower goal', isOn: false, edit: s => ({ goal: Math.max(1, s.goal - 1) }) },
        { key: 'goal-more', label: 'Raise goal', isOn: false, edit: s => ({ goal: Math.min(MOST, s.goal + 1) }) },
      ],
    },
    {
      id: 'intensity',
      title: 'Intensity',
      choices: INTENSITIES.map(intensity => ({
        key: `intensity-${intensity}`, label: capital(intensity), isOn: now.intensity === intensity,
        edit: () => ({ intensity }),
      })),
    },
    {
      id: 'focus',
      title: 'Focus',
      choices: FOCUSES.map(focus => ({
        key: `focus-${focus}`, label: capital(focus), isOn: now.focus === focus, edit: () => ({ focus }),
      })),
    },
    {
      id: 'avoid',
      title: 'Go easy on',
      hint: 'Leaves out exercises that load or move these areas.',
      choices: AREAS.map(area => ({
        key: `avoid-${area}`, label: capital(area), isOn: now.avoid.includes(area),
        edit: s => ({ avoid: toggled(s.avoid, area) }),
      })),
    },
    {
      id: 'place',
      title: 'Where you are',
      choices: [
        { key: 'seated', label: 'Seated only', isOn: now.seatedOnly, edit: s => ({ seatedOnly: !s.seatedOnly }) },
        { key: 'quiet', label: 'Quiet only', isOn: now.quietOnly, edit: s => ({ quietOnly: !s.quietOnly }) },
        { key: 'floor', label: 'No floor', isOn: now.noFloor, edit: s => ({ noFloor: !s.noFloor }) },
      ],
    },
    {
      id: 'gear',
      title: 'Equipment you have',
      choices: GEAR.map(gear => ({
        key: `gear-${gear}`, label: capital(gear), isOn: now.gear.includes(gear),
        edit: s => ({ gear: toggled(s.gear, gear) }),
      })),
    },
    {
      id: 'rest',
      title: 'Rest between sets',
      choices: RESTS.map(restMinutes => ({
        key: `rest-${restMinutes}`, label: restMinutes === 0 ? 'No rest' : `${restMinutes} min`,
        isOn: now.restMinutes === restMinutes, edit: () => ({ restMinutes }),
      })),
    },
    {
      id: 'rest-days',
      title: 'Rest days',
      hint: `No offers, and your streak stays safe. Up to ${MOST_REST_DAYS} a week.`,
      choices: [1, 2, 3, 4, 5, 6, 0].map(day => ({
        key: `rest-day-${day}`, label: WEEKDAYS[day]!, isOn: restDays(now.restPlan).includes(day),
        edit: (s, at) => {
          const days = toggled(restDays(s.restPlan), day)
          return days.length > MOST_REST_DAYS ? {} : { restPlan: replan(s.restPlan, dayOf(at), days) }
        },
      })),
    },
    {
      id: 'quiet-hours',
      title: now.quietHours.isOn
        ? `Quiet hours: ${hourText(now.quietHours.from)} to ${hourText(now.quietHours.to)}`
        : 'Quiet hours: off',
      hint: now.quietHours.isOn ? 'Nothing is offered between these times, every day.' : 'Turn on to pick hours when nothing is offered.',
      choices: [
        { key: 'quiet-hours', label: 'Quiet hours', isOn: now.quietHours.isOn, edit: s => ({ quietHours: { ...s.quietHours, isOn: !s.quietHours.isOn } }) },
        ...(now.quietHours.isOn ? [
          { key: 'quiet-from-less', label: 'Start earlier', isOn: false, edit: shifted('from', -1) },
          { key: 'quiet-from-more', label: 'Start later', isOn: false, edit: shifted('from', 1) },
          { key: 'quiet-to-less', label: 'End earlier', isOn: false, edit: shifted('to', -1) },
          { key: 'quiet-to-more', label: 'End later', isOn: false, edit: shifted('to', 1) },
        ] : []),
      ],
    },
    {
      id: 'pause',
      title: now.pausedUntil > at ? `Paused ${untilText(now.pausedUntil, at)}` : 'Pause',
      choices: [
        { key: 'pause-30', label: 'Pause 30 min', isOn: false, edit: (_, at) => ({ pausedUntil: pauseEnd('30m', at)! }) },
        { key: 'pause-60', label: 'Pause 1 hour', isOn: false, edit: (_, at) => ({ pausedUntil: pauseEnd('1h', at)! }) },
        { key: 'pause-today', label: 'Pause until tomorrow', isOn: false, edit: (_, at) => ({ pausedUntil: pauseEnd('today', at)! }) },
        ...(now.pausedUntil > at ? [{ key: 'pause-end', label: 'Resume', isOn: false, edit: () => ({ pausedUntil: 0 }) }] : []),
      ],
    },
    {
      id: 'circuits',
      title: 'Long waits',
      hint: 'After 4 minutes of work, a circuit of 2 to 4 moves can follow. At most one a turn, and never after a skip.',
      choices: [{ key: 'circuits', label: 'Offer circuits', isOn: now.circuits, edit: s => ({ circuits: !s.circuits }) }],
    },
    {
      id: 'tone',
      title: 'Coach tone',
      choices: TONE_NAMES.map(tone => ({
        key: `tone-${tone}`, label: tone === 'sergeant' ? 'Drill sergeant' : capital(tone),
        isOn: now.tone === tone, edit: () => ({ tone }),
      })),
    },
  ]
}

/** The few questions worth asking before a first set. */
export const setupGroups = (now: Settings, at: number): Group[] =>
  groups(now, at).filter(group => ['intensity', 'avoid', 'place'].includes(group.id))

export const SAFETY =
  'Stop if you feel pain, dizziness or trouble breathing. If you are injured, pregnant or have a health condition, ' +
  'ask a health professional what is safe for you. Spotter is not medical advice, and its filters are only cautious guesses.'

export function matchLine(now: Settings): string {
  const count = allowed(now).length
  return count === 0
    ? 'No exercises match. Spotter stays quiet until you loosen a filter.'
    : `${count} of ${library(now).length} exercises match.`
}

/** One button to remove each of the person's own exercises. */
export const ownGroup = (now: Settings, hint: string): Group => ({
  id: 'own',
  title: 'Your own exercises',
  hint,
  choices: now.own.map(one => ({
    key: `own-remove-${one.name}`, label: `Remove ${one.name}`, isOn: false,
    edit: s => ({ own: s.own.filter(other => other.name !== one.name) }),
  })),
})
