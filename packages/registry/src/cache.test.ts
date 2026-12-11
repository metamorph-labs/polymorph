import fs, { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import { cached, codeFiles, codeKey, inputsHold, recordInputs } from './cache'

/**
 * The record `loadRegistry` keeps of a build, tested on a small tree of its own with a build
 * that reads it. `registry.test.ts` holds the cached registry to a fresh build of this tree.
 */

const ROOT = resolve(import.meta.dirname, '../../..')

let dir: string
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'polymorph-registry-cache-'))
  fs.mkdirSync(join(dir, 'data'))
  writeFileSync(join(dir, 'data/a.json'), '{"a":1}')
  writeFileSync(join(dir, 'data/b.json'), '{"b":2}')
})
afterEach(() => rmSync(dir, { recursive: true, force: true }))

/** A build that lists `data/`, reads each file, and probes for one that is not there. */
const build = () => {
  const data = join(dir, 'data')
  const files = fs.readdirSync(data).sort()
  const merged = Object.assign(
    {},
    ...files.map((file) => JSON.parse(fs.readFileSync(join(data, file), 'utf8')) as object),
  ) as Record<string, number>
  return { ...merged, extra: fs.existsSync(join(dir, 'extra.json')) }
}

describe('the record of a build', () => {
  it('holds each file read, each path probed and each directory listed', () => {
    const { value, inputs, complete } = recordInputs(build)
    expect(value).toEqual({ a: 1, b: 2, extra: false })
    expect(complete).toBe(true)
    expect(Object.keys(inputs.files).sort()).toEqual([
      join(dir, 'data/a.json'),
      join(dir, 'data/b.json'),
    ])
    expect(inputs.kinds[join(dir, 'extra.json')]).toBe('missing')
    expect(Object.keys(inputs.listings)).toEqual([join(dir, 'data')])
    expect(inputsHold(inputs)).toBe(true)
  })

  it('sees a read through a name bound at import, and leaves `node:fs` as it found it', () => {
    const before = fs.readFileSync
    const { inputs } = recordInputs(() => readFileSync(join(dir, 'data/a.json'), 'utf8'))
    expect(Object.keys(inputs.files)).toEqual([join(dir, 'data/a.json')])
    expect(fs.readFileSync).toBe(before)
  })

  it('records a failed read, and a read by a descriptor makes it incomplete', () => {
    const missing = join(dir, 'missing.json')
    const { inputs } = recordInputs(() => {
      try {
        fs.readFileSync(missing)
      } catch {
        // The read fails, and the record says so.
      }
    })
    expect(inputs.files[missing]).toBeNull()
    expect(inputsHold(inputs)).toBe(true)
    writeFileSync(missing, '{}')
    expect(inputsHold(inputs)).toBe(false)

    const descriptor = fs.openSync(join(dir, 'data/a.json'), 'r')
    try {
      expect(recordInputs(() => fs.readFileSync(descriptor)).complete).toBe(false)
    } finally {
      fs.closeSync(descriptor)
    }
  })

  it('stops holding when a file read changes, a listing gains a file or a probed path appears', () => {
    const changed = recordInputs(build).inputs
    writeFileSync(join(dir, 'data/a.json'), '{"a":3}')
    expect(inputsHold(changed)).toBe(false)

    const listed = recordInputs(build).inputs
    writeFileSync(join(dir, 'data/c.json'), '{"c":4}')
    expect(inputsHold(listed)).toBe(false)

    const probed = recordInputs(build).inputs
    writeFileSync(join(dir, 'extra.json'), '{}')
    expect(inputsHold(probed)).toBe(false)
  })

  it('records where a path below node_modules resolves, which TypeScript reads past', () => {
    fs.mkdirSync(join(dir, 'node_modules'))
    fs.mkdirSync(join(dir, 'one'))
    fs.mkdirSync(join(dir, 'two'))
    writeFileSync(join(dir, 'one/index.ts'), 'export {}\n')
    writeFileSync(join(dir, 'two/index.ts'), 'export {}\n')
    fs.symlinkSync(join(dir, 'one'), join(dir, 'node_modules/pkg'))
    const { inputs } = recordInputs(() => fs.existsSync(join(dir, 'node_modules/pkg/index.ts')))
    expect(inputsHold(inputs)).toBe(true)
    // The same text and the same kind of file, through a link that now points elsewhere.
    fs.rmSync(join(dir, 'node_modules/pkg'))
    fs.symlinkSync(join(dir, 'two'), join(dir, 'node_modules/pkg'))
    expect(inputsHold(inputs)).toBe(false)
  })

  it('records where a path resolves', () => {
    fs.symlinkSync(join(dir, 'data/a.json'), join(dir, 'link.json'))
    const { inputs } = recordInputs(() => fs.realpathSync(join(dir, 'link.json')))
    expect(inputs.real[join(dir, 'link.json')]).toBe(fs.realpathSync(join(dir, 'data/a.json')))
    expect(inputsHold(inputs)).toBe(true)
    fs.rmSync(join(dir, 'link.json'))
    fs.symlinkSync(join(dir, 'data/b.json'), join(dir, 'link.json'))
    expect(inputsHold(inputs)).toBe(false)
  })
})

