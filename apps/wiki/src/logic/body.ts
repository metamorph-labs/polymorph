import {
  RICH_TEXT_FORMAT,
  annotateRichText,
  richTextNodeText,
  richTextPlainText,
  type RichTextBlock,
  type RichTextDocument,
  type RichTextRange,
} from '@polymorph/engine/rich-text'

/**
 * How a page's one document is read. The document format has no table and no callout, so the wiki
 * keeps two conventions inside it: a code block whose language is `table` is a table, one row a
 * line and cells divided by `|`, and a quote that opens with `Note:`, `Tip:`, `Warning:` or
 * `Important:` is a callout. The reader cuts the document at its headings and at those blocks, and
 * draws each part with the member that suits it.
 */

export type CalloutTone = 'info' | 'success' | 'warning' | 'danger'

export type Part =
  | { kind: 'heading'; key: string; id: string; level: 1 | 2 | 3; text: string }
  | { kind: 'prose'; key: string; start: number; end: number; doc: RichTextDocument }
  | { kind: 'table'; key: string; head: string[]; rows: string[][]; numeric: boolean[] }
  | { kind: 'callout'; key: string; tone: CalloutTone; title: string; doc: RichTextDocument }

export const TABLE_LANGUAGE = 'table'

const CALLOUTS: Record<string, CalloutTone> = {
  Note: 'info',
  Tip: 'success',
  Warning: 'warning',
  Important: 'danger',
}
const CALLOUT = /^(Note|Tip|Warning|Important):\s*/

const docOf = (blocks: RichTextBlock[]): RichTextDocument => ({ format: RICH_TEXT_FORMAT, blocks })

/** A heading's words as an id a link can name: lower case, with hyphens for what is not a letter. */
export function slug(text: string): string {
  const words = text
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
  return words === '' ? 'section' : words
}

const NUMBER = /^[-+]?[£$€]?\d[\d,.]*\s?(%|ms|s|h|min|days?|x)?$/

/** A table block's text as a header row, body rows and which columns hold only numbers. */
export function readTable(text: string): { head: string[]; rows: string[][]; numeric: boolean[] } {
  const lines = text
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line !== '')
    .map((line) => line.split('|').map((cell) => cell.trim()))
  const [head = [], ...rows] = lines
  const width = Math.max(head.length, ...rows.map((row) => row.length))
  const pad = (row: string[]) => Array.from({ length: width }, (_, index) => row[index] ?? '')
  const body = rows.map(pad)
  const numeric = Array.from(
    { length: width },
    (_, column) =>
      body.length > 0 &&
      body.every((row) => (row[column] ?? '') === '' || NUMBER.test(row[column] ?? '')) &&
      body.some((row) => (row[column] ?? '') !== ''),
  )
  return { head: pad(head), rows: body, numeric }
}

/**
 * The rows of a code block that is a table, or null when it is code. The editor gives a code
 * block no language, so a block written there says it is a table on its first line.
 */
function tableText(language: string | undefined, text: string): string | null {
  if (language === TABLE_LANGUAGE) return text
  if (language !== undefined && language !== '') return null
  const [first = '', ...rest] = text.split('\n')
  return first.trim().toLowerCase() === TABLE_LANGUAGE ? rest.join('\n') : null
}

function calloutOf(
  block: RichTextBlock,
): { tone: CalloutTone; title: string; doc: RichTextDocument } | null {
  if (block.type !== 'blockquote') return null
  const [first, ...rest] = block.content
  if (first === undefined || first.type !== 'paragraph') return null
  const [lead, ...inlines] = first.content
  if (lead === undefined || lead.type !== 'text') return null
  const match = CALLOUT.exec(lead.text)
  const title = match?.[1]
  if (match === null || title === undefined) return null
  const text = lead.text.slice(match[0].length)
  const content = text === '' ? inlines : [{ ...lead, text }, ...inlines]
  return {
    tone: CALLOUTS[title] ?? 'info',
    title,
    doc: docOf([{ type: 'paragraph', content }, ...rest]),
  }
}

