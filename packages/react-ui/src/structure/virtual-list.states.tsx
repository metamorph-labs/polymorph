'use client'

import { type ComponentStates } from '@polymorph/react'
import styles from '@polymorph/recipes/structure/virtual-list.module.css'
import type { ReactNode } from 'react'

import { Avatar } from './Avatar'
import { VirtualList, type VirtualListItem } from './VirtualList'

/**
 * States fixture, from `design/components/virtual-list.md`'s States table.
 *
 * The list fills its box, so an entry with more rows than a screen renders
 * inside a fixed-height harness (LogView's pattern). An entry whose root
 * attributes the laws read renders the list alone, because the laws read the
 * first element drawn, and a short list is no taller than its rows unboxed.
 * The rows are made by a rule from their place, so ten
 * thousand of them cost one function and no literal.
 */

const SENDERS = ['Ada Okafor', 'Bao Tran', 'Carmen Ruiz', 'Dev Patel', 'Elif Sahin', 'Femi Adeyemi']

const SUBJECTS = [
  'Invoice 4821 is overdue',
  'Your export is ready to download',
  'Re: the quarterly review, with the numbers from finance and two questions about the forecast',
  'Shift swap for Saturday',
  'Welcome to the team',
  'Build 812 failed on main',
  'Contract renewal: three changes to the terms we agreed in March',
]

/** Row `at` of an inbox: a sender, a subject and how long ago it arrived. */
export const inboxItem = (at: number): VirtualListItem => ({
  id: `m${at}`,
  title: SENDERS[at % SENDERS.length] as string,
  description: SUBJECTS[at % SUBJECTS.length] as string,
  meta: `${(at % 59) + 1}m`,
})

/** An inbox of `count` messages. */
export const inbox = (count: number): VirtualListItem[] =>
  Array.from({ length: count }, (_, at) => inboxItem(at))

/** Records of an audit log, which are only read. */
const AUDIT: VirtualListItem[] = Array.from({ length: 500 }, (_, at) => ({
  id: `a${at}`,
  title: `Role changed for ${SENDERS[at % SENDERS.length] as string}`,
  description: at % 2 === 0 ? 'Member to owner, by an administrator' : 'Owner to member',
  meta: `14:${String(at % 60).padStart(2, '0')}`,
}))

/** Rows whose heights differ: no description, one line, and a title that wraps. */
const UNEVEN: VirtualListItem[] = Array.from({ length: 1000 }, (_, at) => ({
  id: `u${at}`,
  title:
    at % 5 === 0
      ? `export-2026-eu-west-1-production-customer-support-archive-part-${at}-of-1000`
      : `Result ${at + 1}`,
  ...(at % 3 === 0 ? {} : { description: SUBJECTS[at % SUBJECTS.length] as string }),
}))

const noop = () => {}

const avatar = (item: VirtualListItem) => <Avatar name={item.title} />

const box = (child: ReactNode, narrow = false) => (
  <div className={narrow ? styles.harnessNarrow : styles.harness}>{child}</div>
)

const EMPTY = {
  title: 'No messages',
  description: 'Messages you receive will appear here.',
}

export const states: ComponentStates = {
  component: 'VirtualList',

  entries: [
    {
      name: 'an inbox — ten thousand rows that are picked, in a box',
      render: () =>
        box(
          <VirtualList
            label="Inbox"
            items={inbox(10_000)}
            onSelect={noop}
            leading={avatar}
            emptyState={EMPTY}
          />,
        ),
    },
    {
      name: 'rows that navigate — the current one is marked',
      render: () =>
        box(
          <VirtualList
            label="Messages"
            items={inbox(200).map((item, at) => ({
              ...item,
              href: `#${item.id}`,
              current: at === 0,
            }))}
            emptyState={EMPTY}
          />,
        ),
    },
    {
      name: 'rows that are read — a log of records',
      render: () => box(<VirtualList label="Audit log" items={AUDIT} emptyState={null} />),
    },
    {
      name: 'rows of unequal height — measured as they are drawn',
      render: () =>
        box(
          <VirtualList label="Search results" items={UNEVEN} onSelect={noop} emptyState={null} />,
        ),
    },
    {
      name: 'loading more — placeholder rows after the last row',
      render: () => (
        <VirtualList
          label="Inbox"
          items={inbox(6)}
          onSelect={noop}
          hasMore
          loading
          onLoadMore={noop}
          emptyState={EMPTY}
        />
      ),
      expect: { 'data-loading': '', 'data-empty': null },
    },
    {
      name: 'loading — no rows yet',
      render: () => <VirtualList label="Inbox" items={[]} hasMore loading emptyState={EMPTY} />,
      expect: { 'data-loading': '', 'data-empty': null },
    },
    {
      name: 'empty — nothing to show',
      render: () => <VirtualList label="Inbox" items={[]} emptyState={EMPTY} />,
      expect: { 'data-empty': '', 'data-loading': null },
    },
    {
      name: 'narrow — a phone’s column',
      render: () =>
        box(
          <VirtualList
            label="Inbox"
            items={inbox(10_000)}
            onSelect={noop}
            leading={avatar}
            emptyState={EMPTY}
          />,
          true,
        ),
    },
  ],

  // The window marks the list once it has measured it, which no prop reaches.
  // A row's hover and focus mark are List's, which the row composes.
  requiredSelectors: ['[data-windowed]', '[data-interactive]:hover', ':focus-visible'],
}
