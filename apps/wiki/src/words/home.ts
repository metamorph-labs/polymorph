import { plural } from '../format'

/** The words of the home page. */
export const HOME = {
  morning: (name: string) => `Good morning, ${name}`,
  afternoon: (name: string) => `Good afternoon, ${name}`,
  evening: (name: string) => `Good evening, ${name}`,
  description: 'What changed while you were away, and the pages you keep close.',
  newPage: 'New page',
  refresh: 'Check for changes',
  upToDate: 'You are up to date',
  stats: {
    pages: 'Pages',
    pagesNote: (spaces: number) => `across ${plural(spaces, 'space')}`,
    week: 'Changes this week',
    weekNote: 'Edits and new pages, day by day',
    weekSpark: (label: string) => `${label}, the last fourteen days`,
    comments: 'Open comment threads',
    commentsNote: (mine: number) =>
      mine === 0 ? 'None on pages you follow' : `${mine} on pages you follow`,
    review: 'Pages to check',
    reviewNote: 'Not confirmed in a year',
    loading: 'Loading',
  },
  changed: {
    title: 'Recently changed',
    label: 'Pages that changed recently',
    all: 'See every change',
    created: (name: string) => `${name} wrote this page`,
    edited: (name: string, note: string) => `${name}: ${note}`,
    commented: (name: string, words: string) => `${name} commented: ${words}`,
    resolved: (name: string) => `${name} resolved a comment thread`,
  },
  drafts: {
    title: 'Your drafts',
    label: 'Pages you are still writing',
    saved: 'Saved',
    newPage: 'A new page',
    untitled: 'Untitled page',
    continue: 'Continue',
  },
  following: {
    title: 'Following',
    label: 'Pages you follow',
    emptyTitle: 'You follow nothing yet',
    emptyBody:
      'Follow a page and its changes are listed here. Start with the page you would be lost without.',
    emptyAction: 'Browse the handbook',
    changed: 'changed',
  },
  starred: {
    title: 'Starred',
    label: 'Pages you starred',
    emptyTitle: 'No starred pages',
    emptyBody: 'Star a page to keep it one press away.',
  },
  spaces: {
    title: 'Spaces',
    label: 'Every space',
    pages: (count: number) => (count === 0 ? 'No pages yet' : plural(count, 'page')),
  },
  welcome: {
    title: 'New here? Start with these',
    body: 'Three pages most people read in their first week.',
    dismiss: 'Hide these',
  },
} as const
