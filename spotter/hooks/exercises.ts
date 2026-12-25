import type { Area, Gear, Kind, Move, OwnExercise, Settings, Works } from '../types'

export type Exercise = {
  id: string
  name: string
  /** Missing when the person did not say; then only a mixed focus has it. */
  kind?: Kind
  /** The body area it mainly works, for the All-rounder badge. */
  works?: Works
  /** Reps at `pace` seconds each, or a hold in seconds when there is no pace. */
  amount: number
  pace?: number
  tip: string
  /** Areas it loads or moves, tagged cautiously; null when nobody has said. */
  areas: readonly Area[] | null
  isSeated?: true
  isLoud?: true
  isFloor?: true
  gear?: Gear
  /** Reps shared between two sides or directions, so they stay even. */
  isPaired?: true
}

// Listed so that neighbours differ in kind: the order breaks ties.
export const EXERCISES: readonly Exercise[] = [
  { id: 'desk-push-ups', works: 'arms', name: 'desk push-ups', kind: 'strength', amount: 12, pace: 2.9, areas: ['wrists', 'shoulders'], tip: 'Hands on a sturdy desk edge, body straight.' },
  { id: 'slow-squats', works: 'legs', name: 'slow squats', kind: 'strength', amount: 10, pace: 3, areas: ['knees'], tip: 'Feet flat, stop where it feels comfortable.' },
  { id: 'shoulder-rolls', works: 'arms', name: 'shoulder rolls', kind: 'mobility', amount: 10, pace: 3, areas: ['shoulders'], isSeated: true, isPaired: true, tip: 'Slow circles, half in each direction.' },
  { id: 'march', works: 'legs', name: 'marching in place', kind: 'cardio', amount: 30, areas: ['knees'], tip: 'Soft steps, swing your arms.' },
  { id: 'calf-raises', works: 'legs', name: 'calf raises', kind: 'strength', amount: 15, pace: 2, areas: ['ankles'], tip: 'Hold the desk for balance.' },
  { id: 'neck-tilts', works: 'neck', name: 'neck tilts', kind: 'mobility', amount: 6, pace: 3.3, areas: ['neck'], isSeated: true, tip: 'Ear toward shoulder, slowly. No rolling back.' },
  { id: 'seated-march', works: 'core', name: 'seated marching', kind: 'cardio', amount: 30, areas: [], isSeated: true, tip: 'Sit tall, lift one knee at a time.' },
  { id: 'glute-squeezes', works: 'legs', name: 'glute squeezes', kind: 'strength', amount: 10, pace: 3, areas: [], isSeated: true, tip: 'Squeeze for two seconds, then relax.' },
  { id: 'far-gaze', name: 'far-away gaze', kind: 'mobility', amount: 20, areas: [], isSeated: true, tip: 'Look at something across the room or outside.' },
  { id: 'shadow-boxing', works: 'arms', name: 'light shadow boxing', kind: 'cardio', amount: 30, areas: ['shoulders'], tip: 'Loose fists, easy pace, do not lock your elbows.' },
  { id: 'wall-sit', works: 'legs', name: 'wall sit', kind: 'strength', amount: 30, areas: ['knees'], tip: 'Back flat on the wall. Higher is easier.' },
  { id: 'wrist-circles', works: 'arms', name: 'wrist circles', kind: 'mobility', amount: 10, pace: 2.5, areas: ['wrists'], isSeated: true, tip: 'Half in each direction, fingers loose.' },
  { id: 'step-touches', works: 'legs', name: 'side step touches', kind: 'cardio', amount: 30, areas: ['knees', 'ankles'], tip: 'Step wide, tap, and change sides.' },
  { id: 'wall-push-ups', works: 'arms', name: 'wall push-ups', kind: 'strength', amount: 12, pace: 2.5, areas: ['wrists', 'shoulders'], tip: 'Hands at chest height, body straight.' },
  { id: 'seated-twists', works: 'back', name: 'seated twists', kind: 'mobility', amount: 8, pace: 3.8, areas: ['back'], isSeated: true, isPaired: true, tip: 'Turn gently, half to each side.' },
  { id: 'jumping-jacks', works: 'legs', name: 'jumping jacks', kind: 'cardio', amount: 20, pace: 1.3, areas: ['knees', 'ankles', 'shoulders'], isLoud: true, tip: 'Land softly with bent knees.' },
  { id: 'sit-to-stands', works: 'legs', name: 'sit-to-stands', kind: 'strength', amount: 8, pace: 3.8, areas: ['knees'], tip: 'Use a chair that cannot roll away.' },
  { id: 'chest-opener', works: 'arms', name: 'chest opener', kind: 'mobility', amount: 25, areas: ['shoulders'], isSeated: true, tip: 'Hands behind you, lift your chest, breathe.' },
  { id: 'high-knees', works: 'legs', name: 'high knees', kind: 'cardio', amount: 20, areas: ['knees', 'ankles'], isLoud: true, tip: 'Light and quick, stay on the balls of your feet.' },
  { id: 'reverse-lunges', works: 'legs', name: 'reverse lunges', kind: 'strength', amount: 8, pace: 3.8, areas: ['knees'], isPaired: true, tip: 'Step back, half on each leg.' },
  { id: 'box-breaths', name: 'box breaths', kind: 'mobility', amount: 2, pace: 16, areas: [], isSeated: true, tip: 'In 4, hold 4, out 4, hold 4.' },
  { id: 'leg-extensions', works: 'legs', name: 'seated leg extensions', kind: 'strength', amount: 12, pace: 2.5, areas: ['knees'], isSeated: true, isPaired: true, tip: 'Straighten one leg at a time, half on each.' },
  { id: 'calf-stretch', works: 'legs', name: 'calf stretch', kind: 'mobility', amount: 30, areas: ['ankles'], tip: 'Hands on a wall, back heel down. Change sides halfway.' },
  { id: 'glute-bridges', works: 'legs', name: 'glute bridges', kind: 'strength', amount: 12, pace: 2.5, areas: ['back'], isFloor: true, tip: 'Feet flat, lift your hips, lower slowly.' },
  { id: 'ankle-circles', works: 'legs', name: 'ankle circles', kind: 'mobility', amount: 12, pace: 2, areas: ['ankles'], isSeated: true, isPaired: true, tip: 'Lift one foot, half on each side.' },
  { id: 'plank', works: 'core', name: 'plank', kind: 'strength', amount: 25, areas: ['wrists', 'shoulders', 'back'], isFloor: true, tip: 'Body straight. Drop to your knees any time.' },
  { id: 'hamstring-stretch', works: 'legs', name: 'hamstring stretch', kind: 'mobility', amount: 30, areas: ['back'], tip: 'One heel forward, hinge at the hips. Change sides halfway.' },
  { id: 'dead-bugs', works: 'core', name: 'dead bugs', kind: 'strength', amount: 8, pace: 3.8, areas: ['back', 'shoulders'], isFloor: true, tip: 'On your back, opposite arm and leg, slowly.' },
  { id: 'band-pull-aparts', works: 'back', name: 'band pull-aparts', kind: 'strength', amount: 12, pace: 2.5, areas: ['shoulders'], isSeated: true, gear: 'band', tip: 'Arms straight, squeeze your shoulder blades.' },
  { id: 'dumbbell-curls', works: 'arms', name: 'dumbbell curls', kind: 'strength', amount: 10, pace: 3, areas: ['wrists'], isSeated: true, gear: 'dumbbell', tip: 'Elbows by your sides, lower slowly.' },
  { id: 'band-rows', works: 'back', name: 'seated band rows', kind: 'strength', amount: 12, pace: 2.5, areas: ['back', 'shoulders'], isSeated: true, gear: 'band', tip: 'Loop the band around your feet, pull to your ribs.' },
  { id: 'dumbbell-presses', works: 'arms', name: 'dumbbell presses', kind: 'strength', amount: 8, pace: 3, areas: ['shoulders', 'wrists'], isSeated: true, gear: 'dumbbell', tip: 'Light weight, press up without arching.' },
]

