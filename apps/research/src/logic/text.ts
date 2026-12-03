import {
  RICH_TEXT_FORMAT,
  type RichTextBlock,
  type RichTextDocument,
  type RichTextInline,
  type RichTextMark,
} from '@polymorph/engine/rich-text'

/**
 * Text, read and written. A reply streams in tokens, a table and a chart are held as
 * comma-separated rows, and a document is held as markdown and edited as a rich-text document, so
 * each has a reader and a writer here.
 */

/** A text cut into the pieces it streams in: each word with the space after it. */
export function tokens(text: string): string[] {
  return text.match(/\S+\s*|\s+/g) ?? []
}

/** A text's sentences. A sentence ends at a full stop, a question mark or an exclamation mark. */
export function sentences(text: string): string[] {
  return (text.match(/[^.!?]+[.!?]+(?:\s+|$)|[^.!?]+$/g) ?? [])
    .map((part) => part.trim())
    .filter((part) => part !== '')
}

/** A text cut to a length at a word, with an ellipsis when it was cut. */
export function clip(text: string, limit: number): string {
  if (text.length <= limit) return text
  const cut = text.slice(0, limit)
  const space = cut.lastIndexOf(' ')
  return `${(space > limit / 2 ? cut.slice(0, space) : cut).replace(/[\s,;:]+$/, '')}…`
}

// --- comma-separated rows ---------------------------------------------------------------------

export interface Sheet {
  columns: string[]
  rows: string[][]
  /** Whether every value of a column reads as a number. */
  numeric: boolean[]
}

function readRow(line: string): string[] {
  const out: string[] = []
  let cell = ''
  let quoted = false
  for (let index = 0; index < line.length; index += 1) {
    const char = line[index]
    if (quoted) {
      if (char === '"' && line[index + 1] === '"') {
        cell += '"'
        index += 1
      } else if (char === '"') quoted = false
      else cell += char
    } else if (char === '"') quoted = true
    else if (char === ',') {
      out.push(cell.trim())
      cell = ''
    } else cell += char
  }
  out.push(cell.trim())
  return out
}

const isNumber = (value: string) => value !== '' && Number.isFinite(Number(value))

/**
 * Comma-separated text as a sheet. The first line names the columns. While the text is still
 * arriving, `streaming` leaves out a last line that has not ended, so a half-written row is never
 * drawn.
 */
export function readSheet(text: string, streaming = false): Sheet {
  const lines = text.split('\n')
  if (streaming && !text.endsWith('\n')) lines.pop()
  const [head, ...rest] = lines.filter((line) => line.trim() !== '')
  if (head === undefined) return { columns: [], rows: [], numeric: [] }
  const columns = readRow(head)
  const rows = rest.map((line) => {
    const row = readRow(line)
    return columns.map((_, index) => row[index] ?? '')
  })
  const numeric = columns.map(
    (_, index) => rows.length > 0 && rows.every((row) => isNumber(row[index] ?? '')),
  )
  return { columns, rows, numeric }
}

const writeCell = (value: string) =>
  /[",\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value

/** A sheet as comma-separated text, each row ended by a line break. */
export function writeSheet(columns: string[], rows: (string | number)[][]): string {
  return [columns, ...rows]
    .map((row) => `${row.map((cell) => writeCell(String(cell))).join(',')}\n`)
    .join('')
}

// --- markdown and the rich-text document ------------------------------------------------------

const INLINE = /\*\*([^*]+)\*\*|\*([^*]+)\*|~~([^~]+)~~|`([^`]+)`|\[([^\]]+)\]\(([^)\s]+)\)/g

function readInline(text: string): RichTextInline[] {
  const out: RichTextInline[] = []
  const push = (value: string, marks: RichTextMark[] = []) => {
    if (value === '') return
    out.push(
      marks.length === 0 ? { type: 'text', text: value } : { type: 'text', text: value, marks },
    )
  }
  let last = 0
  for (const match of text.matchAll(INLINE)) {
    push(text.slice(last, match.index))
    last = match.index + match[0].length
    const [, bold, italic, strike, code, words, href] = match
    if (bold !== undefined) push(bold, [{ type: 'bold' }])
    else if (italic !== undefined) push(italic, [{ type: 'italic' }])
    else if (strike !== undefined) push(strike, [{ type: 'strike' }])
    else if (code !== undefined) push(code, [{ type: 'code' }])
    else if (words !== undefined && href !== undefined) push(words, [{ type: 'link', href }])
  }
  push(text.slice(last))
  return out
}

const BLOCK_START = /^(#{1,3} |[-*] |\d+[.)] |> ?|```)/

