/**
 * A Prism-compatible tokenizer: the part of Prism (prismjs.com, MIT, by Lea
 * Verou and contributors) that turns code into tokens with a grammar, ported to
 * TypeScript from refractor's copy of it (`refractor/lib/prism-core.js`, MIT,
 * by Titus Wormer), which already left out Prism's globals, its DOM and its
 * worker.
 *
 * It is a port and not a dependency because Prism's own core sets a global and
 * listens for the page's load, and refractor's core, which does not, is not an
 * entry point refractor exports and comes with a syntax-tree builder this
 * module does not need. The grammars are refractor's (`refractor/<language>`):
 * each is a function that registers its grammar on the instance it is given,
 * and this instance offers every name they use: `languages` with `extend`,
 * `insertBefore` and `DFS`, `util.clone`, `hooks`, `Token`, `tokenize` and
 * `register`.
 *
 * The algorithm is Prism's, unchanged: a grammar's patterns are tried in
 * order against the text not yet matched, a greedy pattern may match across
 * tokens already made, and `inside` tokenizes a match with a grammar of its
 * own.
 */

/** One pattern of a grammar, with how it matches. */
export interface GrammarToken {
  pattern: RegExp
  lookbehind?: boolean
  greedy?: boolean
  alias?: string | string[]
  inside?: Grammar | null
}

/** A grammar: each token type's pattern or patterns, tried in order. */
export interface Grammar {
  [type: string]: RegExp | GrammarToken | (RegExp | GrammarToken)[] | Grammar | undefined
}

/** A matched token: its type, its aliases and what it holds. */
export class Token {
  readonly length: number

  constructor(
    readonly type: string,
    public content: TokenStream | Token | string,
    readonly alias?: string | string[],
    matched = '',
  ) {
    this.length = matched.length
  }
}

export type TokenStream = (string | Token)[]

/** What `before-tokenize` and `after-tokenize` hooks receive and may change. */
export interface HookEnvironment {
  code: string
  grammar: Grammar
  language: string
  tokens?: TokenStream
}

type Hook = (env: HookEnvironment) => void

/** A grammar module from refractor: it registers its grammar on the instance it is given. */
export interface Syntax {
  (prism: Prism): void
  displayName: string
  aliases?: string[]
}

/** The instance the grammars register on and the tokenizer reads. */
export interface Prism {
  languages: Languages
  util: {
    clone: <T>(value: T) => T
    type: (value: unknown) => string
    objId: (value: object) => number
  }
  hooks: {
    all: Record<string, Hook[]>
    add: (name: string, hook: Hook) => void
    run: (name: string, env: HookEnvironment) => void
  }
  plugins: Record<string, unknown>
  Token: typeof Token
  tokenize: (text: string, grammar: Grammar) => TokenStream
  register: (syntax: Syntax) => void
}

export interface Languages {
  [language: string]: unknown
  extend: (id: string, redefinition: Grammar) => Grammar
  insertBefore: (
    inside: string,
    before: string,
    insert: Grammar,
    root?: Record<string, unknown>,
  ) => Grammar
  DFS: (
    value: Record<string, unknown>,
    callback: (this: Record<string, unknown>, key: string, value: unknown, type: string) => void,
    type?: string | null,
    visited?: Record<number, boolean>,
  ) => void
}

/** A doubly linked list of the text and tokens made so far, as Prism keeps it. */
interface ListNode {
  value: string | Token | null
  prev: ListNode | null
  next: ListNode | null
}

interface List {
  head: ListNode
  tail: ListNode
  length: number
}

interface Rematch {
  cause: string
  reach: number
}

const IDS = new WeakMap<object, number>()
let lastId = 0

function objId(value: object): number {
  let id = IDS.get(value)
  if (id === undefined) {
    id = ++lastId
    IDS.set(value, id)
  }
  return id
}

function typeOf(value: unknown): string {
  return Object.prototype.toString.call(value).slice(8, -1)
}

const own = (value: object, key: string) => Object.prototype.hasOwnProperty.call(value, key)

