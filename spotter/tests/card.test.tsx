import { expect, mock, test } from 'claude-code/testing'
import type { On } from 'claude-code'

const BAND = {
  plugin: 'spotter',
  component: 'AbovePrompt',
  requestId: 'above-prompt',
  props: {
    hasSurvey: false, isCollapsed: false, isWorking: true, maxRows: 20, bodyColumns: 90,
    scroll: { offset: 0, bodyRows: 20 }, view: {},
  },
} as const
const NOON = new Date(2026, 11, 25, 12).getTime()

const world = (on: On, held: Record<string, unknown> = {}, beaten = 0) => {
  const clock = mock.clock(on, { now: NOON })
  const saved: Record<string, unknown> = { ...held }
  for (const key of ['sets', 'turns', 'isOff', 'settings', 'badges']) {
    on('store.set', { key }, (_, e, next) => {
      if (key === 'sets' && beaten-- > 0) return { value: { isSet: false, version: 99 } }
      saved[key] = e.value
      return next(e)
    })
  }
  mock.store(on, { setup: 1, ...held })
  on('command.register', () => ({ value: { command: 'spotter' } }))
  on('ui.open', () => ({ value: { isPlaced: true } }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('turn.start', (_, e) => ({ turnId: e.turnId }))
  on('turn.complete', (_, e) => ({ text: e.answer }))
  return { clock, saved }
}
const end = (turnId: string, more = {}) =>
  ({ turnId, answer: 'ok', durationMs: 1, isAborted: false, reason: 'answer', ...more }) as const

test('the card waits 25 s, on every surface', async ($, on) => {
  const { clock, saved } = world(on)
  await $.turn.start({ text: 'secret words', turnId: 't1' })
  await clock.advance(24_000)
  let ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  expect(await ui.find({ key: 'log' })).toBe(undefined)
  await ui.unmount()
  await clock.advance(1_500)
  for (const surface of ['terminal', 'desktop', 'vscode', 'mobile'] as const) {
    const ui = await $.ui.mount({ ...BAND, surface })
    expect(await ui.find({ type: 'Text', text: /^Claude likely needs about 2 min more, maybe 5 min \(still learning\)$/ })).toBeDefined()
    expect(await ui.find({ key: 'log' })).toBeDefined()
    await ui.unmount()
  }
})

test('the range follows a long turn, and the set stays', async ($, on) => {
  const { clock } = world(on)
  await $.turn.start({ text: '', turnId: 't1' })
  await clock.advance(26_000)
  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  expect(await ui.find({ type: 'Text', text: /needs about 2 min more, maybe 5 min/ })).toBeDefined()
  for (let i = 0; i < 16; i++) await clock.advance(30_000)
  expect(await ui.find({ type: 'Text', text: /needs about 5 min more, maybe 13 min/ })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: /^12 desk push-ups$/ })).toBeDefined()
  await $.turn.complete(end('t1'))
  await clock.advance(60_000)
  expect(await ui.find({ type: 'Text', text: /Finish your set, no rush/ })).toBeDefined()
  await ui.unmount()
})

test('a short turn and a subagent show nothing', async ($, on) => {
  const { clock, saved } = world(on)
  await $.turn.start({ text: '', turnId: 't1' })
  await clock.advance(10_000)
  await $.turn.complete(end('t1'))
  await $.turn.start({ text: '', turnId: 'a', agentId: 'agent' })
  await clock.advance(60_000)
  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  expect(await ui.find({ key: 'log' })).toBe(undefined)
  await ui.unmount()
})

test('logging is saved, counts once, and can be undone', async ($, on) => {
  const { clock, saved } = world(on)
  await $.turn.start({ text: 'secret words', turnId: 't1' })
  await clock.advance(26_000)
  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  await ui.press({ key: 'log' })
  expect(await ui.find({ type: 'Text', text: /1 of 6 sets today · 1-day streak · Beat the bot: 1 of 10/ })).toBeDefined()
  expect((saved.sets as unknown[]).length).toBe(1)
  await ui.press({ key: 'undo' })
  expect((saved.sets as unknown[]).length).toBe(0)
  expect(await ui.find({ key: 'log' })).toBeDefined()
  await ui.unmount()
})

