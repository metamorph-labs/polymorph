import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { resolve } from 'node:path'

import { evalRunner } from './running'

/**
 * What the project lane's test files share: the shape of what an eval writes, the arguments
 * every eval of the lane starts with, and a scratch directory with an eval runner of each file's
 * own (`projectScratch`).
 *
 * The lane's laws are four files, so that the evals each one needs run beside each other rather
 * than one after another, and the laws that need no eval wait for none:
 *
 * - `project.test.ts`: the four runs through each scripted harness, and the report of them;
 * - `project-agents.test.ts`: tools that have the `agents` verb;
 * - `project-stand-in.test.ts`: a stand-in for the owner's Claude Code;
 * - `project-parts.test.ts`: the refusals, the pieces of the lane, the judge and a signal.
 */

export const ROOT = resolve(import.meta.dirname, '..')
export const FAKE_CLI = resolve(ROOT, 'eval/fake/cli.mjs')
export const SETTINGS = ['--briefs', 'eval/briefs/settings-workspace.md']
export const CHECKOUT_BIN = resolve(ROOT, 'packages/cli/bin/polymorph.js')
export const SERVER_BIN = resolve(ROOT, 'packages/mcp/bin/polymorph-mcp.js')
export const LANE = ['--fake', '--mode', 'project', ...SETTINGS]

/**
 * The limit of a setup that is one eval: `polymorph init` and `polymorph agents` set its app up,
 * one harness runs, and the judge's processes read what it left. That takes about 25 s on a
 * machine that runs nothing else, and ran past 90 s beside the rest of the suite, as the eight runs
 * of `project.test.ts` take several times their own minute there.
 */
export const ONE_EVAL_MS = 300_000

export interface ProjectRecord {
  brief: string
  run: number
  lawful: boolean
  violations: string[]
  builds: boolean | null
  buildFault: string | null
  meetsBrief: boolean | null
  failedRequirements: string[]
  screen: { kind: string; files: string[] } | null
  written: string[]
  ended: string
  harnessFault: string | null
  inputTokens: number | null
  cacheReadTokens: number | null
  cacheWriteTokens: number | null
  outputTokens: number | null
  wallMs: number
  turns: number | null
  mcpCalls: Record<string, number>
  verbs: Record<string, number>
  shellCommands: number
  skills: string[]
  denied: number | null
  retries: number | null
}

export interface ProjectResults {
  at: string
  model: string
  mode: string
  runner: string
  cliVersion: string
  fake: boolean
  partial: boolean
  stopped: unknown
  briefs: string[]
  settings: Record<string, unknown>
  project: {
    tools: { from: string; path: string; version: string | null }
    installed: boolean
    agents: { ran: boolean; said: string }
    mcpServers: string[]
    harnessHome: string
  }
  outputs: string
  summary: { overall: Record<string, unknown>; briefs: Record<string, unknown>[] }
  records: ProjectRecord[]
}

export interface Evaluation {
  directory: string
  file: string
  code: number
  stderr: string
  results: ProjectResults
  outputs: {
    outputs: {
      brief: string
      run: number
      document: { answer: string | null; files: Record<string, string> }
    }[]
  }
  readme: string
}

export const record = (evaluation: Evaluation, run: number) =>
  evaluation.results.records.find((entry) => entry.run === run) as ProjectRecord

/**
 * A scratch directory of the test file's own, and the evals it starts. Every eval runs through
 * `runner`, a few at a time. `cleanup` stops any eval still running and removes the directory;
 * each file calls it after its last test.
 */
