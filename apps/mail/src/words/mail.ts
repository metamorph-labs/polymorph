import type { Place } from '../data/types'

/** The words of the mailbox: the list, the thread, what each act says it did. */
export const MAIL = {
  listLabel: 'Conversations',
  back: 'Back to the list',
  refresh: 'Check for mail',
  description: {
    inbox: (unread: number, total: number) =>
      total === 0
        ? 'Nothing waiting.'
        : unread === 0
          ? `${total} conversations, all read.`
          : `${unread} unread of ${total} conversations.`,
    count: (total: number) =>
      total === 0 ? 'Nothing here.' : total === 1 ? '1 conversation.' : `${total} conversations.`,
    drafts: (total: number) =>
      total === 0 ? 'Nothing half written.' : total === 1 ? '1 draft.' : `${total} drafts.`,
  },
  account: {
    label: 'Show mail for',
    all: 'Both addresses',
  },
  row: {
    count: (people: string, count: number) => (count > 1 ? `${people} (${count})` : people),
    line: (people: string, text: string) => `${people} · ${text}`,
    unread: 'Unread',
    draft: 'Draft',
    scheduled: 'Scheduled',
    snoozed: 'Snoozed',
    returned: 'Back from snooze',
    attachment: 'Has attachments',
    starred: 'Starred',
    select: (subject: string) => `Select “${subject}”`,
    selectAll: 'Select every conversation shown',
    loading: 'Loading your mail',
    noSubject: '(no subject)',
    toNobody: 'No recipient yet',
    draftLine: (to: string, text: string) => (text === '' ? to : `${to} · ${text}`),
  },
  more: {
    label: 'More conversations',
    more: 'Show more',
    end: 'That is everything.',
    position: (shown: number, total: number) => `Showing ${shown} of ${total}`,
  },
  empty: {
    pick: {
      title: 'Nothing open',
      description: 'Pick a conversation to read it here. Press J and K to move through the list.',
    },
    inbox: { title: 'Inbox zero', description: 'Nothing is waiting for you. Enjoy it.' },
    starred: {
      title: 'No starred mail',
      description: 'Star a conversation to keep it one press away.',
    },
    snoozed: {
      title: 'Nothing snoozed',
      description: 'Snooze a conversation and it comes back to the inbox when you asked.',
    },
    drafts: {
      title: 'No drafts',
      description: 'A message you start is saved here until you send it.',
    },
    scheduled: {
      title: 'Nothing scheduled',
      description: 'Choose “Send later” when you write, and the message waits here.',
    },
    sent: { title: 'Nothing sent yet', description: 'Messages you send are kept here.' },
    archive: {
      title: 'The archive is empty',
      description: 'Archive a conversation to clear it from the inbox without deleting it.',
    },
    trash: { title: 'The trash is empty', description: 'Deleted conversations wait here.' },
    all: { title: 'No mail at all', description: 'This mailbox has nothing in it yet.' },
    label: {
      title: 'Nothing under this label',
      description: 'Label a conversation and it shows up here.',
    },
    compose: 'Write a message',
    otherAccount: 'Show both addresses',
  },
  bar: {
    label: 'Selected conversations',
    selected: (count: number) => (count === 1 ? '1 selected' : `${count} selected`),
    clear: 'Clear the selection',
  },
  act: {
    archive: 'Archive',
    toInbox: 'Move to inbox',
    remove: 'Delete',
    restore: 'Restore',
    forever: 'Delete forever',
    read: 'Mark as read',
    unread: 'Mark as unread',
    star: 'Star',
    unstar: 'Remove star',
    snooze: 'Snooze',
    unsnooze: 'End snooze',
    label: 'Label',
    move: 'Move to',
    more: 'More',
    reply: 'Reply',
    replyAll: 'Reply to all',
    forward: 'Forward',
    open: 'Open',
    openPage: 'Open as a page',
    emptyTrash: 'Empty the trash',
  },
  places: { inbox: 'Inbox', archive: 'Archive', trash: 'Trash' } satisfies Record<Place, string>,
  done: {
    undo: 'Undo',
    undone: 'Undone',
    archived: (count: number) => (count === 1 ? 'Archived' : `${count} conversations archived`),
    toInbox: (count: number) =>
      count === 1 ? 'Moved to the inbox' : `${count} conversations moved to the inbox`,
    trashed: (count: number) =>
      count === 1 ? 'Moved to the trash' : `${count} conversations moved to the trash`,
    read: (count: number) => (count === 1 ? 'Marked as read' : `${count} marked as read`),
    unread: (count: number) => (count === 1 ? 'Marked as unread' : `${count} marked as unread`),
    starred: (count: number) => (count === 1 ? 'Starred' : `${count} starred`),
    unstarred: (count: number) => (count === 1 ? 'Star removed' : `${count} stars removed`),
    snoozed: (count: number, until: string) =>
      count === 1 ? `Snoozed until ${until}` : `${count} snoozed until ${until}`,
    unsnoozed: 'Back in the inbox',
    labelled: (count: number, label: string) =>
      count === 1 ? `Labelled ${label}` : `${count} labelled ${label}`,
    unlabelled: (count: number, label: string) =>
      count === 1 ? `${label} removed` : `${label} removed from ${count}`,
    purged: (count: number) =>
      count === 1 ? 'Deleted for good' : `${count} conversations deleted for good`,
    nothingNew: 'No new mail',
    checked: (count: number) => (count === 1 ? '1 new message' : `${count} new messages`),
  },
  forever: {
    title: (count: number) =>
      count === 1
        ? 'Delete this conversation for good?'
        : `Delete ${count} conversations for good?`,
    description: 'It cannot be brought back after this.',
    confirm: 'Delete forever',
    cancel: 'Keep it',
    emptyTitle: 'Empty the trash?',
    emptyDescription: (count: number) =>
      count === 1
        ? 'The 1 conversation in the trash is deleted for good.'
        : `All ${count} conversations in the trash are deleted for good.`,
    emptyConfirm: 'Empty the trash',
  },
  snooze: {
    title: 'Snooze until',
    laterToday: 'Later today',
    tomorrow: 'Tomorrow morning',
    weekend: 'This weekend',
    nextWeek: 'Next week',
    custom: 'Pick a date and time',
    date: 'Date',
    time: 'Time',
    apply: 'Snooze',
    past: 'Choose a moment that is still to come.',
    until: (when: string) => `Snoozed until ${when}`,
  },
  labels: {
    title: 'Labels',
    none: 'No labels yet. Make one in Settings.',
    manage: 'Manage labels',
    of: (subject: string) => `Labels on “${subject}”`,
  },
  thread: {
    messages: (count: number) => (count === 1 ? '1 message' : `${count} messages`),
    earlier: (count: number) => (count === 1 ? '1 earlier message' : `${count} earlier messages`),
    to: (names: string) => `to ${names}`,
    cc: (names: string) => `cc ${names}`,
    me: 'me',
    quoted: 'Quoted text',
    wrote: (name: string, when: string) => `${name} wrote on ${when}:`,
    attachments: (count: number) => (count === 1 ? '1 attachment' : `${count} attachments`),
    pictures: 'Pictures',
    openPicture: (name: string) => `Open ${name}`,
    sending: 'Sending',
    scheduledFor: (when: string) => `Scheduled for ${when}`,
    sendNow: 'Send now',
    cancelSend: 'Cancel and edit',
    autoReply: 'Out-of-office reply',
    messageMore: (name: string) => `More for the message from ${name}`,
    viewContact: 'View contact',
    addContact: 'Add to contacts',
    writeTo: 'Write a message',
    notContact: 'Not in your contacts',
    failTitle: 'This conversation did not load',
    failBody: 'The connection dropped while the messages were on their way. Nothing is lost.',
    retry: 'Try again',
    retrying: 'Loading the conversation',
    missingTitle: 'This conversation is not here',
    missingBody: 'It may have been deleted for good, or the link may be wrong.',
    trashNotice: 'This conversation is in the trash.',
    snoozeNotice: (when: string) => `Snoozed until ${when}.`,
    back: 'Back',
    draftNotice: 'You have a draft in this conversation.',
  },
} as const
