/**
 * `@polymorph/engine/syntax`: syntax highlighting for the members that draw
 * code (`design/components/code-block.md`), the same in every web framework.
 *
 * A member asks for a language with `loadCodeLanguage` and, once it resolves,
 * draws `codeTokens`' runs, each in the colour its kind is mapped to
 * (`CODE_COLORS`, in the engine's root). Nothing here is loaded until a
 * language is first asked for: this module holds only the table of languages,
 * and the tokenizer (`tokenize.ts`, a Prism-compatible core) and each
 * language's grammar (refractor's Prism grammars, `refractor/<language>`) are
 * fetched on that first request, each once. A page that never names a language
 * fetches none of them.
 *
 * A subpath, not a root export, because only the code members need it. The
 * foundations re-export it, so a member reaches it through its framework's
 * foundation.
 */

import type { Syntax } from './prism'
import type * as TokenizerModule from './tokenize'
import type { CodeToken } from './types'

export type { CodeToken } from './types'

type Grammar = () => Promise<{ default: unknown }>

/**
 * The languages a member highlights, by the name refractor registers each
 * under, and how each grammar is fetched. The set is the languages code in a
 * product and in a model's replies is most often written in. Each is its own
 * chunk, so adding one costs only the pages that name it.
 */
const GRAMMARS = {
  bash: () => import('refractor/bash'),
  c: () => import('refractor/c'),
  cpp: () => import('refractor/cpp'),
  csharp: () => import('refractor/csharp'),
  css: () => import('refractor/css'),
  diff: () => import('refractor/diff'),
  docker: () => import('refractor/docker'),
  go: () => import('refractor/go'),
  graphql: () => import('refractor/graphql'),
  ini: () => import('refractor/ini'),
  java: () => import('refractor/java'),
  javascript: () => import('refractor/javascript'),
  json: () => import('refractor/json'),
  jsx: () => import('refractor/jsx'),
  kotlin: () => import('refractor/kotlin'),
  lua: () => import('refractor/lua'),
  makefile: () => import('refractor/makefile'),
  markdown: () => import('refractor/markdown'),
  markup: () => import('refractor/markup'),
  php: () => import('refractor/php'),
  powershell: () => import('refractor/powershell'),
  python: () => import('refractor/python'),
  ruby: () => import('refractor/ruby'),
  rust: () => import('refractor/rust'),
  scss: () => import('refractor/scss'),
  sql: () => import('refractor/sql'),
  swift: () => import('refractor/swift'),
  toml: () => import('refractor/toml'),
  tsx: () => import('refractor/tsx'),
  typescript: () => import('refractor/typescript'),
  yaml: () => import('refractor/yaml'),
} satisfies Record<string, Grammar>

/** A language a member highlights, by its canonical name. */
export type CodeLanguage = keyof typeof GRAMMARS

/** Every language a member highlights, by its canonical name. */
export const CODE_LANGUAGES = Object.keys(GRAMMARS) as readonly CodeLanguage[]

/** The other names a language is written as, in a fence or by an app. */
const ALIASES: Readonly<Record<string, CodeLanguage>> = {
  sh: 'bash',
  shell: 'bash',
  zsh: 'bash',
  h: 'c',
  'c++': 'cpp',
  cc: 'cpp',
  cxx: 'cpp',
  hpp: 'cpp',
  cs: 'csharp',
  'c#': 'csharp',
  patch: 'diff',
  dockerfile: 'docker',
  golang: 'go',
  gql: 'graphql',
  js: 'javascript',
  mjs: 'javascript',
  cjs: 'javascript',
  jsonc: 'json',
  kt: 'kotlin',
  kts: 'kotlin',
  make: 'makefile',
  md: 'markdown',
  html: 'markup',
  xml: 'markup',
  svg: 'markup',
  xhtml: 'markup',
  ps1: 'powershell',
  pwsh: 'powershell',
  py: 'python',
  rb: 'ruby',
  rs: 'rust',
  ts: 'typescript',
  mts: 'typescript',
  cts: 'typescript',
  yml: 'yaml',
}

/**
 * The canonical name of the language a name means, or `undefined` for a
 * language no member highlights. A fence's info string names the language in
 * its first word (`ts title="a.ts"`), and a class name may prefix it
 * (`language-ts`); both are read. Case does not matter.
 */
