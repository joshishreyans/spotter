export type Phase = 'offer' | 'early' | 'logged' | 'skipped'
export type Area = 'neck' | 'shoulders' | 'wrists' | 'back' | 'knees' | 'ankles'
export type Gear = 'band' | 'dumbbell'
export type Kind = 'mobility' | 'strength' | 'cardio'

export type Works = 'neck' | 'arms' | 'back' | 'core' | 'legs'
export type BadgeId =
  | 'photo-finish' | 'beat-the-bot' | 'long-haul' | 'week-one'
  | 'smart-rest' | 'all-rounder' | 'century' | 'comeback'

/** Rest weekdays (0 is Sunday) in force from one local day on. */
export type RestPlan = { from: number; days: number[] }[]

/** An exercise the person added. What they did not say stays null, never guessed. */
export type OwnExercise = {
  name: string
  /** Reps, or seconds for a hold. */
  amount: number
  isHold: boolean
  areas: Area[] | null
  kind: Kind | null
  isSeated: boolean
  isLoud: boolean
  isFloor: boolean
}

export type Settings = {
  goal: number
  intensity: 'gentle' | 'normal' | 'hard'
  focus: 'mixed' | Kind
  seatedOnly: boolean
  quietOnly: boolean
  noFloor: boolean
  avoid: Area[]
  gear: Gear[]
  /** Quiet minutes after a set is logged or skipped. */
  restMinutes: number
  /** Every plan so far, so that a change never rewrites past streaks. */
  restPlan: RestPlan
  tone: 'calm' | 'hype' | 'sergeant' | 'silent'
  /** Whole hours between which nothing is offered; may run past midnight. */
  quietHours: { isOn: boolean; from: number; to: number }
  /** No offers before this time; 0 when not paused. */
  pausedUntil: number
  /** Offer several moves in one go when a wait turns out long. */
  circuits: boolean
  own: OwnExercise[]
}

/** When each badge was earned, and by which set. */
export type Earned = Partial<Record<BadgeId, { at: number; setId: string | null }>>

export type Stats = {
  setsToday: number
  streak: number
  firsts: number
  goal: number
  isRestDay: boolean
  sets: number
  reps: number
  minutes: number
  week: { label: string; count: number; isRest: boolean }[]
  badges: {
    id: BadgeId
    name: string
    how: string
    group: 'wait' | 'general'
    isEarned: boolean
    isSecret: boolean
    status: string
  }[]
}

/** One exercise, already sized for the wait. */
export type Move = { id: string; title: string; tip: string; seconds: number; reps: number }

export type Card = {
  phase: Phase
  /** One move for a set, several for a circuit. */
  moves: Move[]
  /** Seconds the moves were made to fit in. */
  budget: number
  tone: Settings['tone']
  canSwap: boolean
  goal: number
  /** Likely seconds left, worked out again while Claude keeps going. */
  low: number
  high: number
  /** The middle guess, between them. */
  typical: number
  isLearning: boolean
  /** Where Claude is in its own task list, such as "step 3 of 5". */
  step: string | null
  /** Claude's turn is still going. */
  isRunning: boolean
  /** Claude is waiting for the person, so the card stays out of the way. */
  isWaiting: boolean
  /** The logged set's id, for Undo. */
  setId: string | null
  setsToday: number
  streak: number
  firsts: number
  /** The logged set came before Claude finished. */
  isFirst: boolean
  /** Names of badges this set earned. */
  newBadges: string[]
}

/** The first-run card: put away, on screen, or hidden while Claude waits for the person. */
export type SetupStep = 'closed' | 'open' | 'waiting'

declare module 'claude-code' {
  interface PluginState {
    spotter: { card: Shaped<Card | null>; settings: Shaped<Settings>; stats: Shaped<Stats | null>; setup: SetupStep }
  }
}
