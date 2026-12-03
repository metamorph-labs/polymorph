import type { AfterArchive, FilterAction, FilterField, LabelTone } from '../data/types'
import type { SettingsSection } from '../router'

const conversations = (count: number): string =>
  count === 1 ? '1 conversation' : `${count} conversations`

/** The words of the four settings pages and the links between them. */
export const SETTINGS = {
  nav: {
    label: 'Settings sections',
    sections: {
      general: 'General',
      labels: 'Labels',
      replies: 'Signatures and replies',
      filters: 'Filters',
    } satisfies Record<SettingsSection, string>,
  },
  general: {
    title: 'Settings',
    description: 'Every change applies the moment you make it.',
    profile: 'Profile',
    name: 'Display name',
    nameHelp: 'The name people see on the mail you send.',
    renamed: 'Display name saved',
    edit: (label: string) => `Change your ${label.toLowerCase()}`,
    save: 'Save',
    cancel: 'Cancel',
    address: (account: string) => `${account} address`,
    copy: (account: string) => `Copy your ${account.toLowerCase()} address`,
    copied: 'Copied',
    appearance: 'Appearance',
    theme: 'Theme',
    themeHelp: 'Type, shape and colour, chosen together.',
    mode: 'Mode',
    modes: { system: 'System', light: 'Light', dark: 'Dark' },
    density: 'Density',
    densityHelp: 'How much fits on the screen. Default uses the spacing the theme was made with.',
    densities: {
      compact: 'Compact',
      standard: 'Standard',
      comfortable: 'Comfortable',
      system: 'Default',
    },
    mail: 'Mail',
    undo: 'Undo send',
    undoHelp: 'How long a message waits after you press Send, so you can take it back.',
    seconds: (count: number) => `${count} seconds`,
    markRead: 'Mark as read when opened',
    markReadHelp: 'Turn this off to keep a conversation unread until you mark it yourself.',
    afterArchive: 'After archiving or deleting, open',
    afterArchiveHelp: 'Where you land when a conversation leaves the list.',
    afterOptions: {
      next: 'The next conversation',
      previous: 'The previous conversation',
      list: 'The list',
    } satisfies Record<AfterArchive, string>,
    liveReplies: 'Correspondents answer',
    liveRepliesHelp:
      'Sorrel is a demo, so a few of the people in it reply to what you send them, a few seconds later. Turn this off for a quiet mailbox.',
    demo: 'Demo',
    reset: 'Start again',
    resetHelp:
      'Puts every conversation, contact, label, filter and setting back as it was when you first signed in.',
    resetAction: 'Reset the mailbox',
    resetTitle: 'Reset the mailbox?',
    resetBody:
      'Everything you sent, moved, wrote or changed goes back to how it started. This cannot be undone.',
    resetConfirm: 'Reset the mailbox',
    resetCancel: 'Keep my changes',
    resetDone: 'Your mailbox is back as it started',
    session: 'Session',
    signedInAs: (name: string) => `Signed in as ${name}`,
    signOutHelp: 'Your mailbox stays in this browser, just as you leave it.',
    signOut: 'Sign out',
    signOutTitle: 'Sign out of Sorrel?',
    signOutBody: 'You can come back to your mailbox from the sign-in page whenever you like.',
    stay: 'Stay signed in',
  },
  labels: {
    title: 'Labels',
    description:
      'Labels sort conversations across both of your addresses. A conversation can carry several.',
    list: 'Your labels',
    table: {
      label: 'Your labels',
      name: 'Label',
      count: 'Conversations',
      manage: 'Manage',
    },
    menu: (name: string) => `Manage the ${name} label`,
    rename: 'Rename',
    colour: 'Colour',
    remove: 'Delete label',
    add: 'New label',
    tones: {
      neutral: 'Grey',
      accent: 'Theme colour',
      info: 'Blue',
      success: 'Green',
      warning: 'Amber',
      danger: 'Red',
    } satisfies Record<LabelTone, string>,
    dialog: {
      newTitle: 'New label',
      newDescription: 'A short name reads best in a busy list.',
      renameTitle: (name: string) => `Rename ${name}`,
      renameDescription: 'Every conversation with the label shows the new name.',
      name: 'Name',
      namePlaceholder: 'Travel, Receipts, Planning…',
      tone: 'Colour',
      preview: 'How it looks',
      previewFallback: 'Your label',
      create: 'Create label',
      save: 'Save name',
      cancel: 'Cancel',
      close: 'Close',
      errors: {
        empty: 'Give the label a name.',
        taken: (name: string) => `You already have a label called ${name}.`,
      },
    },
    deleting: {
      title: (name: string) => `Delete the ${name} label?`,
      body: (count: number, filters: number) =>
        [
          count === 0
            ? 'No conversation carries it, so no mail changes.'
            : `${conversations(count)} lose the label. The mail itself stays where it is.`,
          filters === 0
            ? ''
            : filters === 1
              ? 'The filter that applies it is deleted too.'
              : `The ${filters} filters that apply it are deleted too.`,
        ]
          .filter((sentence) => sentence !== '')
          .join(' '),
      confirm: 'Delete label',
      cancel: 'Keep it',
    },
    done: {
      created: (name: string) => `Label ${name} created`,
      renamed: (name: string) => `Renamed to ${name}`,
      recoloured: (name: string, tone: string) => `${name} is ${tone.toLowerCase()} now`,
      deleted: (name: string) => `Label ${name} deleted`,
    },
    empty: {
      title: 'No labels yet',
      description:
        'Make a label for anything you want to find again: a project, a trip, the receipts.',
    },
  },
  replies: {
    title: 'Signatures and replies',
    description: 'What Sorrel adds to the mail you send, and what it says while you are away.',
    signatures: 'Signatures',
    signatureRow: (account: string) => `${account} signature`,
    signatureNone: 'No signature yet. New messages from this address end with your words alone.',
    signatureEdit: (account: string) => `Edit ${account.toLowerCase()} signature`,
    signatureTitle: (account: string) => `${account} signature`,
    signatureDescription: (email: string) =>
      `Added under every new message and reply you send from ${email}.`,
    signatureLabel: (email: string) => `Signature for ${email}`,
    signaturePlaceholder: 'Your name, your role, a number people can call',
    signatureSave: 'Save signature',
    signatureSaved: (account: string) => `${account} signature saved`,
    cancel: 'Cancel',
    close: 'Close',
    away: 'Out-of-office reply',
    awaySwitch: 'Reply while I am away',
    awayOn: (start: string, end: string) => `On from ${start} to ${end}.`,
    awayOff: 'Off. Turn it on and Sorrel answers new mail for you once per conversation.',
    awayTurnedOn: (end: string) => `Out-of-office reply on until ${end}`,
    awayTurnedOff: 'Out-of-office reply off',
    dates: 'Dates',
    datesHelp: 'The first and last day you are away. The reply goes out on these days only.',
    datesChanged: (start: string, end: string) => `Away from ${start} to ${end}`,
    reply: 'The reply',
    replyNone: 'No reply written yet.',
    replyEdit: 'Edit reply',
    replyTitle: 'Out-of-office reply',
    replyDescription: 'Everyone who writes to you while you are away gets this, once.',
    subject: 'Subject',
    subjectPlaceholder: 'Away until Monday',
    message: 'Message',
    messagePlaceholder: 'Say when you are back and who can help in the meantime.',
    replySave: 'Save reply',
    replySaved: 'Reply saved',
    replyErrors: {
      subject: 'Give the reply a subject.',
      message: 'Write what the reply says.',
    },
    defaults: {
      subject: 'Away from my desk',
      message: 'Thank you for your message. I am away at the moment and will reply when I am back.',
    },
  },
  filters: {
    title: 'Filters',
    description:
      'Filters sort new mail as it arrives: they label it, star it, archive it or mark it read.',
    list: 'Your filters',
    table: {
      label: 'Your filters',
      name: 'Name',
      when: 'When',
      then: 'Then',
      enabled: 'On',
      manage: 'Manage',
    },
    fields: { from: 'From', subject: 'Subject', body: 'Message' } satisfies Record<
      FilterField,
      string
    >,
    when: (field: string, text: string) => `${field} contains “${text}”`,
    actions: {
      label: 'Apply a label',
      star: 'Star it',
      archive: 'Archive it',
      read: 'Mark it as read',
    } satisfies Record<FilterAction, string>,
    then: {
      label: (name: string) => `Label ${name}`,
      noLabel: 'Label (deleted)',
      star: 'Star',
      archive: 'Archive',
      read: 'Mark as read',
    },
    enabled: (name: string) => `Use ${name}`,
    edit: (name: string) => `Edit ${name}`,
    remove: (name: string) => `Delete ${name}`,
    add: 'New filter',
    run: 'Run on the inbox now',
    drawer: {
      newTitle: 'New filter',
      newDescription: 'It acts on each new message that matches, as it arrives.',
      editTitle: (name: string) => `Edit ${name}`,
      editDescription: 'Changes apply to mail that arrives from now on.',
      name: 'Name',
      namePlaceholder: 'Receipts to Finance',
      field: 'Look in',
      text: 'Contains',
      textPlaceholder: 'payroll',
      textHelp: 'Matched without regard to capitals.',
      action: 'Then',
      label: 'Label',
      labelPlaceholder: 'Choose a label',
      noLabels: 'There are no labels yet. Make one under Labels first.',
      create: 'Create filter',
      save: 'Save filter',
      cancel: 'Cancel',
      close: 'Close',
      errors: {
        name: 'Give the filter a name.',
        text: 'Say what the message should contain.',
        label: 'Choose the label to apply.',
      },
    },
    deleting: {
      title: (name: string) => `Delete ${name}?`,
      body: 'New mail is no longer sorted by it. Mail it already sorted stays as it is.',
      confirm: 'Delete filter',
      cancel: 'Keep it',
    },
    done: {
      created: (name: string) => `Filter ${name} created`,
      saved: (name: string) => `Filter ${name} saved`,
      deleted: (name: string) => `Filter ${name} deleted`,
      on: (name: string) => `${name} is on`,
      off: (name: string) => `${name} is off. It no longer sorts new mail.`,
      ran: (count: number) =>
        count === 1
          ? '1 conversation in the inbox sorted'
          : `${conversations(count)} in the inbox sorted`,
      nothing: 'No conversation in the inbox matched a filter',
      undo: 'Undo',
      undone: 'The inbox is as it was',
    },
    empty: {
      title: 'No filters yet',
      description:
        'A filter sorts mail for you: send every receipt to a label, or star whatever your manager writes.',
    },
  },
} as const
