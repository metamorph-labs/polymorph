import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

import { beforeAll, describe, expect, it } from 'vitest'

import { readFacts, ROOT } from '../affected/facts.ts'
import { namePattern, onEngine, parseJson, parseLog, rerunArgs, type Failure } from './parse.ts'
import {
  formatReport,
  record,
  serialise,
  sortKnown,
  verdictOf,
  type Known,
  type Outcome,
} from './record.ts'

/**
 * The load-failure finder's reading of logs and reports, and its record. The runs it makes are
 * vitest's own, so these tests hold what it reads and what it writes.
 */

const fixture = (name: string) => readFileSync(join(import.meta.dirname, 'fixtures', name), 'utf8')

const ROOTS = [
  { name: 'logic', root: '.' },
  { name: 'mail', root: 'apps/mail' },
  { name: 'mail-firefox', root: 'apps/mail' },
  { name: 'angular', root: 'packages/angular-ui' },
  { name: 'vue-webkit', root: 'packages/vue-ui' },
  { name: 'solid-webkit', root: 'packages/solid-ui' },
]

describe('reading a gate log', () => {
  // `.txt`, not `.log`: the repository ignores every `.log` file.
  const failures = parseLog(fixture('gate-log.txt'), ROOTS)

  it('reads every failure once, with its project, its path in the repository and its names', () => {
    expect(failures).toEqual([
      {
        project: 'mail',
        file: 'apps/mail/src/screens/ContactsPage.test.tsx',
        names: ['Contacts', 'adds a contact and opens it'],
      },
      {
        project: 'mail-firefox',
        file: 'apps/mail/src/screens/SettingsFiltersPage.test.tsx',
        names: ['Filter settings', 'writes a label by its name after it is renamed'],
      },
      {
        project: 'angular',
        file: 'packages/angular/src/zag/zag.test.ts',
        names: [
          'the Zag adapter: checkbox',
          'toggles an uncontrolled value and reports it, with the machine’s attributes',
        ],
      },
      { project: 'vue-webkit', file: 'packages/vue-ui/src/overlays/toast.test.ts', names: [] },
      { project: 'solid-webkit', file: 'packages/solid-ui/src/overlays/toast.test.tsx', names: [] },
      {
        project: 'logic',
        file: 'packages/registry/src/registry.test.ts',
        names: [
          'it regenerates byte-identical on an unchanged tree',
          'builds the same document twice',
        ],
      },
      {
        project: 'logic',
        file: 'packages/native/src/contracts.test.ts',
        names: [
          'the generated contracts (platforms/ios/Sources/PolymorphUI/Generated)',
          "Button's contract",
        ],
      },
    ])
  })
})

describe('reading a JSON report', () => {
  const projectOf = (file: string) => (file.startsWith('apps/trips/') ? 'trips' : undefined)
  const failures = parseJson(JSON.parse(fixture('report.json')), '/repo', projectOf)

  it('reads the failed tests, finds the project from the path, and a file that never ran', () => {
    expect(failures).toEqual([
      {
        project: 'trips',
        file: 'apps/trips/src/screens/SignInPage.test.tsx',
        names: ['Sign in', 'takes a number, then any six digits, and opens Explore'],
      },
      {
        project: 'logic',
        file: 'packages/spec/emit-bin.test.ts',
        names: ['pnpm emit, for iOS', 'writes SwiftUI to a .swift file (byte for byte)'],
      },
      { project: 'logic', file: 'packages/shells/src/shells.test.ts', names: [] },
    ])
  })

  it('names the twin an engine ran, and leaves the logic project as it is', () => {
    expect(failures.map((failure) => onEngine(failure, 'firefox').project)).toEqual([
      'trips-firefox',
      'logic',
      'logic',
    ])
    expect(onEngine({ project: 'trips-firefox', file: 'x', names: [] }, 'firefox').project).toBe(
      'trips-firefox',
    )
  })
})