/** Seconds to get up and settle back down. */
export const SETUP_SECONDS = 10
const SCALE = { gentle: 0.6, normal: 1, hard: 1.4 } as const

/** Below this many seconds left, one exercise is enough. */
export const CIRCUIT_FROM = 90
export const MOST_MOVES = 4
/** Room for three moves of any built-in length, for a circuit someone asks for. */
export const ASKED_BUDGET = 190

const fromOwn = (one: OwnExercise): Exercise => ({
  id: `own-${one.name.toLowerCase()}`, name: one.name, amount: one.amount, areas: one.areas,
  tip: 'One of your own. Keep it comfortable.',
  ...(one.isHold ? {} : { pace: 3 }),
  ...(one.kind ? { kind: one.kind } : {}),
  ...(one.isSeated ? { isSeated: true as const } : {}),
  ...(one.isLoud ? { isLoud: true as const } : {}),
  ...(one.isFloor ? { isFloor: true as const } : {}),
})

/** The person's own exercises first, so a new one turns up soon. */
export const library = (settings: Settings): Exercise[] => [...settings.own.map(fromOwn), ...EXERCISES]

export const worksOf = (id: string): Works | undefined => EXERCISES.find(one => one.id === id)?.works

/**
 * What to do and about how long it takes. A set too long for `low` seconds is
 * trimmed to fit, though never below the gentle amount.
 */