test('swap changes the exercise; skip logs nothing and rests 5 min', async ($, on) => {
  const { clock, saved } = world(on)
  await $.turn.start({ text: '', turnId: 't1' })
  await clock.advance(26_000)
  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  expect(await ui.find({ type: 'Text', text: /^12 desk push-ups$/ })).toBeDefined()
  await ui.press({ key: 'swap' })
  expect(await ui.find({ type: 'Text', text: /^10 slow squats$/ })).toBeDefined()
  await ui.press({ key: 'skip' })
  expect(await ui.find({ type: 'Text', text: /No penalty/ })).toBeDefined()
  expect(saved.sets).toBe(undefined)
  await $.turn.complete(end('t1'))
  await $.turn.start({ text: '', turnId: 't2' })
  await clock.advance(60_000)
  expect(await ui.find({ key: 'log' })).toBe(undefined)
  await $.turn.complete(end('t2'))
  await clock.advance(5 * 60_000)
  await $.turn.start({ text: '', turnId: 't3' })
  await clock.advance(26_000)
  expect(await ui.find({ key: 'log' })).toBeDefined()
  await ui.unmount()
})

test('Claude finishing first keeps the set, then the card closes', async ($, on) => {
  const { clock, saved } = world(on)
  await $.turn.start({ text: '', turnId: 't1' })
  await clock.advance(30_000)
  await $.turn.complete(end('t1'))
  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  expect(await ui.find({ type: 'Text', text: /Finish your set, no rush/ })).toBeDefined()
  await clock.advance(3 * 60_000 + 1)
  expect(await ui.find({ key: 'log' })).toBe(undefined)
  await ui.unmount()
})

test('hides while Claude waits for the person, and leaves that time out', async ($, on) => {
  const { clock, saved } = world(on)
  on('classic.PermissionRequest', () => ({}))
  on('classic.PostToolUse', () => ({}))
  await $.turn.start({ text: '', turnId: 't1' })
  await clock.advance(10_000)
  await $.classic.PermissionRequest({ tool_name: 'Bash', tool_input: {} })
  await clock.advance(100_000)
  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  expect(await ui.find({ key: 'log' })).toBe(undefined)
  await $.classic.PostToolUse({ tool_name: 'Bash', tool_input: {}, tool_response: {}, tool_use_id: 'u' })
  await clock.advance(16_000)
  expect(await ui.find({ key: 'log' })).toBeDefined()
  await $.classic.PermissionRequest({ tool_name: 'Bash', tool_input: {} })
  expect(await ui.find({ key: 'log' })).toBe(undefined)
  await $.turn.complete(end('t1'))
  expect(saved.turns).toEqual([26])
  await ui.unmount()
})

test('the estimate follows Claude\'s task list, whose words are never kept', async ($, on) => {
  const { clock, saved } = world(on)
  on('tool.call', () => ({ result: {} }))
  const list = (...statuses: string[]) =>
    $.tool.call({ tool: 'TodoWrite', todos: statuses.map(status => ({ content: 'secret', activeForm: 'secret', status })) } as never)
  await $.turn.start({ text: '', turnId: 't1' })
  await list('in_progress', 'pending', 'pending', 'pending')
  await clock.advance(26_000)
  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  expect(await ui.find({ type: 'Text', text: /about 3 min more, maybe 5 min · step 1 of 4/ })).toBeDefined()
  const title = /^\d+ .*|.* \d+ s.*$/
  const before = await ui.find({ type: 'Text', text: title })
  await list('completed', 'completed', 'completed', 'in_progress')
  expect(await ui.find({ type: 'Text', text: /about 20 s more, maybe 40 s · step 4 of 4/ })).toBeDefined()
  expect(before).toBeDefined()
  await $.turn.complete(end('t1'))
  expect(JSON.stringify(saved).includes('secret')).toBe(false)
  await ui.unmount()
})