describe('a cached build', () => {
  const store = () => join(dir, 'cache')

  it('builds once while its key and inputs hold, and again when either changes', () => {
    let builds = 0
    const counted = () => {
      builds += 1
      return build()
    }
    expect(cached(store(), 'one', counted)).toEqual({ a: 1, b: 2, extra: false })
    expect(cached(store(), 'one', counted)).toEqual({ a: 1, b: 2, extra: false })
    expect(builds).toBe(1)

    writeFileSync(join(dir, 'data/b.json'), '{"b":5}')
    expect(cached(store(), 'one', counted)).toEqual({ a: 1, b: 5, extra: false })
    expect(builds).toBe(2)

    expect(cached(store(), 'two', counted)).toEqual({ a: 1, b: 5, extra: false })
    expect(builds).toBe(3)
    expect(fs.existsSync(join(store(), 'lock'))).toBe(false)
  })

  it('writes no record when the build did not read what it is known to read', () => {
    let builds = 0
    const counted = () => {
      builds += 1
      return build()
    }
    const witness = [join(dir, 'never-read.json')]
    cached(store(), 'one', counted, witness)
    cached(store(), 'one', counted, witness)
    expect(builds).toBe(2)
    expect(fs.existsSync(join(store(), 'record.json'))).toBe(false)

    cached(store(), 'one', counted, [join(dir, 'data/a.json'), join(dir, 'data')])
    cached(store(), 'one', counted, [join(dir, 'data/a.json'), join(dir, 'data')])
    expect(builds).toBe(3)
  })

  it('takes a lock its holder left behind when it ended', () => {
    fs.mkdirSync(join(store(), 'lock'), { recursive: true })
    // A pid no process has: the largest a pid can be on macOS and Linux is below it.
    writeFileSync(join(store(), 'lock/owner'), '99999999')
    expect(cached(store(), 'one', build)).toEqual({ a: 1, b: 2, extra: false })
    expect(fs.existsSync(join(store(), 'record.json'))).toBe(true)
    expect(fs.existsSync(join(store(), 'lock'))).toBe(false)
  })

  it('reads a record another process wrote, and rebuilds over one that is not JSON', () => {
    cached(store(), 'one', build)
    const record = JSON.parse(readFileSync(join(store(), 'record.json'), 'utf8')) as {
      value: { a: number }
    }
    expect(record.value.a).toBe(1)
    writeFileSync(join(store(), 'record.json'), 'not json')
    expect(cached(store(), 'one', build)).toEqual({ a: 1, b: 2, extra: false })
  })
})

describe('the code a registry build runs', () => {
  it('is every module the build imports in the repository, and the sources of its packages', () => {
    const files = codeFiles(ROOT, 'packages/registry/src/build.ts').map((file) =>
      file.slice(ROOT.length + 1),
    )
    expect(files).toEqual(
      expect.arrayContaining([
        'packages/registry/src/build.ts',
        'packages/registry/src/install.ts',
        'packages/registry/src/vocabulary.ts',
        'packages/registry/src/reading.ts',
        'packages/theme/src/index.ts',
        'packages/theme/package.json',
        'packages/rules/src/index.ts',
        'packages/rules/package.json',
        'design/icons.json',
        // Imported by nothing the build loads; held because the build enters its package.
        'packages/registry/src/search.ts',
      ]),
    )
    expect(files.filter((file) => file.includes('node_modules'))).toEqual([])
    expect(files.filter((file) => /\.test\.[a-z]+$/.test(file))).toEqual([])
  })

  it('keys a record by that code and the lockfile, and not by a test', () => {
    const tree = join(dir, 'tree')
    const write = (file: string, text: string) => {
      fs.mkdirSync(join(tree, file, '..'), { recursive: true })
      writeFileSync(join(tree, file), text)
    }
    write('pnpm-lock.yaml', 'lockfileVersion: 9\n')
    write('packages/a/package.json', '{"name":"@polymorph/a","exports":{".":"./src/index.ts"}}')
    write('packages/a/src/index.ts', "import { b } from '@polymorph/b'\nexport const a = b\n")
    write('packages/a/src/index.test.ts', 'export {}\n')
    write('packages/b/package.json', '{"name":"@polymorph/b","exports":{".":"./src/index.ts"}}')
    write('packages/b/src/index.ts', "import './side'\nexport const b = 1\n")
    write('packages/b/src/side.ts', 'export {}\n')
    write('packages/b/src/unimported.ts', 'export {}\n')
    write('packages/c/src/index.ts', 'export {}\n')

    expect(
      codeFiles(tree, 'packages/a/src/index.ts').map((file) => file.slice(tree.length + 1)),
    ).toEqual([
      'packages/a/package.json',
      'packages/a/src/index.ts',
      'packages/b/package.json',
      'packages/b/src/index.ts',
      'packages/b/src/side.ts',
      'packages/b/src/unimported.ts',
    ])

    const key = codeKey(tree, 'packages/a/src/index.ts')
    expect(key).toMatch(/^[0-9a-f]{64}$/)
    write('packages/a/src/index.test.ts', 'export const changed = 1\n')
    write('packages/c/src/index.ts', 'export const changed = 1\n')
    expect(codeKey(tree, 'packages/a/src/index.ts')).toBe(key)

    write('packages/b/src/unimported.ts', 'export const changed = 1\n')
    const unimported = codeKey(tree, 'packages/a/src/index.ts')
    expect(unimported).not.toBe(key)
    write('pnpm-lock.yaml', 'lockfileVersion: 10\n')
    expect(codeKey(tree, 'packages/a/src/index.ts')).not.toBe(unimported)
  })
})
