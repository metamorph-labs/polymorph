import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { type Evaluation, LANE, ONE_EVAL_MS, projectScratch } from './project-fixture'

/**
 * The project lane with tools that have the `agents` verb: one eval, apart from the four runs
 * of `project.test.ts` so that it runs beside them.
 */

const { evaluate, toolsWithAgents, cleanup } = projectScratch()
afterAll(cleanup)

const runs: Record<string, Evaluation> = {}

describe('the project lane, with tools that have the `agents` verb', () => {
  beforeAll(async () => {
    runs.codexTools = await evaluate('codex-tools', [
      ...LANE,
      ...['--runner', 'codex', '--tools', toolsWithAgents()],
    ])
  }, ONE_EVAL_MS)

  it('runs the verb, and the harness finds the MCP server and the skill it wrote', () => {
    const { results } = runs.codexTools as Evaluation
    expect(results.project).toMatchObject({
      tools: { from: 'directory', version: '0.0.0-test' },
      agents: { ran: true, said: 'wrote the skill and the MCP entry for codex' },
      mcpServers: ['polymorph'],
    })
    expect(results.project.tools.path).toMatch(/tools-with-agents\/polymorph\.js$/)
    // Codex now has the project's server, so the screen is emitted, and it loads the skill.
    expect(results.records[0]).toMatchObject({
      lawful: true,
      meetsBrief: true,
      skills: ['polymorph'],
      mcpCalls: { emit_screen: 1, get_system_card: 1 },
      written: ['src/screens/WorkspaceSettings.tsx', 'src/screens/settings-workspace.json'],
    })
  })
})