test('history from an earlier session counts, and no prompt text is kept', async ($, on) => {
  const yesterday = { id: 'a', at: NOON - 86_400_000, name: 'x', seconds: 30, finishedFirst: true }
  const { clock, saved } = world(on, { sets: [yesterday], turns: Array(20).fill(145) })
  await $.turn.start({ text: 'secret words', turnId: 't1' })
  await clock.advance(26_000)
  const ui = await $.ui.mount({ ...BAND, surface: 'terminal' })
  expect(await ui.find({ type: 'Text', text: /0 of 6 sets today · 1-day streak/ })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: /needs about 2 min more, maybe 5 min$/ })).toBeDefined()
  await ui.press({ key: 'log' })
  await $.turn.complete(end('t1'))
  expect(Object.keys(saved).sort()).toEqual(['badges', 'sets', 'turns'])
  expect(JSON.stringify(saved).includes('secret')).toBe(false)
  await ui.unmount()
})

test('/spotter off stops offers and now shows one', async ($, on) => {
  const { clock, saved } = world(on)
  const run = (args: string) => $.command.run({ command: 'spotter', args } as never)
  await run('off')
  await $.turn.start({ text: '', turnId: 't1' })
  await clock.advance(60_000)
  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  expect(await ui.find({ key: 'log' })).toBe(undefined)
  await run('now')
  expect(await ui.find({ key: 'log' })).toBeDefined()
  await ui.unmount()
})

test('a save another session beat is tried again, and a double press counts once', async ($, on) => {
  const { clock, saved } = world(on, {}, 2)
  await $.turn.start({ text: '', turnId: 't1' })
  await clock.advance(26_000)
  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  await Promise.all([ui.press({ key: 'log' }), ui.press({ key: 'log' }).catch(() => undefined)])
  expect((saved.sets as unknown[]).length).toBe(1)
  await ui.unmount()
})

const PANE = {
  plugin: 'spotter', component: 'Pane', requestId: 'spotter-settings',
  props: {
    title: 'Spotter settings', isFocused: false, bodyColumns: 60, placement: 'dock',
    scroll: { offset: 0, bodyRows: 40 }, view: {},
  },
} as const

test('settings are saved, shown on every surface, and change the open card', async ($, on) => {
  const { clock, saved } = world(on)
  await $.turn.start({ text: '', turnId: 't1' })
  await clock.advance(26_000)
  const card = await $.ui.mount({ ...BAND, surface: 'desktop' })
  await card.press({ key: 'settings' })
  for (const surface of ['terminal', 'desktop', 'vscode', 'mobile'] as const) {
    const pane = await $.ui.mount({ ...PANE, surface })
    expect(await pane.find({ key: 'avoid-knees' })).toBeDefined()
    await pane.unmount()
  }
  const pane = await $.ui.mount({ ...PANE, surface: 'desktop' })
  await pane.press({ key: 'avoid-wrists' })
  expect((await pane.find({ key: 'avoid-wrists' }))?.text).toBe('✓ Wrists')
  expect(await card.find({ type: 'Text', text: /desk push-ups/ })).toBe(undefined)
  expect(await card.find({ key: 'log' })).toBeDefined()
  await pane.press({ key: 'goal-more' })
  expect(await card.find({ type: 'Text', text: /0 of 7 sets today/ })).toBeDefined()
  expect(saved.settings).toMatchObject({ goal: 7, avoid: ['wrists'] })
  await pane.press({ key: 'reset' })
  expect(saved.settings).toMatchObject({ goal: 6, avoid: [] })
  await pane.unmount()
  await card.unmount()
})

test('one match hides Swap, and a new focus replaces the exercise', async ($, on) => {
  const { clock } = world(on, { settings: { focus: 'cardio', seatedOnly: true, avoid: [] } })
  await $.turn.start({ text: '', turnId: 't1' })
  await clock.advance(26_000)
  const card = await $.ui.mount({ ...BAND, surface: 'desktop' })
  expect(await card.find({ type: 'Text', text: /seated marching/ })).toBeDefined()
  expect(await card.find({ key: 'swap' })).toBe(undefined)
  await $.command.run({ command: 'spotter', args: 'settings' } as never)
  const pane = await $.ui.mount({ ...PANE, surface: 'desktop' })
  await pane.press({ key: 'focus-strength' })
  await pane.press({ key: 'avoid-knees' })
  expect(await card.find({ type: 'Text', text: /glute squeezes/ })).toBeDefined()
  await pane.unmount()
  await card.unmount()
})

