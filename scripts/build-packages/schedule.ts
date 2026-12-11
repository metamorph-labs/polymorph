/**
 * The order `pnpm build:packages` runs its builds in: each one once every build it waits for has
 * succeeded, several at once, and none after the first that fails.
 *
 * The functions here start nothing themselves. `runSteps` is given what starts a step, so a test
 * can play builds that end when it says and read the order they started in.
 */

export interface Step {
  readonly name: string
  readonly after: readonly string[]
}

export interface Finished {
  readonly name: string
  readonly ok: boolean
  /** What the step wrote, kept whole so that two steps' lines never interleave. */
  readonly output: string
}

export interface Outcome {
  /** Every step that ran, in the order each finished. */
  readonly finished: readonly Finished[]
  /** The first step that failed, if one did. */
  readonly failed: Finished | undefined
  /** The steps that never started, because a step failed first. */
  readonly notStarted: readonly string[]
}

/**
 * What is wrong with a list of steps: a name listed twice, a step waiting for one the list does
 * not have, or for one listed after it. A list with none can be run one step at a time in its own
 * order, and has no cycle.
 */
export function scheduleFaults(steps: readonly Step[]): string[] {
  const faults: string[] = []
  const seen = new Set<string>()
  const all = new Set(steps.map((step) => step.name))
  for (const step of steps) {
    if (seen.has(step.name)) faults.push(`${step.name} is listed twice`)
    for (const before of step.after) {
      if (!all.has(before)) faults.push(`${step.name} waits for ${before}, which is not listed`)
      else if (!seen.has(before)) faults.push(`${step.name} waits for ${before}, listed after it`)
    }
    seen.add(step.name)
  }
  return faults
}

/**
 * The steps `names` asks for, in the list's order, each waiting only for the steps asked for: a
 * build left out is one whose `dist/` is already there. No names asks for every step.
 */
export function selectSteps(steps: readonly Step[], names: readonly string[]): Step[] {
  if (names.length === 0) return [...steps]
  const unknown = names.filter((name) => !steps.some((step) => step.name === name))
  if (unknown.length > 0) throw new Error(`no build of ${unknown.join(', ')}`)
  const wanted = new Set(names)
  return steps
    .filter((step) => wanted.has(step.name))
    .map((step) => ({ name: step.name, after: step.after.filter((before) => wanted.has(before)) }))
}

/**
 * Runs each step through `start` once every step it waits for has succeeded, at most `concurrency`
 * at once, the ready ones in the list's order. Once a step fails no other starts, and the ones
 * running finish. `onFinish` hears of each step as it finishes.
 */
export async function runSteps(
  steps: readonly Step[],
  start: (step: Step) => Promise<{ ok: boolean; output: string }>,
  concurrency: number,
  onFinish: (finished: Finished) => void = () => {},
): Promise<Outcome> {
  const faults = scheduleFaults(steps)
  if (faults.length > 0) throw new Error(faults.join('; '))
  if (!Number.isInteger(concurrency) || concurrency < 1) {
    throw new Error(`the concurrency must be a whole number of at least 1, not ${concurrency}`)
  }
  const waiting = [...steps]
  const succeeded = new Set<string>()
  const finished: Finished[] = []
  let failed: Finished | undefined
  let running = 0

  return new Promise((resolve) => {
    const next = () => {
      while (failed === undefined && running < concurrency) {
        const index = waiting.findIndex((step) =>
          step.after.every((before) => succeeded.has(before)),
        )
        if (index === -1) break
        const [step] = waiting.splice(index, 1) as [Step]
        running += 1
        start(step)
          .catch((error: unknown) => ({ ok: false, output: `${String(error)}\n` }))
          .then(({ ok, output }) => {
            running -= 1
            const done: Finished = { name: step.name, ok, output }
            finished.push(done)
            if (ok) succeeded.add(step.name)
            else failed ??= done
            onFinish(done)
            next()
          })
      }
      if (running === 0) {
        resolve({ finished, failed, notStarted: waiting.map((step) => step.name) })
      }
    }
    next()
  })
}
