import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, resolve } from 'node:path'

import { buildRegistry, type Registry } from '@polymorph/registry'
import { afterAll, describe, expect, it } from 'vitest'

import { main } from './cli'
import { projectRelease, releaseInstruction, releaseNote } from './project-release'

const ROOT = resolve(import.meta.dirname, '../../..')
const registry: Registry = buildRegistry(ROOT)

/** The tools' release in these cases, and an older and a newer one for the project. */
const TOOLS = '1.0.24'
const OLDER = '1.0.20'
const NEWER = '1.1.0'

const scratch = mkdtempSync(resolve(tmpdir(), 'polymorph-release-'))
afterAll(() => rmSync(scratch, { recursive: true, force: true }))

let projects = 0
function project(files: Record<string, string> = {}): string {
  projects += 1
  const dir = resolve(scratch, `project-${projects}`)
  mkdirSync(dir, { recursive: true })
  for (const [path, contents] of Object.entries(files)) {
    mkdirSync(dirname(resolve(dir, path)), { recursive: true })
    writeFileSync(resolve(dir, path), contents)
  }
  return dir
}

const installed = (name: string, version: string): Record<string, string> => ({
  [`node_modules/${name}/package.json`]: JSON.stringify({ name, version }),
})

/** An app that installs the React vocabulary and the tools, as `init` writes one. */
const app = (version: string, lockfile = 'pnpm-lock.yaml'): Record<string, string> => ({
  'package.json': JSON.stringify({
    name: 'app',
    dependencies: {
      '@polymorph/react': `npm:@metamorph-labs/polymorph-react@^${version}`,
      '@polymorph/react-ui': `npm:@metamorph-labs/polymorph-react-ui@^${version}`,
      react: '^19.0.0',
    },
    devDependencies: { '@metamorph-labs/polymorph': `^${version}` },
  }),
  [lockfile]: '',
  ...installed('@polymorph/react-ui', version),
  ...installed('@polymorph/react', version),
  ...installed('@metamorph-labs/polymorph', version),
})

describe('the release a project holds', () => {
  it('is none in a directory that holds no polymorph', () => {
    expect(projectRelease(project(), TOOLS)).toBeNull()
    expect(projectRelease(project({ 'package.json': '{ "name": "x" }' }), TOOLS)).toBeNull()
    expect(releaseNote(project({ 'package.json': '{ "name": "x" }' }), TOOLS, ['card'])).toBeNull()
  })

  it('is the vocabulary installed, before the tools a project moves on their own', () => {
    const dir = project({
      ...app(OLDER),
      ...installed('@metamorph-labs/polymorph', TOOLS),
    })
    expect(projectRelease(dir, TOOLS)).toEqual({
      version: OLDER,
      from: 'node_modules/@polymorph/react-ui',
      packages: true,
    })
  })

  it('is the release the vendoring manifest was written at', () => {
    const dir = project({
      'polymorph.json': JSON.stringify({
        version: OLDER,
        dir: 'src/polymorph',
        components: [],
        files: {},
      }),
    })
    expect(projectRelease(dir, TOOLS)).toEqual({
      version: OLDER,
      from: 'polymorph.json',
      packages: false,
    })
  })

  it('is a range only when nothing is installed and the range does not admit the tools', () => {
    const declares = (spec: string) =>
      project({ 'package.json': JSON.stringify({ dependencies: { '@polymorph/react-ui': spec } }) })
    expect(projectRelease(declares(`^${OLDER}`), TOOLS)).toBeNull()
    expect(projectRelease(declares(`~1.0.0`), TOOLS)).toBeNull()
    expect(projectRelease(declares('workspace:*'), TOOLS)).toBeNull()
    expect(projectRelease(declares(OLDER), TOOLS)).toEqual({
      version: OLDER,
      from: 'package.json',
      packages: true,
    })
    expect(projectRelease(declares(`~0.9.0`), TOOLS)?.version).toBe('0.9.0')
    expect(projectRelease(declares(`^${NEWER}`), TOOLS)?.version).toBe(NEWER)
  })
})