test('rest time follows the setting', async ($, on) => {
  const { clock } = world(on, { settings: { restMinutes: 0 } })
  await $.turn.start({ text: '', turnId: 't1' })
  await clock.advance(26_000)
  const card = await $.ui.mount({ ...BAND, surface: 'desktop' })
  await card.press({ key: 'log' })
  await $.turn.complete(end('t1'))
  await $.turn.start({ text: '', turnId: 't2' })
  await clock.advance(26_000)
  expect(await card.find({ key: 'log' })).toBeDefined()
  expect(await card.find({ type: 'Text', text: /desk push-ups/ })).toBe(undefined)
  await card.unmount()
})

const STATS = { ...PANE, requestId: 'spotter-stats', props: { ...PANE.props, title: 'Spotter stats' } } as const

test('photo finish and long haul arrive when Claude ends after the set', async ($, on) => {
  const { clock, saved } = world(on)
  await $.turn.start({ text: '', turnId: 't1' })
  await clock.advance(598_000)
  const card = await $.ui.mount({ ...BAND, surface: 'desktop' })
  await card.press({ key: 'log' })
  expect(saved.badges).toBe(undefined)
  await clock.advance(3_000)
  await $.turn.complete(end('t1'))
  expect(Object.keys(saved.badges as object).sort()).toEqual(['long-haul', 'photo-finish'])
  expect(await card.find({ type: 'Text', text: /Badge earned: Photo finish, Long haul/ })).toBeDefined()
  expect(await card.find({ type: 'Text', text: /You finished first/ })).toBeDefined()
  await card.press({ key: 'undo' })
  expect(saved.badges).toEqual({})
  await card.unmount()
})

test('photo finish also counts just after Claude, but never after an interrupt', async ($, on) => {
  const { clock, saved } = world(on, { settings: { restMinutes: 0 } })
  const card = await $.ui.mount({ ...BAND, surface: 'desktop' })
  await $.turn.start({ text: '', turnId: 't1' })
  await clock.advance(30_000)
  await $.turn.complete(end('t1', { reason: 'aborted', isAborted: true }))
  await clock.advance(2_000)
  await card.press({ key: 'log' })
  expect(saved.badges).toBe(undefined)
  await $.turn.start({ text: '', turnId: 't2' })
  await clock.advance(30_000)
  await $.turn.complete(end('t2'))
  await clock.advance(2_000)
  await card.press({ key: 'log' })
  expect(Object.keys(saved.badges as object)).toEqual(['photo-finish'])
  await card.unmount()
})

test('a badge stays with its first set, whatever later sets do', async ($, on) => {
  const held = { at: 1, setId: 'old' }
  const { clock, saved } = world(on, { badges: { 'photo-finish': held } })
  await $.turn.start({ text: '', turnId: 't1' })
  await clock.advance(30_000)
  const card = await $.ui.mount({ ...BAND, surface: 'desktop' })
  await card.press({ key: 'log' })
  await $.turn.complete(end('t1'))
  await card.press({ key: 'undo' })
  expect(saved.badges).toEqual({ 'photo-finish': held })
  await card.unmount()
})

test('no offer on a rest day, though /spotter now still works', async ($, on) => {
  const { clock } = world(on)
  await $.command.run({ command: 'spotter', args: 'settings' } as never)
  const pane = await $.ui.mount({ ...PANE, surface: 'desktop' })
  await pane.press({ key: 'rest-day-5' })
  expect((await pane.find({ key: 'rest-day-5' }))?.text).toBe('✓ Fri')
  for (const day of [1, 2, 3]) await pane.press({ key: `rest-day-${day}` })
  expect((await pane.find({ key: 'rest-day-3' }))?.text).toBe('Wed')
  await $.turn.start({ text: '', turnId: 't1' })
  await clock.advance(60_000)
  const card = await $.ui.mount({ ...BAND, surface: 'desktop' })
  expect(await card.find({ key: 'log' })).toBe(undefined)
  await $.command.run({ command: 'spotter', args: 'now' } as never)
  expect(await card.find({ key: 'log' })).toBeDefined()
  await pane.unmount()
  await card.unmount()
})

