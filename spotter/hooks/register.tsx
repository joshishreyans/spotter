import { atom, read, update } from 'claude-code'
import type { Elements, EngineInterface, Register, Timer } from 'claude-code'

import type { Card, Settings } from '../types'
import { BADGES, met } from './badges'
import { dayOf } from './days'
import { budgetFor, estimate, FOLLOW_MS, LONG_AFTER, OFFER_AFTER } from './estimate'
import { allowed, ASKED_BUDGET, circuit, plan, resized, totalSeconds } from './exercises'
import {
  addSet, addTurn, closeSets, earn, idsOf, loadEarned, loadSettings, removeSet, saveSettings, sets, totals, turns, unearn,
} from './history'
import { figureIcon } from './figures'
import { badgeIcon } from './icons'
import { addedLine, isSame, OWN_HINT, OWN_SHORT, parseOwn, withOwn } from './own'
import { groups, matchLine, ownGroup, SAFETY, setupGroups, type Group } from './pane'
import { DEFAULTS, hushed, pauseEnd, replan, settingsFrom, untilText } from './settings'
import { statsFrom } from './stats'
import { LIST_TOOLS, stepLine, stepsAfter, type Steps } from './steps'
import { bars, readsSame, words } from './words'

const card = atom({ plugin: 'spotter', key: 'card' } as const, null, { shape: 'card-5' })
const settings = atom({ plugin: 'spotter', key: 'settings' } as const, DEFAULTS, { shape: 'settings-3' })
const stats = atom({ plugin: 'spotter', key: 'stats' } as const, null, { shape: 'stats-1' })

const setup = atom({ plugin: 'spotter', key: 'setup' } as const, 'closed')

const PANE = 'spotter-settings'
const STATS = 'spotter-stats'

const CLOSE_SETTLED_MS = 60_000
const CLOSE_EARLY_MS = 3 * 60_000

type Turn = {
  id: string
  startedAt: number
  /** Time spent waiting for the person, which is not Claude working. */
  waitedMs: number
  blockedAt: number | null
  isOffered: boolean
  /** The offer at OFFER_AFTER was made, or passed over. */
  isTried: boolean
  /** No circuit any more: one was offered, or the person skipped. */
  isClosed: boolean
  /** Sets logged while this turn ran. */
  setIds: string[]
  /** Claude's own task list in this turn. */
  steps: Steps
}
type Ended = { at: number; seconds: number; isAnswer: boolean }

// One session per copy of this module; a reload starts these over.
let turn: Turn | null = null
let ended: Ended | null = null
let blocks: string[] = []
let offerTimer: Timer | null = null
let closeTimer: Timer | null = null
let followTimer: Timer | null = null
let skippedAt = -Infinity
/** When each exercise was last shown or done, so the choice moves around. */
let seen: Record<string, number> = {}
let isLogging = false

/** Changes the card on screen, if there is one. */
const patch = async ($: EngineInterface, edit: (now: Card) => Partial<Card>) => {
  await update($, card, now => (now ? { ...now, ...edit(now) } : now))
}

const closeAfter = ($: EngineInterface, ms: number) => {
  closeTimer?.cancel()
  closeTimer = $.clock.after(ms, () => void update($, card, () => null))
}

/** Works the stats view out again after a change. */
const refresh = async ($: EngineInterface) => {
  const next = statsFrom(await sets($), await loadEarned($), await loadSettings($), await $.clock.now())
  await update($, stats, () => next)
}

/** Records any badge now met, and answers the new ones' names. */
const award = async ($: EngineInterface, setId: string | null): Promise<string[]> => {
  const now = await $.clock.now()
  const fresh = await earn($, met(await sets($), await loadSettings($), now), now, setId)
  return BADGES.filter(badge => fresh.includes(badge.id)).map(badge => badge.name)
}

/** Seconds Claude has worked in this turn. */
const workedSeconds = async ($: EngineInterface): Promise<number> => {
  if (!turn) return 0
  const now = await $.clock.now()
  const waiting = turn.blockedAt === null ? 0 : now - turn.blockedAt
  return (now - turn.startedAt - turn.waitedMs - waiting) / 1000
}

