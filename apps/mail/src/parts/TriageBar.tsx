import { useState } from 'react'

import {
  Button,
  Checkbox,
  ConfirmDialog,
  Inline,
  Link,
  Menu,
  Popover,
  Stack,
  Text,
  type CheckedState,
} from '@polymorph/react-ui'

import type { Conversation, Label } from '../data/types'
import { isUnread, type Change } from '../logic/mailbox'
import { paths } from '../router'
import { MAIL } from '../words'
import { WhenPicker } from './WhenPicker'

/** The pickers a bar can have open. A key opens one from the page. */
export type Picker = 'snooze' | 'label' | 'move'

export interface TriageBarProps {
  /** The conversations the bar acts on: the open one, or the ticked ones. */
  conversations: readonly Conversation[]
  labels: readonly Label[]
  now: string
  picker: Picker | null
  onPicker: (picker: Picker | null) => void
  onChange: (change: Change) => void
  onPurge: () => void
  /** Draws the star toggle. It is for one conversation. */
  star?: boolean
}

/**
 * The acts on mail as a row of controls: archive, delete, read, star, snooze, label, move. The
 * thread draws it for the open conversation and the selection bar for the ticked ones. In the
 * trash it offers to restore or to delete for good.
 */
export function TriageBar({
  conversations,
  labels,
  now,
  picker,
  onPicker,
  onChange,
  onPurge,
  star = false,
}: TriageBarProps) {
  const [purging, setPurging] = useState(false)
  const words = MAIL.act
  const count = conversations.length
  const trashed = conversations.every((held) => held.place === 'trash')
  const archived = conversations.every((held) => held.place === 'archive')
  const unread = conversations.some(isUnread)
  const starred = conversations.every((held) => held.starred)
  const snoozed = count > 0 && conversations.every((held) => held.snoozedUntil !== undefined)
  const toggle = (name: Picker) => (open: boolean) => onPicker(open ? name : null)

  if (trashed) {
    return (
      <Inline gap={2} align="center" wrap>
        <Button
          variant="ghost"
          tone="neutral"
          size="sm"
          icon="inbox"
          label={words.restore}
          onClick={() => onChange({ kind: 'move', place: 'inbox' })}
        />
        <Button
          variant="ghost"
          tone="danger"
          size="sm"
          icon="delete"
          label={words.forever}
          onClick={() => setPurging(true)}
        />
        <ConfirmDialog
          title={MAIL.forever.title(count)}
          description={MAIL.forever.description}
          confirmLabel={MAIL.forever.confirm}
          cancelLabel={MAIL.forever.cancel}
          tone="danger"
          open={purging}
          onOpenChange={setPurging}
          onConfirm={onPurge}
        />
      </Inline>
    )
  }

  const checked = (label: Label): CheckedState => {
    const carrying = conversations.filter((held) => held.labels.includes(label.id)).length
    return carrying === 0 ? false : carrying === count ? true : 'indeterminate'
  }

  return (
    <Inline gap={1} align="center" wrap>
      {archived ? (
        <Button
          variant="ghost"
          tone="neutral"
          size="sm"
          iconOnly
          icon="inbox"
          label={words.toInbox}
          onClick={() => onChange({ kind: 'move', place: 'inbox' })}
        />
      ) : (
        <Button
          variant="ghost"
          tone="neutral"
          size="sm"
          iconOnly
          icon="archive"
          label={words.archive}
          onClick={() => onChange({ kind: 'move', place: 'archive' })}
        />
      )}
      <Button
        variant="ghost"
        tone="neutral"
        size="sm"
        iconOnly
        icon="delete"
        label={words.remove}
        onClick={() => onChange({ kind: 'move', place: 'trash' })}
      />
      <Button
        variant="ghost"
        tone="neutral"
        size="sm"
        iconOnly
        icon={unread ? 'confirm' : 'mail'}
        label={unread ? words.read : words.unread}
        onClick={() => onChange({ kind: 'read', read: unread })}
      />
      {star ? (
        <Button
          variant="ghost"
          tone="neutral"
          size="sm"
          iconOnly
          icon="favorite"
          pressed={starred}
          label={words.star}
          onClick={() => onChange({ kind: 'star', starred: !starred })}
        />
      ) : null}
      <Popover
        label={MAIL.snooze.title}
        open={picker === 'snooze'}
        onOpenChange={toggle('snooze')}
        align="end"
        trigger={
          <Button
            variant="ghost"
            tone="neutral"
            size="sm"
            iconOnly
            icon="time"
            label={words.snooze}
          />
        }
      >
        <Stack gap={3}>
          <WhenPicker
            now={now}
            words={MAIL.snooze}
            label={MAIL.snooze.title}
            onPick={(until) => {
              onPicker(null)
              onChange({ kind: 'snooze', until })
            }}
          />
          {snoozed ? (
            <Button
              variant="ghost"
              tone="neutral"
              size="sm"
              label={words.unsnooze}
              onClick={() => {
                onPicker(null)
                onChange({ kind: 'snooze', until: null })
              }}
            />
          ) : null}
        </Stack>
      </Popover>
      <Popover
        label={MAIL.labels.title}
        open={picker === 'label'}
        onOpenChange={toggle('label')}
        align="end"
        trigger={
          <Button
            variant="ghost"
            tone="neutral"
            size="sm"
            iconOnly
            icon="tag"
            label={words.label}
          />
        }
      >
        <Stack gap={3}>
          {labels.length === 0 ? <Text tone="secondary">{MAIL.labels.none}</Text> : null}
          <Stack gap={2}>
            {labels.map((label) => (
              <Checkbox
                key={label.id}
                label={label.name}
                checked={checked(label)}
                onCheckedChange={(on) =>
                  onChange({ kind: 'label', labelId: label.id, on: on === true })
                }
              />
            ))}
          </Stack>
          <Link href={paths.settings('labels')} variant="standalone">
            {MAIL.labels.manage}
          </Link>
        </Stack>
      </Popover>
      <Menu
        open={picker === 'move'}
        onOpenChange={toggle('move')}
        align="end"
        trigger={
          <Button
            variant="ghost"
            tone="neutral"
            size="sm"
            iconOnly
            icon="folder"
            label={words.move}
          />
        }
        items={[
          { kind: 'label', label: words.move },
          {
            label: MAIL.places.inbox,
            icon: 'inbox',
            disabled: conversations.every((held) => held.place === 'inbox' && !snoozed),
            onSelect: () => onChange({ kind: 'move', place: 'inbox' }),
          },
          {
            label: MAIL.places.archive,
            icon: 'archive',
            disabled: archived,
            onSelect: () => onChange({ kind: 'move', place: 'archive' }),
          },
          {
            label: MAIL.places.trash,
            icon: 'delete',
            onSelect: () => onChange({ kind: 'move', place: 'trash' }),
          },
        ]}
      />
    </Inline>
  )
}
