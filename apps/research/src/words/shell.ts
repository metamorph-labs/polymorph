/**
 * The words of the frame: the navigation, the command palette, the keys, the sign-in page and the
 * page for an address that names nothing.
 */

export const PRODUCT = 'Understory'
export const ASSISTANT = 'Fern'

export const SHELL = {
  product: PRODUCT,
  navigation: {
    workspace: 'Workspace',
    projects: 'Projects',
    history: 'History',
    artifacts: 'Artifacts',
    settings: 'Settings',
    yourProjects: 'Your projects',
    pinned: 'Pinned',
  },
  look: {
    label: 'Appearance',
    system: 'Design system',
    palette: 'Palette',
    mode: 'Mode',
    modes: { light: 'Light', dark: 'Dark', system: 'Device' },
  },
  topbar: {
    palette: 'Search and commands',
    newChat: 'New chat',
    keys: 'Keyboard shortcuts',
    account: (name: string) => `Account: ${name}`,
    settings: 'Settings',
    signOut: 'Sign out',
  },
  tips: {
    palette: 'Search and commands · ⌘K',
    newChat: 'Start a conversation · C',
    keys: 'Keyboard shortcuts · ?',
  },
  palette: {
    label: 'Search and commands',
    placeholder: 'Find a conversation, a source or a command…',
    empty: 'Nothing matches. Try a word from a title.',
    escape: 'esc',
    actions: 'Actions',
    goTo: 'Go to',
    conversations: 'Conversations',
    sources: 'Sources',
    artifacts: 'Artifacts',
    appearance: 'Appearance',
    newChatIn: (project: string) => `New conversation in ${project}`,
    light: 'Use the light mode',
    dark: 'Use the dark mode',
    system: "Follow the device's mode",
  },
  keys: {
    title: 'Keyboard shortcuts',
    description: 'They work anywhere outside a field. In a field, press Escape first.',
    close: 'Close',
    groups: [
      {
        title: 'Anywhere',
        rows: [
          { keys: ['⌘', 'K'], does: 'Search and commands' },
          { keys: ['C'], does: 'Start a conversation in the current project' },
          { keys: ['/'], does: 'Go to the message field' },
          { keys: ['?'], does: 'Show this list' },
        ],
      },
      {
        title: 'Go to',
        rows: [
          { keys: ['G', 'P'], does: 'Projects' },
          { keys: ['G', 'H'], does: 'History' },
          { keys: ['G', 'A'], does: 'Artifacts' },
          { keys: ['G', 'S'], does: 'Settings' },
        ],
      },
      {
        title: 'In a conversation',
        rows: [
          { keys: ['Enter'], does: 'Send the message' },
          { keys: ['Shift', 'Enter'], does: 'Start a new line' },
          { keys: ['@'], does: 'Name a source for Fern to read' },
          { keys: ['/'], does: 'Pick a prepared request, at the start of a message' },
        ],
      },
    ],
  },
  banner: {
    archived: (day: string) =>
      `This conversation was archived on ${day}. Fern does not answer in an archived conversation.`,
    restore: 'Restore it',
    restored: 'Conversation restored',
  },
  toasts: {
    signedOut: 'Signed out',
  },
  failed: {
    page: 'Understory',
    title: 'The workspace did not load',
    body: 'Nothing was lost. It is kept in this browser, and reading it failed this once.',
    retry: 'Try again',
  },
  signIn: {
    title: 'Sign in to Understory',
    description:
      'A research workspace: keep a project’s sources in one place and work through them with Fern.',
    choose: 'Who are you today?',
    continue: 'Continue',
    scriptedTitle: 'Fern follows a script',
    scripted:
      'No model is called and nothing leaves your browser. Fern matches your words to prepared turns and answers from the sources in each project.',
    about: {
      imani: 'Plain answers of ordinary length.',
      rafael: 'Formal, thorough answers, with instructions of his own.',
      noor: 'Warm, brief answers.',
    } as Record<string, string>,
    footer:
      'A demo built from Polymorph’s members. The accounts are stand-ins and need no password.',
    artAlt: 'Tall trunks with ferns and sheets of paper on the forest floor between them.',
  },
  notFound: {
    title: 'Nothing lives at this address',
    body: 'The page may have been deleted, or the link may have been cut short. Your projects are where you left them.',
    action: 'Go to your projects',
    history: 'Search your conversations',
  },
}
