import { createHash } from 'node:crypto'
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, resolve } from 'node:path'

import { buildRegistry, type Registry } from '@polymorph/registry'
import { afterAll, describe, expect, it } from 'vitest'

import { run } from './cli'
import { inside, placed } from './disk'
import { planInit, writeInit } from './init'
import { EscapingDirError } from './plan'

/**
 * A project directory that is a link to one outside the project.
 *
 * A vendored directory can be a link: a workspace links shared folders, and a
 * person can link `src/polymorph` to a copy elsewhere. Every path the CLI
 * writes or deletes is resolved against the project, and a path that passes
 * the check as written (`escapes`) can still land outside through such a
 * link. Each case links `src/polymorph` out of the project and holds the
 * directory it leads to unchanged, byte for byte, and the refusal names the
 * path.
 */

const ROOT = resolve(import.meta.dirname, '../../..')
const registry: Registry = buildRegistry(ROOT)

const temporaries: string[] = []
afterAll(() => {
  for (const path of temporaries) rmSync(path, { recursive: true, force: true })
})

const temporary = (prefix: string): string => {
  const path = mkdtempSync(resolve(tmpdir(), `polymorph-links-${prefix}-`))
  temporaries.push(path)
  return path
}

const write = (root: string, path: string, text: string): void => {
  mkdirSync(dirname(resolve(root, path)), { recursive: true })
  writeFileSync(resolve(root, path), text)
}

/** Every file below `dir` with a hash of its bytes, so a test can say nothing there changed. */
function snapshot(dir: string): Record<string, string> {
  const found: Record<string, string> = {}
  for (const entry of readdirSync(dir, { recursive: true, withFileTypes: true })) {
    if (!entry.isFile()) continue
    const path = resolve(entry.parentPath, entry.name)
    found[path.slice(dir.length + 1)] = createHash('sha256')
      .update(readFileSync(path))
      .digest('hex')
  }
  return found
}

/** A minimal Vite app, of the shape `create-vite` leaves behind. */
function app(): string {
  const path = temporary('app')
  write(path, 'package.json', '{\n  "name": "app",\n  "dependencies": {}\n}\n')
  write(path, 'index.html', '<!doctype html>\n<html>\n  <head></head>\n  <body></body>\n</html>\n')
  write(path, 'src/main.tsx', 'export {}\n')
  return path
}

/** Moves `path` in `root` to a directory outside it, and leaves a link to it in its place. */
function linkOut(root: string, path: string): string {
  const outside = resolve(temporary('outside'), 'linked')
  mkdirSync(dirname(outside), { recursive: true })
  if (existsSync(resolve(root, path))) cpSync(resolve(root, path), outside, { recursive: true })
  else mkdirSync(outside, { recursive: true })
  rmSync(resolve(root, path), { recursive: true, force: true })
  mkdirSync(dirname(resolve(root, path)), { recursive: true })
  symlinkSync(outside, resolve(root, path), 'dir')
  return outside
}

function polymorph(root: string, argv: string[]) {
  const lines: string[] = []
  const outcome = run({ root, source: ROOT, registry, out: (line) => lines.push(line) }, argv)
  return { code: outcome.code, output: lines.join('\n') }
}

describe('the check on disk', () => {
  it('passes a path inside the project, and one whose directories do not exist yet', () => {
    const root = app()
    expect(placed(root, 'src/main.tsx')).toBe(resolve(root, 'src/main.tsx'))
    expect(placed(root, 'src/new/deep/file.ts')).toBe(resolve(root, 'src/new/deep/file.ts'))
    expect(inside(root, 'package.json')).toBe(true)
  })

  it('refuses a path that climbs out as written, and one a link carries out, naming it', () => {
    const root = app()
    linkOut(root, 'src/polymorph')
    expect(inside(root, '../elsewhere.ts')).toBe(false)
    expect(inside(root, 'src/polymorph/controls/Button.tsx')).toBe(false)
    expect(() => placed(root, 'src/polymorph/controls/Button.tsx')).toThrow(EscapingDirError)
    expect(() => placed(root, 'src/polymorph/controls/Button.tsx')).toThrow(
      '"src/polymorph/controls/Button.tsx" resolves outside it',
    )
  })

  it('passes a link that stays inside the project', () => {
    const root = app()
    mkdirSync(resolve(root, 'shared'))
    symlinkSync(resolve(root, 'shared'), resolve(root, 'src/linked'), 'dir')
    expect(inside(root, 'src/linked/file.ts')).toBe(true)
  })
})

