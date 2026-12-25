import type { Card } from '../types'
import { duration, range } from './estimate'
import { totalSeconds } from './exercises'
import { TONES } from './tones'

export function words(card: Card) {
  const seconds = totalSeconds(card.moves)
  const isCircuit = card.moves.length > 1
  const title = isCircuit ? `Circuit: ${card.moves.length} moves` : card.moves[0]!.title
  const isLogged = card.phase === 'logged'
  const isSkipped = card.phase === 'skipped'
  const wait = range(card.low, card.high)
  const [usual, most] = [duration(card.typical), duration(card.high)]

  const say = TONES[card.tone]
  const status = isLogged
    ? card.isFirst ? say.first : say.logged
    : isSkipped ? say.skipped
    : card.phase === 'early' ? say.early
    : card.isRunning ? say.offer(`about ${usual}`, most === usual ? '' : `, maybe ${most}`)
      + (card.step ? ` · ${card.step}` : '') + (card.isLearning ? ' (still learning)' : '')
    : say.idle

  return {
    status,
    title: isLogged ? `${title} logged` : isSkipped ? 'Next set on a later wait' : title,
    tip: isLogged ? 'Rest up until the next one.' : isSkipped ? 'Changed your mind? Bring it back.' : isCircuit ? 'One after another, at your own pace.' : card.moves[0]!.tip,
    steps: isCircuit && !isLogged && !isSkipped ? card.moves.map(({ id, title, tip }) => ({ id, title, tip })) : [],
    you: isLogged ? 'finished' : `about ${duration(seconds)}`,
    claude: card.phase === 'early' ? 'finished' : isLogged ? 'still working' : wait,
    goal: `${card.setsToday} of ${card.goal} ${card.goal === 1 ? 'set' : 'sets'} today`,
    streak: `${card.streak}-day streak`,
    badge: !isLogged ? null
      : card.newBadges.length > 0 ? `Badge earned: ${card.newBadges.join(', ')}`
      : card.isFirst && card.firsts < 10 ? `Beat the bot: ${card.firsts} of 10`
      : null,
  }
}

/** True when a new estimate would change nothing the person can read. */
export const readsSame = (held: Card, next: Pick<Card, 'low' | 'high' | 'typical' | 'step' | 'isLearning'>): boolean =>
  range(held.low, held.high) === range(next.low, next.high) && duration(held.typical) === duration(next.typical)
  && held.step === next.step && held.isLearning === next.isLearning

/** Where the bars start and end, in whole percents of the longest time shown. */
export function bars(card: Card) {
  const seconds = totalSeconds(card.moves)
  const longest = Math.max(card.high, seconds)
  const share = (part: number) => Math.min(100, Math.max(4, Math.round((100 * part) / longest)))
  const isDone = card.phase === 'early'
  return {
    you: share(seconds),
    claudeFrom: isDone ? 0 : Math.min(96, share(card.low)),
    claudeTo: isDone ? 10 : 100,
  }
}