export function sized(one: Exercise, intensity: Settings['intensity'], low = Infinity) {
  const pace = one.pace ?? 1
  // Holds go in fives.
  const step = one.pace === undefined ? 5 : one.isPaired ? 2 : 1
  const at = (scale: number) => Math.max(step, Math.round((one.amount * scale) / step) * step)
  const room = low - SETUP_SECONDS
  const most = Math.floor(room / pace / step) * step
  const amount = Math.max(at(SCALE.gentle), Math.min(at(SCALE[intensity]), most))
  return {
    title: one.pace === undefined ? `${amount} s ${one.name}` : `${amount} ${one.name}`.replace(/^1 (.*)s$/, '1 $1'),
    seconds: Math.max(5, Math.round((amount * pace) / 5) * 5),
    reps: one.pace === undefined ? 0 : amount,
    isFitting: amount * pace <= room,
  }
}

/** The exercises that the settings allow. */
export function allowed(settings: Settings): Exercise[] {
  return library(settings).filter(one =>
    (settings.focus === 'mixed' || one.kind === settings.focus) &&
    (!settings.seatedOnly || one.isSeated === true) &&
    (!settings.quietOnly || one.isLoud !== true) &&
    (!settings.noFloor || one.isFloor !== true) &&
    (one.gear === undefined || settings.gear.includes(one.gear)) &&
    (one.areas === null ? settings.avoid.length === 0 : !one.areas.some(area => settings.avoid.includes(area))),
  )
}

/** Allowed exercises that fit in `low` seconds; the shortest alone when none does. */
export function fitting(low: number, settings: Settings): Exercise[] {
  const options = allowed(settings)
  const fits = options.filter(one => sized(one, settings.intensity, low).isFitting)
  const seconds = (one: Exercise) => sized(one, settings.intensity, low).seconds
  return fits.length > 0 ? fits : options.sort((a, b) => seconds(a) - seconds(b)).slice(0, 1)
}

/** The one seen longest ago, other than `current` where there is another. */
export function pick(options: readonly Exercise[], seen: Readonly<Record<string, number>>, current?: string): Exercise | undefined {
  const others = options.filter(one => one.id !== current)
  return [...(others.length > 0 ? others : options)]
    .sort((a, b) => (seen[a.id] ?? -Infinity) - (seen[b.id] ?? -Infinity) || 0)[0]
}

function move(one: Exercise, intensity: Settings['intensity'], low: number): Move {
  const { title, seconds, reps } = sized(one, intensity, low)
  return { id: one.id, title, tip: one.tip, seconds, reps }
}

export const totalSeconds = (moves: readonly Move[]): number =>
  moves.reduce((sum, one) => sum + one.seconds, 0) + SETUP_SECONDS * Math.max(0, moves.length - 1)

/** Seconds left for one more move, once getting up and the moves so far are taken off. */
const leftAfter = (budget: number, moves: readonly Move[]): number =>
  moves.length === 0 ? budget : budget - SETUP_SECONDS - totalSeconds(moves)

/** Up to `most` moves that fit in `budget` seconds together, each for another body area where it can be. */
export function circuit(
  settings: Settings, budget: number, seen: Readonly<Record<string, number>>, current: readonly string[] = [], most = MOST_MOVES,
): Move[] {
  const all = allowed(settings).sort((a, b) => (seen[a.id] ?? -Infinity) - (seen[b.id] ?? -Infinity) || 0)
  const fresh = all.filter(one => !current.includes(one.id))
  const pool = fresh.length >= 2 ? fresh : all
  const chosen: Exercise[] = []
  const moves: Move[] = []
  while (moves.length < most) {
    const left = leftAfter(budget, moves)
    const fits = pool.filter(one => !chosen.includes(one) && sized(one, settings.intensity, left).isFitting)
    const next = fits.find(one => !chosen.some(other => other.works === one.works)) ?? fits[0]
    if (!next) break
    chosen.push(next)
    moves.push(move(next, settings.intensity, left))
  }
  return moves
}

/** What to offer for a wait of at least `low` seconds, and whether there is anything to swap it for. */
export function plan(
  settings: Settings, low: number, seen: Readonly<Record<string, number>>, current: readonly string[] = [],
): { moves: Move[]; canSwap: boolean } {
  if (settings.circuits && low >= CIRCUIT_FROM) {
    const moves = circuit(settings, low, seen, current)
    if (moves.length > 1) return { moves, canSwap: allowed(settings).length > moves.length }
  }
  const options = fitting(low, settings)
  const chosen = pick(options, seen, current[0])
  return { moves: chosen ? [move(chosen, settings.intensity, low)] : [], canSwap: options.length > 1 }
}

/** The same moves under changed settings, or null when one of them is no longer allowed. */
export function resized(moves: readonly Move[], settings: Settings, budget: number): Move[] | null {
  const options = moves.length > 1 ? allowed(settings) : fitting(budget, settings)
  const next: Move[] = []
  for (const held of moves) {
    const one = options.find(option => option.id === held.id)
    if (!one) return null
    next.push(move(one, settings.intensity, leftAfter(budget, next)))
  }
  return next
}