describe('polymorph add, update and init with a vendored directory linked out of the project', () => {
  it('add writes nothing, there or in the project, and names the path', () => {
    const root = app()
    const outside = linkOut(root, 'src/polymorph')
    const before = snapshot(root)

    const outcome = polymorph(root, ['add', 'button'])
    expect(outcome.code, outcome.output).toBe(1)
    expect(outcome.output).toMatch(/"src\/polymorph\/[^"]+" resolves outside it/)
    expect(snapshot(outside)).toEqual({})
    expect(snapshot(root)).toEqual(before)
    expect(existsSync(resolve(root, 'polymorph.json'))).toBe(false)
  })

  for (const argv of [['update'], ['update', '--force']]) {
    it(`${argv.join(' ')} writes and deletes nothing there, and names the path`, () => {
      const root = app()
      expect(polymorph(root, ['add', 'button']).code).toBe(0)
      // A vendored file the person edited, and one the release no longer ships, which an update
      // would write over and delete.
      write(root, 'src/polymorph/controls/Button.tsx', '// mine\n')
      const manifest = JSON.parse(readFileSync(resolve(root, 'polymorph.json'), 'utf8')) as {
        files: Record<string, { hash: string; source: string | null }>
      }
      write(root, 'src/polymorph/controls/Gone.tsx', 'export {}\n')
      manifest.files['src/polymorph/controls/Gone.tsx'] = {
        hash: createHash('sha256').update('export {}\n').digest('hex'),
        source: 'packages/react-ui/src/controls/Gone.tsx',
      }
      writeFileSync(resolve(root, 'polymorph.json'), JSON.stringify(manifest, null, 2))

      const outside = linkOut(root, 'src/polymorph')
      const there = snapshot(outside)
      const manifestBefore = readFileSync(resolve(root, 'polymorph.json'), 'utf8')

      const outcome = polymorph(root, argv)
      expect(outcome.code, outcome.output).toBe(1)
      expect(outcome.output).toMatch(/"src\/polymorph\/[^"]+" resolves outside it/)
      expect(snapshot(outside)).toEqual(there)
      expect(readFileSync(resolve(root, 'polymorph.json'), 'utf8')).toBe(manifestBefore)
    })
  }

  it('init writes nothing into a directory whose src is a link out of it, and names the path', () => {
    // `init` refuses a directory that holds anything but `.git`, so the writer is called here
    // as it is after that check: the link stands for one made between the check and the write.
    const parent = temporary('init')
    const dir = resolve(parent, 'new-app')
    mkdirSync(dir)
    const outside = linkOut(dir, 'src')
    const programs = {
      mcp: { command: 'node', args: [resolve(ROOT, 'packages/mcp/bin/polymorph-mcp.js')] },
      emit: { command: process.execPath, args: [resolve(ROOT, 'packages/spec/bin/emit.js')] },
      polymorph: { command: 'node', args: [resolve(ROOT, 'packages/cli/bin/polymorph.js')] },
    }
    const plan = planInit(registry, { dir, programs })
    const lines: string[] = []
    expect(() => writeInit(dir, ROOT, plan, programs, (line) => lines.push(line))).toThrow(
      /"src\/[^"]+" resolves outside it/,
    )
    expect(lines).toEqual([])
    expect(snapshot(outside)).toEqual({})
    expect(readdirSync(dir)).toEqual(['src'])
  })
})
