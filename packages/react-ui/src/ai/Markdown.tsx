import {
  inlineText,
  type MarkdownBlock,
  markdownEndsInProse,
  markdownHeadingLevel,
  type MarkdownImages,
  markdownImageShown,
  type MarkdownInline,
  markdownShallowestHeading,
  memberAttr,
  parseMarkdown,
} from '@polymorph/react'
import { memo, type ReactNode } from 'react'

import { Link } from '../controls/Link'
import { Code } from '../structure/Code'
import { CodeBlock } from '../structure/CodeBlock'
import { Heading } from '../structure/Heading'
import { Separator } from '../structure/Separator'
import { Skeleton } from '../structure/Skeleton'
import { Table } from '../structure/Table'
import { Text } from '../structure/Text'
import { Citation } from './Citation'
import styles from '@polymorph/recipes/ai/markdown.module.css'
import type { CitationSource } from './sources'

/**
 * Markdown, rendered through the vocabulary (`design/components/markdown.md`).
 *
 * Models write markdown, and chat apps must render it. A generic renderer
 * brings a second type scale, a second code block and a second link style.
 * Markdown maps the model's `##` to this system's `Heading`, its fence to
 * `CodeBlock`, its backticks to `Code`, its pipes to `Table` and its brackets
 * to `Link`. These are the same members as the rest of the screen, under the
 * same theme, with no second stylesheet. The parser, the engine's
 * `parseMarkdown` (`@polymorph/engine/markdown`), names node kinds. This file
 * decides which member renders each kind, and that is its whole job.
 *
 * It tolerates streaming. An open fence renders as a code block of what has
 * arrived, an unclosed `**` renders as two asterisks, and the caret sits at
 * the end of the latest content. The parse reuses the blocks an earlier parse
 * of the same reply closed (`reuse`), and parses the open tail only, and each
 * top-level block is a memoised part, so a closed block is neither parsed nor
 * drawn again while the reply grows.
 *
 * It refuses raw HTML (rendered as its literal text), an address content may
 * not hold (`contentAddress`: a link renders as its label, a picture as its
 * alternative text), and a heading at the page's own level. The reply's
 * shallowest heading is `Heading` level 2, because a reply is content inside a
 * page, never the page. Which pictures it draws is the application's decision
 * (`images`), because a picture is fetched with no press, and a reply a third
 * party steered can name a picture whose address carries what the reader
 * said. A fence's language reaches CodeBlock's `language`, so a reply's code
 * is highlighted in the theme's code colours as any CodeBlock is.
 *
 * No `'use client'` directive, because the render is a pure function of its
 * props. CodeBlock, Citation and Link carry their own directives.
 */

export type MarkdownSize = 'sm' | 'md'

export interface MarkdownProps {
  /** The markdown source received so far. */
  children: string
  /** Whether more is coming, which renders unfinished constructs as text and shows a caret at the end. */
  streaming?: boolean
  /** The body text step (Text's `sm` or `md`), which does not change the heading scale. */
  size?: MarkdownSize
  /**
   * The reply's sources in numbered order, which turn each `[n]` in the prose
   * into a Citation to the nth source (without them, `[n]` stays text).
   */
  sources?: CitationSource[]
  /**
   * Which pictures it draws: every one (`allowed`, the default), none (`refused`), or those
   * whose host is in the list, such as `['images.example.org']`. A picture it does not draw is
   * its alternative text, and is never requested.
   */
  images?: MarkdownImages
}

interface RenderContext {
  size: MarkdownSize
  sources: CitationSource[]
  /** The shallowest heading depth in the reply, which maps to level 2. */
  shallowest: number
  images: MarkdownImages
}

function renderInlines(nodes: MarkdownInline[], context: RenderContext): ReactNode[] {
  return nodes.map((node, index) => {
    switch (node.kind) {
      case 'text':
        return node.text
      case 'code':
        return <Code key={index}>{node.text}</Code>
      case 'strong':
        return <strong key={index}>{renderInlines(node.children, context)}</strong>
      case 'em':
        return <em key={index}>{renderInlines(node.children, context)}</em>
      case 'strike':
        return <s key={index}>{renderInlines(node.children, context)}</s>
      case 'break':
        return <br key={index} />
      case 'link':
        // Link's children must be a string, so emphasis inside a link label is
        // flattened to plain text. A bold link still renders as a link.
        return (
          <Link key={index} href={node.href} external={/^(https?:|mailto:|\/\/)/i.test(node.href)}>
            {inlineText(node.children)}
          </Link>
        )
      case 'image':
        // A model's image is content, not decoration. The alt is the model's
        // own description, and an empty alt marks the image as decorative. A
        // picture the application does not draw is its alt, as text, and the
        // address is never requested. A drawn one sends no referrer, so the
        // host that serves it does not learn which page showed it.
        return markdownImageShown(node.src, context.images) ? (
          <img
            key={index}
            className={styles.image}
            src={node.src}
            alt={node.alt}
            loading="lazy"
            referrerPolicy="no-referrer"
            draggable={false}
          />
        ) : (
          node.alt
        )
      case 'citation': {
        const source = context.sources[node.index - 1]
        return source === undefined ? (
          `[${node.index}]`
        ) : (
          <Citation key={index} index={node.index} source={source} />
        )
      }
    }
  })
}

