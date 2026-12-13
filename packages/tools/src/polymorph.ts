import { homedir } from 'node:os'

import { resolve } from 'node:path'

import {
  main,
  publishedTools,
  type InitPrograms,
  type ServerStarter,
  type ToolCaller,
} from '@polymorph/cli'
import type { Registry } from '@polymorph/registry'

import { shippedContext, shippedRegistry, SOURCE } from './shipped'

/**
 * `polymorph`, the published CLI: the checkout's `polymorph`, with the
 * registry and the source tree this package ships, so it needs no checkout.
 *
 * There are two roots, as in the checkout's bin. `SOURCE` is this package's
 * `dist/`, which holds the vocabulary an install copies from. The directory
 * the command runs in is the consumer's repository, and the tools' project.
 *
 * The verbs that ask the MCP tools call them through `tools`, and `mcp` starts
 * the server through `serve`, each built from the bundled server the first
 * time a verb needs it, over the shipped registry, the shipped source tree and
 * the shipped screen page. So `add` and `diff` never load the linters or the
 * MCP SDK the tools carry, and each tool loads its own modules when it is
 * called.
 *
 * The exit code is set, not forced, so a long report printed to a pipe is not
 * cut off.
 */

/**
 * What `polymorph init` and `agents` wire a project to. The CLI and the MCP
 * server are this release run with `npx`, a command any machine runs, so the
 * agent files name no path. An app `init` writes lists the release as a dev
 * dependency, so `npx` runs that copy. The screen emitter runs once, while
 * `init` runs, so it is this copy's, by its path.
 */
function shippedPrograms(registry: Registry): InitPrograms {
  const polymorph = publishedTools(registry)
  return {
    mcp: { command: polymorph.command, args: [...polymorph.args, 'mcp'] },
    emit: { command: process.execPath, args: [resolve(SOURCE, 'emit.js')] },
    polymorph,
  }
}

const root = process.cwd()
const registry = shippedRegistry()

let caller: ToolCaller | undefined
const tools: ToolCaller = async (name, args, granted) => {
  if (caller === undefined) {
    const { toolCaller } = await import('@polymorph/mcp/oneshot')
    caller = toolCaller(shippedContext(root, registry))
  }
  return caller(name, args, granted)
}

const serve: ServerStarter = async ({ project }) => {
  const { serveStdio } = await import('@polymorph/mcp/stdio')
  await serveStdio(shippedContext(project, registry))
}

/** Asks one question on the terminal: given only when stdin and stdout are one, so a pipe is never asked. */
const prompt =
  process.stdin.isTTY && process.stdout.isTTY
    ? async (question: string): Promise<string> => {
        const { createInterface } = await import('node:readline/promises')
        const terminal = createInterface({ input: process.stdin, output: process.stdout })
        try {
          return await terminal.question(question)
        } finally {
          terminal.close()
        }
      }
    : undefined

const { code } = await main(
  {
    root,
    source: SOURCE,
    registry,
    out: (line) => console.log(line),
    err: (line) => console.error(line),
    programs: shippedPrograms(registry),
    origin: 'published',
    tools,
    serve,
    ...(prompt === undefined ? {} : { prompt }),
    home: homedir(),
  },
  process.argv.slice(2),
)
process.exitCode = code
