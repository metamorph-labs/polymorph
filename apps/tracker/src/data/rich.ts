import {
  RICH_TEXT_FORMAT,
  type RichTextBlock,
  type RichTextDocument,
  type RichTextEntity,
  type RichTextInline,
} from '@polymorph/engine/rich-text'

/** Short builders for the documents the seed and the templates write. */

type Part = string | RichTextInline

const inline = (parts: Part[]): RichTextInline[] =>
  parts.map((part) => (typeof part === 'string' ? { type: 'text', text: part } : part))

export const doc = (...blocks: RichTextBlock[]): RichTextDocument => ({
  format: RICH_TEXT_FORMAT,
  blocks,
})

export const para = (...parts: Part[]): RichTextBlock => ({
  type: 'paragraph',
  content: inline(parts),
})

export const heading = (text: string): RichTextBlock => ({
  type: 'heading',
  level: 1,
  content: [{ type: 'text', text }],
})

export const list = (ordered: boolean, ...items: string[]): RichTextBlock => ({
  type: 'list',
  ordered,
  items: items.map((item) => ({ type: 'listItem', content: [para(item)] })),
})

export const quote = (text: string): RichTextBlock => ({
  type: 'blockquote',
  content: [para(text)],
})

export const codeBlock = (text: string, language?: string): RichTextBlock =>
  language === undefined ? { type: 'codeBlock', text } : { type: 'codeBlock', text, language }

export const bold = (text: string): RichTextInline => ({
  type: 'text',
  text,
  marks: [{ type: 'bold' }],
})

export const code = (text: string): RichTextInline => ({
  type: 'text',
  text,
  marks: [{ type: 'code' }],
})

/** A mention of a person, drawn as `@Name`. */
export const mention = (id: string, name: string): RichTextEntity => ({
  type: 'entity',
  kind: 'user',
  id,
  label: `@${name}`,
})

/** A reference to an issue, drawn as its key. */
export const issueRef = (id: string): RichTextEntity => ({
  type: 'entity',
  kind: 'issue',
  id,
  label: id,
})
