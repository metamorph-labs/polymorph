import type { MenuEntry, MenuLeafEntry } from '@polymorph/react-ui'

import type { Conversation, Label, Place } from '../data/types'
import { whenText } from '../format'
import { isUnread, type Change } from '../logic/mailbox'
import { presets } from '../logic/when'
import { MAIL } from '../words'

export interface EntryHandlers {
  onChange: (change: Change) => void
  /** Deletes for good. Offered only in the trash. */
  onPurge: () => void
  /** Opens the conversation, where the menu is on a row. */
  onOpen?: () => void
  onAnswer?: (mode: 'reply' | 'replyAll' | 'forward') => void
}

const PLACES: readonly Place[] = ['inbox', 'archive', 'trash']

/**
 * The commands for one conversation or several, as a menu lists them. The list's context menu
 * and the thread's own menu read the same entries, so a command is never in only one of them.
 */
export function triageEntries(
  conversations: readonly Conversation[],
  labels: readonly Label[],
  now: string,
  { onChange, onPurge, onOpen, onAnswer }: EntryHandlers,
): MenuEntry[] {
  const words = MAIL.act
  const [first] = conversations
  if (first === undefined) return []
  const trashed = conversations.every((held) => held.place === 'trash')
  const archived = conversations.every((held) => held.place === 'archive')
  const unread = conversations.some(isUnread)
  const starred = conversations.every((held) => held.starred)
  const snoozed = conversations.every((held) => held.snoozedUntil !== undefined)

  const open: MenuEntry[] =
    onOpen === undefined
      ? []
      : [{ label: words.open, icon: 'mail', onSelect: onOpen }, { kind: 'separator' }]
  const answer: MenuEntry[] =
    onAnswer === undefined || trashed
      ? []
      : [
          { label: words.reply, icon: 'back', kbd: 'R', onSelect: () => onAnswer('reply') },
          { label: words.replyAll, kbd: 'A', onSelect: () => onAnswer('replyAll') },
          { label: words.forward, icon: 'forward', kbd: 'F', onSelect: () => onAnswer('forward') },
          { kind: 'separator' },
        ]

  if (trashed) {
    return [
      ...open,
      {
        label: words.restore,
        icon: 'inbox',
        onSelect: () => onChange({ kind: 'move', place: 'inbox' }),
      },
      { kind: 'separator' },
      { label: words.forever, icon: 'delete', tone: 'danger', onSelect: onPurge },
    ]
  }

  const snooze: MenuLeafEntry[] = [
    ...presets(now).map((preset): MenuLeafEntry => ({
      label: `${MAIL.snooze[preset.id]} (${whenText(preset.at)})`,
      onSelect: () => onChange({ kind: 'snooze', until: preset.at }),
    })),
    ...(snoozed
      ? ([
          { kind: 'separator' },
          { label: words.unsnooze, onSelect: () => onChange({ kind: 'snooze', until: null }) },
        ] satisfies MenuLeafEntry[])
      : []),
  ]

  return [
    ...open,
    ...answer,
    archived
      ? {
          label: words.toInbox,
          icon: 'inbox',
          onSelect: () => onChange({ kind: 'move', place: 'inbox' }),
        }
      : {
          label: words.archive,
          icon: 'archive',
          kbd: 'E',
          onSelect: () => onChange({ kind: 'move', place: 'archive' }),
        },
    {
      label: unread ? words.read : words.unread,
      icon: unread ? 'confirm' : 'mail',
      kbd: 'U',
      onSelect: () => onChange({ kind: 'read', read: unread }),
    },
    {
      label: starred ? words.unstar : words.star,
      icon: 'favorite',
      kbd: 'S',
      onSelect: () => onChange({ kind: 'star', starred: !starred }),
    },
    { kind: 'submenu', label: words.snooze, icon: 'time', items: snooze },
    {
      kind: 'submenu',
      label: words.label,
      icon: 'tag',
      disabled: labels.length === 0,
      items: labels.map((label) => {
        const on = conversations.every((held) => held.labels.includes(label.id))
        return {
          kind: 'checkbox',
          label: label.name,
          checked: on,
          onCheckedChange: (checked: boolean) =>
            onChange({ kind: 'label', labelId: label.id, on: checked }),
        } satisfies MenuLeafEntry
      }),
    },
    {
      kind: 'submenu',
      label: words.move,
      icon: 'folder',
      items: PLACES.filter((place) => place !== 'trash').map((place) => ({
        label: MAIL.places[place],
        disabled: conversations.every((held) => held.place === place),
        onSelect: () => onChange({ kind: 'move', place }),
      })),
    },
    { kind: 'separator' },
    {
      label: words.remove,
      icon: 'delete',
      kbd: '#',
      tone: 'danger',
      onSelect: () => onChange({ kind: 'move', place: 'trash' }),
    },
  ]
}
