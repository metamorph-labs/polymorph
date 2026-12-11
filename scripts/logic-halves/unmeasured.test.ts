import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { createJiti } from 'jiti'
import { beforeAll, describe, expect, it } from 'vitest'

import { readFacts, ROOT } from '../affected/facts.ts'
import { projectOf, type Facts } from '../affected/plan.ts'
import { coveredDirectories, importClosure, startsChildProcess } from './reach.ts'
import { logicHalf, logicPatterns, UNMEASURED, UNMEASURED_FILES } from './unmeasured.ts'

/**
 * The two halves of the `logic` project (`unmeasured.ts`): every `logic` file runs in exactly one,
 * and a file leaves the coverage run only for a reason the laws below can read.
 */

interface LoadedConfig {
  coverage: string[]
  logic: { include: string[]; exclude: string[] }
}

/** `vitest.config.ts` as vitest reads it with `PM_LOGIC_HALF` set to `half`. */
async function configWith(half: string | undefined): Promise<LoadedConfig> {
  const before = process.env.PM_LOGIC_HALF
  if (half === undefined) delete process.env.PM_LOGIC_HALF
  else process.env.PM_LOGIC_HALF = half
  try {
    const jiti = createJiti(join(ROOT, 'package.json'), { moduleCache: false })
    const loaded = await jiti.import<{ default?: unknown }>(join(ROOT, 'vitest.config.ts'))
    const config = ((loaded as { default?: unknown }).default ?? loaded) as {
      test: {
        coverage: { include: string[] }
        projects: { test?: { name?: string; include?: string[]; exclude?: string[] } }[]
      }
    }
    const logic = config.test.projects.find((entry) => entry.test?.name === 'logic')?.test ?? {}
    return {
      coverage: config.test.coverage.include,
      logic: { include: logic.include ?? [], exclude: logic.exclude ?? [] },
    }
  } finally {
    if (before === undefined) delete process.env.PM_LOGIC_HALF
    else process.env.PM_LOGIC_HALF = before
  }
}

/** The `logic` files a half's patterns select. */
const selected = (files: readonly string[], patterns: LoadedConfig['logic']) =>
  files.filter(
    (file) =>
      projectOf(file, [
        {
          name: 'logic',
          engine: 'node',
          base: 'logic',
          root: '.',
          dir: '.',
          setup: [],
          ...patterns,
        },
      ]) !== undefined,
  )

let facts: Facts
let whole: LoadedConfig
let measured: LoadedConfig
let unmeasured: LoadedConfig
let covered: string[]

beforeAll(async () => {
  // The facts hold the whole `logic` project. Inside a half's own run the variable is set, and
  // the configuration the facts read would be that half's.
  const half = process.env.PM_LOGIC_HALF
  delete process.env.PM_LOGIC_HALF
  try {
    facts = await readFacts(ROOT)
  } finally {
    if (half !== undefined) process.env.PM_LOGIC_HALF = half
  }
  whole = await configWith(undefined)
  measured = await configWith('measured')
  unmeasured = await configWith('unmeasured')
  covered = coveredDirectories(whole.coverage)
}, 120_000)

describe('the unmeasured logic files', () => {
  it('are logic tests in the tree, each listed once', () => {
    expect(UNMEASURED_FILES.filter((file) => !facts.logicFiles.includes(file))).toEqual([])
    expect(new Set(UNMEASURED_FILES).size).toBe(UNMEASURED_FILES.length)
    for (const entry of UNMEASURED) expect(entry.note.trim(), entry.file).not.toBe('')
  })

  it('leave a measured package’s `src/` only because they spawn or read the tree only', () => {
    expect(covered).toEqual(expect.arrayContaining(['packages/registry/src/', 'packages/cli/src/']))
    const strays = UNMEASURED.filter(
      (entry) =>
        covered.some((dir) => entry.file.startsWith(dir)) &&
        entry.reason !== 'spawns' &&
        entry.reason !== 'reads the tree only',
    )
    expect(strays).toEqual([])
  })

  it('start a child process when they say they spawn', () => {
    const silent = UNMEASURED.filter((entry) => entry.reason === 'spawns')
      .filter(
        (entry) =>
          !importClosure(ROOT, entry.file, facts.packages).some((file) =>
            startsChildProcess(readFileSync(join(ROOT, file), 'utf8')),
          ),
      )
      .map((entry) => entry.file)
    expect(silent).toEqual([])
  })

  it('load no measured package’s source when they say they import none', () => {
    const reaching = UNMEASURED.filter((entry) => entry.reason === 'imports no measured package')
      .map((entry) => ({
        file: entry.file,
        reached: importClosure(ROOT, entry.file, facts.packages).filter(
          (file) => covered.some((dir) => file.startsWith(dir)) && !/\.test\.tsx?$/.test(file),
        ),
      }))
      .filter((entry) => entry.reached.length > 0)
    expect(reaching).toEqual([])
  })
})

describe('the two halves of the logic project', () => {
  it('are every logic file, each in one half', () => {
    const all = selected(facts.logicFiles, whole.logic)
    expect(all).toEqual(facts.logicFiles)
    const inMeasured = selected(all, measured.logic)
    const inUnmeasured = selected(all, unmeasured.logic)
    expect(inMeasured.filter((file) => inUnmeasured.includes(file))).toEqual([])
    expect([...inMeasured, ...inUnmeasured].sort()).toEqual(all)
    expect(inUnmeasured).toEqual([...UNMEASURED_FILES].sort())
  })

  it('measure the same packages whichever half runs', () => {
    expect(measured.coverage).toEqual(whole.coverage)
    expect(unmeasured.coverage).toEqual(whole.coverage)
  })

  it('come from one variable that names a half or is unset', () => {
    expect(logicHalf(undefined)).toBeUndefined()
    expect(logicHalf('')).toBeUndefined()
    expect(logicHalf('measured')).toBe('measured')
    expect(() => logicHalf('half')).toThrow('PM_LOGIC_HALF')
    expect(logicPatterns(undefined, ['a'], ['b'])).toEqual({ include: ['a'], exclude: ['b'] })
  })
})

describe('the reach of a file', () => {
  it('follows relative paths and workspace packages to their source', () => {
    const reached = importClosure(ROOT, 'packages/cli/init.test.ts', facts.packages)
    expect(reached).toEqual(
      expect.arrayContaining([
        'packages/cli/init.test.ts',
        'packages/cli/consumer-app.ts',
        'packages/registry/src/index.ts',
        'packages/registry/src/build.ts',
        'packages/spec/src/emit.ts',
      ]),
    )
  })

  it('reads a child process from its import, and names the directories coverage measures', () => {
    expect(startsChildProcess("import { spawn } from 'node:child_process'")).toBe(true)
    expect(startsChildProcess("import { readFileSync } from 'node:fs'")).toBe(false)
    expect(coveredDirectories(['packages/{a,b}/src/**', 'eval/**'])).toEqual([
      'packages/a/src/',
      'packages/b/src/',
      'eval/',
    ])
  })
})
