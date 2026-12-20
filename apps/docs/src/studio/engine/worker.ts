import { proposeTheme } from '@polymorph/project/propose'
import type { Registry } from '@polymorph/registry'
import { emitScreen, type BrowserEmitTools } from '@polymorph/spec/emit-browser'
import type { ScreenSpec } from '@polymorph/spec/schema'

import { auditPair } from './audit'
import type { Call, Calls, EmitOptions, EmitTarget, Request, Response, Start } from './protocol'

/**
 * Studio's engine: a module worker that emits a screen for any framework or platform, audits a
 * system and a palette against the theme laws, and proposes a theme from words, off the page's
 * main thread. `client.ts` starts it and calls it.
 *
 * It answers from the registry the page sends first (`Start`), which the page has already loaded,
 * so the worker downloads no second copy. Prettier's standalone build loads on the first emit, and
 * TypeScript's compiler on the first emit that reads an input's type (Angular, SwiftUI or Compose
 * with inputs), so a worker that only audits and proposes loads neither.
 */

/**
 * The worker's scope, as much of it as this module uses. The app's types are the page's (the DOM
 * library), whose `self` is a window, and TypeScript's worker library cannot be loaded beside it.
 */
const scope = self as unknown as {
  postMessage: (message: Response) => void
  addEventListener: (
    type: 'message',
    listener: (event: MessageEvent<Start | Request>) => void,
  ) => void
}

let registry: Registry | null = null

let formatter: Promise<BrowserEmitTools['format']> | null = null
let compiler: ReturnType<BrowserEmitTools['typescript']> | null = null

const tools: BrowserEmitTools = {
  format: async (source, options) => {
    formatter ??= import('@polymorph/spec/prettier-standalone').then(({ standaloneFormatter }) =>
      standaloneFormatter(),
    )
    return (await formatter)(source, options)
  },
  typescript: () => {
    compiler ??= import('typescript').then((loaded) => loaded.default)
    return compiler
  },
}

/** The spec as the target reads it: a native platform's own, or the web's for a framework. */
function emitted(
  spec: ScreenSpec,
  target: EmitTarget,
  options: EmitOptions,
  from: Registry,
): Promise<string> {
  const written = {
    ...tools,
    ...(options.prettier === undefined ? {} : { prettier: options.prettier }),
  }
  const where = {
    ...(options.filepath === undefined ? {} : { filepath: options.filepath }),
    ...(options.blocks === undefined ? {} : { blocks: options.blocks }),
    ...(options.assets === undefined ? {} : { assets: options.assets }),
  }
  if (target === 'ios' || target === 'android') {
    return emitScreen({ ...spec, platform: target }, where, written)
  }
  const { platform: _platform, ...web } = spec
  return emitScreen(web, { ...where, framework: target, registry: from }, written)
}

const ANSWER: {
  [K in Call]: (args: Calls[K]['args'], from: Registry) => Promise<Calls[K]['answer']>
} = {
  emit: ({ spec, target, options }, from) => emitted(spec, target, options, from),
  audit: async ({ system, palette }, from) => auditPair(system, palette, from.components),
  propose: async ({ words, pins, basedOn }, from) =>
    proposeTheme(from.theme, {
      intent: words,
      ...(pins === undefined ? {} : { pins }),
      ...(basedOn === undefined ? {} : { basedOn }),
    }),
}

async function answer(request: Request): Promise<Response> {
  try {
    if (registry === null)
      throw new Error('The engine was called before the page sent its registry.')
    const run = ANSWER[request.call] as (args: unknown, from: Registry) => Promise<unknown>
    const result = (await run(request.args, registry)) as Calls[Call]['answer']
    return { id: request.id, ok: true, answer: result }
  } catch (error) {
    const refusal =
      error instanceof Error
        ? { name: error.name, message: error.message }
        : { name: 'Error', message: String(error) }
    return { id: request.id, ok: false, refusal }
  }
}

scope.addEventListener('message', (event) => {
  const message = event.data
  if (message.kind === 'start') {
    registry = message.registry
    return
  }
  void answer(message).then((response) => scope.postMessage(response))
})