const guessNow = async ($: EngineInterface) => {
  const [past, worked] = [await turns($), await workedSeconds($)]
  const steps = turn?.steps ?? []
  return { ...estimate(past, worked, steps), step: stepLine(steps) }
}

/** Brings the estimate on an open card up to date. The set itself stays. */
const renew = async ($: EngineInterface, id: string) => {
  const next = await guessNow($)
  if (turn?.id !== id || turn.blockedAt !== null) return
  await patch($, held => (held.phase !== 'offer' || !held.isRunning || readsSame(held, next) ? {} : next))
}

/** Renews the estimate for as long as this turn runs. */
const follow = ($: EngineInterface, id: string) => {
  followTimer?.cancel()
  followTimer = $.clock.after(FOLLOW_MS, async () => {
    await renew($, id)
    if (turn?.id === id) follow($, id)
  })
}

/**
 * Puts a set on screen, or a circuit. `least` is the fewest moves worth
 * showing. False when the settings leave too little.
 */
const show = async ($: EngineInterface, isRunning: boolean, least = 1, isAsked = false): Promise<boolean> => {
  const mine = await loadSettings($)
  const guess = await guessNow($)
  const now = await $.clock.now()
  const all = await sets($)
  for (const one of all) for (const id of idsOf(one)) seen[id] = Math.max(seen[id] ?? 0, one.at)
  const budget = isAsked ? ASKED_BUDGET : budgetFor(guess.low, await workedSeconds($))
  const { moves, canSwap } = isAsked
    ? { moves: circuit(mine, budget, seen, [], 3), canSwap: allowed(mine).length > 3 }
    : plan(mine, budget, seen)
  if (moves.length < least) return false
  for (const one of moves) seen[one.id] = now
  closeTimer?.cancel()
  const next: Card = {
    phase: 'offer', moves, budget, tone: mine.tone, canSwap, goal: mine.goal, ...guess,
    ...totals(all, now, mine.restPlan),
    isRunning, isWaiting: false, setId: null, isFirst: false, newBadges: [],
  }
  await update($, card, () => next)
  if (turn && moves.length > 1) turn.isClosed = true
  if (turn) follow($, turn.id)
  return true
}

/** True until someone has answered the setup card or logged a set. */
const isNew = async ($: EngineInterface): Promise<boolean> => {
  for (const key of ['setup', 'sets']) {
    if ((await $.store.get(key)) !== undefined) return false
  }
  return true
}

const openSetup = async ($: EngineInterface) => {
  const mine = await loadSettings($)
  await update($, settings, () => mine)
  await update($, card, () => null)
  await update($, setup, () => 'open')
}

/** Puts the setup card away for good, with a first set when asked for. */
const finishSetup = async ($: EngineInterface, isStarting: boolean) => {
  await $.store.set('setup', await $.clock.now())
  await update($, setup, () => 'closed')
  if (turn) turn.isOffered = true
  if (isStarting) await show($, turn !== null)
}

/** Milliseconds until the rest between sets is over. */
const restLeft = async ($: EngineInterface, mine: Settings): Promise<number> => {
  const lastSet = (await sets($)).at(-1)?.at ?? -Infinity
  return Math.max(lastSet, skippedAt) + mine.restMinutes * 60_000 - (await $.clock.now())
}

const offer = async ($: EngineInterface, id: string) => {
  if (turn?.id === id) turn.isTried = true
  if (await $.store.get('isOff')) return
  const mine = await loadSettings($)
  if (hushed(mine, await $.clock.now())) return
  if ((await restLeft($, mine)) > 0) return
  // The turn may have ended or stopped for the person while the store was read.
  if (turn?.id !== id || turn.isOffered || turn.blockedAt !== null) return
  turn.isOffered = true
  if (await isNew($)) {
    turn.isClosed = true
    await openSetup($)
    return
  }
  await show($, true)
  await settleLate($, id)
}

/** A card that arrived as its turn ended says so. */
const settleLate = async ($: EngineInterface, id: string) => {
  if (turn?.id === id) return
  await patch($, () => ({ phase: 'early', isRunning: false }))
  closeAfter($, CLOSE_EARLY_MS)
}

