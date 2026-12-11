import { readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'

import { describe, expect, it } from 'vitest'

import { runSteps, scheduleFaults, selectSteps, type Step } from './schedule.ts'
import { PACKAGE_BUILDS } from './steps.ts'

/**
 * The order `pnpm build:packages` runs its builds in, played with builds that end when the test
 * says. No package is built here.
 */

const ROOT = resolve(import.meta.dirname, '../..')

/** Lets the promises settled so far run their reactions. */
const settle = () => new Promise((done) => setTimeout(done, 0))

/**
 * Builds that start when the scheduler says and end when the test says. Each start notes any build
 * it waits for that has not ended yet.
 */
function play() {
  const started: string[] = []
  const ended = new Set<string>()
  const early: string[] = []
  const running = new Map<string, (result: { ok: boolean; output: string }) => void>()
  let most = 0
  const start = (step: Step) => {
    started.push(step.name)
    for (const before of step.after) {
      if (!ended.has(before)) early.push(`${step.name} started before ${before} ended`)
    }
    return new Promise<{ ok: boolean; output: string }>((done) => {
      running.set(step.name, done)
      most = Math.max(most, running.size)
    })
  }
  const end = async (name: string, ok = true) => {
    const done = running.get(name)
    if (done === undefined) throw new Error(`${name} is not running`)
    running.delete(name)
    ended.add(name)
    done({ ok, output: `${name} output` })
    await settle()
  }
  return { started, running, early, start, end, most: () => most }
}

describe('the package builds', () => {
  it('are a list that runs one at a time in its own order', () => {
    expect(scheduleFaults(PACKAGE_BUILDS)).toEqual([])
  })

  it('are workspace packages with a build, each listed once', () => {
    for (const { name } of PACKAGE_BUILDS) {
      const dir = name.replace('@polymorph/', 'packages/')
      const manifest = JSON.parse(readFileSync(join(ROOT, dir, 'package.json'), 'utf8')) as {
        name: string
        scripts?: { build?: string }
      }
      expect(manifest.name, dir).toBe(name)
      expect(manifest.scripts?.build, name).toBeTruthy()
    }
  })

  it('are what `pnpm build:packages` runs', () => {
    const manifest = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8')) as {
      scripts: Record<string, string>
    }
    expect(manifest.scripts['build:packages']).toBe('node scripts/build-packages.mjs')
  })

  it('start each build after the builds it reads, and the engine first', async () => {
    const builds = play()
    const outcome = runSteps(PACKAGE_BUILDS, builds.start, 4)
    await settle()
    expect(builds.started).toEqual(['@polymorph/engine'])
    await builds.end('@polymorph/engine')
    // Four at once, the ready ones in the list's order.
    expect(builds.started.slice(1)).toEqual([
      '@polymorph/rules',
      '@polymorph/screen',
      '@polymorph/react',
      '@polymorph/react-ui',
    ])
    // Every build ends in turn, the latest started first, and none starts before what it reads.
    while (builds.running.size > 0) await builds.end([...builds.running.keys()].at(-1) as string)
    expect(builds.early).toEqual([])
    const { finished, failed, notStarted } = await outcome
    expect(failed).toBeUndefined()
    expect(notStarted).toEqual([])
    expect(finished.map((each) => each.name).sort()).toEqual(
      PACKAGE_BUILDS.map((each) => each.name).sort(),
    )
    expect(builds.most()).toBe(4)
  })

  it('starts the Angular vocabulary only after its foundation, and the tools after the elements', async () => {
    const builds = play()
    const outcome = runSteps(PACKAGE_BUILDS, builds.start, 16)
    await settle()
    await builds.end('@polymorph/engine')
    expect(builds.started).not.toContain('@polymorph/angular-ui')
    expect(builds.started).not.toContain('@polymorph/tools')
    expect(builds.running.size).toBe(PACKAGE_BUILDS.length - 3)
    await builds.end('@polymorph/angular')
    expect(builds.started.at(-1)).toBe('@polymorph/angular-ui')
    await builds.end('@polymorph/elements-ui')
    expect(builds.started.at(-1)).toBe('@polymorph/tools')
    for (const name of [...builds.running.keys()]) await builds.end(name)
    expect(builds.early).toEqual([])
    expect((await outcome).failed).toBeUndefined()
  })

  it('start none after the first that fails, let the running ones finish, and name it', async () => {
    const builds = play()
    const outcome = runSteps(PACKAGE_BUILDS, builds.start, 3)
    await settle()
    await builds.end('@polymorph/engine')
    expect([...builds.running.keys()]).toEqual([
      '@polymorph/rules',
      '@polymorph/screen',
      '@polymorph/react',
    ])
    await builds.end('@polymorph/screen', false)
    expect(builds.running.size).toBe(2)
    await builds.end('@polymorph/rules', false)
    await builds.end('@polymorph/react')
    const { finished, failed, notStarted } = await outcome
    expect(failed).toMatchObject({
      name: '@polymorph/screen',
      ok: false,
      output: '@polymorph/screen output',
    })
    expect(finished.map((each) => [each.name, each.ok])).toEqual([
      ['@polymorph/engine', true],
      ['@polymorph/screen', false],
      ['@polymorph/rules', false],
      ['@polymorph/react', true],
    ])
    expect(notStarted).toEqual(PACKAGE_BUILDS.slice(4).map((each) => each.name))
  })

  it('count a build that cannot start as failed', async () => {
    const outcome = await runSteps(
      [
        { name: 'a', after: [] },
        { name: 'b', after: ['a'] },
      ],
      () => Promise.reject(new Error('no pnpm here')),
      2,
    )
    expect(outcome.failed).toMatchObject({ name: 'a', ok: false })
    expect(outcome.failed?.output).toContain('no pnpm here')
    expect(outcome.notStarted).toEqual(['b'])
  })
})