test('stats draw everywhere and follow a logged set; tone changes the open card', async ($, on) => {
  const { clock } = world(on)
  await $.turn.start({ text: '', turnId: 't1' })
  await clock.advance(26_000)
  const card = await $.ui.mount({ ...BAND, surface: 'desktop' })
  await card.press({ key: 'settings' })
  const pane = await $.ui.mount({ ...PANE, surface: 'desktop' })
  await pane.press({ key: 'tone-sergeant' })
  expect(await card.find({ type: 'Text', text: /Move it, recruit!/ })).toBeDefined()
  await card.press({ key: 'stats' })
  for (const surface of ['terminal', 'desktop', 'vscode', 'mobile'] as const) {
    const stats = await $.ui.mount({ ...STATS, surface })
    expect(await stats.find({ type: 'Text', text: /^0 of 6 sets today$/ })).toBeDefined()
    expect(await stats.find({ type: 'Text', text: /^Hidden badge$/ })).toBeDefined()
    await stats.unmount()
  }
  const stats = await $.ui.mount({ ...STATS, surface: 'desktop' })
  await card.press({ key: 'log' })
  expect(await stats.find({ type: 'Text', text: /^1 of 6 sets today$/ })).toBeDefined()
  expect(await stats.find({ type: 'Text', text: /^12 of 100$/ })).toBeDefined()
  await stats.unmount()
  await pane.unmount()
  await card.unmount()
})

test('a newcomer sets up, then gets a first set that respects it', async ($, on) => {
  const { clock, saved } = world(on, { setup: undefined })
  await $.turn.start({ text: '', turnId: 't1' })
  await clock.advance(26_000)
  for (const surface of ['terminal', 'desktop', 'vscode', 'mobile'] as const) {
    const ui = await $.ui.mount({ ...BAND, surface })
    expect(await ui.find({ type: 'Text', text: /pain, dizziness or trouble breathing/ })).toBeDefined()
    expect(await ui.find({ key: 'log' })).toBe(undefined)
    await ui.unmount()
  }
  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  await ui.press({ key: 'avoid-wrists' })
  expect((await ui.find({ key: 'avoid-wrists' }))?.text).toBe('✓ Wrists')
  await ui.press({ key: 'start' })
  expect(await ui.find({ type: 'Text', text: /^10 slow squats$/ })).toBeDefined()
  expect(saved.settings).toMatchObject({ avoid: ['wrists'] })
  await ui.unmount()
})

test('setup outlasts the turn, and Not now ends it for good', async ($, on) => {
  const { clock } = world(on, { setup: undefined })
  await $.turn.start({ text: '', turnId: 't1' })
  await clock.advance(26_000)
  await $.turn.complete(end('t1'))
  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  expect(await ui.find({ key: 'start' })).toBeDefined()
  await ui.press({ key: 'later' })
  expect(await ui.find({ key: 'start' })).toBe(undefined)
  await $.turn.start({ text: '', turnId: 't2' })
  await clock.advance(26_000)
  expect(await ui.find({ key: 'start' })).toBe(undefined)
  expect(await ui.find({ key: 'log' })).toBeDefined()
  await ui.unmount()
})

test('setup hides while Claude waits for the person', async ($, on) => {
  const { clock } = world(on, { setup: undefined })
  on('classic.PermissionRequest', () => ({}))
  on('classic.PostToolBatch', () => ({}))
  await $.turn.start({ text: '', turnId: 't1' })
  await clock.advance(26_000)
  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  await $.classic.PermissionRequest({ tool_name: 'Bash', tool_input: {} })
  expect(await ui.find({ key: 'start' })).toBe(undefined)
  await $.classic.PostToolBatch({ tool_calls: [] })
  expect(await ui.find({ key: 'start' })).toBeDefined()
  await ui.unmount()
})

