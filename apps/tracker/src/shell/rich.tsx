import { useMemo, useState } from 'react'

import {
  emptyRichText,
  richTextEntities,
  type RichTextDocument,
  type RichTextEntity,
} from '@polymorph/engine/rich-text'
import {
  Avatar,
  Link,
  RichTextContent,
  type RichTextContentSize,
  type RichTextEntitySource,
} from '@polymorph/react-ui'

import { isOpen, searchIssues } from '../logic/issues'
import { navigate, paths } from '../router'
import { useApp } from '../state/store'
import { WORDS } from '../words'

/** What every formatted field and every drawn document shares: who and what can be named in one. */

/** One empty document, so a controlled field with nothing in it keeps one value. */
export const EMPTY_DOC = emptyRichText()

/**
 * The two lists a formatted field suggests from: teammates after `@`, issues after `#`. The issue
 * list is searched by the app, because the workspace holds hundreds.
 */
export function useEntitySources(): RichTextEntitySource[] {
  const { state } = useApp()
  const [query, setQuery] = useState('')
  return useMemo(() => {
    const found =
      query.trim() === ''
        ? state.issues
            .filter(isOpen)
            .toSorted((a, b) => b.updatedAt.localeCompare(a.updatedAt))
            .slice(0, 8)
        : searchIssues(state.issues, query, 8)
    return [
      {
        kind: 'user',
        trigger: '@',
        label: WORDS.issue.comments.people,
        options: state.people.map((person) => ({
          id: person.id,
          label: person.name,
          description: person.role,
          leading: <Avatar name={person.name} size="sm" />,
        })),
      },
      {
        kind: 'issue',
        trigger: '#',
        label: WORDS.issue.comments.issuesGroup,
        filter: false,
        onQueryChange: setQuery,
        options: found.map((issue) => ({
          id: issue.id,
          label: issue.title,
          description: issue.id,
          entityLabel: issue.id,
        })),
      },
    ]
  }, [state.people, state.issues, query])
}

/** A mention as a link to the person, and an issue's key as a link to the issue. */
function entityLink(entity: RichTextEntity) {
  if (entity.kind === 'user') return <Link href={paths.person(entity.id)}>{entity.label}</Link>
  if (entity.kind === 'issue') return <Link href={paths.issue(entity.id)}>{entity.label}</Link>
  return entity.label
}

export interface RichProps {
  value: RichTextDocument
  size?: RichTextContentSize
}

/** A stored document, with its mentions and issue keys as links. */
export function Rich({ value, size = 'md' }: RichProps) {
  return (
    <RichTextContent
      value={value}
      size={size}
      headingLevel={3}
      entity={entityLink}
      onNavigate={navigate}
    />
  )
}

/** The ids of the people a document mentions, each once. */
export function mentionedIn(value: RichTextDocument): string[] {
  return [
    ...new Set(
      richTextEntities(value)
        .filter((entity) => entity.kind === 'user')
        .map((entity) => entity.id),
    ),
  ]
}
