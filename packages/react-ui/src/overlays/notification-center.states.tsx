'use client'

import { type ComponentStates } from '@polymorph/react'
import { NotificationCenter, type NotificationItem } from './NotificationCenter'

/** States fixture, from `design/components/notification-center.md`'s States table. */

const noop = () => {}

/** Four notifications, newest first: a mention, an assignment, a finished export, a comment. */
const ITEMS: NotificationItem[] = [
  {
    id: 'mention',
    title: 'Ada Okafor mentioned you in Billing',
    description: '“Can you check the March invoice before Friday?”',
    time: '2m',
    read: false,
    avatar: { name: 'Ada Okafor' },
    href: '/notifications/mention',
  },
  {
    id: 'assigned',
    title: 'Bao Tran assigned you a ticket',
    description: 'Invoice shows the wrong currency',
    time: '1h',
    read: false,
    avatar: { name: 'Bao Tran' },
    href: '/notifications/assigned',
  },
  {
    id: 'export',
    title: 'Your export is ready',
    description: 'tickets-march.csv, 2.4 MB',
    time: '3h',
    read: false,
    icon: 'download',
    href: '/notifications/export',
  },
  {
    id: 'comment',
    title: 'Carmen Ruiz replied to your comment',
    time: '1d',
    read: true,
    avatar: { name: 'Carmen Ruiz' },
    href: '/notifications/comment',
  },
]

/** The mention and the export unread, so the open panel shows read and unread rows together. */
const SOME_READ = ITEMS.map((item, at) => ({ ...item, read: at !== 0 && at !== 2 }))

const ALL_READ = ITEMS.map((item) => ({ ...item, read: true }))

/** The same notifications with no address: each row is picked. */
const PICKED = SOME_READ.map(({ href: _href, ...item }) => item)

/**
 * The rows' links go to the app's router, so a press in the gallery or a law stays on the page.
 */
const HANDLERS = { onRead: noop, onReadAll: noop, onSelect: noop, onNavigate: noop }

export const states: ComponentStates = {
  component: 'NotificationCenter',

  entries: [
    {
      name: 'closed',
      render: () => <NotificationCenter label="Notifications" items={ITEMS} {...HANDLERS} />,
    },
    {
      name: 'open',
      render: () => (
        <NotificationCenter defaultOpen label="Notifications" items={SOME_READ} {...HANDLERS} />
      ),
    },
    {
      name: 'everything read',
      render: () => (
        <NotificationCenter defaultOpen label="Notifications" items={ALL_READ} {...HANDLERS} />
      ),
    },
    {
      name: 'more unread than loaded',
      render: () => (
        <NotificationCenter label="Notifications" items={ITEMS} unreadCount={128} {...HANDLERS} />
      ),
    },
    {
      name: 'picked rows',
      render: () => (
        <NotificationCenter defaultOpen label="Notifications" items={PICKED} {...HANDLERS} />
      ),
    },
    {
      name: 'no read controls',
      render: () => (
        <NotificationCenter
          defaultOpen
          label="Notifications"
          items={SOME_READ}
          onSelect={noop}
          onNavigate={noop}
        />
      ),
    },
    {
      name: 'empty',
      render: () => <NotificationCenter defaultOpen label="Notifications" items={[]} />,
    },
    {
      name: 'loading',
      render: () => <NotificationCenter defaultOpen loading label="Notifications" items={[]} />,
    },
    {
      name: 'a list with more to load',
      render: () => (
        <NotificationCenter
          defaultOpen
          hasMore
          onLoadMore={noop}
          label="Notifications"
          items={SOME_READ}
          {...HANDLERS}
        />
      ),
    },
    {
      name: 'the next window loading',
      render: () => (
        <NotificationCenter
          defaultOpen
          hasMore
          loading
          onLoadMore={noop}
          label="Notifications"
          items={SOME_READ}
          {...HANDLERS}
        />
      ),
    },
    {
      name: 'long words',
      render: () => (
        <NotificationCenter
          defaultOpen
          label="Notifications"
          items={[
            {
              id: 'long',
              title:
                'ticket-export-2026-eu-west-1-production-customer-support-archive-part-0001-of-0042',
              description:
                'The export of every ticket in the production workspace finished, and the archive is split into forty-two parts.',
              time: '5m',
              read: false,
              icon: 'download',
              href: '/notifications/long',
            },
            ...SOME_READ,
          ]}
          {...HANDLERS}
        />
      ),
    },
  ],

  // Every state is a prop's. Hover, focus and the open panel are styled by the Button, the List
  // and the Popover the member composes, in their own recipes.
  requiredSelectors: [],
}
