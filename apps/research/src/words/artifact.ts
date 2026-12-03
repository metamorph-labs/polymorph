import type { ArtifactKind } from '../data/types'

/** The words of an artifact, in the pane beside a conversation and on its own page. */
export const ARTIFACT = {
  kinds: {
    document: 'Document',
    code: 'Code',
    table: 'Table',
    chart: 'Chart',
    screen: 'Screen',
  } satisfies Record<ArtifactKind, string>,
  by: { assistant: 'Fern', person: 'You' },
  meta: (number: number, count: number, note: string) => `Version ${number} of ${count} · ${note}`,
  writing: (title: string) => `${title}: Fern is still writing it`,
  close: 'Close the panel',
  views: {
    label: 'View',
    read: 'Read',
    edit: 'Edit',
    code: 'Code',
    table: 'Table',
    chart: 'Chart',
    data: 'Data',
    screen: 'Screen',
    spec: 'Spec',
    compare: 'Compare',
  },
  actions: {
    previous: 'Earlier version',
    next: 'Later version',
    copy: 'Copy as text',
    copied: 'Copied',
    export: 'Export as a text file',
    exported: (file: string) => `Saved ${file}`,
    ask: 'Ask Fern for a change',
    more: 'More',
    page: 'Open as a page',
    conversation: 'Open its conversation',
    restore: (number: number) => `Restore version ${number}`,
    restoredNote: (number: number) => `Restored version ${number}`,
    restored: (number: number, next: number) => `Version ${number} is back as version ${next}`,
    rename: 'Rename',
    remove: 'Delete',
  },
  ask: {
    title: 'Ask for a change',
    help: 'Fern writes a new version. The ones before it stay.',
    label: 'What should change?',
    send: 'Ask Fern',
    suggestions: 'Fern knows these',
  },
  edit: {
    label: 'The document',
    save: (number: number) => `Save as version ${number}`,
    cancel: 'Discard changes',
    saved: (number: number) => `Saved as version ${number}`,
    note: 'Edited by hand',
    help: 'Your edit becomes a new version. Nothing is overwritten.',
    onlyLatest: 'Editing starts from the version you are reading.',
  },
  compare: {
    from: 'From',
    to: 'To',
    label: (title: string) => `Changes to ${title}`,
    version: (number: number, by: string, note: string) => `Version ${number} · ${by} · ${note}`,
    same: 'These two versions have the same text.',
    one: {
      title: 'One version so far',
      description:
        'Ask Fern for a change, or edit it yourself, and the two versions can be compared here.',
    },
    form: (form: string) => `drawn as: ${form}`,
  },
  table: {
    caption: (title: string) => title,
    sortBy: (column: string) => `Sort by ${column}`,
    empty: 'The first row has not arrived yet.',
  },
  chart: {
    waiting: 'Waiting for the first rows',
  },
  data: {
    label: (title: string) => `Rows of ${title}`,
  },
  screen: {
    live: 'This screen is drawn from the spec Fern wrote, with the same members as the rest of Understory.',
    sent: 'What the screen sent',
    sentHelp: 'A press on its button told the page these values. Nothing has gone to Fern yet.',
    told: 'The screen sent its values',
    toldBody: 'They are under the screen, where you can send them to Fern or discard them.',
    send: 'Send these to Fern',
    discard: 'Discard',
    answers: (title: string) => `Form answers from "${title}"`,
    faults: (count: number) =>
      count === 1
        ? 'One part of the spec could not be drawn.'
        : `${count} parts of the spec could not be drawn.`,
    specLabel: 'Screen spec',
    values: 'Values',
  },
  gone: {
    title: 'This artifact is gone',
    description: 'It was deleted, or the conversation that wrote it was.',
  },
  partial: 'This version was stopped before it was finished.',
  rename: {
    title: 'Rename the artifact',
    label: 'Name',
    save: 'Save',
    cancel: 'Cancel',
    required: 'An artifact needs a name.',
  },
  confirmDelete: {
    title: (name: string) => `Delete "${name}"?`,
    body: 'Every version is removed. The conversation keeps a note that it was here. You can undo this for a few seconds afterwards.',
    confirm: 'Delete artifact',
    cancel: 'Keep it',
  },
  toasts: {
    renamed: 'Artifact renamed',
    deleted: (name: string) => `"${name}" deleted`,
    asked: 'Sent to Fern',
  },
}
