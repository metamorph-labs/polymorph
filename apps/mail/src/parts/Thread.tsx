import { useEffect, useState, type ReactNode } from 'react'

import {
  Alert,
  AttachmentChip,
  Avatar,
  Badge,
  Button,
  Card,
  Collapsible,
  Grid,
  Heading,
  HoverCard,
  Image,
  Inline,
  Lightbox,
  Link,
  Menu,
  RelativeTime,
  RichTextContent,
  Skeleton,
  Stack,
  Text,
  type IconRole,
} from '@polymorph/react-ui'

import { pictureOf } from '../art/pictures'
import type { Attachment, AttachmentKind, Conversation, Message, Party } from '../data/types'
import { LOCALE, fullTime, whenText } from '../format'
import { isMine } from '../logic/mailbox'
import { navigate, paths } from '../router'
import { useCommands } from '../state/commands'
import { myAddresses, useMail } from '../state/store'
import { MAIL } from '../words'
import { Composer } from './Composer'

const KIND_ICON: Record<AttachmentKind, IconRole> = {
  picture: 'visible',
  pdf: 'document',
  sheet: 'table',
  document: 'document',
  archive: 'folder',
  calendar: 'calendar',
}

/** How many of the newest messages a long conversation shows before the fold. */
const SHOWN = 3

interface PersonProps {
  party: Party
}

/**
 * A person's name. For a contact it links to their page and previews them on hover or focus. For
 * anyone else it links to the mail they have sent, and the preview says they are not a contact.
 */
export function Person({ party }: PersonProps) {
  const { state } = useMail()
  const contact = state.contacts.find(
    (held) => held.email.toLowerCase() === party.email.toLowerCase(),
  )
  const mine = myAddresses(state).some((email) => email.toLowerCase() === party.email.toLowerCase())
  if (mine) return <Text>{party.name}</Text>
  return (
    <HoverCard
      align="start"
      content={
        <Inline gap={3} align="start">
          <Avatar name={party.name} size="lg" />
          <Stack gap={1}>
            <Text>{contact?.name ?? party.name}</Text>
            <Text size="sm" tone="secondary">
              {party.email}
            </Text>
            <Text size="sm" tone="secondary">
              {contact === undefined
                ? MAIL.thread.notContact
                : [contact.role, contact.company].filter((part) => part !== '').join(', ')}
            </Text>
          </Stack>
        </Inline>
      }
    >
      <Link
        href={
          contact === undefined
            ? `${paths.search}?from=${encodeURIComponent(party.email)}`
            : paths.contact(contact.id)
        }
        variant="standalone"
      >
        {party.name}
      </Link>
    </HoverCard>
  )
}

interface FilesProps {
  attachments: readonly Attachment[]
}

/** A message's files: each picture as a thumbnail that opens large, each other file as a chip. */
function Files({ attachments }: FilesProps) {
  const [open, setOpen] = useState(false)
  const [index, setIndex] = useState(0)
  if (attachments.length === 0) return null
  const pictures = attachments.flatMap((attachment) => {
    const picture = attachment.art === undefined ? undefined : pictureOf(attachment.art)
    return picture === undefined
      ? []
      : [{ attachment, src: picture.src, alt: attachment.alt ?? picture.alt ?? attachment.name }]
  })
  const files = attachments.filter(
    (attachment) => !pictures.some((picture) => picture.attachment.id === attachment.id),
  )

  return (
    <Stack gap={3}>
      <Text size="sm" tone="secondary">
        {MAIL.thread.attachments(attachments.length)}
      </Text>
      {pictures.length === 0 ? null : (
        <>
          <Grid columns={pictures.length === 1 ? 2 : 3} gap={3}>
            {pictures.map((picture, at) => (
              <Image
                key={picture.attachment.id}
                src={picture.src}
                alt={picture.alt}
                aspectRatio={3 / 2}
                fit="cover"
                onClick={() => {
                  setIndex(at)
                  setOpen(true)
                }}
              />
            ))}
          </Grid>
          <Lightbox
            label={MAIL.thread.pictures}
            images={pictures.map(({ src, alt }) => ({ src, alt }))}
            open={open}
            onOpenChange={setOpen}
            index={index}
            onIndexChange={setIndex}
          />
        </>
      )}
      {files.length === 0 && pictures.length === 0 ? null : (
        <Inline gap={2} wrap>
          {[...pictures.map((picture) => picture.attachment), ...files].map((attachment) => (
            <AttachmentChip
              key={attachment.id}
              name={attachment.name}
              size={attachment.size}
              icon={KIND_ICON[attachment.kind]}
            />
          ))}
        </Inline>
      )}
    </Stack>
  )
}

