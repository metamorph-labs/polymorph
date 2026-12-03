import { plural } from '../format'

/** The words of a page's history. */
export const HISTORY = {
  title: (name: string) => `History of “${name}”`,
  description: (count: number) =>
    `${plural(count, 'version')}. Pick one to see what it changed, compare any two, or put an old one back.`,
  pageBack: 'Back to the page',
  back: 'Back to the versions',
  listLabel: 'Versions, newest first',
  version: (number: number) => `Version ${number}`,
  current: 'Current',
  first: 'First version',
  none: {
    title: 'Pick a version',
    body: 'Choose a version on the left to see what changed in it.',
  },
  by: (name: string, when: string) => `${name}, ${when}`,
  compare: 'Compare with',
  compareOption: (number: number, note: string) => `Version ${number}: ${note}`,
  nothingBefore: 'Nothing (the whole page)',
  added: (count: number) => `${plural(count, 'line')} added`,
  removed: (count: number) => `${plural(count, 'line')} removed`,
  same: 'These two versions read the same.',
  diffLabel: (from: string, to: string) => `Changes from ${from} to ${to}`,
  read: 'Read this version',
  restore: 'Restore this version',
  isCurrent: 'This is what the page shows now.',
  confirm: {
    title: (number: number) => `Restore version ${number}?`,
    body: 'The page will read as it did then. This is published as a new version, so nothing is lost.',
    confirm: 'Restore it',
    cancel: 'Cancel',
  },
  restoredNote: (number: number) => `Restored version ${number}.`,
  restored: (number: number) => `Version ${number} is the page again`,
  undo: 'Undo',
} as const
