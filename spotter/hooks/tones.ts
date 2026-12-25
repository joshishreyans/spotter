import type { Settings } from '../types'

type Lines = {
  /** `usual` reads "about 2 min"; `most` is ", maybe 6 min" or empty. */
  offer: (usual: string, most: string) => string
  idle: string
  early: string
  first: string
  logged: string
  skipped: string
}

// Every tone keeps the facts: how long is left, and that nothing is lost.
export const TONES: Readonly<Record<Settings['tone'], Lines>> = {
  calm: {
    offer: (usual, most) => `Claude likely needs ${usual} more${most}`,
    idle: 'A set for whenever you like.',
    early: 'Claude is ready. Finish your set, no rush.',
    first: 'Nice work. You finished first.',
    logged: 'Nice work.',
    skipped: 'Skipped. No penalty.',
  },
  hype: {
    offer: (usual, most) => `You have ${usual}${most}. Let's go!`,
    idle: 'Bonus set! Ready when you are!',
    early: 'Claude is ready, and you are still moving. Finish strong, no rush!',
    first: 'You finished first! Huge!',
    logged: 'Boom! That is a set!',
    skipped: 'Skipped, no penalty. We go next time!',
  },
  sergeant: {
    offer: (usual, most) => `Claude is busy for ${usual}${most}. Move it, recruit!`,
    idle: 'Volunteering? Good. Here is your set.',
    early: 'Claude is ready. It can wait. Finish properly.',
    first: 'You beat the machine. Outstanding.',
    logged: 'Set complete. Good work, recruit.',
    skipped: 'Skipped. No penalty. As you were.',
  },
  silent: {
    offer: (usual, most) => usual + most,
    idle: 'Set',
    early: 'Claude is ready',
    first: 'Logged',
    logged: 'Logged',
    skipped: 'Skipped',
  },
}