interface MessageCardProps {
  conversation: Conversation
  message: Message
}

function names(parties: readonly Party[], mine: readonly string[]): string {
  return parties
    .map((party) =>
      mine.some((email) => email.toLowerCase() === party.email.toLowerCase())
        ? MAIL.thread.me
        : party.name,
    )
    .join(', ')
}

/** One message: who it is from and to, when, its text, what it quotes and its files. */
function MessageCard({ conversation, message }: MessageCardProps) {
  const { state, dispatch, clock } = useMail()
  const commands = useCommands()
  const mine = myAddresses(state)
  const words = MAIL.thread
  const away = message.id.endsWith('-away')

  return (
    <Card as="article">
      <Stack gap={4}>
        <Inline gap={3} align="start" justify="between">
          <Inline gap={3} align="start">
            <Avatar name={message.from.name} />
            <Stack gap={1}>
              <Inline gap={2} align="center" wrap>
                <Person party={message.from} />
                {message.state === 'sending' ? <Badge tone="info">{words.sending}</Badge> : null}
                {away ? <Badge>{words.autoReply}</Badge> : null}
              </Inline>
              <Text size="sm" tone="secondary">
                {words.to(names(message.to, mine))}
                {message.cc.length === 0 ? '' : `, ${words.cc(names(message.cc, mine))}`}
              </Text>
              <Text size="sm" tone="secondary">
                <RelativeTime value={message.at} mode="both" locale={LOCALE} />
              </Text>
            </Stack>
          </Inline>
          {message.state === 'scheduled' || conversation.place === 'trash' ? null : (
            <Menu
              align="end"
              trigger={
                <Button
                  variant="ghost"
                  tone="neutral"
                  size="sm"
                  iconOnly
                  icon="overflow"
                  label={words.messageMore(message.from.name)}
                />
              }
              items={[
                {
                  label: MAIL.act.reply,
                  icon: 'back',
                  onSelect: () => commands.answer(conversation, 'reply', message.id),
                },
                {
                  label: MAIL.act.replyAll,
                  onSelect: () => commands.answer(conversation, 'replyAll', message.id),
                },
                {
                  label: MAIL.act.forward,
                  icon: 'forward',
                  onSelect: () => commands.answer(conversation, 'forward', message.id),
                },
                ...(isMine(message)
                  ? []
                  : [
                      { kind: 'separator' as const },
                      {
                        label: words.writeTo,
                        icon: 'edit' as const,
                        onSelect: () => commands.compose([message.from]),
                      },
                    ]),
              ]}
            />
          )}
        </Inline>
        {message.state === 'scheduled' && message.sendAt !== undefined ? (
          <Alert
            tone="info"
            title={words.scheduledFor(whenText(message.sendAt))}
            action={
              <Button
                variant="outline"
                tone="neutral"
                size="sm"
                label={words.sendNow}
                onClick={() => dispatch({ type: 'deliver', messageId: message.id, at: clock() })}
              />
            }
            secondaryAction={
              <Button
                variant="ghost"
                tone="neutral"
                size="sm"
                label={words.cancelSend}
                onClick={() => {
                  commands.unsend(message.id)
                  navigate(paths.compose(message.id.replace(/^m-/, '')))
                }}
              />
            }
          />
        ) : null}
        <RichTextContent value={message.body} headingLevel={3} />
        {message.quoted === undefined ? null : (
          <Collapsible label={words.quoted}>
            <Stack gap={2} p={3}>
              <Text size="sm" tone="secondary">
                {words.wrote(message.quoted.from.name, fullTime(message.quoted.at))}
              </Text>
              <RichTextContent value={message.quoted.body} size="sm" headingLevel={4} />
            </Stack>
          </Collapsible>
        )}
        <Files attachments={message.attachments} />
      </Stack>
    </Card>
  )
}

export interface ThreadProps {
  conversation: Conversation
  /** Draws the subject as a heading. A page that has the subject as its title passes false. */
  heading?: boolean
  /** The acts on the conversation, drawn beside the subject. */
  toolbar?: ReactNode
}

