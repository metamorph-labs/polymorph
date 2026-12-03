import { plural } from '../format'

/** The words of moving a page. */
export const MOVE = {
  title: (name: string) => `Move “${name}”`,
  description: 'Every page under it moves with it.',
  space: 'Space',
  parent: 'Under',
  parentHelp: 'Pick the page it should sit under, or leave it at the top of the space.',
  top: 'The top of the space',
  same: 'That is where it sits now.',
  confirm: 'Move the page',
  cancel: 'Cancel',
  done: (title: string, where: string) => `“${title}” now sits under ${where}`,
} as const

/** The words of a space and its tree of pages. */
export const SPACE = {
  back: 'Back to the tree',
  treeLabel: (space: string) => `The pages of ${space}`,
  newPage: 'New page',
  pages: (count: number) => plural(count, 'page'),
  none: {
    title: 'Pick a page',
    body: 'Choose a page in the tree to see what it holds, move it or open it.',
  },
  empty: {
    title: 'This space has no pages yet',
    body: 'A space starts with one page. Write the first, or begin from a template.',
    action: 'Write the first page',
    templates: 'Start from a template',
  },
  missing: {
    title: 'No space here',
    body: 'This space does not exist. The link may be wrong.',
    action: 'Go to the home page',
  },
  detail: {
    open: 'Open the page',
    edit: 'Edit',
    up: 'Move up',
    down: 'Move down',
    more: 'More actions',
    history: 'History',
    move: 'Move…',
    addChild: 'Add a page under it',
    archive: 'Move to the archive',
    order: 'Place among its siblings',
    updated: 'Updated',
    by: 'By',
    words: 'Length',
    wordCount: (count: number, minutes: number) => `${plural(count, 'word')}, ${minutes} min read`,
    versions: 'Versions',
    comments: 'Open comments',
    under: 'Pages under it',
    outline: 'What it covers',
    noOutline: 'This page has no headings.',
    opening: 'How it starts',
    movedUp: (title: string) => `“${title}” moved up`,
    movedDown: (title: string) => `“${title}” moved down`,
  },
  describe: (count: number) => plural(count, 'page'),
} as const
