import { plural } from '../format'

/** The words of recent changes. */
export const ACTIVITY = {
  title: 'Recent changes',
  description: 'Every page written, edited and commented on, newest first.',
  caption: 'What changed in the wiki',
  refresh: 'Check for changes',
  upToDate: 'You are up to date',
  columns: { when: 'When', who: 'Who', what: 'What', page: 'Page', detail: 'Note' },
  kinds: {
    created: 'Wrote',
    edited: 'Edited',
    commented: 'Commented on',
    resolved: 'Resolved a thread on',
  },
  filters: {
    kind: 'Kind of change',
    all: 'Every kind',
    options: {
      created: 'New pages',
      edited: 'Edits',
      commented: 'Comments',
      resolved: 'Resolved threads',
    },
    space: 'Space',
    anySpace: 'Every space',
    person: 'Person',
    anyone: 'Anyone',
    reset: 'Clear the filters',
  },
  count: (shown: number, total: number) =>
    shown === total ? plural(total, 'change') : `${shown} of ${plural(total, 'change')}`,
  pages: 'Pages of changes',
  diff: (number: number) => `See what version ${number} changed`,
  empty: {
    title: 'Nothing matches',
    description: 'No change fits those filters. Clear them to see everything.',
  },
} as const

/** The words of the archive. */
export const ARCHIVE = {
  title: 'Archive',
  description:
    'Pages taken out of their spaces. They are kept as they were, out of search, until someone restores or deletes them.',
  caption: 'Archived pages',
  columns: {
    page: 'Page',
    space: 'Space',
    archived: 'Archived',
    by: 'Last written by',
    actions: 'Actions',
  },
  restore: 'Restore',
  restoreNamed: (title: string) => `Restore “${title}”`,
  remove: 'Delete',
  removeNamed: (title: string) => `Delete “${title}” for good`,
  empty: {
    title: 'The archive is empty',
    description: 'A page moved to the archive waits here. Nothing is waiting.',
  },
} as const

/** The words of people and a person's profile. */
export const PEOPLE = {
  title: 'People',
  description: 'Everyone at Marlow Transit, and what they have written.',
  search: 'Find a person',
  searchPlaceholder: 'A name, a role or a team',
  team: 'Team',
  anyTeam: 'Every team',
  open: (name: string) => `Open ${name}’s profile`,
  wrote: (count: number) =>
    count === 0 ? 'Has not written a page yet' : `Wrote in ${plural(count, 'page')}`,
  empty: {
    title: 'Nobody by that name',
    description: 'Try a first name, a role or a team.',
  },
  missing: {
    title: 'Nobody here',
    body: 'This person is not in the wiki. The link may be wrong.',
    action: 'See everyone',
  },
  profile: {
    back: 'Everyone',
    you: 'This is you',
    facts: { role: 'Role', team: 'Team', place: 'Based in', joined: 'Joined' },
    tabs: { pages: 'Pages', activity: 'Recent activity' },
    pagesLabel: (name: string) => `Pages ${name} wrote in`,
    activityLabel: (name: string) => `What ${name} did lately`,
    noPages: {
      title: 'No pages yet',
      body: (name: string) => `${name} has not written in a page yet.`,
    },
    noActivity: 'Nothing lately.',
    stats: { pages: 'Pages written in', edits: 'Versions published', comments: 'Comments' },
    settings: 'Your settings',
    searchTheirs: 'Search their pages',
  },
} as const

/** The words of the templates. */
export const TEMPLATES = {
  title: 'Templates',
  description:
    'A page that starts with the right headings gets finished. Pick one and write over it.',
  use: 'Use this template',
  startsWith: 'It starts with',
  blank: 'Start from a blank page',
  label: 'Templates',
} as const

/** The words of the help page. */
export const HELP = {
  title: 'Help',
  description: 'How Brindle works, in the order you will need it.',
  contents: 'On this page',
  keys: {
    title: 'Keys',
    intro: 'These work anywhere, as long as you are not typing in a field.',
    caption: 'Keyboard shortcuts',
    key: 'Keys',
    does: 'What it does',
    rows: [
      ['⌘K', 'Search or jump to a page, a person or a command'],
      ['/', 'Search every page'],
      ['C', 'Start a new page'],
      ['E', 'Edit the page you are reading'],
      ['G then H', 'Go home'],
      ['G then A', 'Go to recent changes'],
      ['G then P', 'Go to people'],
      ['G then T', 'Go to templates'],
      ['G then S', 'Go to settings'],
      ['?', 'Open this page'],
    ] as const,
  },
  questions: {
    title: 'Questions',
    items: [
      [
        'comment',
        'How do I comment on a page?',
        'Select the words you mean, then press Comment in the small bar that appears. With the keyboard, select with Shift and the arrow keys, then press Alt+F10 to reach the bar. Your comment opens a thread that anyone can reply to and resolve.',
      ],
      [
        'history',
        'Can I see what a page used to say?',
        'Every publish is kept. Open a page’s menu and choose History to see each version, who published it and the note they left. Pick any two to compare them, and restore an old one if the new one was a mistake. Restoring publishes a new version, so nothing is lost.',
      ],
      [
        'follow',
        'What is the difference between starring and following?',
        'A star keeps a page one press away on your home page. Following lists the page’s changes on your home page. Many people star the pages they read and follow the ones they own.',
      ],
      [
        'archive',
        'What happens to an archived page?',
        'It leaves its space and search, with every page under it, and waits in the Archive exactly as it was. Anyone can restore it. Deleting for good is a separate step and asks first.',
      ],
      [
        'draft',
        'Where do my drafts go?',
        'A draft is kept a moment after each change, and only you see it. Your drafts are listed on your home page until you publish or discard them.',
      ],
      [
        'move',
        'How do I reorder pages?',
        'Open the space, pick the page in the tree, and use Move up and Move down, or Move… to put it under another page or in another space. Every page under it moves with it.',
      ],
    ] as const,
  },
  writing: {
    title: 'Writing a page',
    intro: 'The editor’s toolbar covers the usual formats. Three things are typed.',
    tableTitle: 'A table',
    tableBody:
      'Add a code block, write table on its first line, then one row a line with a bar between cells. The first row is the header.',
    tableLabel: 'A table, as typed',
    tableExample: 'table\nPlan | Seats | Price\nDepot | 10 | £240\nNetwork | 50 | £900',
    copy: 'Copy the example',
    copied: 'Copied',
    calloutTitle: 'A callout',
    calloutBody: 'Start a quote with one of these words and a colon, and it is drawn as a notice.',
    callouts: ['Note:', 'Tip:', 'Warning:', 'Important:'] as const,
    citeTitle: 'A citation',
    citeBody:
      'Add the source under the editor, then type ^ where the page leans on it. Readers see a numbered mark that opens the source.',
  },
  demo: {
    title: 'About this demo',
    body: 'Brindle is a demonstration. The company, the people and the pages are made up, and everything you change stays in this browser. Settings has a button that puts the demo back as it started.',
    action: 'Open settings',
  },
} as const