export function projectScratch() {
  const scratch = mkdtempSync(resolve(tmpdir(), 'polymorph-eval-project-test-'))
  const runner = evalRunner(ROOT)
  const standInDir = resolve(scratch, 'claude')

  /** One `eval/run.mjs` run into its own scratch directory, and what it wrote. */
  async function evaluate(name: string, args: string[], env: NodeJS.ProcessEnv = {}) {
    const directory = resolve(scratch, name)
    const { code, stderr } = await runner.run([...args, '--out', directory], env)
    const file = readdirSync(directory).find(
      (entry) => entry.endsWith('.json') && !entry.endsWith('.outputs.json'),
    )
    if (file === undefined) throw new Error(`${name} wrote no results:\n${stderr}`)
    const results = JSON.parse(readFileSync(resolve(directory, file), 'utf8')) as ProjectResults
    return {
      directory,
      file,
      code,
      stderr,
      results,
      outputs: JSON.parse(readFileSync(resolve(directory, results.outputs), 'utf8')),
      readme: readFileSync(resolve(directory, 'README.md'), 'utf8'),
    } as Evaluation
  }

  /**
   * A tools directory whose `polymorph` has the `agents` verb: it writes each
   * harness's MCP entry and a skill, and hands every other verb to this
   * checkout's bin. The lane runs the verb when the tools have it and goes on
   * without it when they do not; this fixture is the first case.
   */
  function toolsWithAgents() {
    const directory = resolve(scratch, 'tools-with-agents')
    mkdirSync(directory, { recursive: true })
    writeFileSync(
      resolve(directory, 'package.json'),
      JSON.stringify({
        name: 'tools-with-agents',
        version: '0.0.0-test',
        type: 'module',
        bin: { polymorph: './polymorph.js' },
      }),
    )
    const skill =
      '---\nname: polymorph\ndescription: Build screens with polymorph.\n---\n\nWrite specs.\n'
    const lines = [
      "import { spawnSync } from 'node:child_process'",
      "import { mkdirSync, writeFileSync } from 'node:fs'",
      'const [verb, ...rest] = process.argv.slice(2)',
      "if (verb === 'agents') {",
      "  const harness = rest[rest.indexOf('--harness') + 1]",
      "  const skills = harness === 'codex' ? '.agents/skills/polymorph' : '.claude/skills/polymorph'",
      '  mkdirSync(skills, { recursive: true })',
      `  writeFileSync(skills + '/SKILL.md', ${JSON.stringify(skill)})`,
      "  if (harness === 'codex') {",
      "    mkdirSync('.codex', { recursive: true })",
      "    writeFileSync('.codex/config.toml', " +
        JSON.stringify(
          `[mcp_servers.polymorph]\ncommand = "node"\nargs = [${JSON.stringify(SERVER_BIN)}, "--project", "."]\n`,
        ) +
        ')',
      '  }',
      "  console.log('wrote the skill and the MCP entry for ' + harness)",
      '  process.exit(0)',
      '}',
      `const ran = spawnSync(process.execPath, [${JSON.stringify(CHECKOUT_BIN)}, ...process.argv.slice(2)], { stdio: 'inherit' })`,
      'process.exit(ran.status ?? 1)',
    ]
    writeFileSync(resolve(directory, 'polymorph.js'), `${lines.join('\n')}\n`)
    return directory
  }

  /**
   * What `--claude` starts in place of the owner's Claude Code: a shell script
   * that keeps its arguments and the request on its stdin, then hands over to
   * `eval/fake/cli.mjs` with `script`.
   */
  function standIn(script: object) {
    mkdirSync(standInDir, { recursive: true })
    writeFileSync(resolve(standInDir, 'run.json'), JSON.stringify(script))
    const node = process.execPath
    const file = resolve(standInDir, 'claude')
    const lines = [
      '#!/bin/sh',
      `if [ "$1" = "--version" ]; then exec '${node}' '${FAKE_CLI}' --version; fi`,
      `printf '%s\\0' "$@" > '${standInDir}/args'`,
      `printenv CLAUDE_CONFIG_DIR > '${standInDir}/config' || true`,
      `cat > '${standInDir}/stdin'`,
      `exec '${node}' '${FAKE_CLI}' --script '${standInDir}/run.json' "$@" < '${standInDir}/stdin'`,
    ]
    writeFileSync(file, `${lines.join('\n')}\n`, { mode: 0o755 })
    return file
  }

  const cleanup = () => {
    runner.stopAll()
    rmSync(scratch, { recursive: true, force: true })
  }

  return { scratch, runner, standInDir, evaluate, toolsWithAgents, standIn, cleanup }
}