function renderBlocks(
  blocks: MarkdownBlock[],
  context: RenderContext,
  caret: ReactNode,
): ReactNode[] {
  return blocks.map((block, index) => {
    // The caret goes in the last block that can hold inline content. For a
    // block that cannot (a rule, a table, a fence), it is drawn after the block.
    const last = index === blocks.length - 1
    const tail = last ? caret : null

    switch (block.kind) {
      case 'paragraph':
        return (
          <Text key={index} size={context.size}>
            {renderInlines(block.children, context)}
            {tail}
          </Text>
        )
      case 'heading':
        return (
          <Heading key={index} level={markdownHeadingLevel(block.depth, context.shallowest)}>
            {inlineText(block.children)}
          </Heading>
        )
      case 'code':
        // Copying a partial command is not useful, so the copy button appears
        // only once the fence closes. The fence's info string names the
        // language, which CodeBlock highlights while the fence streams.
        return (
          <CodeBlock key={index} copyable={block.closed} language={block.lang || undefined}>
            {block.text}
          </CodeBlock>
        )
      case 'quote':
        return (
          <blockquote key={index} className={styles.quote}>
            {renderBlocks(block.children, context, tail)}
          </blockquote>
        )
      case 'list': {
        const ListElement = block.ordered ? 'ol' : 'ul'
        return (
          <ListElement
            key={index}
            className={styles.list}
            start={block.ordered && block.start !== 1 ? block.start : undefined}
          >
            {block.items.map((item, position) => (
              <li key={position} className={styles.item}>
                {renderBlocks(item, context, position === block.items.length - 1 ? tail : null)}
              </li>
            ))}
          </ListElement>
        )
      }
      case 'table':
        return (
          <Table key={index}>
            <Table.Head>
              <Table.Row>
                {block.header.map((cell, column) => (
                  <Table.Header key={column} numeric={block.align[column] === 'end'}>
                    {renderInlines(cell, context)}
                  </Table.Header>
                ))}
              </Table.Row>
            </Table.Head>
            <Table.Body>
              {block.rows.map((row, line) => (
                <Table.Row key={line}>
                  {row.map((cell, column) => (
                    <Table.Cell key={column} numeric={block.align[column] === 'end'}>
                      {renderInlines(cell, context)}
                    </Table.Cell>
                  ))}
                </Table.Row>
              ))}
            </Table.Body>
          </Table>
        )
      case 'rule':
        return <Separator key={index} />
    }
  })
}

interface TopBlockProps extends RenderContext {
  block: MarkdownBlock
  /** Whether the streaming caret ends this block. */
  caret: boolean
}

/** Two lists that hold the same items in the same order. */
function sameItems<T>(a: readonly T[], b: readonly T[]): boolean {
  return a.length === b.length && a.every((item, index) => item === b[index])
}

/**
 * One top-level block. A closed block keeps its identity from one parse to the
 * next (`reuse`), so while a reply grows only the open tail is drawn again. The
 * lists are compared by their items, because a caller often writes them as a
 * new array on every render.
 */
const TopBlock = memo(
  function TopBlock({ block, caret, ...context }: TopBlockProps) {
    const tail = caret ? <span className={styles.caret} aria-hidden="true" /> : null
    return <>{renderBlocks([block], context, tail)}</>
  },
  (before, after) =>
    before.block === after.block &&
    before.caret === after.caret &&
    before.size === after.size &&
    before.shallowest === after.shallowest &&
    sameItems(before.sources, after.sources) &&
    (typeof before.images === 'string' || typeof after.images === 'string'
      ? before.images === after.images
      : sameItems(before.images, after.images)),
)

export function Markdown({
  children,
  streaming = false,
  size = 'md',
  sources = [],
  images = 'allowed',
}: MarkdownProps) {
  const blocks = parseMarkdown(children, { citations: sources.length, reuse: true })
  const context: RenderContext = {
    size,
    sources,
    shallowest: markdownShallowestHeading(blocks),
    images,
  }
  const pending = streaming && children.trim() === ''
  const caret = streaming ? <span className={styles.caret} aria-hidden="true" /> : null

  return (
    <div
      className={styles.root}
      data-size={size}
      data-state={streaming ? 'streaming' : undefined}
      data-pending={pending ? '' : undefined}
      aria-busy={streaming ? true : undefined}
      {...memberAttr('Markdown')}
    >
      {pending ? (
        <Skeleton shape="text" textStep={size} width={9} />
      ) : (
        <>
          {blocks.map((block, index) => (
            // Position is the key: a reply only grows at its end, so a block keeps its place.
            <TopBlock
              key={index}
              block={block}
              caret={streaming && index === blocks.length - 1}
              {...context}
            />
          ))}
          {streaming && !markdownEndsInProse(blocks) ? (
            <Text size={size}>
              {''}
              {caret}
            </Text>
          ) : null}
        </>
      )}
    </div>
  )
}
