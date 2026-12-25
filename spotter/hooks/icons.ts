import type { Stats } from '../types'

export const PATHS: Readonly<Record<Stats['badges'][number]['id'] | 'lock', string>> = {
  'photo-finish': 'M6 21V4h11l-2 4 2 4H6',
  'beat-the-bot': 'M8 4h8v5a4 4 0 0 1-8 0zM12 13v4M8 20h8M8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4',
  'long-haul': 'M7 4h10M7 20h10M8 4c0 6 8 10 8 16M16 4c0 6-8 10-8 16',
  'week-one': 'M12 3c1 4 5 6 5 11a5 5 0 0 1-10 0c0-2 1-3 2-4 2 0 3-3 3-7z',
  'smart-rest': 'M19 14a8 8 0 1 1-9-10 6 6 0 0 0 9 10z',
  'all-rounder': 'M5 11a7 7 0 1 1 1 5M5 20v-4h4',
  century: 'M3 12h18M6 9v6M18 9v6M9 6v12M15 6v12',
  comeback: 'M9 6l-4 4 4 4M5 10h9a5 5 0 0 1 0 10h-3',
  lock: 'M6 11h12v9H6zM9 11V8a3 3 0 0 1 6 0v3',
}

/** Purple for badges about the wait, teal for the rest, a dashed outline until earned. */
export function badgeIcon(badge: Stats['badges'][number]): string {
  const [fill, ink] = !badge.isEarned ? ['none', '#878787'] : badge.group === 'wait' ? ['#EEEDFE', '#534AB7'] : ['#E1F5EE', '#0F6E56']
  const edge = badge.isEarned ? '' : ' stroke="#878787" stroke-dasharray="3 3"'
  return `<svg xmlns="http://www.w3.org/2000/svg" width="36" height="36" viewBox="0 0 36 36"><rect x="1" y="1" width="34" height="34" rx="8" fill="${fill}"${edge}/><path transform="translate(6 6)" d="${PATHS[badge.isSecret ? 'lock' : badge.id]}" fill="none" stroke="${ink}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`
}
