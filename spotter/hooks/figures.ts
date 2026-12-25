import { EXERCISES } from './exercises'

/** A pose in a 40 by 40 square: the head, the body's lines, and quieter lines for props and movement. */
export type Figure = { head?: [x: number, y: number, r: number]; body: string; prop?: string }

const CHAIR = 'M10 14v20M10 25h11v9'
const FLOOR = 'M4 35h32'

const FIGURES: Readonly<Record<string, Figure>> = {
  'desk-push-ups': { head: [27, 11, 3], body: 'M8 34L23 16L30 23', prop: 'M27 23h9M33 23v12' },
  'slow-squats': { head: [23, 9, 3], body: 'M20 14L13 23L24 25L20 34M20 15L31 16', prop: 'M34 21v8M32 27l2 2 2-2' },
  'shoulder-rolls': { head: [20, 11, 3.5], body: 'M12 20h16M20 20v14M12 20v10M28 20v10', prop: 'M6 20a6 6 0 0 1 7-7M11 11l2 2-2 2M34 20a6 6 0 0 0-7-7M29 11l-2 2 2 2' },
  march: { head: [19, 7, 3], body: 'M19 12v11M19 23l-2 11M19 23l8 1v7M19 14l-6 6M19 14l7 5' },
  'calf-raises': { head: [17, 6, 3], body: 'M17 11v11M17 22l-1 9 4 3M17 13l6 7', prop: 'M10 35h14M31 26V14M28 17l3-3 3 3' },
  'neck-tilts': { head: [24, 13, 5], body: 'M20 24l2-6M8 33c0-6 4-9 12-9s12 3 12 9', prop: 'M11 16a10 10 0 0 1 5-9M12 7h4v4' },
  'seated-march': { head: [15, 8, 3], body: 'M14 13v11l11 1v9M14 24l12-6 1 8M14 16l6 5', prop: CHAIR },
  'glute-squeezes': { head: [19, 8, 3], body: 'M18 13v12h10v9M18 16l6 5', prop: 'M12 28h13M4 25h8M9 22l3 3-3 3' },
  'far-gaze': { head: [20, 20, 4], body: 'M5 20c4-7 9-10 15-10s11 3 15 10c-4 7-9 10-15 10S9 27 5 20z' },
  'shadow-boxing': { head: [18, 7, 3], body: 'M17 12l-1 11M16 23l-6 11M16 23l8 11M17 14l13-1M17 15l5 5 4-4', prop: 'M34 9v8M37 11v4' },
  'wall-sit': { head: [14, 8, 3], body: 'M12 13v11h12v10M12 16l7 6', prop: 'M8 4v31' },
  'wrist-circles': { body: 'M7 34l10-10M17 24l-1-9M17 24l4-10M17 24l8-6M17 24l8 1', prop: 'M27 10a11 11 0 0 1 5 14M29 23l3 2 2-3' },
  'step-touches': { head: [16, 7, 3], body: 'M16 12v11M16 23v11M16 23l10 10M16 14l-6 6M16 14l8 4', prop: 'M27 26h8M32 23l3 3-3 3' },
  'wall-push-ups': { head: [24, 10, 3], body: 'M11 34L21 15L32 18', prop: 'M33 4v31' },
  'seated-twists': { head: [20, 9, 3], body: 'M20 14v11M20 25l-6 1v8M20 25l6 1v8M20 17l-9 2M20 17l-6 5', prop: 'M27 12a9 9 0 0 1 1 9M31 20l-3 2-2-3M13 29h14' },
  'jumping-jacks': { head: [20, 9, 3], body: 'M20 14v9M20 23l-8 10M20 23l8 10M20 16l-10-8M20 16l10-8', prop: 'M8 36h5M27 36h5' },
  'sit-to-stands': { head: [24, 8, 3], body: 'M21 13l-5 10 8 3-1 8M21 15l7 4', prop: 'M6 14v20M6 27h9v7M34 26V14M31 17l3-3 3 3' },
  'chest-opener': { head: [21, 7, 3], body: 'M19 12c5 4 4 8 1 12M20 24v10M19 13l-9 9', prop: 'M28 17h7M32 14l3 3-3 3' },
  'high-knees': { head: [20, 7, 3], body: 'M19 12v11l-3 11M19 23l9-5 1 8M19 14l7 3 3-5M19 14l-6 5-4-3', prop: 'M22 35h4M34 24v-7M32 19l2-2 2 2' },
  'reverse-lunges': { head: [19, 7, 3], body: 'M19 12v12l9 1v9M19 24l-5 8-8 2M19 14l5 5-5 4', prop: 'M10 22H4M6 20l-2 2 2 2' },
  'box-breaths': { head: [20, 20, 3], body: 'M9 9h22v22H9z', prop: 'M18 6l3 3-3 3M34 18l-3 3-3-3M22 34l-3-3 3-3M6 22l3-3 3 3' },
  'leg-extensions': { head: [15, 8, 3], body: 'M14 13v11l10 1v9M14 24l20-2v-4M14 16l5 6', prop: CHAIR },
  'calf-stretch': { head: [23, 10, 3], body: 'M20 15l-4 8-9 11M16 23l9 3-1 8M20 16l12-1', prop: 'M33 4v31' },
  'glute-bridges': { head: [7, 29, 3], body: 'M11 31l11-10 9-2 1 15M12 32l9 2', prop: 'M4 35h32M22 15V8M20 10l2-2 2 2' },
  'ankle-circles': { body: 'M15 5v19l13 6', prop: 'M31 20a10 10 0 0 1-8 15M26 36l-3-1 2-3' },
  plank: { head: [32, 19, 3], body: 'M28 22L6 32M28 22v11h6', prop: FLOOR },
  'hamstring-stretch': { head: [30, 13, 3], body: 'M25 15l-11 4-1 15M14 19l14 14 2-4M24 16l-1 8', prop: FLOOR },
  'dead-bugs': { head: [8, 29, 3], body: 'M12 31h12M14 30V17M24 31V20h8M24 31l12-4', prop: FLOOR },
  'band-pull-aparts': { head: [20, 7, 3], body: 'M20 12v12M20 24l-5 10M20 24l5 10M7 15h26', prop: 'M7 15c4 7 22 7 26 0' },
  'dumbbell-curls': { head: [20, 7, 3], body: 'M20 12v12M20 24l-5 10M20 24l5 10M20 14l-8 7-1-6M20 14l8 7 1-6', prop: 'M7 14h8M7 12v4M15 12v4M25 14h8M25 12v4M33 12v4' },
  'band-rows': { head: [14, 9, 3], body: 'M13 14v15h19v-6M13 17l-5 6h9', prop: 'M17 23l15 3M4 35h32' },
  'dumbbell-presses': { head: [20, 11, 3], body: 'M20 16v9M20 25l-5 9M20 25l5 9M20 18l-8-2V8M20 18l8-2V8', prop: 'M8 7h8M8 5v4M16 5v4M24 7h8M24 5v4M32 5v4' },
}
const ANYONE: Figure = { head: [20, 10, 3.5], body: 'M10 9l5 8h10l5-8M20 17v8M20 25l-6 8M20 25l6 8' }

/** "slow squats" is told by "squat", so someone's own "jump squats" gets that pose. */
const WORDS = EXERCISES.map(({ id, name }) => ({ id, word: name.split(' ').at(-1)!.replace(/e?s$/, '') }))

export function figureOf(id: string): Figure {
  const held = FIGURES[id]
  if (held) return held
  const like = WORDS.find(one => one.word.length > 3 && id.includes(one.word))
  return (like && FIGURES[like.id]) ?? ANYONE
}

export function figureIcon(id: string): string {
  const { head, body, prop } = figureOf(id)
  const line = 'fill="none" stroke-linecap="round" stroke-linejoin="round"'
  return `<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40" viewBox="0 0 40 40"><rect width="40" height="40" rx="8" fill="#E1F5EE"/>${
    prop ? `<path d="${prop}" ${line} stroke="#3E9C82" stroke-width="1.5"/>` : ''
  }<path d="${body}" ${line} stroke="#0F6E56" stroke-width="2.5"/>${
    head ? `<circle cx="${head[0]}" cy="${head[1]}" r="${head[2]}" fill="#0F6E56"/>` : ''
  }</svg>`
}
