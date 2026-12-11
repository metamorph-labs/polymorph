import { verbNamed, VERBS, type Verb, type VerbFlag } from './verbs'

/**
 * A verb's command line, read against the flags the verb declares in `VERBS`.
 *
 * The verbs the CLI answers itself (`init`, `add`, `agents` and the rest) read
 * their flags here, and the verbs that ask the MCP tools read theirs the same
 * way in `tool-verbs.ts`. Both refuse a flag the verb does not declare, by
 * name and with the nearest one it does, so a mistyped flag can neither change
 * an answer unseen nor be taken for an argument. `--name value` and
 * `--name=value` are one flag, `--` ends the flags, and `-` is an argument
 * (standard input).
 */

/** Every flag some verb gives a value, so a flag before the verb can be read past. */
const TAKES_VALUE = new Set(
  VERBS.flatMap((verb) =>
    verb.flags.filter((flag) => flag.value !== undefined).map((flag) => flag.name),
  ),
)

/**
 * The verb a command line names, by its first two words that are not flags or
 * their values, so a flag may come before the verb (`--json card`).
 */
export function verbIn(argv: readonly string[]): Verb | undefined {
  const words: string[] = []
  for (let index = 0; index < argv.length && words.length < 2; index += 1) {
    const argument = argv[index] as string
    if (argument === '--') {
      words.push(...argv.slice(index + 1, index + 3))
      break
    }
    if (argument === '-' || !argument.startsWith('-')) words.push(argument)
    else if (!argument.includes('=') && TAKES_VALUE.has(argument.replace(/^-+/, ''))) index += 1
  }
  return verbNamed(words[0], words[1])
}

/** A command line a verb cannot read. Its message follows `polymorph <verb>: `. */
export class FlagError extends Error {
  constructor(
    readonly verb: Verb,
    message: string,
  ) {
    super(message)
    this.name = 'FlagError'
  }
}

export interface ReadFlags {
  /** Every argument that is not a flag or a flag's value, the verb's own words first. */
  positionals: string[]
  /** Each flag given a value, by its name without dashes. */
  values: Map<string, string>
  /** Each flag that takes no value and was given, by its name without dashes. */
  switches: Set<string>
}

/**
 * The flags in `argv`, which is the whole command line, the verb's words
 * included. A flag the verb does not declare, a value given to a switch and a
 * flag with no value are refused with a `FlagError`.
 */
export function readFlags(verb: Verb, argv: readonly string[]): ReadFlags {
  const declared = new Map(verb.flags.map((flag) => [flag.name, flag]))
  const positionals: string[] = []
  const values = new Map<string, string>()
  const switches = new Set<string>()
  let ended = false

  for (let index = 0; index < argv.length; index += 1) {
    const argument = argv[index] as string
    if (ended || argument === '-' || !argument.startsWith('-')) {
      positionals.push(argument)
      continue
    }
    if (argument === '--') {
      ended = true
      continue
    }
    const equals = argument.indexOf('=')
    const written = equals < 0 ? argument : argument.slice(0, equals)
    const inline = equals < 0 ? undefined : argument.slice(equals + 1)
    const flag = written.startsWith('--') ? declared.get(written.slice(2)) : undefined
    if (flag === undefined) throw new FlagError(verb, unknownFlag(verb, written))
    if (flag.value === undefined) {
      if (inline !== undefined) throw new FlagError(verb, `\`${written}\` takes no value`)
      switches.add(flag.name)
      continue
    }
    const value = inline ?? argv[index + 1]
    if (inline === undefined) index += 1
    if (value === undefined || value === '' || (inline === undefined && value.startsWith('--'))) {
      throw new FlagError(verb, `\`${written}\` needs a value: \`${written} <${flag.value}>\``)
    }
    values.set(flag.name, value)
  }
  return { positionals, values, switches }
}

/**
 * The refusal of a flag `verb` does not take: the flag as written, and the
 * nearest one the verb does take, or its flags when none is near.
 */
export function unknownFlag(verb: Verb, written: string): string {
  const refusal = `it takes no flag "${written}"`
  if (verb.flags.length === 0) return `${refusal}, and no flag at all`
  const nearest = nearestFlag(verb, written)
  if (nearest !== null) return `${refusal} — did you mean \`--${nearest.name}\`?`
  return `${refusal} — its flags are ${verb.flags.map((flag) => `\`--${flag.name}\``).join(', ')}`
}

/**
 * The flag of `verb` a mistyped one most likely meant, or `null`. A flag the
 * written one begins, when only one does, is the answer (`--frame`). Otherwise
 * it is the flag fewest edits away, a swap of two neighbouring letters counting
 * as one edit (`--frameowrk`), when no other flag is as near and the edits are
 * at most two, or a third of the flag's length where that is more. A guess
 * further off names a flag the person did not mean, so the refusal lists the
 * verb's flags instead.
 */
export function nearestFlag(verb: Verb, written: string): VerbFlag | null {
  const name = written.replace(/^-+/, '').toLowerCase()
  if (name === '') return null
  const begun = verb.flags.filter((flag) => flag.name.startsWith(name))
  if (begun.length === 1) return begun[0] as VerbFlag
  let best: VerbFlag | null = null
  let bestDistance = Number.POSITIVE_INFINITY
  let tied = false
  for (const flag of verb.flags) {
    const distance = edits(name, flag.name)
    if (distance < bestDistance) {
      best = flag
      bestDistance = distance
      tied = false
    } else if (distance === bestDistance) tied = true
  }
  if (best === null || tied) return null
  return bestDistance <= Math.max(2, Math.floor(best.name.length / 3)) ? best : null
}

/**
 * The edits that turn `a` into `b`: insertions, deletions, substitutions, and
 * a swap of two neighbouring letters, each counting one.
 */
function edits(a: string, b: string): number {
  const rows: number[][] = Array.from({ length: a.length + 1 }, (_, i) =>
    Array.from({ length: b.length + 1 }, (_, j) => (i === 0 ? j : j === 0 ? i : 0)),
  )
  const at = (i: number, j: number): number => (rows[i] as number[])[j] as number
  for (let i = 1; i <= a.length; i += 1) {
    const row = rows[i] as number[]
    for (let j = 1; j <= b.length; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1
      let value = Math.min(at(i - 1, j) + 1, at(i, j - 1) + 1, at(i - 1, j - 1) + cost)
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        value = Math.min(value, at(i - 2, j - 2) + 1)
      }
      row[j] = value
    }
  }
  return at(a.length, b.length)
}