/** A deep copy of plain objects and arrays, which keeps shared references shared, as Prism's does. */
function clone<T>(value: T, visited: Map<unknown, unknown> = new Map()): T {
  const type = typeOf(value)
  if (type !== 'Object' && type !== 'Array') return value
  const seen = visited.get(value)
  if (seen !== undefined) return seen as T
  if (type === 'Array') {
    const copy: unknown[] = []
    visited.set(value, copy)
    ;(value as unknown[]).forEach((item, index) => {
      copy[index] = clone(item, visited)
    })
    return copy as T
  }
  const copy: Record<string, unknown> = {}
  visited.set(value, copy)
  for (const key in value as Record<string, unknown>) {
    if (own(value as object, key))
      copy[key] = clone((value as Record<string, unknown>)[key], visited)
  }
  return copy as T
}

function addAfter(list: List, node: ListNode, value: string | Token): ListNode {
  const next = node.next as ListNode
  const added: ListNode = { value, prev: node, next }
  node.next = added
  next.prev = added
  list.length++
  return added
}

function removeRange(list: List, node: ListNode, count: number): void {
  let next = node.next as ListNode
  let index = 0
  for (; index < count && next !== list.tail; index++) next = next.next as ListNode
  node.next = next
  next.prev = node
  list.length -= index
}

function toArray(list: List): TokenStream {
  const array: TokenStream = []
  let node = list.head.next as ListNode
  while (node !== list.tail) {
    array.push(node.value as string | Token)
    node = node.next as ListNode
  }
  return array
}

function matchPattern(
  pattern: RegExp,
  position: number,
  text: string,
  lookbehind: boolean,
): RegExpExecArray | null {
  pattern.lastIndex = position
  const match = pattern.exec(text)
  if (match && lookbehind && match[1]) {
    const length = match[1].length
    match.index += length
    match[0] = match[0].slice(length)
  }
  return match
}

