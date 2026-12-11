import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { resolve } from 'node:path'

import { buildRegistry, type Registry } from '@polymorph/registry'
import { afterAll, describe, expect, it } from 'vitest'

import { main, READ_FLAGS } from './cli'
import { FlagError, nearestFlag, readFlags, unknownFlag, verbIn } from './flags'
import { VERBS, type Verb } from './verbs'

/**
 * Every verb reads its flags from its entry in `VERBS`, the list its help
 * prints, so a flag is accepted, refused and suggested by that list alone.
 * The table below is built from the same list: a flag added to a verb is
 * covered here without an edit, and one `cli.ts` does not read fails it.
 */

const ROOT = resolve(import.meta.dirname, '../../..')
const registry: Registry = buildRegistry(ROOT)

const scratch = mkdtempSync(resolve(tmpdir(), 'polymorph-flags-'))
afterAll(() => rmSync(scratch, { recursive: true, force: true }))

/** The verb's own words, as a command line starts. */
const words = (verb: Verb): string[] => verb.name.split(' ')

/** The flag mistyped by one letter: its last letter written twice. */
const mistyped = (name: string): string => `--${name}${name.slice(-1)}`

describe('every verb’s flags, from the list the parser reads', () => {
  for (const verb of VERBS) {
    describe(`polymorph ${verb.name}`, () => {
      for (const flag of verb.flags) {
        it(`reads --${flag.name}${flag.value === undefined ? '' : ' and --' + flag.name + '='}`, () => {
          if (flag.value === undefined) {
            const read = readFlags(verb, [...words(verb), `--${flag.name}`])
            expect(read.switches.has(flag.name)).toBe(true)
            expect(read.positionals).toEqual(words(verb))
            expect(() => readFlags(verb, [...words(verb), `--${flag.name}=yes`])).toThrow(
              `\`--${flag.name}\` takes no value`,
            )
          } else {
            const spaced = readFlags(verb, [...words(verb), `--${flag.name}`, 'x', 'after'])
            const joined = readFlags(verb, [...words(verb), `--${flag.name}=x`, 'after'])
            expect(spaced.values.get(flag.name)).toBe('x')
            expect(joined).toEqual(spaced)
            expect(joined.positionals).toEqual([...words(verb), 'after'])
            expect(() => readFlags(verb, [...words(verb), `--${flag.name}`])).toThrow(
              `\`--${flag.name}\` needs a value`,
            )
          }
        })

        it(`refuses --${flag.name} mistyped, and names it`, () => {
          const written = mistyped(flag.name)
          expect(() => readFlags(verb, [...words(verb), written])).toThrow(FlagError)
          expect(unknownFlag(verb, written)).toBe(
            `it takes no flag "${written}" — did you mean \`--${flag.name}\`?`,
          )
        })
      }

      // The verbs that ask the MCP tools read their flags in `tool-verbs.ts`; the others in
      // `cli.ts`, which must read every flag the list gives them.
      if (verb.needs === null) {
        it('is answered by `cli.ts`, which reads every flag it declares', () => {
          for (const flag of verb.flags) expect(READ_FLAGS, flag.name).toContain(flag.name)
        })
      }
    })
  }
})