test('/spotter undo works after the card has gone, for today only', async ($, on) => {
  const old = { id: 'old', at: NOON - 86_400_000, name: 'x', seconds: 30, finishedFirst: false }
  const { clock, saved } = world(on, { sets: [old] })
  const run = (args: string) => $.command.run({ command: 'spotter', args } as never)
  await $.turn.start({ text: '', turnId: 't1' })
  await clock.advance(26_000)
  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  await ui.press({ key: 'log' })
  await clock.advance(61_000)
  expect(await ui.find({ key: 'undo' })).toBe(undefined)
  expect(await run('undo')).toMatchObject({ text: 'Undone: 12 desk push-ups.' })
  expect(saved.sets).toEqual([old])
  expect(await run('undo')).toMatchObject({ text: 'No set from today to undo.' })
  await ui.unmount()
})

test('every button has a name, no two on one drawing share one, and pictures never carry meaning alone', async ($, on) => {
  const { clock } = world(on)
  await $.command.run({ command: 'spotter', args: 'stats' } as never)
  await $.command.run({ command: 'spotter', args: 'settings' } as never)
  await $.turn.start({ text: '', turnId: 't1' })
  await clock.advance(26_000)
  for (const place of [BAND, PANE, STATS]) {
    const ui = await $.ui.mount({ ...place, surface: 'desktop' } as typeof BAND & { surface: 'desktop' })
    const names = (await ui.findAll({ type: 'Button' })).map(button => button.text)
    expect(names.every(name => name.trim().length > 1)).toBe(true)
    expect(new Set(names).size).toBe(names.length)
    await ui.unmount()
  }
  const stats = await $.ui.mount({ ...STATS, surface: 'desktop' })
  const pictures = await stats.findAll({ type: 'Svg' })
  const states = await stats.findAll({ type: 'Text', text: /^(✓ Earned|Locked|Not yet|\d+ of \d+)$/ })
  expect(pictures.length).toBe(8)
  expect(states.length).toBe(8)
  await stats.unmount()
})

type Commands = { command: { run: (e: never) => Promise<unknown> } }
const spotter = ($: Commands, args: string) =>
  $.command.run({ command: 'spotter', args } as never) as Promise<{ text: string }>

test('a long wait brings one circuit after the rest, which logs and undoes as one', async ($, on) => {
  const { clock, saved } = world(on)
  await $.turn.start({ text: '', turnId: 't1' })
  await clock.advance(26_000)
  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  await ui.press({ key: 'log' })
  await clock.advance(230_000)
  expect(await ui.find({ key: 'log' })).toBe(undefined)
  await clock.advance(80_000)
  expect(await ui.find({ type: 'Text', text: /^Circuit: [234] moves$/ })).toBeDefined()
  await ui.press({ key: 'log' })
  const count = (saved.sets as { moves?: string[] }[]).at(-1)!.moves!.length
  expect(await ui.find({ type: 'Text', text: new RegExp(`^${count + 1} of 6 sets today`) })).toBeDefined()
  await ui.press({ key: 'undo' })
  expect((saved.sets as unknown[]).length).toBe(1)
  await ui.press({ key: 'log' })
  await clock.advance(1_200_000)
  expect(await ui.find({ key: 'log' })).toBe(undefined)
  await ui.unmount()
})

test('no circuit after a skip, over an open set, or when turned off', async ($, on) => {
  const { clock } = world(on, { settings: { restMinutes: 0 } })
  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  await $.turn.start({ text: '', turnId: 't1' })
  await clock.advance(26_000)
  await ui.press({ key: 'skip' })
  await clock.advance(900_000)
  expect(await ui.find({ key: 'log' })).toBe(undefined)
  await $.turn.complete(end('t1'))
  await $.turn.start({ text: '', turnId: 't2' })
  await clock.advance(900_000)
  expect(await ui.find({ key: 'log' })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: /^Circuit/ })).toBe(undefined)
  await $.turn.complete(end('t2'))
  await spotter($, 'settings')
  const pane = await $.ui.mount({ ...PANE, surface: 'desktop' })
  await pane.press({ key: 'circuits' })
  await $.turn.start({ text: '', turnId: 't3' })
  await clock.advance(26_000)
  await ui.press({ key: 'log' })
  await clock.advance(900_000)
  expect(await ui.find({ key: 'log' })).toBe(undefined)
  await pane.unmount()
  await ui.unmount()
})