/** Once a wait has turned out long: one circuit, when nothing else is on screen. */
const offerCircuit = async ($: EngineInterface, id: string) => {
  if (await $.store.get('isOff')) return
  const mine = await loadSettings($)
  if (!mine.circuits || hushed(mine, await $.clock.now())) return
  const held = await read($, card)
  // A logged card keeps its Undo until it closes by itself.
  const wait = Math.max(await restLeft($, mine), held?.phase === 'logged' ? CLOSE_SETTLED_MS : 0)
  // An open set stays as it is; logging it schedules this again.
  if (held && held.phase === 'offer') return
  if ((await read($, setup)) !== 'closed' || (await isNew($))) return
  if (turn?.id !== id || turn.isClosed || turn.blockedAt !== null) return
  if (wait > 0) {
    offerTimer?.cancel()
    offerTimer = $.clock.after(wait, () => void offerCircuit($, id))
    return
  }
  turn.isOffered = true
  if (await show($, true, 2)) await settleLate($, id)
}

const schedule = async ($: EngineInterface) => {
  offerTimer?.cancel()
  if (!turn || turn.blockedAt !== null) return
  const { id } = turn
  const isFirst = !turn.isOffered && !turn.isTried
  if (!isFirst && turn.isClosed) return
  const worked = await workedSeconds($)
  if (turn?.id !== id || turn.blockedAt !== null) return
  offerTimer?.cancel()
  const left = (isFirst ? OFFER_AFTER : LONG_AFTER) - worked
  offerTimer = $.clock.after(Math.max(1, left * 1000), () => void (isFirst ? firstOffer($, id) : offerCircuit($, id)))
}

const firstOffer = async ($: EngineInterface, id: string) => {
  await offer($, id)
  if (turn?.id === id) await schedule($)
}

const block = async ($: EngineInterface, name: string) => {
  blocks.push(name)
  if (!turn || turn.blockedAt !== null) return
  turn.blockedAt = await $.clock.now()
  offerTimer?.cancel()
  await patch($, () => ({ isWaiting: true }))
  await update($, setup, now => (now === 'open' ? 'waiting' : now))
}

/** Clears one wait by name, or every wait when no name is given. */
const unblock = async ($: EngineInterface, name?: string) => {
  if (blocks.length === 0) return
  const at = name === undefined ? -1 : blocks.indexOf(name)
  if (name !== undefined && at < 0) return
  blocks = name === undefined ? [] : blocks.filter((_, index) => index !== at)
  if (blocks.length > 0 || !turn || turn.blockedAt === null) return
  turn.waitedMs += (await $.clock.now()) - turn.blockedAt
  turn.blockedAt = null
  await patch($, () => ({ isWaiting: false }))
  await update($, setup, now => (now === 'waiting' ? 'open' : now))
  await schedule($)
}

const log = async ($: EngineInterface) => {
  if (isLogging) return
  isLogging = true
  try {
    const held = await read($, card)
    if (!held || held.phase === 'logged' || held.phase === 'skipped') return
    const at = await $.clock.now()
    const { moves } = held
    const titles = moves.map(one => one.title).join(', ')
    const what = moves.length > 1
      ? { name: `Circuit: ${titles}`, moves: moves.map(one => one.id) }
      : { name: titles, exercise: moves[0]!.id }
    const seconds = totalSeconds(moves)
    const reps = moves.reduce((sum, one) => sum + one.reps, 0)
    const setId = crypto.randomUUID()
    const during = turn
    const isFirst = held.isRunning
    await addSet($, { id: setId, at, seconds, reps, finishedFirst: isFirst, ...what })
    if (during && turn === during) during.setIds.push(setId)
    else if (ended && (during || (held.phase === 'early' && at - ended.at <= CLOSE_EARLY_MS))) {
      await closeSets($, [setId], ended)
    }
    const newBadges = await award($, setId)
    const { restPlan } = await loadSettings($)
    const sums = totals(await sets($), at, restPlan)
    await patch($, () => ({ ...sums, phase: 'logged', setId, isFirst, newBadges }))
    await refresh($)
    closeAfter($, CLOSE_SETTLED_MS)
    await schedule($)
  } finally {
    isLogging = false
  }
}