/**
 * One conversation: its subject and labels, its messages oldest first with the older ones of a
 * long conversation folded away, and the way to answer. A draft in the conversation is open
 * under the messages.
 */
export function Thread({ conversation, heading = true, toolbar }: ThreadProps) {
  const { state, dispatch, pace } = useMail()
  const commands = useCommands()
  const words = MAIL.thread
  const [retrying, setRetrying] = useState(false)

  useEffect(() => {
    if (!retrying) return undefined
    const timer = setTimeout(() => {
      dispatch({ type: 'retry', id: conversation.id })
      setRetrying(false)
    }, pace.loadMs)
    return () => clearTimeout(timer)
  }, [retrying, conversation.id, dispatch, pace.loadMs])

  const labels = state.labels.filter((label) => conversation.labels.includes(label.id))
  const draft = state.drafts.find((held) => held.conversationId === conversation.id)
  const trashed = conversation.place === 'trash'
  const messages = conversation.messages
  const unreadFrom = messages.findIndex((message) => message.state === 'received' && !message.read)
  const foldBefore = Math.min(
    messages.length - SHOWN,
    unreadFrom === -1 ? messages.length : unreadFrom,
  )
  const folded = foldBefore >= 2 ? messages.slice(0, foldBefore) : []
  const shown = messages.slice(folded.length)
  const last = messages[messages.length - 1]
  const others = new Set(
    messages.flatMap((message) => [message.from, ...message.to, ...message.cc]).map((p) => p.email),
  )

  return (
    <Stack gap={5} p={2}>
      <Stack gap={3}>
        <Inline gap={3} align="start" justify="between" wrap>
          {heading ? <Heading level={2}>{conversation.subject}</Heading> : null}
          {toolbar}
        </Inline>
        <Inline gap={2} align="center" wrap>
          <Text size="sm" tone="secondary">
            {words.messages(messages.length)}
          </Text>
          {labels.map((label) => (
            <Badge key={label.id} tone={label.tone} variant="soft">
              {label.name}
            </Badge>
          ))}
          {conversation.returned === true ? (
            <Badge tone="warning" icon="time">
              {MAIL.row.returned}
            </Badge>
          ) : null}
        </Inline>
      </Stack>

      {trashed ? <Alert tone="warning">{words.trashNotice}</Alert> : null}
      {conversation.snoozedUntil === undefined ? null : (
        <Alert tone="info">{words.snoozeNotice(whenText(conversation.snoozedUntil))}</Alert>
      )}

      {conversation.fails === true ? (
        retrying ? (
          <Stack gap={3}>
            <Skeleton shape="text" width="half" label={words.retrying} />
            <Skeleton shape="rect" aspectRatio={4} />
          </Stack>
        ) : (
          <Alert
            tone="danger"
            title={words.failTitle}
            action={
              <Button
                variant="outline"
                tone="neutral"
                size="sm"
                icon="refresh"
                label={words.retry}
                onClick={() => setRetrying(true)}
              />
            }
          >
            {words.failBody}
          </Alert>
        )
      ) : (
        <>
          {folded.length === 0 ? null : (
            <Collapsible label={words.earlier(folded.length)}>
              <Stack gap={4}>
                {folded.map((message) => (
                  <MessageCard key={message.id} conversation={conversation} message={message} />
                ))}
              </Stack>
            </Collapsible>
          )}
          {shown.map((message) => (
            <MessageCard key={message.id} conversation={conversation} message={message} />
          ))}
          {trashed ? null : draft !== undefined ? (
            <Composer key={draft.id} draft={draft} />
          ) : (
            <Inline gap={2} wrap>
              <Button
                variant="soft"
                icon="back"
                label={MAIL.act.reply}
                onClick={() => commands.answer(conversation, 'reply')}
              />
              {others.size > 2 && last !== undefined ? (
                <Button
                  variant="outline"
                  tone="neutral"
                  label={MAIL.act.replyAll}
                  onClick={() => commands.answer(conversation, 'replyAll')}
                />
              ) : null}
              <Button
                variant="outline"
                tone="neutral"
                icon="forward"
                label={MAIL.act.forward}
                onClick={() => commands.answer(conversation, 'forward')}
              />
            </Inline>
          )}
        </>
      )}
    </Stack>
  )
}