export function codeLanguage(name: string | undefined): CodeLanguage | undefined {
  const word = name
    ?.trim()
    .split(/\s+/)[0]
    ?.toLowerCase()
    .replace(/^language-/, '')
  if (!word) return undefined
  if (Object.prototype.hasOwnProperty.call(GRAMMARS, word)) return word as CodeLanguage
  return ALIASES[word]
}

/** The tokenizer's module, imported for its type only: the module itself is fetched on first use. */
type Tokenizer = typeof TokenizerModule

let tokenizer: Tokenizer | undefined
let fetching: Promise<Tokenizer> | undefined
const pending = new Map<CodeLanguage, Promise<boolean>>()

/**
 * Fetches the tokenizer and the grammar a language needs, once each. Resolves
 * `true` once `codeTokens` can highlight the language, and `false` for a
 * language no member highlights or a grammar that could not be fetched, in
 * which case the code is drawn plain.
 */
export function loadCodeLanguage(name: string | undefined): Promise<boolean> {
  const language = codeLanguage(name)
  if (language === undefined) return Promise.resolve(false)
  let load = pending.get(language)
  if (load === undefined) {
    load = (async () => {
      fetching ??= import('./tokenize')
      const [core, grammar] = await Promise.all([fetching, GRAMMARS[language]()])
      core.register(grammar.default as Syntax)
      tokenizer = core
      return core.registered(language)
    })().catch(() => {
      // A failed fetch may succeed later, so it is not remembered.
      pending.delete(language)
      return false
    })
    pending.set(language, load)
  }
  return load
}

/**
 * The code as runs of one kind each, or `undefined` while its language is not
 * loaded (`loadCodeLanguage`) and for a language no member highlights. Joined,
 * the runs' text is the code, so a member that draws them draws the code
 * unchanged.
 */
export function codeTokens(code: string, name: string | undefined): CodeToken[] | undefined {
  const language = codeLanguage(name)
  if (language === undefined || tokenizer === undefined) return undefined
  return tokenizer.tokenizeCode(code, language)
}

/**
 * Runs split into lines, for a member that draws code line by line (Diff). A
 * run that crosses a line break is cut at it, keeping its kind on each side,
 * and the break itself belongs to no line. There is always one more line than
 * there are breaks.
 */
export function codeLines(runs: readonly CodeToken[]): CodeToken[][] {
  const lines: CodeToken[][] = [[]]
  for (const run of runs) {
    run.text.split('\n').forEach((piece, index) => {
      if (index > 0) lines.push([])
      if (piece !== '')
        lines[lines.length - 1]?.push(
          run.kind === undefined ? { text: piece } : { text: piece, kind: run.kind },
        )
    })
  }
  return lines
}

/** Each side of a Diff as runs of code, line by line, from line 1. */
export interface DiffSideTokens {
  before: CodeToken[][]
  after: CodeToken[][]
}

/**
 * A Diff's two sides, each highlighted whole and cut into its lines, or
 * `undefined` unless both are highlighted. Highlighting a side whole keeps a
 * construct that spans lines, such as a block comment, one kind on each line.
 */
export function diffSideTokens(
  before: readonly CodeToken[] | undefined,
  after: readonly CodeToken[] | undefined,
): DiffSideTokens | undefined {
  if (before === undefined || after === undefined) return undefined
  return { before: codeLines(before), after: codeLines(after) }
}

/**
 * A Diff row's runs: its line on the side it comes from (`diffLines`' row),
 * or `undefined` to draw the row's text in one colour, which is also what a
 * row whose runs do not join to its text gets.
 */
export function diffRowTokens(
  row: { kind: string; text: string; beforeLine?: number; afterLine?: number },
  sides: DiffSideTokens | undefined,
): CodeToken[] | undefined {
  if (sides === undefined) return undefined
  const runs =
    row.kind === 'removed'
      ? sides.before[(row.beforeLine ?? 0) - 1]
      : sides.after[(row.afterLine ?? 0) - 1]
  return runs !== undefined && runs.map((run) => run.text).join('') === row.text ? runs : undefined
}
