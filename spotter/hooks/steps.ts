/**
 * Where each step of the agent's own task list stands. Only statuses are kept:
 * the words of a step are never read.
 */
export type Steps = readonly ('todo' | 'doing' | 'done')[]

/** Tools that write a task list: Claude Code's own, and the desktop app's. */
export const LIST_TOOLS = /^(TodoWrite|TaskCreate|TaskUpdate|mcp__ccd_turn__(update_plan|wrap_up))$/

const stepOf = (item: unknown): Steps[number] => {
  const status = (item as { status?: unknown } | null)?.status
  return status === 'completed' || status === 'cancelled' ? 'done' : status === 'in_progress' ? 'doing' : 'todo'
}

/** Reads a whole list at once, or null when `list` is not one. */
export const stepsOf = (list: unknown): Steps | null => (Array.isArray(list) ? list.map(stepOf) : null)

/** The list after one call of a tool that LIST_TOOLS names. */
export function stepsAfter(steps: Steps, tool: string, input: Readonly<Record<string, unknown>>): Steps {
  switch (tool) {
    case 'TodoWrite':
      return stepsOf(input.todos) ?? steps
    case 'TaskCreate':
      return [...steps, 'todo']
    case 'TaskUpdate': {
      // Calls name a task by an id we do not track, so the first likely one moves.
      const to = input.status
      if (to !== 'completed' && to !== 'in_progress' && to !== 'deleted') return steps
      const at = to !== 'in_progress' && steps.includes('doing') ? steps.indexOf('doing') : steps.indexOf('todo')
      if (to === 'deleted') return steps.filter((_, i) => i !== at)
      return steps.map((step, i) => (i === at ? stepOf({ status: to }) : step))
    }
    case 'mcp__ccd_turn__wrap_up':
      return steps.map(() => 'done' as const)
    case 'mcp__ccd_turn__update_plan': {
      const { items, advance, done, start } = input
      let next = stepsOf(items) ?? steps
      if (advance === true) {
        const at = next.indexOf('todo')
        next = next.map((step, i) => (i === at ? 'doing' : step === 'doing' ? 'done' : step))
      }
      if (Array.isArray(done)) next = next.map((step, i) => (done.includes(i + 1) ? 'done' : step))
      return typeof start === 'number' ? next.map((step, i) => (i === start - 1 ? 'doing' : step)) : next
    }
    default:
      return steps
  }
}

export const stepsLeft = (steps: Steps): number => steps.filter(step => step !== 'done').length

/** "step 3 of 5", or nothing without a list worth counting. */
export function stepLine(steps: Steps): string | null {
  const of = steps.length
  return of < 2 ? null : `step ${Math.min(of, of - stepsLeft(steps) + 1)} of ${of}`
}
