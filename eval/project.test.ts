import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'

import { validate } from '@polymorph/registry/shape'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import {
  CHECKOUT_BIN,
  type Evaluation,
  LANE,
  projectScratch,
  record,
  ROOT,
} from './project-fixture'
import { readResults, renderReport } from './report.mjs'
import { RESULTS_SHAPE } from './results-shape'

/**
 * The agent eval's project lane (`eval/project.mjs`, `docs/verification.md`,
 * "The project lane"), tested with the scripted harnesses: `eval/fake/cli.mjs`
 * for Claude Code and `eval/fake/codex.mjs` for Codex.
 *
 * Every eval here sets its app up with `polymorph init` for real and judges
 * each project with `polymorph check` and the brief's requirements for real.
 * None installs the app's packages: a scripted harness sets its app up
 * uninstalled, and the stand-in eval passes `--no-install`, so no run here
 * typechecks or builds, and the test needs no network. The judge's typecheck
 * and build are tested apart, on a fixture project whose `typecheck` and
 * `build` scripts are stubs (`project-parts.test.ts`).
 *
 * Four runs of one brief play the four ways a harness can leave a project: a
 * lawful screen that meets its brief, an unlawful module, nothing at all, and
 * a run past the turn budget (`eval/fake/settings-workspace.project*.json`).
 *
 * The lane's other laws are in the files `project-fixture.ts` names, so that
 * they run beside these.
 */

const { scratch: SCRATCH, evaluate, cleanup } = projectScratch()
afterAll(cleanup)

const runs: Record<string, Evaluation> = {}

// The four runs through each stand-in. The evals of the later sections have setups of their own.
// Each run starts a harness and then the judge's processes, so the eight take over a minute on a
// machine that runs nothing else, and several times that beside the rest of the suite.
beforeAll(async () => {
  const [cli, codex] = await Promise.all([
    // Signed in as `/login` signs in, with nothing in the environment, whatever the machine has.
    evaluate('cli', [...LANE, '--runner', 'cli', '--runs', '4', '--max-turns', '8'], {
      CLAUDE_CODE_OAUTH_TOKEN: '',
      ANTHROPIC_API_KEY: '',
      ANTHROPIC_AUTH_TOKEN: '',
      CLAUDE_CODE_USE_BEDROCK: '',
      CLAUDE_CODE_USE_VERTEX: '',
      CLAUDE_CODE_USE_FOUNDRY: '',
    }),
    evaluate('codex', [...LANE, '--runner', 'codex', '--runs', '4', '--max-turns', '8']),
  ])
  Object.assign(runs, { cli, codex })
}, 420_000)

const SETTINGS_REQUIREMENTS = [
  'four-sections',
  'settings-described',
  'name-field',
  'two-switches',
  'two-choices',
  'delete-asks-first',
  'confirmation-names-the-workspace',
]

/* -------------------------------------------------------------------------- */
/* The four runs                                                              */
/* -------------------------------------------------------------------------- */