function readBlocks(source: string): RichTextBlock[] {
  const out: RichTextBlock[] = []
  const lines = source.replace(/\r\n/g, '\n').split('\n')
  let index = 0
  const line = () => lines[index] ?? ''
  while (index < lines.length) {
    if (line().trim() === '') {
      index += 1
      continue
    }
    if (line().startsWith('```')) {
      const language = line().slice(3).trim()
      const code: string[] = []
      index += 1
      while (index < lines.length && !line().startsWith('```')) {
        code.push(line())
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
    const heading = /^(#{1,3}) (.+)$/.exec(line())
    if (heading !== null) {
      out.push({
        type: 'heading',
        level: (heading[1] ?? '#').length as 1 | 2 | 3,
        content: readInline(heading[2] ?? ''),
      })
      index += 1
      continue
    }
    const bulleted = /^[-*] /.test(line())
    if (bulleted || /^\d+[.)] /.test(line())) {
      const mark = bulleted ? /^[-*] / : /^\d+[.)] /
      const items: string[] = []
      while (index < lines.length && mark.test(line())) {
        items.push(line().replace(mark, ''))
        index += 1
      }
      out.push({
        type: 'list',
        ordered: !bulleted,
        items: items.map((item) => ({
          type: 'listItem',
          content: [{ type: 'paragraph', content: readInline(item) }],
        })),
      })
      continue
    }
    if (line().startsWith('>')) {
      const quoted: string[] = []
      while (index < lines.length && line().startsWith('>')) {
        quoted.push(line().replace(/^> ?/, ''))
        index += 1
      }
      out.push({ type: 'blockquote', content: readBlocks(quoted.join('\n')) })
      continue
    }
    const text: string[] = []
    while (index < lines.length && line().trim() !== '' && !BLOCK_START.test(line())) {
      text.push(line().trim())
      index += 1
    }
    if (text.length === 0) {
      // A line that opens a block this reader does not finish, read as text so it is not lost.
      text.push(line().trim())
      index += 1
    }
    out.push({ type: 'paragraph', content: readInline(text.join(' ')) })
  }
  return out
}

/** A document's markdown as the rich-text document the editor and the reader take. */
export function toDocument(markdown: string): RichTextDocument {
  return { format: RICH_TEXT_FORMAT, blocks: readBlocks(markdown) }
}

function writeInline(content: RichTextInline[]): string {
  return content
    .map((node) => {
      if (node.type === 'break') return ' '
      if (node.type === 'entity') return node.label
      let text = node.text
      const marks = node.marks ?? []
      const has = (type: RichTextMark['type']) => marks.some((mark) => mark.type === type)
      if (has('code')) text = `\`${text}\``
      else {
        if (has('strike')) text = `~~${text}~~`
        if (has('italic')) text = `*${text}*`
        if (has('bold')) text = `**${text}**`
      }
      const link = marks.find((mark) => mark.type === 'link')
      return link?.type === 'link' ? `[${text}](${link.href})` : text
    })
    .join('')
}

function writeBlocks(blocks: RichTextBlock[]): string[] {
  return blocks.map((block) => {
    switch (block.type) {
      case 'heading':
        return `${'#'.repeat(block.level)} ${writeInline(block.content)}`
      case 'paragraph':
        return writeInline(block.content)
      case 'codeBlock':
        return `\`\`\`${block.language ?? ''}\n${block.text}\n\`\`\``
      case 'blockquote':
        return writeBlocks(block.content)
          .join('\n\n')
          .split('\n')
          .map((line) => (line === '' ? '>' : `> ${line}`))
          .join('\n')
      case 'list':
        return block.items
          .map((item, index) => {
            const mark = block.ordered ? `${(block.start ?? 1) + index}. ` : '- '
            return `${mark}${writeBlocks(item.content).join(' ')}`
          })
          .join('\n')
    }
  })
}

/** A rich-text document as the markdown a document artifact is held as. */
export function toMarkdown(document: RichTextDocument): string {
  return `${writeBlocks(document.blocks)
    .filter((block) => block.trim() !== '')
    .join('\n\n')}\n`
}

/** How many words a text holds. */
export function wordCount(text: string): number {
  return (text.match(/[\p{L}\p{N}][\p{L}\p{N}'’-]*/gu) ?? []).length
}
