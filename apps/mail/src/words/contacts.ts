import type { ContactKind } from '../data/types'

const people = (count: number): string => (count === 1 ? '1 person' : `${count} people`)

/** The words of the address book: the list of contacts, one contact, and the form for either. */
export const CONTACTS = {
  title: 'Contacts',
  description: (count: number) =>
    count === 0
      ? 'Nobody here yet.'
      : `${people(count)} you write to, from both of your addresses.`,
  add: 'New contact',
  filters: {
    search: 'Search contacts',
    searchPlaceholder: 'Name, company or address',
    clearSearch: 'Clear the search',
    company: 'Company',
    anyCompany: 'Any company',
    noCompany: 'No company by that name',
    show: 'Show',
    all: 'Everyone',
    favourites: 'Favourites',
    clear: 'Clear filters',
    more: 'Filters',
    count: ({ shown, total }: { shown: number; total?: number }) =>
      total === undefined ? people(shown) : `${shown} of ${people(total)}`,
  },
  kinds: { work: 'Work', personal: 'Personal' } satisfies Record<ContactKind, string>,
  table: {
    label: 'Contacts',
    name: 'Name',
    company: 'Company',
    role: 'Role',
    email: 'Address',
    lastHeard: 'Last heard from',
    never: 'Not yet',
    noCompany: '—',
    favourite: 'Favourite',
  },
  pages: {
    label: 'Pages of contacts',
    previous: 'Previous',
    next: 'Next',
    page: (page: number) => `Page ${page}`,
  },
  empty: {
    none: {
      title: 'No contacts yet',
      description:
        'Add the people you write to. Sorrel suggests them as you type and keeps your mail with each of them in one place.',
    },
    filtered: {
      title: 'No one matches',
      description: 'Try another name or company, or clear the filters to see everyone.',
    },
  },
  form: {
    newTitle: 'New contact',
    newDescription: 'Sorrel suggests them when you write, and gathers the mail you share.',
    editTitle: (name: string) => `Edit ${name}`,
    editDescription: 'Changes show everywhere their name does.',
    name: 'Name',
    namePlaceholder: 'Their full name',
    email: 'Email address',
    emailPlaceholder: 'name@example.com',
    company: 'Company',
    companyPlaceholder: 'Where they work',
    role: 'Role',
    rolePlaceholder: 'What they do there',
    phone: 'Phone',
    phonePlaceholder: '+44 20 7946 0000',
    kind: 'Kind',
    create: 'Add contact',
    save: 'Save changes',
    cancel: 'Cancel',
    close: 'Close',
    errors: {
      name: 'Give them a name.',
      email: 'Enter their email address, such as name@example.com.',
      invalid: (text: string) => `“${text}” is not an email address. Check it for a typo.`,
      taken: (name: string) => `${name} already has this address.`,
    },
  },
  done: {
    created: (name: string) => `${name} is in your contacts`,
    saved: (name: string) => `Changes to ${name} saved`,
  },
  contact: {
    back: 'Back to contacts',
    write: 'Write a message',
    favourite: 'Favourite',
    favourited: (name: string) => `${name} is a favourite now`,
    unfavourited: (name: string) => `${name} is no longer a favourite`,
    edit: 'Edit',
    actions: (name: string) => `More for ${name}`,
    delete: 'Delete contact',
    roleAt: (role: string, company: string) =>
      role === '' ? company : company === '' ? role : `${role} at ${company}`,
    details: 'Details',
    terms: {
      email: 'Email',
      phone: 'Phone',
      company: 'Company',
      role: 'Role',
      kind: 'Kind',
      lastHeard: 'Last heard from',
    },
    noPhone: 'No number yet',
    notGiven: 'Not given',
    never: 'Not yet',
    notes: 'Notes',
    notesLabel: (name: string) => `Notes about ${name}`,
    notesPlaceholder:
      'Anything worth remembering: how they like to be reached, who they work with.',
    notesHelp: 'Only you see these. They save when you click away.',
    notesSaved: 'Notes saved',
    mailWith: (first: string) => `Mail with ${first}`,
    noMail: (first: string) =>
      `You and ${first} have not written to each other yet. Write a message to start.`,
    more: {
      label: (first: string) => `More mail with ${first}`,
      more: 'Show more',
      end: 'That is everything.',
      position: (shown: number, total: number) => `Showing ${shown} of ${total}`,
    },
    deleteTitle: (name: string) => `Delete ${name}?`,
    deleteBody:
      'They leave your contacts. The mail you share stays where it is, and you can undo this straight after.',
    deleteConfirm: 'Delete contact',
    deleteCancel: 'Keep them',
    deleted: (name: string) => `${name} deleted`,
    undo: 'Undo',
    restored: (name: string) => `${name} is back in your contacts`,
    missing: {
      title: 'Contact not found',
      heading: 'There is no one at this address',
      body: 'They may have been deleted, or the link may be wrong. Everyone else is where you left them.',
      action: 'See all contacts',
    },
  },
} as const