test('a pause holds offers, clears an open card, and ends by itself', async ($, on) => {
  const { clock, saved } = world(on)
  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  await $.turn.start({ text: '', turnId: 't1' })
  await clock.advance(26_000)
  expect((await spotter($, 'pause 30m')).text).toMatch(/^Paused until 12:30/)
  expect(await ui.find({ key: 'log' })).toBe(undefined)
  await $.turn.complete(end('t1'))
  await $.turn.start({ text: '', turnId: 't2' })
  await clock.advance(60_000)
  expect(await ui.find({ key: 'log' })).toBe(undefined)
  expect((await spotter($, '')).text).toMatch(/^Paused until 12:30/)
  await clock.advance(1_800_000)
  await $.turn.complete(end('t2'))
  await $.turn.start({ text: '', turnId: 't3' })
  await clock.advance(26_000)
  expect(await ui.find({ key: 'log' })).toBeDefined()
  expect((await spotter($, 'pause forever')).text).toMatch(/^Try/)
  await spotter($, 'pause 2h')
  await spotter($, 'on')
  expect(saved.settings).toMatchObject({ pausedUntil: 0 })
  await ui.unmount()
})

test('quiet hours hold offers, though asking still works', async ($, on) => {
  const { clock } = world(on, { settings: { quietHours: { isOn: true, from: 11, to: 13 } } })
  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  await $.turn.start({ text: '', turnId: 't1' })
  await clock.advance(400_000)
  expect(await ui.find({ key: 'log' })).toBe(undefined)
  await spotter($, 'circuit')
  expect(await ui.find({ type: 'Text', text: /^Circuit: 3 moves$/ })).toBeDefined()
  await ui.unmount()
})

test('your own exercise comes from the pane, turns up first, and survives a reset', async ($, on) => {
  const { clock, saved } = world(on)
  const said: unknown[] = []
  on('ui.toast', (_, e) => {
    said.push(JSON.stringify(e))
    return { value: undefined }
  })
  await spotter($, 'settings')
  for (const surface of ['terminal', 'desktop', 'vscode', 'mobile'] as const) {
    const pane = await $.ui.mount({ ...PANE, surface })
    expect(await pane.find({ key: 'own-add-0' })).toBeDefined()
    await pane.unmount()
  }
  const pane = await $.ui.mount({ ...PANE, surface: 'desktop' })
  await pane.input({ key: 'own-add-0', text: '8 pull-ups, back, shoulders' })
  expect(saved.settings).toMatchObject({ own: [{ name: 'pull-ups', amount: 8 }] })
  await pane.press({ key: 'reset' })
  expect(saved.settings).toMatchObject({ own: [{ name: 'pull-ups' }] })
  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  await $.turn.start({ text: '', turnId: 't1' })
  await clock.advance(26_000)
  expect(await ui.find({ type: 'Text', text: /^8 pull-ups$/ })).toBeDefined()
  await spotter($, 'remove Pull-Ups')
  expect(await ui.find({ type: 'Text', text: /pull-ups/ })).toBe(undefined)
  expect(await ui.find({ key: 'log' })).toBeDefined()
  expect((await spotter($, 'add ten rows')).text).toMatch(/^Start with an amount/)
  await pane.unmount()
  await ui.unmount()
})

test('pausing first does not hide the safety card from a newcomer', async ($, on) => {
  const { clock } = world(on, { setup: undefined })
  await spotter($, 'pause 1h')
  await spotter($, 'on')
  await $.turn.start({ text: '', turnId: 't1' })
  await clock.advance(26_000)
  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  expect(await ui.find({ key: 'start' })).toBeDefined()
  await ui.unmount()
})
