import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { type Evaluation, ONE_EVAL_MS, projectScratch, ROOT, SETTINGS } from './project-fixture'

/**
 * The project lane through a stand-in for the owner's Claude Code: one eval, apart from the four
 * runs of `project.test.ts` so that it runs beside them.
 */

const { standInDir: STAND_IN, evaluate, standIn, cleanup } = projectScratch()
afterAll(cleanup)

const runs: Record<string, Evaluation> = {}

describe('the project lane, through a stand-in for the owner’s Claude Code', () => {
  // A harness that is still connecting when its time runs out.
  beforeAll(async () => {
    runs.timed = await evaluate(
      'timed',
      [
        ...['--runner', 'cli', '--claude', standIn({ project: true, turns: [{ delay: 60_000 }] })],
        ...['--mode', 'project', '--no-install', '--max-minutes', '0.02', ...SETTINGS],
        ...['--model', 'local-model', '--effort', 'high'],
      ],
      // A sign-in from the environment, so Claude Code gets a configuration directory of the run's own.
      { ANTHROPIC_API_KEY: '', CLAUDE_CODE_OAUTH_TOKEN: 'local-token' },
    )
  }, ONE_EVAL_MS)

  it('stops a harness at its time budget, and judges what it left', () => {
    const { results, code } = runs.timed as Evaluation
    expect(code).toBe(0)
    expect(results.records[0]).toMatchObject({ ended: 'time', lawful: true, written: [] })
    expect(results.settings).toMatchObject({ maxMinutes: 0.02, effort: 'high' })
    expect(results.project.installed).toBe(false)
  })

  it('gives Claude Code the brief as its request, and nothing of the eval’s', () => {
    const args = readFileSync(resolve(STAND_IN, 'args'), 'utf8').split('\0')
    const after = (flag: string) => args[args.indexOf(flag) + 1]
    expect(after('--model')).toBe('local-model')
    expect(after('--effort')).toBe('high')
    expect(after('--setting-sources')).toBe('project')
    expect(after('--permission-mode')).toBe('acceptEdits')
    expect(after('--permission-prompts')).toBe('none')
    // No `Bash` permission: the sandbox lets its commands run, and nothing outside it.
    expect(after('--allowedTools')).toBe('Skill,mcp__polymorph')
    expect(after('--mcp-config')).toMatch(/\/app\/\.mcp\.json$/)
    const settings = JSON.parse(after('--settings') ?? '') as {
      sandbox: {
        enabled: boolean
        failIfUnavailable: boolean
        allowUnsandboxedCommands: boolean
        filesystem: { allowWrite: string[]; denyWrite: string[] }
        network: { allowedDomains: string[] }
      }
      permissions: { blockWritesOutsideWorkingDirectories: boolean }
    }
    expect(settings.sandbox).toMatchObject({
      enabled: true,
      failIfUnavailable: true,
      allowUnsandboxedCommands: false,
      network: {
        allowedDomains: [
          'registry.npmjs.org',
          'npm.pkg.github.com',
          'pkg-npm.githubusercontent.com',
        ],
      },
    })
    // The eval's npm cache and pnpm store may be written, and the template every run copies may not.
    expect(settings.sandbox.filesystem.allowWrite.map((path) => path.split('/').at(-1))).toEqual([
      'npm-cache',
      'pnpm-store',
      'pnpm-cache',
      'pnpm-state',
    ])
    // Its state goes to a directory of the run's own, not the owner's `~/.claude.json` and `~/.claude/`.
    expect(readFileSync(resolve(STAND_IN, 'config'), 'utf8').trim()).toMatch(
      /polymorph-eval-project-[^/]+\/settings-workspace-1\/claude-home$/,
    )
    expect((runs.timed as Evaluation).results.project.harnessHome).toBe('scratch')
    expect(settings.sandbox.filesystem.denyWrite).toEqual([
      expect.stringMatching(/polymorph-eval-project-[^/]+\/template$/),
    ])
    expect(settings.permissions.blockWritesOutsideWorkingDirectories).toBe(true)
    for (const flag of ['--system-prompt', '--tools', '--disable-slash-commands']) {
      expect(args).not.toContain(flag)
    }
    const request = readFileSync(resolve(STAND_IN, 'stdin'), 'utf8')
    expect(request).toBe(
      `${readFileSync(resolve(ROOT, 'eval/briefs/settings-workspace.md'), 'utf8').trim()}\n\n` +
        'Build the screen the brief describes, in this app.',
    )
  })
})