describe('reading a command line', () => {
  const init = VERBS.find((verb) => verb.name === 'init') as Verb
  const diff = VERBS.find((verb) => verb.name === 'diff') as Verb
  const add = VERBS.find((verb) => verb.name === 'add') as Verb
  const check = VERBS.find((verb) => verb.name === 'check') as Verb

  it('takes `-` as an argument, and every word after `--` as one', () => {
    const read = readFlags(check, ['check', '-', '--', '--json', '-x'])
    expect(read.positionals).toEqual(['check', '-', '--json', '-x'])
    expect(read.switches.size).toBe(0)
  })

  it('does not take the next flag for a value', () => {
    expect(() => readFlags(init, ['init', 'app', '--framework', '--dry-run'])).toThrow(
      '`--framework` needs a value',
    )
  })

  it('suggests a flag the written one begins, and one a swap of two letters away', () => {
    expect(nearestFlag(init, '--frame')?.name).toBe('framework')
    expect(nearestFlag(init, '--frameowrk')?.name).toBe('framework')
    expect(nearestFlag(init, '--Framework')?.name).toBe('framework')
    expect(nearestFlag(add, '--dryrun')?.name).toBe('dry-run')
  })

  it('names no flag when none is near, and lists the verb’s instead', () => {
    expect(nearestFlag(add, '--colour')).toBeNull()
    expect(unknownFlag(add, '--colour')).toBe(
      'it takes no flag "--colour" — its flags are `--dir`, `--framework`, `--force`, `--dry-run`',
    )
    expect(unknownFlag(diff, '--json')).toBe('it takes no flag "--json", and no flag at all')
  })

  it('refuses a single-dash word that is not `-`', () => {
    expect(() => readFlags(add, ['add', 'button', '-f'])).toThrow('it takes no flag "-f"')
  })

  it('finds the verb behind a flag written before it, and past that flag’s value', () => {
    expect(verbIn(['--json', 'card'])?.name).toBe('card')
    expect(verbIn(['--framework', 'vue', 'theme', 'emit', 'a.json'])?.name).toBe('theme emit')
    expect(verbIn(['--framework=vue', 'add', 'button'])?.name).toBe('add')
    expect(verbIn(['--json'])).toBeUndefined()
  })
})

describe('the command line, end to end', () => {
  const programs = {
    mcp: { command: 'node', args: [resolve(ROOT, 'packages/mcp/bin/polymorph-mcp.js')] },
    emit: { command: process.execPath, args: [resolve(ROOT, 'packages/spec/bin/emit.js')] },
    polymorph: { command: 'node', args: [resolve(ROOT, 'packages/cli/bin/polymorph.js')] },
  }
  const polymorph = async (argv: string[]) => {
    const lines: string[] = []
    const outcome = await main(
      { root: scratch, source: ROOT, registry, out: (line) => lines.push(line), programs },
      argv,
    )
    return { code: outcome.code, output: lines.join('\n') }
  }

  it('reads `--framework=vue` as `--framework vue`', async () => {
    const joined = await polymorph(['init', 'x-app', '--framework=vue', '--dry-run'])
    const spaced = await polymorph(['init', 'x-app', '--framework', 'vue', '--dry-run'])
    expect(joined.code, joined.output).toBe(0)
    expect(joined.output).toBe(spaced.output)
    expect(joined.output).toContain('src/App.vue')
  })

  it('refuses a mistyped flag by name, with the one it meant and the usage, and writes nothing', async () => {
    const outcome = await polymorph(['init', 'x-app', '--frameowrk', 'vue'])
    expect(outcome.code).toBe(2)
    expect(outcome.output).toContain(
      'polymorph init: it takes no flag "--frameowrk" — did you mean `--framework`?',
    )
    expect(outcome.output).toContain(`usage: ${VERBS.find((verb) => verb.name === 'init')?.usage}`)
    expect(outcome.output).not.toContain('name one directory')
  })

  it('refuses a flag of another verb in `check`, `theme` and `agents` alike', async () => {
    for (const [argv, refusal] of [
      [['check', 'src', '--force'], 'polymorph check: it takes no flag "--force"'],
      [['theme', 'hue', '#336699', '--out', 'x'], 'polymorph theme hue: it takes no flag "--out"'],
      [['agents', '--harnes', 'claude'], 'did you mean `--harness`?'],
    ] as const) {
      const outcome = await polymorph([...argv])
      expect(outcome.code, argv.join(' ')).toBe(2)
      expect(outcome.output, argv.join(' ')).toContain(refusal)
    }
  })

  it('refuses a mistyped flag of a verb that asks the tools the same way', async () => {
    const outcome = await polymorph(['card', '--frameowrk', 'vue'])
    expect(outcome.code).toBe(2)
    expect(outcome.output).toContain('did you mean `--framework`?')
  })
})