/** The document cut into the parts the reader draws, in order. */
export function parts(doc: RichTextDocument): Part[] {
  const out: Part[] = []
  const seen = new Map<string, number>()
  let run = -1
  const close = (end: number) => {
    if (run === -1) return
    out.push({
      kind: 'prose',
      key: `prose-${run}`,
      start: run,
      end,
      doc: docOf(doc.blocks.slice(run, end)),
    })
    run = -1
  }
  doc.blocks.forEach((block, index) => {
    if (block.type === 'heading') {
      const text = richTextNodeText(block).trim()
      if (text === '') return close(index)
      close(index)
      const base = slug(text)
      const count = seen.get(base) ?? 0
      seen.set(base, count + 1)
      const id = count === 0 ? base : `${base}-${count + 1}`
      out.push({ kind: 'heading', key: `heading-${index}`, id, level: block.level, text })
      return undefined
    }
    const table = block.type === 'codeBlock' ? tableText(block.language, block.text) : null
    if (table !== null) {
      close(index)
      out.push({ kind: 'table', key: `table-${index}`, ...readTable(table) })
      return undefined
    }
    const callout = calloutOf(block)
    if (callout !== null) {
      close(index)
      out.push({ kind: 'callout', key: `callout-${index}`, ...callout })
      return undefined
    }
    if (run === -1) run = index
    return undefined
  })
  close(doc.blocks.length)
  return out
}

export interface OutlineItem {
  id: string
  label: string
  level: 1 | 2
}

/** The headings a table of contents lists: the document's first two levels. */
export function outline(doc: RichTextDocument): OutlineItem[] {
  const items: OutlineItem[] = []
  for (const part of parts(doc)) {
    if (part.kind === 'heading' && part.level !== 3) {
      items.push({ id: part.id, label: part.text, level: part.level })
    }
  }
  return items
}

/**
 * The document with an annotation on a range of one of its prose parts. The range counts the
 * part's own text, because the reader draws each part as a document of its own.
 */
export function annotatePart(
  doc: RichTextDocument,
  part: { start: number; end: number },
  range: RichTextRange,
  id: string,
): RichTextDocument {
  const piece = annotateRichText(docOf(doc.blocks.slice(part.start, part.end)), range, id)
  // An annotation changes marks and never the number of blocks, so the piece fits where it came from.
  if (piece.blocks.length !== part.end - part.start) return doc
  return docOf([...doc.blocks.slice(0, part.start), ...piece.blocks, ...doc.blocks.slice(part.end)])
}

function blockLines(block: RichTextBlock, indent = ''): string[] {
  switch (block.type) {
    case 'heading':
      return [`${'#'.repeat(block.level)} ${richTextNodeText(block)}`, '']
    case 'paragraph':
      return [`${indent}${richTextNodeText(block)}`, '']
    case 'codeBlock':
      return [`\`\`\`${block.language ?? ''}`, ...block.text.split('\n'), '```', '']
    case 'blockquote':
      return [
        ...block.content
          .flatMap((held) => blockLines(held))
          .filter((line) => line !== '')
          .map((line) => `> ${line}`),
        '',
      ]
    case 'list':
      return [
        ...block.items.flatMap((item, index) => {
          const mark = block.ordered ? `${(block.start ?? 1) + index}. ` : '- '
          const [first, ...rest] = item.content
            .flatMap((held) => blockLines(held))
            .filter((line) => line !== '')
          return [`${indent}${mark}${first ?? ''}`, ...rest.map((line) => `${indent}  ${line}`)]
        }),
        '',
      ]
  }
}

/**
 * The document as lines of text, for a comparison of two versions. A paragraph is one line, so a
 * changed sentence shows as one changed line.
 */
export function asLines(title: string, doc: RichTextDocument): string {
  const lines = [title, '', ...doc.blocks.flatMap((block) => blockLines(block))]
  while (lines[lines.length - 1] === '') lines.pop()
  return lines.join('\n')
}

/** The words a person reads in a document, on one line. */
export function plain(doc: RichTextDocument): string {
  return richTextPlainText(doc, { blockSeparator: ' ' }).replace(/\s+/g, ' ').trim()
}

/**
 * The words a page opens with: what stands before its first heading, or its first block of
 * prose when it starts with a heading. A heading's own words are left out, because run together
 * with the prose under them they read as one broken sentence.
 */
export function opening(doc: RichTextDocument): string {
  const first = doc.blocks.findIndex((block) => block.type !== 'heading')
  if (first === -1) return ''
  const rest = doc.blocks.slice(first)
  const end = rest.findIndex((block) => block.type === 'heading')
  return plain({ ...doc, blocks: end === -1 ? rest : rest.slice(0, end) })
}

export function wordCount(doc: RichTextDocument): number {
  const text = plain(doc)
  return text === '' ? 0 : text.split(' ').length
}

const WORDS_A_MINUTE = 220

/** How long the document takes to read, in whole minutes, never under one. */
export function readingMinutes(doc: RichTextDocument): number {
  return Math.max(1, Math.round(wordCount(doc) / WORDS_A_MINUTE))
}
