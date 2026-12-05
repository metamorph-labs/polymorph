import type { CodeTokenKind } from '@polymorph/theme'

import {
  createPrism,
  type Grammar,
  type HookEnvironment,
  type Syntax,
  Token,
  type TokenStream,
} from './prism'
import type { CodeToken } from './types'

/**
 * The tokenizer behind `@polymorph/engine/syntax`, loaded only when a
 * language is first asked for, so a page that highlights nothing never fetches
 * it. It holds one Prism-compatible instance (`prism.ts`) that every loaded
 * grammar registers on, and turns Prism's tree of tokens into the flat list of
 * runs a member draws.
 */

const prism = createPrism()

/** Registers a grammar module and the grammars it extends. */
export function register(syntax: Syntax): void {
  prism.register(syntax)
}

/** Whether a grammar of this name is registered. */
export function registered(name: string): boolean {
  return Object.prototype.hasOwnProperty.call(prism.languages, name)
}

/**
 * The kind each of Prism's token types is drawn as. Prism's grammars share a
 * set of type names (prismjs.com/tokens.html); a grammar may also name its own
 * type and give a shared one as its alias, so a type missing here is looked up
 * by its aliases.
 */
const KINDS: Readonly<Record<string, CodeTokenKind>> = {
  comment: 'comment',
  prolog: 'comment',
  doctype: 'comment',
  cdata: 'comment',
  shebang: 'comment',

  keyword: 'keyword',
  atrule: 'keyword',
  rule: 'keyword',
  important: 'keyword',
  selector: 'keyword',
  tag: 'keyword',
  directive: 'keyword',
  // A diff's removed line takes the danger hue a keyword is drawn in, and an
  // added line the success hue a string is drawn in, as a diff is read anywhere.
  deleted: 'keyword',

  string: 'string',
  char: 'string',
  regex: 'string',
  url: 'string',
  'attr-value': 'string',
  inserted: 'string',

  number: 'number',
  boolean: 'number',
  constant: 'number',
  symbol: 'number',
  entity: 'number',
  null: 'number',
  nil: 'number',

  function: 'function',
  'function-name': 'function',
  'class-name': 'function',
  builtin: 'function',
  decorator: 'function',
  annotation: 'function',

  punctuation: 'punctuation',
  operator: 'punctuation',
}

/**
 * Types whose text is drawn as text of no kind, whatever their aliases say and
 * whatever holds them. An interpolation is code inside a string, so its names
 * are not string-coloured. A property, an attribute's name, a variable and a
 * key are names a reader reads as the code's own words, set apart by what is
 * around them.
 */
const NO_KIND: ReadonlySet<string> = new Set([
  'interpolation',
  'property',
  'attr-name',
  'variable',
  'parameter',
  'key',
])

/** A token's kind: its own, `null` for none, or `undefined` to take its holder's. */
function kindOf(token: Token): CodeTokenKind | null | undefined {
  const own = KINDS[token.type]
  if (own !== undefined) return own
  if (NO_KIND.has(token.type)) return null
  const aliases = token.alias === undefined ? [] : [token.alias].flat()
  for (const alias of aliases) {
    const kind = KINDS[alias]
    if (kind !== undefined) return kind
  }
  return undefined
}

function push(runs: CodeToken[], text: string, kind: CodeTokenKind | undefined): void {
  if (text === '') return
  const last = runs[runs.length - 1]
  // Adjacent runs of one kind are one run, so a member draws as few spans as it can.
  if (last !== undefined && last.kind === kind) {
    last.text += text
    return
  }
  runs.push(kind === undefined ? { text } : { text, kind })
}

function flatten(
  stream: TokenStream | Token | string,
  held: CodeTokenKind | undefined,
  runs: CodeToken[],
): void {
  if (typeof stream === 'string') {
    push(runs, stream, held)
    return
  }
  if (stream instanceof Token) {
    const kind = kindOf(stream)
    flatten(stream.content, kind === undefined ? held : (kind ?? undefined), runs)
    return
  }
  for (const item of stream) flatten(item, held, runs)
}

/**
 * The code as runs of one kind each, or `undefined` when no grammar of this
 * name is registered. Joined, the runs' text is the code.
 *
 * The `before-tokenize` and `after-tokenize` hooks run as Prism's `highlight`
 * runs them, because a grammar that embeds another (PHP in HTML) works through
 * them.
 */
export function tokenizeCode(code: string, language: string): CodeToken[] | undefined {
  if (!registered(language)) return undefined
  const env: HookEnvironment = {
    code,
    grammar: prism.languages[language] as Grammar,
    language,
  }
  prism.hooks.run('before-tokenize', env)
  env.tokens = prism.tokenize(env.code, env.grammar)
  prism.hooks.run('after-tokenize', env)
  const runs: CodeToken[] = []
  flatten(env.tokens, undefined, runs)
  return runs
}
