/** The words of search: the field, the filters and what a search found. */
export const SEARCH = {
  title: 'Search',
  description: 'Every conversation but the ones in the trash.',
  label: 'Search mail',
  placeholder: 'Search subjects, people and messages',
  clear: 'Clear the search',
  filters: {
    from: 'From',
    fromPlaceholder: 'Anyone',
    fromEmpty: 'No contact matches.',
    label: 'Label',
    anyLabel: 'Any label',
    attachment: 'Has an attachment',
    dates: 'Dates',
    reset: 'Clear filters',
  },
  found: (count: number) => (count === 1 ? '1 conversation found' : `${count} conversations found`),
  results: 'Results',
  pages: 'Pages of results',
  open: (subject: string) => `Open “${subject}”`,
  line: (people: string, when: string, count: number) =>
    count > 1 ? `${people} · ${count} messages · ${when}` : `${people} · ${when}`,
  attachment: 'Has attachments',
  start: {
    title: 'Search your mail',
    description: 'Type a word, a name or an address. The filters narrow what is found.',
  },
  none: {
    title: 'Nothing found',
    description: 'Try fewer words, or clear a filter.',
  },
  recent: 'Recent searches',
  searchAgain: (query: string) => `Search for “${query}” again`,
} as const
