import { expect, mock, test } from 'claude-code/testing'

import { EXERCISES } from '../hooks/exercises'
import { figureIcon, figureOf } from '../hooks/figures'

const BAND = {
  plugin: 'spotter', component: 'AbovePrompt', requestId: 'above-prompt', surface: 'desktop',
  props: { hasSurvey: false, isCollapsed: false, isWorking: false, maxRows: 20, bodyColumns: 90, scroll: { offset: 0, bodyRows: 20 }, view: {} },
} as const

test('every exercise has a picture of its own', () => {
  expect(new Set(EXERCISES.map(one => figureOf(one.id).body)).size).toBe(EXERCISES.length)
  expect(EXERCISES.some(one => figureOf(one.id).body === figureOf('own-something else').body)).toBe(false)
})

test('an exercise of your own borrows the closest pose', () => {
  expect(figureOf('own-jump squats')).toBe(figureOf('slow-squats'))
  expect(figureOf('own-pull-ups')).toBe(figureOf('own-something else'))
})

test('the picture follows the exercise on the card, and a circuit shows one per move', async ($, on) => {
  mock.clock(on, { now: new Date(2026, 11, 25, 12).getTime() })
  mock.store(on, { setup: 1 })
  on('command.register', () => ({ value: { command: 'spotter' } }))
  const run = (args: string) => $.command.run({ command: 'spotter', args } as never)
  await run('now')
  const ui = await $.ui.mount(BAND)
  const pictures = async () => (await ui.findAll({ type: 'Svg' })).map(one => (one.props as { source: string }).source)
  expect(await pictures()).toEqual([figureIcon('desk-push-ups')])
  await ui.press({ key: 'swap' })
  const [next] = await pictures()
  expect(next === figureIcon('desk-push-ups')).toBe(false)
  await run('circuit')
  expect(new Set(await pictures()).size).toBe(3)
  await ui.unmount()
})
