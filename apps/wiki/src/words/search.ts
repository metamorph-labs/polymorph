import { plural } from '../format'

/** The words of search. */
export const SEARCH = {
  title: 'Search',
  description: 'Every word of every page, in every space.',
  label: 'Search the wiki',
  placeholder: 'Words in a page or its title',
  clear: 'Clear the search',
  filters: {
    space: 'Space',
    anySpace: 'Every space',
    author: 'Written by',
    anyAuthor: 'Anyone',
    within: 'Changed',
    withins: {
      any: 'At any time',
      week: 'In the last week',
      month: 'In the last month',
      quarter: 'In the last three months',
      year: 'In the last year',
    },
    sort: 'Order',
    sorts: { relevance: 'Best match first', updated: 'Newest first', title: 'By title' },
    reset: 'Clear the filters',
  },
  found: (count: number, text: string) =>
    text === '' ? plural(count, 'page') : `${plural(count, 'page')} for “${text}”`,
  open: (title: string) => `Open “${title}”`,
  line: (name: string, when: string) => `Last changed by ${name}, ${when}`,
  pages: 'Pages of results',
  none: {
    title: 'No page says that',
    description:
      'Try fewer words, another spelling, or clear the filters. Search reads titles and the words of pages.',
  },
  start: {
    title: 'What are you looking for?',
    description: 'Type a word or two. Results appear as you type and mark the words they found.',
  },
  recent: 'Your recent searches',
  tryTitle: 'Things people look for',
  tries: ['expenses', 'on-call', 'holiday timetable', 'incident', 'release', 'accessibility'],
} as const