describe('the line that says the releases differ', () => {
  it('says nothing when they match', () => {
    expect(releaseNote(project(app(TOOLS)), TOOLS, ['card'])).toBeNull()
  })

  it('names both releases, the command that moves the project and the one that runs its release', () => {
    const note = releaseNote(project(app(OLDER)), TOOLS, ['card', '--framework', 'react']) ?? ''
    expect(note).toContain(
      `this project is on polymorph ${OLDER} (node_modules/@polymorph/react-ui), and these tools ` +
        `are ${TOOLS}`,
    )
    expect(note).toContain(
      `\`pnpm add @polymorph/react@npm:@metamorph-labs/polymorph-react@^${TOOLS} ` +
        `@polymorph/react-ui@npm:@metamorph-labs/polymorph-react-ui@^${TOOLS} && ` +
        `pnpm add -D @metamorph-labs/polymorph@^${TOOLS}\``,
    )
    expect(note).toContain(`\`npx -y @metamorph-labs/polymorph@${OLDER} card --framework react\``)
    expect(note).not.toContain('\n')
  })

  it('writes the move in the package manager the lockfile names', () => {
    const note = releaseNote(project(app(OLDER, 'package-lock.json')), TOOLS, ['card']) ?? ''
    expect(note).toContain('`npm install @polymorph/react@npm:')
    expect(note).toContain('&& npm install -D @metamorph-labs/polymorph@^')
  })

  it('moves a vendored project with `update`', () => {
    const dir = project({
      'polymorph.json': JSON.stringify({ version: OLDER, dir: 'src/polymorph', files: {} }),
    })
    expect(releaseNote(dir, TOOLS, ['card'])).toContain(
      `\`npx -y @metamorph-labs/polymorph@${TOOLS} update\``,
    )
  })

  it('offers only the project’s release when the tools are the older', () => {
    const note = releaseNote(project(app(NEWER)), TOOLS, ['card']) ?? ''
    expect(note).toContain(`and these tools are ${TOOLS}, an older release`)
    expect(note).toContain(`\`npx -y @metamorph-labs/polymorph@${NEWER} card\``)
    expect(note).not.toContain('pnpm add')
  })

  it('is a paragraph of the MCP server’s instructions when it has a project', () => {
    expect(releaseInstruction(undefined, TOOLS)).toBe('')
    expect(releaseInstruction(project(app(TOOLS)), TOOLS)).toBe('')
    const paragraph = releaseInstruction(project(app(OLDER)), TOOLS)
    expect(paragraph.startsWith(`\n\nthis project is on polymorph ${OLDER}`)).toBe(true)
    expect(paragraph).toContain(`polymorph@${OLDER} mcp --project .\``)
  })
})

describe('the CLI in a project on another release', () => {
  const polymorph = async (root: string, argv: string[]) => {
    const out: string[] = []
    const err: string[] = []
    let code = -1
    try {
      const outcome = await main(
        {
          root,
          source: ROOT,
          registry,
          out: (line) => out.push(line),
          err: (line) => err.push(line),
        },
        argv,
      )
      code = outcome.code
    } catch {
      // `diff` with nothing vendored throws; the note, had there been one, was said before.
    }
    return { code, out: out.join('\n'), err: err.join('\n') }
  }

  it('says so on stderr and answers as before on stdout', async () => {
    const dir = project(app(OLDER))
    const plain = await polymorph(project(), ['theme', 'hue', '#336699', '--json'])
    const noted = await polymorph(dir, ['theme', 'hue', '#336699', '--json'])
    expect(noted.code).toBe(0)
    expect(noted.out).toBe(plain.out)
    expect(noted.err).toContain(`this project is on polymorph ${OLDER}`)
    expect(noted.err).toContain(`and these tools are ${registry.version}`)
    expect(plain.err).toBe('')
  })

  it('says nothing for `update`, `diff` and `init`, which name the releases themselves', async () => {
    const dir = project(app(OLDER))
    for (const argv of [['update'], ['diff'], ['init', 'x-app', '--dry-run']]) {
      expect((await polymorph(dir, argv)).err, argv.join(' ')).not.toContain('this project is on')
    }
  })
})