const swap = async ($: EngineInterface) => {
  const mine = await loadSettings($)
  const now = await $.clock.now()
  await patch($, held => {
    const current = held.moves.map(one => one.id)
    const { moves } = held.moves.length > 1
      ? { moves: circuit(mine, held.budget, seen, current, held.moves.length) }
      : plan({ ...mine, circuits: false }, held.budget, seen, current)
    if (moves.length === 0) return {}
    for (const one of moves) seen[one.id] = now
    return { moves }
  })
}

/** Saves a settings change and brings a card that is still open in line with it. */
const save = async ($: EngineInterface, edit: (now: Settings, at: number) => Partial<Settings>) => {
  const at = await $.clock.now()
  const mine = await saveSettings($, now => edit(now, at))
  await update($, settings, () => mine)
  await refresh($)
  const held = await read($, card)
  if (!held) return
  // A pause clears the card, except a logged one, which still offers Undo.
  if (mine.pausedUntil > at && held.phase !== 'logged') {
    await update($, card, () => null)
    return
  }
  if (held.phase === 'logged' || held.phase === 'skipped') {
    await patch($, () => ({ goal: mine.goal, tone: mine.tone }))
    return
  }
  const isCircuit = held.moves.length > 1
  const next = plan({ ...mine, circuits: isCircuit }, held.budget, seen)
  const moves = resized(held.moves, mine, held.budget) ?? next.moves
  await update($, card, now => now && moves.length > 0
    ? { ...now, moves, tone: mine.tone, goal: mine.goal, canSwap: isCircuit ? allowed(mine).length > moves.length : next.canSwap }
    : null)
}

/** Reads and saves one of the person's own exercises, and says how it went. */
const addOwn = async ($: EngineInterface, text: string): Promise<string> => {
  const one = parseOwn(text)
  if (typeof one === 'string') return one
  let problem = ''
  await save($, now => {
    const own = withOwn(now.own, one)
    problem = typeof own === 'string' ? own : ''
    return typeof own === 'string' ? {} : { own }
  })
  return problem || addedLine(one)
}

const removeOwn = async ($: EngineInterface, name: string): Promise<string> => {
  const { own } = await loadSettings($)
  const held = own.find(one => isSame(one.name, name))
  if (!held) {
    return own.length === 0 ? 'You have not added any exercises.' : `Not found. Yours: ${own.map(one => one.name).join(', ')}.`
  }
  await save($, now => ({ own: now.own.filter(one => !isSame(one.name, name)) }))
  return `Removed: ${held.name}.`
}

const pause = async ($: EngineInterface, text: string): Promise<string> => {
  const now = await $.clock.now()
  const until = pauseEnd(text, now)
  if (until === null) return 'Try /spotter pause 30m, /spotter pause 2h or /spotter pause today. The longest is 24h.'
  await save($, () => ({ pausedUntil: until }))
  return `Paused ${untilText(until, now)}. /spotter on ends it sooner.`
}

/** Takes back today's latest set, long after its card has gone. */
const undoLast = async ($: EngineInterface): Promise<string> => {
  const last = (await sets($)).at(-1)
  if (!last || dayOf(last.at) !== dayOf(await $.clock.now())) return 'No set from today to undo.'
  const held = await read($, card)
  if (held?.setId === last.id) await undo($)
  else {
    await takeBack($, last.id)
    await refresh($)
  }
  return `Undone: ${last.name}.`
}

const openSettings = async ($: EngineInterface) => {
  const mine = await loadSettings($)
  await update($, settings, () => mine)
  await $.ui.open({ id: PANE, title: 'Spotter settings' })
}

const openStats = async ($: EngineInterface) => {
  // A finished rest day earns its badge without a set to announce it.
  await award($, null)
  await refresh($)
  await $.ui.open({ id: STATS, title: 'Spotter stats' })
}

const skip = async ($: EngineInterface) => {
  skippedAt = await $.clock.now()
  if (turn) turn.isClosed = true
  await patch($, () => ({ phase: 'skipped' }))
  closeAfter($, CLOSE_SETTLED_MS)
}

const takeBack = async ($: EngineInterface, setId: string) => {
  if (turn) turn.setIds = turn.setIds.filter(id => id !== setId)
  await removeSet($, setId)
  await unearn($, setId)
}