/** Makes an instance with no grammar registered but plain text. */
export function createPrism(): Prism {
  const plain: Grammar = {}

  const languages = {
    plain,
    plaintext: plain,
    text: plain,
    txt: plain,
    extend(id: string, redefinition: Grammar): Grammar {
      const grammar = clone(languages[id] as Grammar)
      for (const key in redefinition) grammar[key] = redefinition[key]
      return grammar
    },
    insertBefore(
      inside: string,
      before: string,
      insert: Grammar,
      root: Record<string, unknown> = languages,
    ): Grammar {
      const grammar = root[inside] as Grammar
      const result: Grammar = {}
      for (const token in grammar) {
        if (!own(grammar, token)) continue
        if (token === before) {
          for (const added in insert) if (own(insert, added)) result[added] = insert[added]
        }
        if (!own(insert, token)) result[token] = grammar[token]
      }
      const old = root[inside]
      root[inside] = result
      // Every other reference to the old grammar now points at the new one.
      languages.DFS(languages, function (key, value) {
        if (value === old && key !== inside) this[key] = result
      })
      return result
    },
    DFS(
      value: Record<string, unknown>,
      callback: (this: Record<string, unknown>, key: string, value: unknown, type: string) => void,
      type?: string | null,
      visited: Record<number, boolean> = {},
    ): void {
      for (const key in value) {
        if (!own(value, key)) continue
        callback.call(value, key, value[key], type ?? key)
        const property = value[key]
        const propertyType = typeOf(property)
        if (propertyType === 'Object' && !visited[objId(property as object)]) {
          visited[objId(property as object)] = true
          languages.DFS(property as Record<string, unknown>, callback, null, visited)
        } else if (propertyType === 'Array' && !visited[objId(property as object)]) {
          visited[objId(property as object)] = true
          languages.DFS(property as Record<string, unknown>, callback, key, visited)
        }
      }
    },
  } as Languages

  const hooks: Prism['hooks'] = {
    all: {},
    add(name, hook) {
      ;(hooks.all[name] ??= []).push(hook)
    },
    run(name, env) {
      for (const hook of hooks.all[name] ?? []) hook(env)
    },
  }

  function matchGrammar(
    text: string,
    list: List,
    grammar: Grammar,
    startNode: ListNode,
    startPosition: number,
    rematch?: Rematch,
  ): void {
    for (const token in grammar) {
      if (!own(grammar, token) || !grammar[token]) continue
      const entry = grammar[token] as RegExp | GrammarToken | (RegExp | GrammarToken)[]
      const patterns = Array.isArray(entry) ? entry : [entry]

      for (let j = 0; j < patterns.length; ++j) {
        if (rematch && rematch.cause === `${token},${j}`) return

        const patternObject = patterns[j] as RegExp | GrammarToken
        const isObject = !(patternObject instanceof RegExp)
        const inside = isObject ? patternObject.inside : undefined
        const lookbehind = isObject && patternObject.lookbehind === true
        const greedy = isObject && patternObject.greedy === true
        const alias = isObject ? patternObject.alias : undefined

        if (isObject && greedy && !patternObject.pattern.global) {
          const flags = /[imsuy]*$/.exec(patternObject.pattern.toString())?.[0] ?? ''
          patternObject.pattern = RegExp(patternObject.pattern.source, `${flags}g`)
        }
        const pattern = isObject ? patternObject.pattern : patternObject

        for (
          let currentNode = startNode.next as ListNode, position = startPosition;
          currentNode !== list.tail;
          position += (currentNode.value as string | Token).length,
            currentNode = currentNode.next as ListNode
        ) {
          if (rematch && position >= rematch.reach) break

          let piece = currentNode.value as string | Token
          // A grammar that matches nothing still ends: the list never holds more nodes than characters.
          if (list.length > text.length) return
          if (piece instanceof Token) continue

          let removeCount = 1
          let match: RegExpExecArray | null
          if (greedy) {
            match = matchPattern(pattern, position, text, lookbehind)
            if (!match || match.index >= text.length) break
            const from = match.index
            const to = match.index + match[0].length
            let p = position
            p += (currentNode.value as string | Token).length
            while (from >= p) {
              currentNode = currentNode.next as ListNode
              p += (currentNode.value as string | Token).length
            }
            p -= (currentNode.value as string | Token).length
            position = p
            // The match starts inside a token already made, which a greedy match may not split.
            if (currentNode.value instanceof Token) continue
            for (
              let k = currentNode;
              k !== list.tail && (p < to || typeof k.value === 'string');
              k = k.next as ListNode
            ) {
              removeCount++
              p += (k.value as string | Token).length
            }
            removeCount--
            piece = text.slice(position, p)
            match.index -= position
          } else {
            match = matchPattern(pattern, 0, piece, lookbehind)
            if (!match) continue
          }

          const from = match.index
          const matched = match[0]
          const before = piece.slice(0, from)
          const after = piece.slice(from + matched.length)
          const reach = position + piece.length
          if (rematch && reach > rematch.reach) rematch.reach = reach

          let removeFrom = currentNode.prev as ListNode
          if (before) {
            removeFrom = addAfter(list, removeFrom, before)
            position += before.length
          }
          removeRange(list, removeFrom, removeCount)

          const wrapped = new Token(
            token,
            inside ? tokenize(matched, inside) : matched,
            alias,
            matched,
          )
          currentNode = addAfter(list, removeFrom, wrapped)
          if (after) addAfter(list, currentNode, after)

          if (removeCount > 1) {
            // A greedy match swallowed later tokens, so what follows it is matched again.
            const nested: Rematch = { cause: `${token},${j}`, reach }
            matchGrammar(text, list, grammar, currentNode.prev as ListNode, position, nested)
            if (rematch && nested.reach > rematch.reach) rematch.reach = nested.reach
          }
        }
      }
    }
  }

  function tokenize(text: string, grammar: Grammar): TokenStream {
    const rest = grammar['rest'] as Grammar | undefined
    if (rest) {
      for (const token in rest) grammar[token] = rest[token]
      delete grammar['rest']
    }
    const head: ListNode = { value: null, prev: null, next: null }
    const tail: ListNode = { value: null, prev: head, next: null }
    head.next = tail
    const list: List = { head, tail, length: 0 }
    addAfter(list, head, text)
    matchGrammar(text, list, grammar, head, 0)
    return toArray(list)
  }

  const prism: Prism = {
    languages,
    util: { clone: (value) => clone(value), type: typeOf, objId },
    hooks,
    plugins: {},
    Token,
    tokenize,
    register(syntax) {
      // A grammar registers the grammars it extends, so each is registered once.
      if (!own(languages, syntax.displayName)) syntax(prism)
    },
  }
  return prism
}
