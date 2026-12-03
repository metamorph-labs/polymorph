import {
  RICH_TEXT_FORMAT,
  type RichTextBlock,
  type RichTextDocument,
  type RichTextInline,
  type RichTextMark,
} from '@polymorph/engine/rich-text'

/**
 * The seed's pages are written as plain text in a small markup, and this reads one into a
 * rich-text document. It is the seed's tool only: nothing a person types in the product passes
 * through it.
 *
 * A block is divided from the next by an empty line. `# `, `## ` and `### ` start a heading, `- ` a
 * bulleted item, `1. ` a numbered one, `> ` a quote and a fence of three backticks a code block
 * with its language. In a line, `**bold**`, `*italic*`, `` `code` ``, `[words](address)`, `@{id}`
 * (a person), `^{id}` (one of the page's sources) and `{{id|words}}` (words a comment thread is
 * anchored to).
 */

export interface MarkupNames {
  /** A person's name by id, for a mention's label. */
  person: (id: string) => string
  /** A source's number on the page by id, counted from 1. */
  source: (id: string) => number
}

const NO_NAMES: MarkupNames = { person: (id) => id, source: () => 1 }

const TOKEN =
  /\*\*([^*]+)\*\*|\*([^*]+)\*|`([^`]+)`|\[([^\]]+)\]\(([^)]+)\)|@\{([\w-]+)\}|\^\{([\w-]+)\}|\{\{([\w-]+)\|([^}]+)\}\}/g

function inline(text: string, names: MarkupNames, marks: RichTextMark[] = []): RichTextInline[] {
  const out: RichTextInline[] = []
  const push = (value: string, extra: RichTextMark[] = []) => {
    if (value === '') return
    const all = [...marks, ...extra]
    out.push(
      all.length === 0 ? { type: 'text', text: value } : { type: 'text', text: value, marks: all },
    )
  }
  let last = 0
  for (const match of text.matchAll(TOKEN)) {
    push(text.slice(last, match.index))
    last = match.index + match[0].length
    const [, bold, italic, code, words, href, person, source, thread, anchored] = match
    if (bold !== undefined) push(bold, [{ type: 'bold' }])
    else if (italic !== undefined) push(italic, [{ type: 'italic' }])
    else if (code !== undefined) push(code, [{ type: 'code' }])
    else if (words !== undefined && href !== undefined) push(words, [{ type: 'link', href }])
    else if (person !== undefined) {
      out.push({
        type: 'entity',
        kind: 'person',
        id: person,
        label: `@${names.person(person)}`,
        ...(marks.length === 0 ? {} : { marks }),
      })
    } else if (source !== undefined) {
      out.push({ type: 'entity', kind: 'cite', id: source, label: `[${names.source(source)}]` })
    } else if (thread !== undefined && anchored !== undefined) {
      out.push(...inline(anchored, names, [...marks, { type: 'annotation', id: thread }]))
    }
  }
  push(text.slice(last))
  return out
}

const paragraph = (text: string, names: MarkupNames): RichTextBlock => ({
  type: 'paragraph',
  content: inline(text.replace(/\n/g, ' '), names),
})

/** Reads the seed's markup into blocks. */
export function blocks(source: string, names: MarkupNames = NO_NAMES): RichTextBlock[] {
  const out: RichTextBlock[] = []
  const lines = source.replace(/^\n+|\s+$/g, '').split('\n')
  let index = 0
  while (index < lines.length) {
    const line = lines[index] ?? ''
    if (line.trim() === '') {
      index += 1
      continue
    }
    if (line.startsWith('```')) {
      const language = line.slice(3).trim()
      const code: string[] = []
      index += 1
      while (index < lines.length && !(lines[index] ?? '').startsWith('```')) {
        code.push(lines[index] ?? '')
        index += 1
      }
      index += 1
      out.push({
        type: 'codeBlock',
        text: code.join('\n'),
        ...(language === '' ? {} : { language }),
      })
      continue
    }
    const heading = /^(#{1,3}) (.+)$/.exec(line)
    if (heading !== null) {
      out.push({
        type: 'heading',
        level: (heading[1] ?? '#').length as 1 | 2 | 3,
        content: inline(heading[2] ?? '', names),
      })
      index += 1
      continue
    }
    const bulleted = line.startsWith('- ')
    if (bulleted || /^\d+\. /.test(line)) {
      const items: string[] = []
      const mark = bulleted ? /^- / : /^\d+\. /
      while (index < lines.length && mark.test(lines[index] ?? '')) {
        items.push((lines[index] ?? '').replace(mark, ''))
        index += 1
      }
      out.push({
        type: 'list',
        ordered: !bulleted,
        items: items.map((item) => ({ type: 'listItem', content: [paragraph(item, names)] })),
      })
      continue
    }
    if (line.startsWith('> ')) {
      const quoted: string[] = []
      while (index < lines.length && (lines[index] ?? '').startsWith('>')) {
        quoted.push((lines[index] ?? '').replace(/^> ?/, ''))
        index += 1
      }
      out.push({ type: 'blockquote', content: blocks(quoted.join('\n'), names) })
      continue
    }
    const text: string[] = []
    while (
      index < lines.length &&
      (lines[index] ?? '').trim() !== '' &&
      !/^(#{1,3} |- |\d+\. |> |```)/.test(lines[index] ?? '')
    ) {
      text.push(lines[index] ?? '')
      index += 1
    }
    out.push(paragraph(text.join('\n'), names))
  }
  return out
}

/** Reads the seed's markup into a document. */
export function doc(source: string, names: MarkupNames = NO_NAMES): RichTextDocument {
  return { format: RICH_TEXT_FORMAT, blocks: blocks(source, names) }
}
