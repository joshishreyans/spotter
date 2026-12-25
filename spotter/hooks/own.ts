import type { OwnExercise, Settings } from '../types'
import { AREAS, KINDS, MOST_OWN } from './settings'

export const OWN_HINT =
  'Amount, name, then tags after commas: 10 pull-ups, back, shoulders. ' +
  'For a hold, write 30 s side plank. Tags: body areas or "no areas", seated, loud, floor, mobility, strength, cardio.'

/** Reads "10 pull-ups, back, shoulders", or says what is wrong with it. */
export function parseOwn(text: string): OwnExercise | string {
  const [first = '', ...tags] = text.replace(/[\u0000-\u001f\u007f]/g, ' ').split(',').map(part => part.trim().replace(/\s+/g, ' '))
  const parts = /^(\d{1,4})\s*(?:(s|secs?|seconds?)\b)?\s*(?:x\s+)?(.+)$/i.exec(first)
  if (!parts) return 'Start with an amount and a name, such as 10 pull-ups or 30 s side plank.'
  const amount = Number(parts[1])
  const isHold = parts[2] !== undefined
  const name = parts[3]!
  if (name.length < 2 || name.length > 40) return 'Use a name of 2 to 40 characters.'
  const [least, most] = isHold ? [5, 300] : [1, 200]
  if (amount < least! || amount > most!) return isHold ? 'Holds can be 5 to 300 seconds.' : 'Use 1 to 200 reps.'
  const one: OwnExercise = { name, amount, isHold, areas: null, kind: null, isSeated: false, isLoud: false, isFloor: false }
  for (const tag of tags.map(tag => tag.toLowerCase()).filter(Boolean)) {
    const area = AREAS.find(area => area === tag || area === `${tag}s`)
    const kind = KINDS.find(kind => kind === tag)
    if (area) one.areas = [...new Set([...(one.areas ?? []), area])]
    else if (kind) one.kind = kind
    else if (tag === 'no areas') one.areas ??= []
    else if (tag === 'seated') one.isSeated = true
    else if (tag === 'loud') one.isLoud = true
    else if (tag === 'floor') one.isFloor = true
    else return `"${tag.slice(0, 40)}" is not a tag. Use ${AREAS.join(', ')}, no areas, seated, loud, floor, mobility, strength or cardio.`
  }
  return one
}

/** The short form for the pane; the tags are listed when one is wrong. */
export const OWN_SHORT = 'Such as 10 pull-ups, back, shoulders or 30 s side plank, floor. ' +
  'Without body areas, it is left out while "Go easy on" is in use.'

export const isSame = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase()

/** The list with one added; the same name replaces the earlier one. */
export function withOwn(held: Settings['own'], one: OwnExercise): Settings['own'] | string {
  const others = held.filter(other => !isSame(other.name, one.name))
  return others.length >= MOST_OWN ? `You have ${MOST_OWN} of your own already. Remove one first.` : [...others, one]
}

export function addedLine(one: OwnExercise): string {
  const what = `Added: ${one.amount}${one.isHold ? ' s' : ''} ${one.name}.`
  return one.areas === null
    ? `${what} It has no body areas, so it is left out while any "Go easy on" area is on. Add it again with tags to change that.`
    : what
}
