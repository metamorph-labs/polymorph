import type { ProposeAnswer, ProposeArgs } from '@polymorph/project/propose'
import type { Registry } from '@polymorph/registry'
import type { Palette, System } from '@polymorph/engine'
import type { ScreenSpec } from '@polymorph/spec/schema'

import type {
  Audit,
  Call,
  Calls,
  EmitOptions,
  EmitTarget,
  Pins,
  Request,
  Response,
  Start,
} from './protocol'

export type { Audit, EmitOptions, EmitTarget, Pins } from './protocol'

/**
 * Studio's engine, as the page calls it: each call is a promise answered by the engine worker
 * (`worker.ts`), so emitting, auditing and proposing never hold up the page.
 */
export interface StudioEngine {
  /**
   * A screen's source for a web framework, or for SwiftUI (`ios`) or Compose (`android`),
   * formatted as Prettier formats it with the project's options. The elements are refused, as the
   * command line refuses them, with the reason as the error's message.
   */
  emit(spec: ScreenSpec, target: EmitTarget, options?: EmitOptions): Promise<string>
  /** The theme laws' verdict on a system and a palette, with the pair's theme sheet. */
  audit(system: System, palette: Palette): Promise<Audit>
  /**
   * A system and a palette proposed from plain words, and a brand's exact colours when it has
   * them, with the words the proposal read and the ones it did not understand. `basedOn` names
   * the house system, or palette, the proposal starts from; without it the proposal starts from
   * the house system the words move least.
   */
  propose(words: string, pins?: Pins, basedOn?: ProposeArgs['basedOn']): Promise<ProposeAnswer>
  /** Stops the worker. A call made after it never settles. */
  close(): void
}

/** A refusal from the worker, rethrown in the page with the name and message it had there. */
export class EngineRefusal extends Error {
  constructor(name: string, message: string) {
    super(message)
    this.name = name
  }
}

/**
 * Starts the engine worker and sends it the registry the page loaded. `worker` is for a test or a
 * host that starts the worker itself.
 */
export function startStudioEngine(
  registry: Registry,
  worker: Worker = new Worker(new URL('./worker.ts', import.meta.url), {
    type: 'module',
    name: 'studio-engine',
  }),
): StudioEngine {
  const waiting = new Map<
    number,
    { resolve: (answer: unknown) => void; reject: (error: Error) => void }
  >()
  let next = 0

  worker.addEventListener('message', (event: MessageEvent<Response>) => {
    const response = event.data
    const pending = waiting.get(response.id)
    if (pending === undefined) return
    waiting.delete(response.id)
    if (response.ok) pending.resolve(response.answer)
    else pending.reject(new EngineRefusal(response.refusal.name, response.refusal.message))
  })
  // A worker that fails to load or throws outside a call answers nothing, so every call waiting
  // on it is refused with what the browser reported.
  worker.addEventListener('error', (event: ErrorEvent) => {
    const error = new EngineRefusal('EngineError', event.message || 'The engine worker failed.')
    for (const pending of waiting.values()) pending.reject(error)
    waiting.clear()
  })

  const start: Start = { kind: 'start', registry }
  worker.postMessage(start)

  function call<K extends Call>(name: K, args: Calls[K]['args']): Promise<Calls[K]['answer']> {
    const id = (next += 1)
    return new Promise((resolve, reject) => {
      waiting.set(id, { resolve: resolve as (answer: unknown) => void, reject })
      const request = { kind: 'call', id, call: name, args } as Request
      worker.postMessage(request)
    })
  }

  return {
    emit: (spec, target, options = {}) => call('emit', { spec, target, options }),
    audit: (system, palette) => call('audit', { system, palette }),
    propose: (words, pins, basedOn) =>
      call('propose', {
        words,
        ...(pins === undefined ? {} : { pins }),
        ...(basedOn === undefined ? {} : { basedOn }),
      }),
    close: () => worker.terminate(),
  }
}
