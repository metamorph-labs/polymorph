import type { Density, SourceKind } from '../data/types'
import { plural } from '../format'

/** The words of the pages around a conversation: home, a project, its library, the lists, Settings. */

export const PROJECTS = {
  title: 'Projects',
  description: (name: string) =>
    `Good to see you, ${name}. Each project keeps its sources, its conversations and what was written from them.`,
  create: 'New project',
  loading: 'Loading your projects',
  recent: 'Pick up where you left off',
  allHistory: 'All conversations',
  empty: {
    title: 'No projects yet',
    body: 'A project holds the sources for one question and the conversations about them. Make one, then add a source or attach a text file to your first message.',
  },
  card: {
    open: 'Open the project',
    openNamed: (name: string) => `Open ${name}`,
    newChat: 'New conversation',
    library: 'Open the library',
    edit: 'Edit name and summary',
    remove: 'Delete project',
    more: (name: string) => `Actions for ${name}`,
    noSummary: 'No summary yet.',
    quiet: 'No conversations yet',
    active: (day: string) => `Last conversation ${day}`,
  },
  form: {
    newTitle: 'New project',
    newHelp: 'It starts with an empty library. Fern answers from whatever you add to it.',
    editTitle: 'Edit the project',
    name: 'Name',
    namePlaceholder: 'What is being looked into',
    nameRequired: 'A project needs a name.',
    nameTaken: 'Another project has this name.',
    summary: 'Summary',
    summaryHelp: 'One or two sentences on what the project is trying to find out.',
    create: 'Create project',
    save: 'Save',
    cancel: 'Cancel',
  },
  confirmDelete: {
    title: (name: string) => `Delete "${name}"?`,
    body: 'Its sources, conversations and artifacts are removed with it. You can undo this for a few seconds afterwards.',
    confirm: 'Delete project',
    cancel: 'Keep it',
  },
  toasts: {
    created: (name: string) => `"${name}" created`,
    saved: 'Project saved',
  },
}

export const PROJECT = {
  loading: 'Loading the project',
  rename: 'Project name',
  newChat: 'New conversation',
  library: 'Library',
  more: 'Project actions',
  missing: {
    title: 'This project is gone',
    body: 'It may have been deleted. Your other projects are where you left them.',
    action: 'Go to your projects',
  },
  tabs: { conversations: 'Conversations', sources: 'Sources', artifacts: 'Artifacts' },
  conversations: {
    row: (messages: number, day: string, state: string) =>
      `${state === '' ? '' : `${state} · `}${plural(messages, 'message')} · ${day}`,
    pinned: 'Pinned',
    archived: 'Archived',
    more: (title: string) => `Actions for ${title}`,
    showArchived: (count: number) => `Show ${plural(count, 'archived conversation')}`,
    hideArchived: 'Hide archived conversations',
    empty: {
      title: 'No conversations yet',
      body: 'Ask Fern about the sources in this project. Fern follows a script, and no model is called.',
      bodyNoSources:
        'This project has no sources yet. Add a few text files to its library first, and then ask Fern about them.',
    },
  },
  sources: { open: 'Open the library' },
  artifacts: {
    row: (kind: string, versions: number, day: string) =>
      `${kind} · ${plural(versions, 'version')} · ${day}`,
    empty: {
      title: 'Nothing written yet',
      body: 'Ask Fern for a brief, a table, a chart, a script or a form, and it is kept here with every version.',
    },
  },
  facts: {
    created: 'Created',
    sources: 'Library',
    words: 'Words in the library',
    conversations: 'Conversations',
    artifacts: 'Artifacts',
  },
  toasts: {
    deleted: (name: string) => `"${name}" deleted`,
  },
}

