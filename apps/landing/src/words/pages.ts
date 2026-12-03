import { plural } from '../format'

/** The words of the public pages after the first three: customers, changelog, help, contact, legal. */

export const CUSTOMERS = {
  stories: 'Customer stories',
  title: 'People who got their afternoons back',
  lede: 'Three stories, each from someone who invoices for a living and would rather be doing the work.',
  read: (business: string) => `Read the story of ${business}`,
  results: 'What changed',
  story: {
    back: 'All stories',
    about: 'About',
    facts: { who: 'Who', trade: 'Trade', place: 'Where', plan: 'Plan', since: 'With Fennel since' },
    results: 'In numbers',
    next: 'Another story',
    start: 'Start free',
    missing: {
      title: 'There is no story at this address',
      body: 'It may have been renamed. The three we have are on the customers page.',
      action: 'See all stories',
    },
  },
}

export const CHANGELOG = {
  title: 'Changelog',
  description: 'What we shipped, newest first. Two or three things most weeks.',
  filter: { label: 'Kind of change', all: 'All', new: 'New', improved: 'Improved', fixed: 'Fixed' },
  kinds: { new: 'New', improved: 'Improved', fixed: 'Fixed' },
  pagination: 'Pages of the changelog',
  showing: (from: number, to: number, total: number) =>
    `${from} to ${to} of ${plural(total, 'entry', 'entries')}`,
  empty: {
    title: 'Nothing of that kind yet',
    description: 'No entry matches this filter. Show every kind to see the whole list.',
    action: 'Show all',
  },
}

export const HELP = {
  title: 'Help centre',
  description: 'Short answers, written by the people who build Fennel.',
  search: {
    label: 'Search the help centre',
    placeholder: 'Search, for example “reminders” or “refund”',
    clear: 'Clear the search',
  },
  categories: { label: 'Categories', all: 'All articles' },
  popular: 'Most read',
  results: (count: number, query: string) => `${plural(count, 'article')} for “${query}”`,
  inCategory: (count: number) => plural(count, 'article'),
  list: (name: string) => `Articles: ${name}`,
  minutes: (count: number) => `${count} min read`,
  empty: {
    title: 'No article matches',
    description: 'Try one word instead of a sentence, or ask us and a person will answer.',
    action: 'Clear the search',
    contact: 'Contact us',
  },
  contact: {
    title: 'Did not find it?',
    body: 'Write to us. A person answers within one working day.',
    action: 'Contact us',
  },
  article: {
    back: 'Help centre',
    toc: 'In this article',
    updated: (day: string) => `Updated ${day}`,
    copy: 'Copy the link',
    copied: 'Link copied',
    helpful: {
      question: 'Did this answer your question?',
      yes: 'Yes',
      no: 'No',
      thanksYes: 'Good. Thank you for telling us.',
      thanksNo: 'Sorry about that. Tell us what was missing and we will fix the article.',
      tell: 'Tell us',
    },
    related: 'In the same category',
    share: {
      label: 'Share this article',
      trigger: 'Share',
      body: 'Anyone with the link can read this article. No account is needed.',
    },
    failed: {
      title: 'This article did not load',
      body: 'The connection dropped while it was on its way. Nothing is wrong with the article.',
      retry: 'Try again',
    },
    loading: 'Loading the article',
    missing: {
      title: 'There is no article at this address',
      body: 'It may have been renamed or merged into another. Search the help centre for it.',
      action: 'Search the help centre',
    },
  },
}

export const CONTACT = {
  title: 'Contact us',
  description:
    'A person reads every message and answers within one working day. Fennel is made up, so in this demonstration your message stays in your browser.',
  back: 'Help centre',
  fields: {
    name: { label: 'Your name', missing: 'Tell us your name, so we know how to address you' },
    email: {
      label: 'Email address',
      description: 'Where we send the answer.',
      missing: 'Enter your email address',
      invalid: 'Enter an email address in the form name@example.com',
    },
    topic: {
      label: 'What is it about?',
      placeholder: 'Choose a topic',
      missing: 'Choose what your message is about',
      options: [
        { value: 'sales', label: 'A question before I sign up' },
        { value: 'billing', label: 'My plan or a receipt' },
        { value: 'payments', label: 'A payment or a payout' },
        { value: 'bug', label: 'Something is broken' },
        { value: 'privacy', label: 'My data' },
        { value: 'other', label: 'Something else' },
      ],
    },
    message: {
      label: 'Your message',
      description:
        'The more exact, the faster we can help: what you did, what you expected, what happened.',
      missing: 'Write your message',
      short: 'Write at least 20 characters, so we have enough to go on',
      count: (count: number, max: number) => `${count} of ${max} characters`,
    },
    copy: 'Send me a copy',
    consent: {
      label: 'I agree that Fennel may use what I wrote to answer me',
      missing: 'Tick the box so that we may answer you',
    },
  },
  summary: (count: number) => `The message cannot be sent yet: ${plural(count, 'thing')} to fix`,
  send: 'Send message',
  sending: 'Sending your message',
  cancel: 'Back to the help centre',
  sent: {
    title: 'Message sent',
    body: (email: string) => `We will answer at ${email} within one working day.`,
    reference: 'Your reference',
    copy: 'Copy the reference',
    copied: 'Reference copied',
    again: 'Send another message',
    help: 'Back to the help centre',
  },
}

export const LEGAL = {
  nav: { label: 'Legal documents', terms: 'Terms of service', privacy: 'Privacy policy' },
  toc: 'On this page',
  updated: (day: string) => `Last changed ${day}`,
  questions: 'Questions about this document?',
  contact: 'Write to us',
}