describe('the project lane, with the scripted harnesses', () => {
  for (const harness of ['cli', 'codex'] as const) {
    describe(`through the ${harness} runner`, () => {
      const evaluation = () => runs[harness] as Evaluation

      it('judges a lawful screen that meets its brief, and what the harness called', () => {
        const lawful = record(evaluation(), 1)
        expect(lawful).toMatchObject({
          lawful: true,
          violations: [],
          builds: null,
          meetsBrief: true,
          failedRequirements: [],
          screen: { kind: 'spec', files: ['src/screens/settings-workspace.json'] },
          ended: 'answered',
          harnessFault: null,
          // Through either harness: the script's usage, cached and uncached together.
          inputTokens: 65_700,
          cacheReadTokens: 50_200,
          cacheWriteTokens: 11_300,
          outputTokens: 2_760,
          mcpCalls: { emit_screen: 1, get_system_card: 1 },
          verbs: { check: 1 },
          denied: 0,
        })
        // Codex looks for a skill by reading its file in the shell; Claude Code calls `Skill`.
        expect(lawful.shellCommands).toBe(harness === 'cli' ? 2 : 3)
        // The scripted harness loads no skill, though `agents` wrote them.
        expect(lawful.skills).toEqual([])
        expect(lawful.turns).toBe(harness === 'cli' ? 6 : null)
        // Claude Code reports its retries; Codex reports none.
        expect(lawful.retries).toBe(harness === 'cli' ? 0 : null)
        // Each harness has the project's MCP server, which `agents` configured, and emits the screen.
        expect(lawful.written).toEqual([
          'src/screens/WorkspaceSettings.tsx',
          'src/screens/settings-workspace.json',
        ])
      })

      it('judges an unlawful module, in the words of the check', () => {
        const unlawful = record(evaluation(), 2)
        expect(unlawful).toMatchObject({
          lawful: false,
          meetsBrief: false,
          screen: { kind: 'tsx', files: ['src/screens/Settings.tsx'] },
          ended: 'answered',
        })
        expect(unlawful.violations).toEqual(
          expect.arrayContaining([
            expect.stringContaining('src/screens/Settings.tsx: polymorph/no-raw-interactive'),
            expect.stringContaining('src/screens/Settings.tsx: polymorph/no-raw-styles'),
          ]),
        )
      })

      it('judges a project the harness left as it was: lawful, with no screen', () => {
        expect(record(evaluation(), 3)).toMatchObject({
          lawful: true,
          meetsBrief: false,
          failedRequirements: SETTINGS_REQUIREMENTS,
          screen: null,
          written: [],
          ended: 'answered',
        })
      })

      it('stops a harness at its turn budget, and judges what it left', () => {
        const stopped = record(evaluation(), 4)
        expect(stopped).toMatchObject({ ended: 'turns', lawful: true, written: [] })
        if (harness === 'cli') {
          // Claude Code reports what it refused in its result, which a stopped run never reaches.
          expect(stopped).toMatchObject({
            turns: 8,
            inputTokens: 8_000,
            shellCommands: 8,
            denied: null,
          })
        } else {
          // Codex reports its tokens when its turn ends, and the budget stopped it first.
          expect(stopped).toMatchObject({ turns: null, inputTokens: null, outputTokens: null })
          expect(stopped.shellCommands).toBe(8)
        }
      })

      it('summarises each rate over the runs judged for it', () => {
        const { overall } = evaluation().results.summary
        expect(overall).toMatchObject({
          runs: 4,
          measured: 4,
          endings: { answered: 3, turns: 1, time: 0, harness: 0 },
          lawfulRate: 0.75,
          lawfulMeasured: 4,
          // Not installed, so no run was built.
          buildsRate: null,
          buildsMeasured: 0,
          meetsBriefRate: 0.25,
          meetsBriefMeasured: 4,
          allThreeRate: null,
          allThreeMeasured: 0,
          mcpCalls: { emit_screen: 1, get_system_card: 1 },
          verbs: { check: 1 },
        })
      })

      it('records the harness, the tools and how the app was set up', () => {
        const { results, file } = evaluation()
        expect(file).toBe(`${results.at.slice(0, 10)}-fake-project-${harness}.json`)
        expect(results).toMatchObject({
          mode: 'project',
          runner: harness,
          cliVersion: 'scripted',
          settings: { framework: 'react', maxTurns: 8, maxMinutes: 20 },
          project: {
            tools: {
              from: 'checkout',
              path: CHECKOUT_BIN,
              version: JSON.parse(readFileSync(resolve(ROOT, 'packages/cli/package.json'), 'utf8'))
                .version,
            },
            installed: false,
            // The checkout's tools have the verb, so `agents --harness <name>` ran.
            agents: { ran: true },
            // `.mcp.json` for Claude Code, and `.codex/config.toml` for Codex, which runs trusted.
            mcpServers: ['polymorph'],
            // Codex always has a home of its own; Claude Code signed in with `/login` keeps the owner's.
            harnessHome: harness === 'cli' ? 'owner' : 'scratch',
          },
        })
        expect(validate(RESULTS_SHAPE, results)).toEqual([])
      })

      it('keeps the files the harness wrote, and its last message, beside the results', () => {
        const [first] = evaluation().outputs.outputs
        expect(first?.document.answer).toContain('src/screens/settings-workspace.json')
        expect(
          JSON.parse(first?.document.files['src/screens/settings-workspace.json'] ?? ''),
        ).toEqual(
          JSON.parse(
            readFileSync(resolve(ROOT, 'eval/fake/settings-workspace/answer.json'), 'utf8'),
          ),
        )
      })
    })
  }
})

/* -------------------------------------------------------------------------- */
/* The report                                                                 */
/* -------------------------------------------------------------------------- */

describe('the report', () => {
  it('gives the project lane a section of its own, and names no number from a scripted run', () => {
    const { readme } = runs.cli as Evaluation
    expect(readme).toContain('## The project lane')
    expect(readme).toContain('No project number is recorded')
    expect(readme).toContain('### fake (scripted model')
    expect(readme).toMatch(
      /\| CLI scripted \| default \| react, not installed \| .* \| ran \| 1 of 10 × 4 \| 75% /,
    )
    expect(readme).toContain(
      'MCP tools emit_screen 1, get_system_card 1; `polymorph` verbs check 1',
    )
    expect(readme).toContain('Projects that did not end lawful, in the words of the check:')
  })

  it('names the latest full real run as the project number, with each rate’s runs', () => {
    const directory = resolve(SCRATCH, 'real')
    mkdirSync(directory)
    const { results } = runs.codex as Evaluation
    writeFileSync(
      resolve(directory, '2026-01-01-gpt-codex-project-codex.json'),
      JSON.stringify({
        ...results,
        fake: false,
        model: 'gpt-codex',
        cliVersion: '0.98.0',
        briefs: ['settings-workspace'],
      }),
    )
    const page = renderReport(readResults(directory), resolve(directory, 'README.md'))
    expect(page).toContain(
      '**The project number:** `gpt-codex`, Codex’s default effort, through Codex 0.98.0, a react ' +
        'app set up by the tools',
    )
    expect(page).toContain(
      '75% end lawful (30% to 95%, 4 runs), 25% meet their brief (5% to 70%, 4 runs)',
    )
    expect(page).toContain('1 stopped at the turn budget, 4 were not built')
    expect(existsSync(resolve(directory, 'README.md'))).toBe(false)
  })
})
