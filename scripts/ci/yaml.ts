/**
 * A reader for the part of YAML the hosted workflow is written in: block mappings and sequences
 * by indentation, plain and quoted scalars, flow sequences of scalars (`[1, 2]`), literal and
 * folded block scalars (`|`, `>-`), and comments. It is not a YAML parser. A line it cannot read
 * throws, so the workflow cannot drift into a shape the law over it reads wrongly.
 */

export type Value = string | Value[] | { [key: string]: Value }

interface Line {
  indent: number
  text: string
  number: number
}

/** The text without a comment: a ` #` outside quotes starts one. */
function withoutComment(text: string): string {
  let quote: string | undefined
  for (let index = 0; index < text.length; index += 1) {
    const char = text[index]
    if (quote !== undefined) {
      if (char === quote) quote = undefined
    } else if (char === '"' || char === "'") {
      quote = char
    } else if (char === '#' && (index === 0 || /\s/.test(text[index - 1] ?? ''))) {
      return text.slice(0, index).trimEnd()
    }
  }
  return text.trimEnd()
}

function scalar(text: string): Value {
  const value = text.trim()
  if (value.startsWith('[') && value.endsWith(']')) {
    const inner = value.slice(1, -1).trim()
    return inner === '' ? [] : inner.split(',').map((item) => scalar(item) as string)
  }
  if (value.startsWith('"') && value.endsWith('"')) return JSON.parse(value) as string
  if (value.startsWith("'") && value.endsWith("'")) return value.slice(1, -1).replaceAll("''", "'")
  return value
}

/** `key: value` at the start of a line, with the key and the rest. */
const KEY = /^([\w.-]+|"[^"]*"|'[^']*'):(?:\s+(.*))?$/

export function parseYaml(source: string): Value {
  const lines: Line[] = []
  const raw = source.split('\n')
  for (let index = 0; index < raw.length; index += 1) {
    const line = raw[index] ?? ''
    if (line.trim() === '' || line.trim().startsWith('#')) continue
    lines.push({ indent: line.length - line.trimStart().length, text: line, number: index })
  }
  let position = 0

  /** A literal (`|`) or folded (`>`) block: every following line indented past `indent`. */
  function block(indent: number, style: string): string {
    const body: string[] = []
    let start = lines[position]?.number ?? raw.length
    let inner: number | undefined
    while (position < lines.length && (lines[position] as Line).indent > indent) {
      const line = lines[position] as Line
      // Blank lines inside the block were dropped above; put them back.
      for (let blank = start; blank < line.number; blank += 1) body.push('')
      inner ??= line.indent
      body.push(line.text.slice(inner))
      start = line.number + 1
      position += 1
    }
    const text = style.startsWith('>') ? body.join(' ').replace(/\s+/g, ' ') : body.join('\n')
    return style.endsWith('-') ? text.trimEnd() : `${text.trimEnd()}\n`
  }

  function value(rest: string | undefined, indent: number): Value {
    const text = rest === undefined ? '' : withoutComment(rest)
    if (/^[|>]-?$/.test(text)) return block(indent, text)
    if (text !== '') return scalar(text)
    const next = lines[position]
    if (next === undefined || next.indent <= indent) return ''
    return node(next.indent)
  }

  function node(indent: number): Value {
    const first = lines[position] as Line
    if (first.text.trimStart().startsWith('- ') || first.text.trim() === '-') {
      const items: Value[] = []
      while (position < lines.length && (lines[position] as Line).indent === indent) {
        const line = lines[position] as Line
        const content = line.text.trimStart()
        if (!content.startsWith('-')) break
        const after = content.slice(1).trimStart()
        if (after === '') {
          position += 1
          items.push(value(undefined, indent))
        } else if (KEY.test(withoutComment(after))) {
          // A mapping that starts on the dash's line: read it as if the dash were a space.
          const itemIndent = indent + (content.length - after.length)
          lines[position] = {
            ...line,
            indent: itemIndent,
            text: `${' '.repeat(itemIndent)}${after}`,
          }
          items.push(mapping(itemIndent))
        } else {
          position += 1
          items.push(scalar(withoutComment(after)))
        }
      }
      return items
    }
    return mapping(indent)
  }

  function mapping(indent: number): Value {
    const result: { [key: string]: Value } = {}
    while (position < lines.length && (lines[position] as Line).indent === indent) {
      const line = lines[position] as Line
      const match = KEY.exec(withoutComment(line.text.trim()))
      if (!match) {
        throw new Error(`line ${line.number + 1}: not a key the reader knows: ${line.text.trim()}`)
      }
      position += 1
      result[scalar(match[1] ?? '') as string] = value(match[2], indent)
    }
    const next = lines[position]
    if (next !== undefined && next.indent > indent) {
      throw new Error(`line ${next.number + 1}: indented under nothing: ${next.text.trim()}`)
    }
    return result
  }

  const result = node(0)
  if (position < lines.length) {
    const line = lines[position] as Line
    throw new Error(`line ${line.number + 1}: not read: ${line.text.trim()}`)
  }
  return result
}
