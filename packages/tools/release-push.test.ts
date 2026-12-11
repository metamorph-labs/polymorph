import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

import { PUBLISHED_NAMES } from '@polymorph/registry'
import { afterAll, describe, expect, it } from 'vitest'

/**
 * `pnpm release:push`: `main` and the release tag reach GitHub only once the
 * registry the public files name holds every package of the release, so the
 * plugin `main` serves never names a version that registry lacks. The registry
 * call and git are stand-ins here, so nothing reaches the network or a remote.
 */

const ROOT = resolve(import.meta.dirname, '../..')

type Answer = 'present' | 'absent'
type Ask = (name: string, version: string, registry: string) => Answer | Promise<Answer>
type Git = (args: string[]) => { code: number; stdout: string; stderr: string }
interface Script {
  releasePush: (options: {
    root: string
    names: Record<string, string>
    check?: boolean
    ask: Ask
    git: Git
    out: (line: string) => void
  }) => Promise<number>
}
const script = (await import(
  /* @vite-ignore */ pathToFileURL(resolve(ROOT, 'scripts/release-push.mjs')).href
)) as Script

const VERSION = '1.2.3'
const NAMES = {
  '@polymorph/engine': '@metamorph-labs/polymorph-engine',
  '@polymorph/react-ui': '@metamorph-labs/polymorph-react-ui',
  '@polymorph/tools': '@metamorph-labs/polymorph',
}

const scratch = mkdtempSync(resolve(tmpdir(), 'polymorph-release-push-'))
afterAll(() => rmSync(scratch, { recursive: true, force: true }))

let trees = 0
/** A repository's public files and packages, all at `version` unless `over` says otherwise. */
function tree(version = VERSION, over: Record<string, string> = {}): string {
  trees += 1
  const root = resolve(scratch, `tree-${trees}`)
  const pin = `@metamorph-labs/polymorph@${version}`
  const files: Record<string, string> = {
    'packages/tools/server.json': JSON.stringify({
      version,
      packages: [
        {
          registryType: 'npm',
          registryBaseUrl: 'https://registry.npmjs.org',
          identifier: '@metamorph-labs/polymorph',
          version,
        },
      ],
    }),
    'plugins/polymorph/.mcp.json': JSON.stringify({
      mcpServers: { polymorph: { command: 'npx', args: ['-y', pin, 'mcp', '--read-only'] } },
    }),
    'plugins/polymorph/mcp.json': JSON.stringify({
      mcpServers: { polymorph: { command: 'npx', args: ['-y', pin, 'mcp', '--read-only'] } },
    }),
    'packages/engine/package.json': JSON.stringify({ name: '@polymorph/engine', version }),
    'packages/react-ui/package.json': JSON.stringify({ name: '@polymorph/react-ui', version }),
    'packages/tools/package.json': JSON.stringify({ name: '@polymorph/tools', version }),
    ...over,
  }
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(dirname(resolve(root, path)), { recursive: true })
    writeFileSync(resolve(root, path), text)
  }
  return root
}

/** A git that has the tag on main and records what it was asked. */
function git(answers: Record<string, number> = {}) {
  const calls: string[][] = []
  const run: Git = (args) => {
    calls.push(args)
    return { code: answers[args[0] as string] ?? 0, stdout: '', stderr: 'remote said no' }
  }
  return { calls, run, pushes: () => calls.filter((args) => args[0] === 'push') }
}

async function push(
  options: {
    root?: string
    check?: boolean
    ask?: Ask
    git?: Git
    names?: Record<string, string>
  } = {},
) {
  const lines: string[] = []
  const asked: string[] = []
  const repo = git()
  const code = await script.releasePush({
    root: options.root ?? tree(),
    names: options.names ?? NAMES,
    check: options.check ?? false,
    ask: async (name, version, registry) => {
      asked.push(`${name}@${version} ${registry}`)
      return (options.ask ?? (() => 'present'))(name, version, registry)
    },
    git: options.git ?? repo.run,
    out: (line) => lines.push(line),
  })
  return { code, output: lines.join('\n'), asked, repo }
}