describe('running a failure alone', () => {
  it('matches the names joined by spaces, as vitest does, with each special character escaped', () => {
    const pattern = namePattern(['pnpm emit, for iOS', 'writes SwiftUI to a .swift file (byte)'])
    expect(pattern).toBe('pnpm emit, for iOS writes SwiftUI to a \\.swift file \\(byte\\)$')
    expect(
      new RegExp(pattern ?? '').test('pnpm emit, for iOS writes SwiftUI to a .swift file (byte)'),
    ).toBe(true)
  })

  it('runs the project, the file and the test, or the whole file when no test is named', () => {
    expect(rerunArgs({ project: 'mail', file: 'apps/mail/a.test.tsx', names: ['A', 'b'] })).toEqual(
      ['run', '--project', 'mail', 'apps/mail/a.test.tsx', '-t', 'A b$'],
    )
    expect(rerunArgs({ project: 'logic', file: 'x.test.ts', names: [] })).toEqual([
      'run',
      '--project',
      'logic',
      'x.test.ts',
    ])
  })
})

describe('the record', () => {
  const failure: Failure = { project: 'mail', file: 'apps/mail/a.test.tsx', names: ['A', 'b'] }
  const outcome = (failed: number, found = true): Outcome => ({ failure, runs: 3, failed, found })
  const entry: Known = {
    project: 'mail',
    file: 'apps/mail/a.test.tsx',
    test: 'A > b',
    verdict: 'load',
    lastSeen: '2026-01-01',
    timesSeen: 2,
    cause: 'typing',
  }

  it('calls a test real when a run alone fails, load when none does, and nothing when not found', () => {
    expect(verdictOf(outcome(1))).toBe('real')
    expect(verdictOf(outcome(0))).toBe('load')
    expect(verdictOf(outcome(0, false))).toBeUndefined()
  })

  it('adds a new test, counts one seen before, and keeps its cause', () => {
    expect(record([], [outcome(0)], '2026-02-02')).toEqual(
      [{ ...entry, lastSeen: '2026-02-02', timesSeen: 1, cause: undefined }].map(
        ({ cause: _cause, ...rest }) => rest,
      ),
    )
    expect(record([entry], [outcome(2)], '2026-02-02')).toEqual([
      { ...entry, verdict: 'real', lastSeen: '2026-02-02', timesSeen: 3 },
    ])
  })

  it('leaves the record as it was for a test no run found', () => {
    expect(record([entry], [outcome(0, false)], '2026-02-02')).toEqual([entry])
  })

  it('reports the tests that fail alone first', () => {
    const report = formatReport([
      entry,
      { ...entry, file: 'b.test.ts', verdict: 'real', timesSeen: 1 },
    ])
    expect(report.indexOf('b.test.ts')).toBeLessThan(report.indexOf('apps/mail/a.test.tsx'))
    expect(report).toContain('2 tests: 1 fail alone, 1 fail only under load.')
  })
})

describe('scripts/flaky/known.json', () => {
  const text = readFileSync(join(import.meta.dirname, 'known.json'), 'utf8')
  const known = JSON.parse(text) as Known[]
  let projects: string[]

  beforeAll(async () => {
    projects = (await readFacts(ROOT)).vitest.map((project) => project.name)
  }, 60_000)

  it('is written as the tool writes it: sorted, one entry for each test', () => {
    expect(text).toBe(serialise(known))
    expect(sortKnown(known)).toEqual(known)
    const keys = known.map((entry) => `${entry.project} ${entry.file} ${entry.test}`)
    expect(new Set(keys).size).toBe(keys.length)
  })

  it('names test files that exist, verdicts, days and counts', () => {
    for (const entry of known) {
      expect(existsSync(join(ROOT, entry.file)), entry.file).toBe(true)
      expect(['load', 'real']).toContain(entry.verdict)
      expect(entry.lastSeen).toMatch(/^\d{4}-\d{2}-\d{2}$/)
      expect(entry.timesSeen).toBeGreaterThan(0)
      expect(projects, entry.project).toContain(entry.project)
    }
  })

  it('is read by no gate: only the finder, its tests and the docs name it', () => {
    const readers = execFileSync('git', ['grep', '-l', '--untracked', 'flaky/known.json'], {
      cwd: ROOT,
      encoding: 'utf8',
    })
      .split('\n')
      .filter(Boolean)
    expect(readers.filter((file) => !/^(scripts\/flaky(\.mjs|\/)|.*\.md$)/.test(file))).toEqual([])
  })
})