const undo = async ($: EngineInterface) => {
  const held = await read($, card)
  if (!held) return
  if (held.phase === 'skipped') skippedAt = -Infinity
  if (held.setId) await takeBack($, held.setId)
  if (held.phase === 'skipped' && turn && held.moves.length === 1) turn.isClosed = false
  const { restPlan } = await loadSettings($)
  const sums = totals(await sets($), await $.clock.now(), restPlan)
  closeTimer?.cancel()
  await patch($, now => ({ ...sums, setId: null, isFirst: false, newBadges: [], phase: now.isRunning ? 'offer' : 'early' }))
  if (!held.isRunning) closeAfter($, CLOSE_EARLY_MS)
  await refresh($)
}

/** One question and its answers. A tick, not color, marks what is chosen. */
const choices = (
  { Box, Button, Text }: Pick<Elements['desktop'], 'Box' | 'Button' | 'Text'>,
  isTerminal: boolean, group: Group, onChoose: (edit: Group['choices'][number]['edit']) => Promise<void>,
) => (
  <Box flexDirection="column">
    <Text weight="medium">{group.title}</Text>
    {group.hint && <Text dimColor>{group.hint}</Text>}
    <Box columnGap={1} rowGap={isTerminal ? 0 : 1} flexWrap="wrap">
      {group.choices.map(choice => (
        <Button
          key={choice.key}
          label={choice.isOn ? `✓ ${choice.label}` : choice.label}
          onPress={() => onChoose(choice.edit)}
        />
      ))}
    </Box>
  </Box>
)

