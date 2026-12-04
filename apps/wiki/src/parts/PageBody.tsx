import { Fragment, type ReactNode } from 'react'

import type { RichTextDocument, RichTextEntity, RichTextRange } from '@polymorph/engine/rich-text'

import {
  Alert,
  Button,
  Citation,
  Code,
  CopyButton,
  Heading,
  Inline,
  RichTextContent,
  Stack,
  Table,
} from '@polymorph/react-ui'

import type { Source, TextSize } from '../data/types'
import { parts, type Part } from '../logic/body'
import { contentHref } from '../router'
import { PAGE } from '../words'
import { withAddresses } from './links'
import { PersonLink } from './Person'

export interface Commenting {
  /** The threads whose anchors are drawn. */
  open: string[]
  active?: string
  onSelect: (threadId: string) => void
  /** The reader chose to comment on words of one prose part. */
  onStart: (part: { start: number; end: number }, range: RichTextRange, text: string) => void
}

export interface PageBodyProps {
  body: RichTextDocument
  sources: Source[]
  size?: TextSize
  /** The address heading links are made from. Absent, headings carry no link control. */
  address?: string
  commenting?: Commenting
}

type Prose = Extract<Part, { kind: 'prose' }>

/** A table cell's text, with what sits between backticks drawn as code. */
function cell(text: string): ReactNode {
  const pieces = text.split('`')
  if (pieces.length < 3) return text
  return pieces.map((piece, index) =>
    index % 2 === 1 ? <Code key={index}>{piece}</Code> : <Fragment key={index}>{piece}</Fragment>,
  )
}

/** The page's entities as members: a person is a link with a preview, a source is a Citation. */
function entityOf(sources: Source[]) {
  return function entity(node: RichTextEntity): ReactNode {
    if (node.kind === 'person') return <PersonLink id={node.id} label={node.label} />
    if (node.kind === 'cite') {
      const index = sources.findIndex((source) => source.id === node.id)
      const source = sources[index]
      if (source === undefined) return undefined
      return (
        <Citation
          index={index + 1}
          source={{
            title: source.title,
            domain: source.origin,
            snippet: source.snippet,
            ...(source.href === undefined ? {} : { href: contentHref(source.href) }),
          }}
        />
      )
    }
    return undefined
  }
}

/**
 * A page's document, drawn part by part: headings a table of contents can point at, prose,
 * tables and callouts. With `commenting`, the prose shows its comment anchors and offers a
 * Comment control at the words the reader selects.
 */
export function PageBody({ body, sources, size = 'md', address, commenting }: PageBodyProps) {
  const entity = entityOf(sources)
  const level = (depth: 1 | 2 | 3) => (depth + 1) as 2 | 3 | 4

  const prose = (part: Prose) => (
    <RichTextContent
      key={part.key}
      value={part.doc}
      size={size}
      entity={entity}
      {...(commenting === undefined
        ? { annotations: [] }
        : {
            annotations: commenting.open,
            ...(commenting.active === undefined ? {} : { activeAnnotation: commenting.active }),
            onAnnotationSelect: commenting.onSelect,
            messages: { selectionBar: PAGE.selection.bar, selectionBarReady: PAGE.selection.ready },
            selectionActions: ({ range, text }) => (
              <Button
                variant="ghost"
                tone="neutral"
                size="sm"
                icon="comment"
                label={PAGE.selection.comment}
                onClick={() => commenting.onStart(part, range, text)}
              />
            ),
          })}
    />
  )

  const draw = (part: Part) => {
    switch (part.kind) {
      case 'heading':
        return (
          <Inline key={part.key} gap={2} align="center">
            <Heading id={part.id} level={level(part.level)}>
              {part.text}
            </Heading>
            {address === undefined ? null : (
              <CopyButton
                size="sm"
                value={`${address}#${part.id}`}
                label={PAGE.copyLink(part.text)}
                copiedLabel={PAGE.copied}
              />
            )}
          </Inline>
        )
      case 'prose':
        return prose(part)
      case 'table':
        return (
          <Table key={part.key} caption={PAGE.tableCaption(part.head.join(', '))}>
            <Table.Head>
              <Table.Row>
                {part.head.map((text, column) => (
                  <Table.Header key={column} numeric={part.numeric[column] === true}>
                    {text}
                  </Table.Header>
                ))}
              </Table.Row>
            </Table.Head>
            <Table.Body>
              {part.rows.map((row, at) => (
                <Table.Row key={at}>
                  {row.map((text, column) => (
                    <Table.Cell key={column} numeric={part.numeric[column] === true}>
                      {cell(text)}
                    </Table.Cell>
                  ))}
                </Table.Row>
              ))}
            </Table.Body>
          </Table>
        )
      case 'callout':
        return (
          <Alert key={part.key} tone={part.tone} title={PAGE.callout[part.title] ?? part.title}>
            <RichTextContent value={part.doc} size="sm" entity={entity} annotations={[]} />
          </Alert>
        )
    }
  }

  // A section is a top-level heading with what follows it, and a deeper heading starts a group
  // inside it, so the space above a heading is wider than the space under it.
  const sections: Part[][][] = []
  for (const part of parts(withAddresses(body))) {
    const top = part.kind === 'heading' && part.level === 1
    if (top || sections.length === 0) sections.push([[part]])
    else if (part.kind === 'heading') sections[sections.length - 1]?.push([part])
    else sections[sections.length - 1]?.at(-1)?.push(part)
  }

  return (
    <Stack gap={8}>
      {sections.map((groups, section) => (
        <Stack key={section} gap={6}>
          {groups.map((group, at) => (
            <Stack key={at} gap={4}>
              {group.map(draw)}
            </Stack>
          ))}
        </Stack>
      ))}
    </Stack>
  )
}