describe('a list of steps', () => {
  it('is refused with a name twice, a step it does not have, or one listed later', () => {
    expect(
      scheduleFaults([
        { name: 'a', after: ['c'] },
        { name: 'b', after: ['z'] },
        { name: 'c', after: [] },
        { name: 'c', after: [] },
      ]),
    ).toEqual([
      'a waits for c, listed after it',
      'b waits for z, which is not listed',
      'c is listed twice',
    ])
  })

  it('is refused by the runner when it has a fault, or with no build at once', async () => {
    await expect(
      runSteps([{ name: 'a', after: ['a'] }], async () => ({ ok: true, output: '' }), 1),
    ).rejects.toThrow('a waits for a, listed after it')
    await expect(runSteps([], async () => ({ ok: true, output: '' }), 0)).rejects.toThrow(
      'at least 1',
    )
  })

  it('narrows to the steps named, each waiting only for the named ones it reads', () => {
    expect(selectSteps(PACKAGE_BUILDS, ['@polymorph/tools', '@polymorph/angular-ui'])).toEqual([
      { name: '@polymorph/angular-ui', after: [] },
      { name: '@polymorph/tools', after: [] },
    ])
    expect(
      selectSteps(PACKAGE_BUILDS, [
        '@polymorph/angular-ui',
        '@polymorph/angular',
        '@polymorph/engine',
      ]),
    ).toEqual([
      { name: '@polymorph/engine', after: [] },
      { name: '@polymorph/angular', after: ['@polymorph/engine'] },
      { name: '@polymorph/angular-ui', after: ['@polymorph/engine', '@polymorph/angular'] },
    ])
    expect(selectSteps(PACKAGE_BUILDS, [])).toHaveLength(PACKAGE_BUILDS.length)
    expect(() => selectSteps(PACKAGE_BUILDS, ['@polymorph/nothing'])).toThrow(
      'no build of @polymorph/nothing',
    )
  })
})