export const LIBRARY = {
  title: 'Library',
  description: (project: string, count: number) =>
    `${project} · ${plural(count, 'source')} Fern answers from`,
  listLabel: 'Sources',
  loading: 'Loading the library',
  search: 'Filter the sources',
  clearSearch: 'Clear the filter',
  noMatch: (query: string) => `No source holds "${query}".`,
  addButton: 'Add sources',
  back: 'Sources',
  kinds: {
    report: 'Report',
    interview: 'Interview',
    dataset: 'Data notes',
    paper: 'Paper',
    memo: 'Memo',
    upload: 'Your file',
  } satisfies Record<SourceKind, string>,
  empty: {
    title: 'The library is empty',
    body: 'Add text files and Fern answers from them. Each file is read here in your browser, and nothing is uploaded.',
  },
  pick: {
    title: 'Pick a source to read',
    body: 'The passages Fern has cited are marked in each one.',
  },
  gone: {
    title: 'This source is gone',
    body: 'It was removed from the library. The answers that cited it keep their numbers.',
  },
  add: {
    title: 'Add sources',
    help: 'Text files up to 500 KB: .txt, .md, .csv, .json or .log. They are read in your browser and nothing is uploaded.',
    drop: 'Drop text files here, or choose them',
    hint: 'Up to 500 KB each',
    cancel: 'Cancel',
    confirmNone: 'Add to the library',
    confirm: (count: number) => `Add ${plural(count, 'source')}`,
    added: (count: number) =>
      count === 1 ? 'Source added to the library' : `${count} sources added to the library`,
    unreadable: 'This file has no text that can be read.',
    tooBig: 'Over 500 KB. Understory reads small text files.',
    wrongType: 'Not a text file. Understory reads .txt, .md, .csv, .json and .log.',
  },
  reader: {
    more: 'Source actions',
    ask: 'Start a conversation',
    remove: 'Remove from the library',
    facts: {
      kind: 'Kind',
      author: 'Author',
      published: 'Written',
      origin: 'From',
      added: 'Added',
      length: 'Length',
    },
    paragraph: (number: number) => `Paragraph ${number}`,
    cited: (number: number) => `The cited passage: paragraph ${number}`,
    clear: 'Clear the mark',
    citedBadge: 'Cited',
    citedIn: (count: number) => `Cited in ${plural(count, 'conversation')}`,
    paragraphs: (numbers: number[]) =>
      numbers.length === 1 ? `Paragraph ${numbers[0] ?? ''}` : `Paragraphs ${numbers.join(', ')}`,
    retrying: 'Reading the source again',
    failed: {
      title: 'This source could not be read',
      body: 'The text did not arrive. Nothing was lost, and the rest of the library still reads.',
      retry: 'Try again',
    },
    confirmDelete: {
      title: (name: string) => `Remove "${name}"?`,
      body: 'Fern stops answering from it. You can undo this for a few seconds afterwards.',
      bodyCited: (count: number) =>
        `Fern stops answering from it. ${plural(count, 'conversation')} cite it, and those citations will say the source was removed. You can undo this for a few seconds afterwards.`,
      confirm: 'Remove source',
      cancel: 'Keep it',
    },
  },
  toasts: {
    removed: (name: string) => `"${name}" removed`,
  },
}

export const ARTIFACTS = {
  title: 'Artifacts',
  description: 'Everything written in a conversation, from every project, with every version kept.',
  loading: 'Loading the artifacts',
  search: 'Search titles and text',
  clearSearch: 'Clear the search',
  kind: 'Kind',
  anyKind: 'Every kind',
  project: 'Project',
  anyProject: 'Every project',
  open: 'Open as a page',
  more: (title: string) => `Actions for ${title}`,
  fromMeta: (messages: number, day: string) => `${plural(messages, 'message')} · last one ${day}`,
  columns: {
    title: 'Artifact',
    kind: 'Kind',
    from: 'Written in',
    versions: 'Versions',
    changed: 'Changed',
    actions: 'Actions',
  },
  noMatch: {
    title: 'No artifact matches',
    body: 'Try fewer words, or another kind or project.',
    clear: 'Clear the filters',
  },
  empty: {
    title: 'Nothing written yet',
    body: 'Ask Fern for a brief, a table, a chart, a script or a form in any conversation, and it is kept here.',
    action: 'Go to your projects',
  },
  page: {
    loading: 'Loading the artifact',
    back: 'All artifacts',
    versions: 'Versions',
    version: (number: number) => `Version ${number}`,
    conversation: (title: string) => `Written in "${title}"`,
  },
}