/** One bar, filled between two whole percents. */
const track = (
  { Box, Text }: Pick<Elements['desktop'], 'Box' | 'Text'>, isTerminal: boolean,
  from: number, to: number, color: 'success' | 'merged',
) => {
  if (!isTerminal) {
    return (
      <Box flexGrow={1} height={0.3} backgroundColor="promptBorder">
        <Box width={`${from}%`} height={0.3} />
        <Box width={`${to - from}%`} height={0.3} backgroundColor={color} />
      </Box>
    )
  }
  const cells = 24
  const a = Math.round((from * cells) / 100)
  const b = to > from ? Math.max(a + 1, Math.round((to * cells) / 100)) : a
  return (
    <Text>
      <Text dimColor>{'·'.repeat(a)}</Text>
      <Text color={color}>{(color === 'success' ? '█' : '░').repeat(b - a)}</Text>
      <Text dimColor>{'·'.repeat(cells - b)}</Text>
    </Text>
  )
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    await $.command.register({
      name: 'spotter',
      description: 'Exercise sets while Claude works: stats, settings, setup, now, circuit, pause, add, remove, undo, off, on, or today\'s total',
    })
    return next(e)
  })

  on('turn.start', async ($, e, next) => {
    if (e.agentId === undefined) {
      blocks = []
      turn = { id: e.turnId, startedAt: await $.clock.now(), waitedMs: 0, blockedAt: null, isOffered: false, isTried: false, isClosed: false, setIds: [], steps: [] }
      ended = null
      closeTimer?.cancel()
      await update($, card, () => null)
      await schedule($)
    }
    return next(e)
  })

  // Only the statuses on Claude's own task list are read, never a step's words.
  on('tool.call', { tool: LIST_TOOLS }, async ($, e, next) => {
    const ran = await next(e)
    if (e.agentId === undefined && turn && ran.deny === undefined && !ran.isError) {
      turn.steps = stepsAfter(turn.steps, e.tool, { ...e })
      await renew($, turn.id)
    }
    return ran
  })

  on('turn.complete', async ($, e, next) => {
    if (e.agentId === undefined && turn?.id === e.turnId) {
      const done = turn
      turn = null
      blocks = []
      offerTimer?.cancel()
      followTimer?.cancel()
      const now = await $.clock.now()
      const waited = done.waitedMs + (done.blockedAt === null ? 0 : now - done.blockedAt)
      const isAnswer = e.reason === 'answer'
      ended = { at: now, seconds: (now - done.startedAt - waited) / 1000, isAnswer }
      const { seconds } = ended
      await patch($, held => ({
        isRunning: false,
        isWaiting: false,
        phase: held.phase === 'offer' ? 'early' : held.phase,
      }))
      await update($, setup, now => (now === 'waiting' ? 'open' : now))
      if ((await read($, card))?.phase === 'early') closeAfter($, CLOSE_EARLY_MS)
      if (isAnswer) await addTurn($, seconds)
      if (done.setIds.length > 0) {
        await closeSets($, done.setIds, { at: now, seconds, isAnswer })
        const fresh = await award($, done.setIds.at(-1)!)
        if (fresh.length > 0) {
          await patch($, held => ({ newBadges: [...held.newBadges, ...fresh] }))
          closeAfter($, CLOSE_SETTLED_MS)
        }
        await refresh($)
      }
    }
    return next(e)
  })

  // Claude is waiting for the person: a permission prompt, a question, a plan.
  on('classic.PermissionRequest', async ($, e, next) => {
    await block($, e.tool_name)
    return next(e)
  })
  on('classic.PostToolUse', async ($, e, next) => {
    await unblock($, e.tool_name)
    return next(e)
  })
  on('classic.PostToolUseFailure', async ($, e, next) => {
    await unblock($, e.tool_name)
    return next(e)
  })
  on('classic.PostToolBatch', async ($, e, next) => {
    await unblock($)
    return next(e)
  })
  on('tool.call', { tool: 'AskUserQuestion' }, async ($, e, next) => {
    await block($, 'question')
    try {
      return await next(e)
    } finally {
      await unblock($, 'question')
    }
  })
  on('tool.call', { tool: 'ExitPlanMode' }, async ($, e, next) => {
    await block($, 'plan')
    try {
      return await next(e)
    } finally {
      await unblock($, 'plan')
    }
  })

  on('command.run', { command: 'spotter' }, async ($, e) => {
    const typed = e.args.trim()
    const word = typed.toLowerCase()
    const [verb = ''] = word.split(/\s/)
    const rest = typed.slice(verb.length).trim()
    if (verb === 'pause') return { text: await pause($, rest) }
    if (verb === 'add') return { text: rest ? await addOwn($, rest) : OWN_HINT }
    if (verb === 'remove') return { text: await removeOwn($, rest) }
    if (word === 'circuit') {
      await update($, setup, () => 'closed')
      if (!(await show($, turn !== null, 2, true))) {
        return { text: 'Too few exercises match your settings for a circuit. /spotter settings to loosen a filter.' }
      }
      if (turn) turn.isOffered = true
      return { text: 'Here is a circuit. It is above the prompt.' }
    }
    if (word === 'now') {
      await update($, setup, () => 'closed')
      if (!(await show($, turn !== null))) {
        return { text: 'No exercises match your settings. /spotter settings to loosen a filter.' }
      }
      if (turn) turn.isOffered = true
      return { text: 'Here is a set. It is above the prompt.' }
    }
    if (word === 'off' || word === 'on') {
      await $.store.set('isOff', word === 'off')
      if (word === 'off') {
        await update($, card, () => null)
        await update($, setup, () => 'closed')
      } else if ((await loadSettings($)).pausedUntil > 0) await save($, () => ({ pausedUntil: 0 }))
      return { text: word === 'off' ? 'Spotter is off. /spotter on brings it back.' : 'Spotter is on.' }
    }
    if (word === 'setup') {
      await openSetup($)
      return { text: 'Spotter setup is above the prompt.' }
    }
    if (word === 'undo') return { text: await undoLast($) }
    if (word === 'settings') {
      await openSettings($)
      return { text: 'Spotter settings are open.' }
    }
    if (word === 'stats' || word === 'badges') {
      await openStats($)
      return { text: 'Spotter stats are open.' }
    }
    const mine = await loadSettings($)
    const { goal, restPlan } = mine
    const now = await $.clock.now()
    const sums = totals(await sets($), now, restPlan)
    const known = (await turns($)).length
    const why = (await $.store.get('isOff')) ? 'Spotter is off.' : hushed(mine, now)
    return {
      text: `${why ? `${why} ` : ''}${sums.setsToday} of ${goal} sets today, ${sums.streak}-day streak. Learned from ${known} turns.\n/spotter stats, settings, setup, now, circuit, pause, add, remove, undo, off, on`,
    }
  })

  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    if ((await read($, setup)) === 'open' && !e.props.hasSurvey) {
      const { Box, Button, Text } = $.ui.resolve(e)
      const now = settingsFrom(await read($, settings))
      const at = await $.clock.now()
      return (
        <Box flexDirection="column" gap={e.surface === 'terminal' ? 0 : 'sm'}>
          <Text weight="semibold" size="heading">Welcome to Spotter</Text>
          <Text>Short exercise sets that fit the time Claude is busy. Change anything below, or start as it is.</Text>
          {setupGroups(now, at).map(group => choices({ Box, Button, Text }, e.surface === 'terminal', group, edit => save($, edit)))}
          <Text>{SAFETY}</Text>
          <Box gap={1}>
            <Button key="start" label="Show my first set" variant="primary" onPress={() => finishSetup($, true)} />
            <Button key="later" label="Not now" onPress={() => finishSetup($, false)} />
          </Box>
        </Box>
      )
    }
    const held = await read($, card)
    if (!held || held.isWaiting || e.props.hasSurvey) return next(e)

    const { Box, Button, Text } = $.ui.resolve(e)
    const isTerminal = e.surface === 'terminal'
    const Svg = e.surface === 'terminal' ? null : $.ui.resolve(e).Svg
    const say = words(held)
    const { you, claudeFrom, claudeTo } = bars(held)
    const isSettled = held.phase === 'logged' || held.phase === 'skipped'

    const bar = (label: string, from: number, to: number, color: 'success' | 'merged', end: string) => (
      <Box gap={1} alignItems="center">
        <Box width={7}><Text dimColor>{label}</Text></Box>
        {track({ Box, Text }, isTerminal, from, to, color)}
        <Box width={15}><Text dimColor>{end}</Text></Box>
      </Box>
    )

    return (
      <Box flexDirection="column" gap={isTerminal ? 0 : 'sm'}>
        <Box gap={isTerminal ? 2 : 'md'} alignItems="center" flexWrap="wrap">
          {Svg && say.steps.length === 0 && <Svg source={figureIcon(held.moves[0]!.id)} alt={held.moves.map(one => one.title).join(', ')} width={40} height={40} />}
          <Box flexDirection="column" flexGrow={1} flexShrink={1}>
            <Text dimColor>{say.status}</Text>
            <Text weight="semibold" size="heading">{say.title}</Text>
            <Text dimColor>{say.tip}</Text>
            {say.steps.length > 0 && (
              <Box flexDirection="column" gap={isTerminal ? 0 : 'sm'} marginTop={isTerminal ? 0 : 'sm'}>
                {say.steps.map(step => (
                  <Box gap={Svg ? 'sm' : 0} alignItems="center" flexShrink={0}>
                    {Svg && <Box flexShrink={0}><Svg source={figureIcon(step.id)} alt="" width={28} height={28} /></Box>}
                    <Text>{step.title}<Text dimColor> · {step.tip}</Text></Text>
                  </Box>
                ))}
              </Box>
            )}
          </Box>
          {isSettled ? (
            <Box gap={1}>
              <Button key="undo" label="Undo" hotkey="u" onPress={() => undo($)} />
              {held.phase === 'skipped' && <Button key="pause" label="Pause 1 hour" hotkey="p" onPress={async () => $.ui.toast(await pause($, '1h'))} />}
            </Box>
          ) : (
            <Box gap={1}>
              <Button key="log" label="Log set" variant="primary" hotkey="l" onPress={() => log($)} />
              {held.canSwap && <Button key="swap" label="Swap" hotkey="s" onPress={() => swap($)} />}
              <Button key="skip" label="Skip" hotkey="k" onPress={() => skip($)} />
            </Box>
          )}
        </Box>
        {held.phase === 'early' || (held.isRunning && held.phase !== 'skipped') ? (
          <Box flexDirection="column">
            {bar('You', 0, you, 'success', say.you)}
            {bar('Claude', claudeFrom, claudeTo, 'merged', say.claude)}
          </Box>
        ) : null}
        <Box gap={2} alignItems="center" justifyContent="space-between" flexWrap="wrap">
          <Text dimColor>{[say.goal, say.streak, say.badge].filter(Boolean).join(' · ')}</Text>
          <Box gap={1}>
            <Button key="stats" label="Stats" plain dimColor onPress={() => openStats($)} />
            <Button key="settings" label="Settings" plain dimColor onPress={() => openSettings($)} />
          </Box>
        </Box>
      </Box>
    )
  })

  on('ui.render', { component: 'Pane', requestId: PANE }, async ($, e) => {
    const { Box, Button, Input, Text } = $.ui.resolve(e)
    const now = settingsFrom(await read($, settings))
    const at = await $.clock.now()
    const isTerminal = e.surface === 'terminal'

    return (
      <Box flexDirection="column">
        <Box flexDirection="column" gap={1} overflowY="scroll">
        <Text weight="semibold">{matchLine(now)}</Text>
        {groups(now, at).map(group => choices({ Box, Button, Text }, isTerminal, group, edit => save($, edit)))}
        <Box flexDirection="column">
          {choices({ Box, Button, Text }, isTerminal, ownGroup(now, OWN_SHORT), edit => save($, edit))}
          <Input
            key={`own-add-${now.own.length}`}
            label="Add your own"
            placeholder="10 pull-ups, back, shoulders"
            submitLabel="add"
            onSubmit={text => void addOwn($, text).then(said => $.ui.toast(said))}
          />
        </Box>
        <Text>{SAFETY}</Text>
        <Box><Button key="reset" label="Reset settings" dimColor onPress={() => save($, (s, at) => ({ ...DEFAULTS, own: s.own, restPlan: replan(s.restPlan, dayOf(at), []) }))} /></Box>
        </Box>
      </Box>
    )
  })

  on('ui.render', { component: 'Pane', requestId: STATS }, async ($, e) => {
    const { Box, Text } = $.ui.resolve(e)
    const isTerminal = e.surface === 'terminal'
    const Svg = e.surface === 'terminal' ? null : $.ui.resolve(e).Svg
    const now = await read($, stats)
    if (!now) return <Text dimColor>No stats yet.</Text>
    const most = Math.max(now.goal, ...now.week.map(day => day.count))
    const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? '' : 's'}`

    return (
      <Box flexDirection="column">
        <Box flexDirection="column" gap={1} overflowY="scroll">
        <Box flexDirection="column">
          <Text weight="semibold" size="heading">{now.setsToday} of {plural(now.goal, 'set')} today</Text>
          <Text dimColor>{now.streak}-day streak{now.isRestDay ? ' · Rest day today' : ''}</Text>
        </Box>
        <Box flexDirection="column">
          <Text weight="medium">Last 7 days</Text>
          {now.week.map(day => (
            <Box gap={1} alignItems="center">
              <Box width={7}><Text dimColor>{day.label}</Text></Box>
              {track({ Box, Text }, isTerminal, 0, Math.round((100 * day.count) / most), 'success')}
              <Box width={8}><Text dimColor>{day.count === 0 && day.isRest ? 'rest' : String(day.count)}</Text></Box>
            </Box>
          ))}
        </Box>
        <Box flexDirection="column">
          <Text weight="medium">All time</Text>
          <Text dimColor>{plural(now.sets, 'set')} · {plural(now.reps, 'rep')} · {now.minutes} min moving</Text>
          <Text dimColor>Finished before Claude {plural(now.firsts, 'time')}</Text>
        </Box>
        <Box flexDirection="column" gap={isTerminal ? 0 : 'sm'}>
          <Text weight="medium">Badges</Text>
          {now.badges.map(badge => (
            <Box gap={isTerminal ? 1 : 'md'} alignItems="center">
              {Svg && <Svg source={badgeIcon(badge)} alt="" width={36} height={36} />}
              <Box flexDirection="column" flexGrow={1} flexShrink={1}>
                <Text weight="medium">{badge.name}</Text>
                <Text dimColor>{badge.how}</Text>
              </Box>
              <Text dimColor={!badge.isEarned}>{badge.isEarned ? '✓ Earned' : badge.status}</Text>
            </Box>
          ))}
        </Box>
        <Text dimColor>Sets are self-reported. Only you see this.</Text>
        </Box>
      </Box>
    )
  })
}
