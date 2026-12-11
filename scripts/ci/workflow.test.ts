import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

import { gateSteps, ROOT } from '../affected/facts.ts'
import { jobsOf, type Jobs } from '../affected/plan.ts'
import { parseYaml, type Value } from './yaml.ts'

/**
 * The hosted workflow (`.github/workflows/ci.yml`) is written but switched off: every job runs
 * only when the repository variable POLYMORPH_CI is `on`. These laws hold it to the switch, and to
 * the gate: every step of `package.json`'s `gate` script runs in some job, so the workflow cannot
 * fall behind a step the gate gains.
 */

type Map = { [key: string]: Value }
const asMap = (value: Value | undefined): Map =>
  value !== undefined && typeof value === 'object' && !Array.isArray(value) ? value : {}
const asList = (value: Value | undefined): Value[] => (Array.isArray(value) ? value : [])

const workflow = asMap(parseYaml(readFileSync(join(ROOT, '.github/workflows/ci.yml'), 'utf8')))
const jobs = asMap(workflow.jobs)
const scripts = (
  JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8')) as {
    scripts: Record<string, string>
  }
).scripts

/** Every command a job's steps run. */
const runs = (job: Map) =>
  asList(job.steps)
    .map((step) => asMap(step).run)
    .filter((run): run is string => typeof run === 'string')

const SWITCH = "vars.POLYMORPH_CI == 'on'"

describe('the hosted workflow', () => {
  it('reads as the subset of YAML its reader knows', () => {
    expect(Object.keys(jobs).length).toBeGreaterThan(0)
    expect(asMap(workflow.on)).toHaveProperty('pull_request')
  })

  it('runs no job unless POLYMORPH_CI is on', () => {
    for (const [name, job] of Object.entries(jobs)) {
      const condition = asMap(job).if
      expect(typeof condition === 'string' && condition.startsWith(SWITCH), name).toBe(true)
    }
  })

  it('asks for no permission beyond reading the repository', () => {
    expect(workflow.permissions).toEqual({ contents: 'read' })
    for (const [name, job] of Object.entries(jobs)) {
      expect(asMap(job).permissions, name).toBeUndefined()
    }
  })

  it('runs every step of the `gate` script in a job on a push to main', () => {
    const commands = Object.values(jobs).flatMap((job) => runs(asMap(job)))
    const missing = gateSteps(scripts).filter(
      (step) =>
        !commands.some((command) =>
          command
            .split('\n')
            .some((line) => line.trim() === step || line.trim().startsWith(`${step} `)),
        ),
    )
    expect(missing).toEqual([])
  })

  it('runs the engines, iOS and Android gates', () => {
    const commands = Object.values(jobs)
      .flatMap((job) => runs(asMap(job)))
      .join('\n')
    expect(commands).toContain('pnpm gate:engines')
    expect(commands).toContain('pnpm gate:ios')
    expect(commands).toContain('pnpm gate:android')
  })

  it('starts each job the plan names only when the plan needs it, and has a job for each', () => {
    const named = Object.keys(jobsOf(planShape())) as (keyof Jobs)[]
    for (const job of named) {
      const condition = asMap(jobs[job]).if
      expect(condition, job).toBe(`${SWITCH} && fromJSON(needs.plan.outputs.jobs).${job}`)
    }
    expect(Object.keys(jobs).sort()).toEqual(['plan', ...named].sort())
  })

  it('pins every action by its major version, as the publish workflow does', () => {
    for (const [name, job] of Object.entries(jobs)) {
      for (const step of asList(asMap(job).steps)) {
        const uses = asMap(step).uses
        if (typeof uses === 'string') expect(uses, name).toMatch(/^[\w.-]+\/[\w.-]+@v\d+$/)
      }
    }
  })
})

/** A plan with every step on, to read the names of the jobs a plan maps onto. */
function planShape(): Parameters<typeof jobsOf>[0] {
  return {
    full: true,
    typecheck: ['tsconfig.json'],
    lint: { eslint: 'all', stylelint: 'all', prettier: 'all' },
    inventory: true,
    vitest: [{ project: 'logic', files: 'all' }],
    coverage: true,
    builds: [],
    stages: {
      site: true,
      layout: true,
      buildPackages: [],
      size: [],
      noBuild: true,
      next: true,
      astro: true,
    },
    native: { ios: true, android: true },
    engines: [],
    enginesOwed: true,
    reasons: {},
  }
}

describe('the reader', () => {
  it('reads mappings, sequences, quoted and flow scalars, and block scalars', () => {
    expect(
      parseYaml(
        [
          '# a comment',
          'on:',
          '  push:',
          "    branches: [main, 'next']",
          'jobs:',
          '  one:',
          "    if: vars.X == 'on' # trailing",
          '    steps:',
          '      - uses: a/b@v1',
          '        with:',
          '          key: "quoted # not a comment"',
          '      - run: |',
          '          first',
          '',
          '          second',
          '      - run: >-',
          '          one',
          '          two',
          '      - plain',
        ].join('\n'),
      ),
    ).toEqual({
      on: { push: { branches: ['main', 'next'] } },
      jobs: {
        one: {
          if: "vars.X == 'on'",
          steps: [
            { uses: 'a/b@v1', with: { key: 'quoted # not a comment' } },
            { run: 'first\n\nsecond\n' },
            { run: 'one two' },
            'plain',
          ],
        },
      },
    })
  })

  it('refuses a line it cannot read', () => {
    expect(() => parseYaml('jobs:\n  one: 1\n    two: 2\n')).toThrow('line 3')
    expect(() => parseYaml('{ a: 1 }\n')).toThrow('line 1')
  })
})