export const HISTORY = {
  title: 'History',
  description:
    'Every conversation, newest first. The search reads titles and everything that was said.',
  loading: 'Loading your conversations',
  search: 'Search conversations',
  clearSearch: 'Clear the search',
  show: 'Show',
  shows: { active: 'Active', pinned: 'Pinned', archived: 'Archived' },
  project: 'Project',
  anyProject: 'Every project',
  pinned: 'Pinned',
  archived: 'Archived',
  row: (project: string, messages: number) => `${project} · ${plural(messages, 'message')}`,
  state: (state: string, rest: string) => (state === '' ? rest : `${state} · ${rest}`),
  more: (title: string) => `Actions for ${title}`,
  noMatch: {
    title: (query: string) => `Nothing said matches "${query}"`,
    titleScope: 'No conversation here',
    body: 'Try fewer words, or look in another project or among the archived ones.',
    clear: 'Clear the filters',
  },
  empty: {
    title: 'No conversations yet',
    body: 'Open a project and ask Fern about its sources.',
    action: 'Go to your projects',
  },
}

export const SETTINGS = {
  title: 'Settings',
  description: 'How Understory looks, how Fern replies, and what this browser keeps.',
  appearance: {
    title: 'Appearance',
    theme: 'Theme',
    themeHelp: 'Each theme is a whole design: its type, its shapes and its colours.',
    mode: 'Mode',
    modes: { label: 'Mode', light: 'Light', dark: 'Dark', system: 'Device' },
    density: 'Density',
    densityHelp: 'How closely rows and controls sit. Auto follows the theme.',
    densities: {
      system: 'Auto',
      compact: 'Tight',
      standard: 'Normal',
      comfortable: 'Roomy',
    } satisfies Record<Density, string>,
  },
  fern: {
    title: 'Fern',
    tone: 'Tone',
    toneHelp: 'A scripted variant of the same answers. No model is called.',
    length: 'Length',
    lengthHelp: 'Brief gives the lead and two points. Thorough adds what the sources leave open.',
    reasoning: 'Show reasoning',
    reasoningHelp: 'Each reply keeps the steps Fern took, folded above the answer.',
    instructions: 'Custom instructions',
    instructionsLabel: 'What should Fern keep in mind?',
    instructionsHelp: 'Fern notes them in its reasoning on every reply. Up to 400 characters.',
    save: 'Save instructions',
    discard: 'Discard',
    saved: 'Instructions saved',
  },
  data: {
    kept: 'Kept in this browser',
    facts: {
      where: 'Storage key',
      projects: 'Projects',
      sources: 'Sources',
      conversations: 'Conversations',
      artifacts: 'Artifacts',
      versions: 'Artifact versions',
    },
  },
  demo: {
    title: 'The demo',
    loading: 'Show the loading states',
    loadingHelp: 'Loads the workspace again, so each page draws its placeholder first.',
    loadingButton: 'Load again',
    failing: 'Show a failed load',
    failingHelp: 'Makes the next load fail, so the error state and its retry can be seen.',
    failingButton: 'Fail the load',
    reset: 'Reset the demo data',
    resetHelp: 'Puts back the three seeded projects and removes everything you added or changed.',
    resetButton: 'Reset',
    resetConfirm: {
      title: 'Reset the demo data?',
      body: 'Your projects, conversations, sources and artifacts are replaced by the seeded ones. How Fern replies goes back to its defaults. The theme, mode and density stay as they are. This cannot be undone.',
      confirm: 'Reset everything',
      cancel: 'Keep my data',
    },
    resetDone: 'The demo data is back as it started',
  },
  account: {
    title: 'Account',
    signOut: 'Sign out',
    signOutHelp: (name: string) => `Signed in as ${name}. The workspace stays in this browser.`,
    signOutButton: 'Sign out',
    signedOut: 'Signed out',
  },
}
