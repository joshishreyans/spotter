export const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const

/** A local calendar day as a whole number, so neighbours differ by one. */
export function dayOf(at: number): number {
  const date = new Date(at)
  return Math.round(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86_400_000)
}

/** 0 for Sunday to 6 for Saturday. */
export const weekday = (day: number) => (((day + 4) % 7) + 7) % 7
