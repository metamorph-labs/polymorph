import { mkdirSync, readFileSync, rmSync } from 'node:fs'
import { join, resolve } from 'node:path'

import { buildRegistry } from '@polymorph/registry'
import { describe, expect, it } from 'vitest'

import { emitCommand } from './command'

const ROOT = resolve(import.meta.dirname, '../../..')

/** The command over `argv`, with a registry that cannot be built: its exit code and what it said. */
async function refusal(argv: string[]): Promise<{ code: number; said: string }> {
  const said: string[] = []
  const code = await emitCommand({
    registry: () => {
      throw new Error('the registry was built')
    },
    source: '/nowhere',
    cwd: '/nowhere',
    argv,
    print: (text) => said.push(text),
    complain: (line) => said.push(line),
  })
  return { code, said: said.join('\n') }
}

describe('emit, as a command', () => {
  // Building the registry from a tree takes seconds, and these answers need none of it.
  it('refuses what the arguments alone decide without building the registry', async () => {
    const usage = await refusal([])
    expect(usage.code).toBe(1)
    expect(usage.said).toContain('usage: pnpm emit')

    const extension = await refusal(['inbox.json', 'Inbox.vue', '--framework', 'solid'])
    expect(extension.code).toBe(1)
    expect(extension.said).toContain('--framework solid writes a .tsx file')

    const elements = await refusal(['inbox.json', 'inbox.html'])
    expect(elements.code).toBe(1)
    expect(elements.said).toContain('usage: pnpm emit')

    const unknown = await refusal(['inbox.json', '--framework', 'ember'])
    expect(unknown.code).toBe(1)
  })
})

describe('a printed screen', () => {
  it('is the bytes the same command writes to a file in the directory it runs in', async () => {
    const registry = buildRegistry(ROOT)
    const beside = join(ROOT, 'packages/spec/.printed')
    mkdirSync(beside, { recursive: true })
    const spec = resolve(ROOT, 'design/screens/ticket.json')
    const run = async (argv: string[], cwd: string) => {
      let printed = ''
      const code = await emitCommand({
        registry,
        source: ROOT,
        cwd,
        argv,
        print: (text) => (printed = text),
        complain: () => undefined,
      })
      return { code, printed }
    }
    try {
      // The repository's own config: single quotes and no semicolons, which Prettier's defaults are not.
      const printed = await run([spec], ROOT)
      expect(printed.code).toBe(0)
      expect(printed.printed).toContain("from '@polymorph/react-ui'")
      expect(printed.printed).not.toMatch(/;\n/)
      const written = await run([spec, join(beside, 'TicketView.tsx')], ROOT)
      expect(written.code).toBe(0)
      expect(printed.printed).toBe(readFileSync(join(beside, 'TicketView.tsx'), 'utf8'))
    } finally {
      rmSync(beside, { recursive: true, force: true })
    }
  }, 60_000)
})