describe('pnpm release:push', () => {
  it('asks npmjs.com for every published package and the tools, then pushes main and the tag by name', async () => {
    const { code, output, asked, repo } = await push()
    expect(code, output).toBe(0)
    expect(asked).toEqual(
      Object.values(NAMES).map((name) => `${name}@${VERSION} https://registry.npmjs.org`),
    )
    expect(repo.pushes()).toEqual([['push', '--atomic', 'origin', 'main', `v${VERSION}`]])
    expect(output).toContain('registry.npmjs.org holds all 3 packages at 1.2.3')
  })

  it('with --check, asks and pushes nothing', async () => {
    const { code, asked, repo } = await push({ check: true })
    expect(code).toBe(0)
    expect(asked).toHaveLength(3)
    expect(repo.calls).toEqual([])
  })

  it('refuses when one package is missing, naming it and the upload that comes first', async () => {
    const { code, output, repo } = await push({
      ask: (name) => (name === '@metamorph-labs/polymorph' ? 'absent' : 'present'),
    })
    expect(code).toBe(1)
    expect(output).toContain(
      'registry.npmjs.org does not hold @metamorph-labs/polymorph@1.2.3 — pushing nothing',
    )
    expect(output).toContain('node scripts/publish-packages.mjs --to npmjs --tagged')
    expect(repo.calls).toEqual([])
  })

  it('refuses when the registry does not answer, and says why', async () => {
    const { code, output, repo } = await push({
      ask: () => {
        throw new Error('npm error code ENOTFOUND')
      },
    })
    expect(code).toBe(1)
    expect(output).toContain('registry.npmjs.org did not answer for')
    expect(output).toContain('(npm error code ENOTFOUND) — pushing nothing')
    expect(repo.calls).toEqual([])
  })

  it('refuses when the public files and the packages name different releases', async () => {
    const stale = await push({
      root: tree(VERSION, {
        'plugins/polymorph/mcp.json': '{"args": ["@metamorph-labs/polymorph@1.2.2"]}',
      }),
    })
    expect(stale.code).toBe(1)
    expect(stale.output).toContain(
      'plugins/polymorph/mcp.json does not run @metamorph-labs/polymorph@1.2.3',
    )
    expect(stale.asked).toEqual([])

    const behind = await push({
      root: tree(VERSION, {
        'packages/engine/package.json': JSON.stringify({
          name: '@polymorph/engine',
          version: '1.2.2',
        }),
      }),
    })
    expect(behind.code).toBe(1)
    expect(behind.output).toContain('@polymorph/engine is 1.2.2')
    expect(behind.asked).toEqual([])
  })

  it('refuses a tag that is missing here or not on main, and reports a push git refused', async () => {
    for (const [failing, said] of [
      ['rev-parse', 'there is no tag v1.2.3 here'],
      ['merge-base', 'v1.2.3 is not on main'],
      ['push', 'git push failed'],
    ] as const) {
      const repo = git({ [failing]: 1 })
      const { code, output } = await push({ git: repo.run })
      expect(code, failing).toBe(1)
      expect(output, failing).toContain(said)
      if (failing !== 'push') expect(repo.pushes(), failing).toEqual([])
    }
  })

  it('reads this repository’s own files as one release', async () => {
    const { code, output, asked } = await push({
      root: ROOT,
      names: PUBLISHED_NAMES,
      check: true,
    })
    expect(code, output).toBe(0)
    expect(asked).toHaveLength(Object.keys(PUBLISHED_NAMES).length)
    const { version } = JSON.parse(
      readFileSync(resolve(import.meta.dirname, 'package.json'), 'utf8'),
    ) as { version: string }
    expect(asked).toContain(`@metamorph-labs/polymorph@${version} https://registry.npmjs.org`)
  })
})
