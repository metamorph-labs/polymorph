import {
  Citation,
  Drawer,
  Heading,
  Highlight,
  Inline,
  Link,
  Separator,
  Stack,
  Text,
} from '@polymorph/react-ui'

import type { Conversation, Message } from '../data/types'
import { marks } from '../logic/search'
import { clip } from '../logic/text'
import { promptOf } from '../logic/tree'
import { paths } from '../router'
import { useApp } from '../state/store'
import { CHAT } from '../words'
import { citedSources } from './Message'

export interface SourcesDrawerProps {
  conversation: Conversation
  /** The reply whose passages are read. Null closes the drawer. */
  message: Message | null
  onClose: () => void
}

/**
 * The passages one reply rests on, read without leaving the conversation: each cited paragraph
 * with the words of the question marked in it, and the paragraph before it for its setting.
 */
export function SourcesDrawer({ conversation, message, onClose }: SourcesDrawerProps) {
  const { state } = useApp()
  const words = CHAT.sourcesDrawer
  const sources = state.sources.filter((source) => source.projectId === conversation.projectId)
  const cited = message === null ? [] : citedSources(message, sources, conversation.projectId)
  const asked = message === null ? '' : (promptOf(conversation, message)?.text ?? '')

  return (
    <Drawer
      open={message !== null}
      onOpenChange={(open) => {
        if (!open) onClose()
      }}
      size="lg"
      title={words.title}
      description={words.description(cited.length)}
      closeLabel={words.close}
    >
      <Stack gap={5}>
        {(message?.cites ?? []).map((cite, index) => {
          const source = sources.find(({ id }) => id === cite.sourceId)
          const link = cited[index]
          const key = `${cite.sourceId}:${cite.paragraph}:${index}`
          if (source === undefined || link === undefined) {
            return (
              <Text key={key} size="sm" tone="secondary">
                {words.removed}
              </Text>
            )
          }
          const before = source.paragraphs[cite.paragraph - 1]
          return (
            <Stack gap={3} key={key}>
              {index === 0 ? null : <Separator />}
              <Inline gap={2} align="center" wrap>
                <Citation index={index + 1} source={link} />
                <Heading level={3}>{source.title}</Heading>
              </Inline>
              <Text size="sm" tone="secondary">
                {`${source.author} · ${source.published} · ${words.paragraph(cite.paragraph + 1)}`}
              </Text>
              {before === undefined ? null : (
                <Text size="sm" tone="secondary">
                  {`${words.before}: ${clip(before, 160)}`}
                </Text>
              )}
              <Text>
                <Highlight
                  text={source.paragraphs[cite.paragraph] ?? ''}
                  ranges={marks(source.paragraphs[cite.paragraph] ?? '', asked)}
                />
              </Text>
              <Link
                href={paths.library(conversation.projectId, source.id, cite.paragraph + 1)}
                variant="standalone"
              >
                {words.open}
              </Link>
            </Stack>
          )
        })}
      </Stack>
    </Drawer>
  )
}
