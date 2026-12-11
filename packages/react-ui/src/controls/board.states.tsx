'use client'

import { useEffect } from 'react'

import { type ComponentStates } from '@polymorph/react'
import { Inline } from '../layout/Inline'
import { Menu } from '../overlays/Menu'
import { Avatar } from '../structure/Avatar'
import { Badge } from '../structure/Badge'
import { Board, type BoardColumn } from './Board'
import { Button } from './Button'

/** States fixture, from `design/components/board.md`'s States table. */

const SPRINT: BoardColumn[] = [
  {
    id: 'backlog',
    title: 'Backlog',
    items: [
      { id: 'search', title: 'Search the archive' },
      { id: 'export', title: 'Export to a spreadsheet' },
    ],
  },
  {
    id: 'todo',
    title: 'To do',
    items: [
      { id: 'login', title: 'Fix the sign-in loop' },
      { id: 'copy', title: 'Review the onboarding copy' },
      { id: 'invoice', title: 'Send invoices in the customer’s currency' },
    ],
  },
  {
    id: 'doing',
    title: 'In progress',
    items: [{ id: 'billing', title: 'Move the billing export' }],
  },
  {
    id: 'done',
    title: 'Done',
    items: [
      { id: 'dark', title: 'Dark mode for the reports' },
      { id: 'audit', title: 'Audit the admin roles' },
    ],
  },
]

const PEOPLE = ['Ada Okafor', 'Bao Tran', 'Carmen Ruiz']

const RICH: BoardColumn[] = [
  {
    id: 'todo',
    title: 'To do',
    items: [
      {
        id: 'login',
        title: 'Fix the sign-in loop',
        description: 'People who sign in with a company account land on the sign-in page again.',
        meta: 'Mar 14',
        leading: <Avatar name={PEOPLE[0] as string} size="sm" />,
        trailing: <Badge tone="danger">Urgent</Badge>,
      },
      {
        id: 'copy',
        title: 'Review the onboarding copy',
        meta: 'Mar 20',
        leading: <Avatar name={PEOPLE[1] as string} size="sm" />,
      },
    ],
  },
  {
    id: 'doing',
    title: 'In progress',
    items: [
      {
        id: 'billing',
        title: 'Move the billing export',
        description:
          'The export runs at night and times out for the largest accounts, so it moves to the queue that already runs the invoices.',
        meta: 'Mar 9',
        leading: <Avatar name={PEOPLE[2] as string} size="sm" />,
        trailing: <Badge tone="warning">Blocked</Badge>,
      },
    ],
  },
  {
    id: 'done',
    title: 'Done',
    items: [
      {
        id: 'dark',
        title: 'Dark mode for the reports',
        meta: 'Mar 2',
        trailing: <Badge tone="success">Shipped</Badge>,
      },
    ],
  },
]

/** A card's commands, as a tracker's card offers them behind its overflow Button. */
const commands = (key: string) => (
  <Menu
    align="end"
    items={[
      { label: 'Assign to me', icon: 'user', onSelect: () => {} },
      { label: 'Archive', icon: 'archive', onSelect: () => {} },
    ]}
    trigger={
      <Button
        variant="ghost"
        tone="neutral"
        size="sm"
        iconOnly
        icon="overflow"
        label={`Actions for ${key}`}
      />
    }
  />
)

/** Cards that open an issue's page, each with its key, its priority and its commands. */
const ISSUES: BoardColumn[] = [
  {
    id: 'todo',
    title: 'To do',
    items: [
      {
        id: 'login',
        title: 'Fix the sign-in loop for people with a company account',
        href: '#login',
        description: 'APP-12',
        trailing: (
          <Inline gap={2} align="center">
            <Badge tone="danger">Urgent</Badge>
            {commands('APP-12')}
          </Inline>
        ),
      },
      {
        id: 'copy',
        title: 'Review the onboarding copy',
        href: '#copy',
        description: 'APP-15',
        trailing: (
          <Inline gap={2} align="center">
            <Badge tone="neutral">Medium</Badge>
            {commands('APP-15')}
          </Inline>
        ),
      },
    ],
  },
  {
    id: 'doing',
    title: 'In progress',
    items: [
      {
        id: 'billing',
        title: 'Move the billing export',
        href: '#billing',
        description: 'APP-9',
        leading: <Avatar name={PEOPLE[2] as string} size="sm" />,
        trailing: commands('APP-9'),
      },
    ],
  },
  {
    id: 'review',
    title: 'In review',
    items: [{ id: 'audit', title: 'Audit the admin roles', onSelect: () => {} }],
  },
]

const TRIP: BoardColumn[] = [
  {
    id: 'planned',
    title: 'Planned stops',
    items: [
      { id: 'lisbon', title: 'Lisbon', meta: '3 nights' },
      { id: 'porto', title: 'Porto', meta: '2 nights' },
    ],
  },
  {
    id: 'ideas',
    title: 'Ideas',
    items: [
      { id: 'sintra', title: 'Sintra', meta: 'Day trip' },
      { id: 'evora', title: 'Évora', meta: '1 night' },
      { id: 'coast', title: 'The Alentejo coast' },
    ],
  },
]

const LONG_TITLE =
  'quarterly-revenue-report-2026-eu-west-1-production-finance-archive-part-0001-of-0042'

/**
 * The handle of the lifted entry's second card. No prop holds a card, because a person does, so
 * the entry presses the handle once it is drawn, as a reader presses it. The label is this
 * entry's alone, so a gallery page with every entry presses no other.
 */
const LIFT = '[aria-label="Release board"] [data-board-item="copy"] [data-board-part="handle"]'

/** How many frames the press waits for the handle before it gives up. */
const PRESS_FRAMES = 60

function LiftOnce() {
  useEffect(() => {
    let frame = 0
    let waited = 0
    const press = () => {
      const handle = document.querySelector<HTMLButtonElement>(LIFT)
      if (handle === null) {
        if (++waited < PRESS_FRAMES) frame = requestAnimationFrame(press)
        return
      }
      handle.click()
    }
    frame = requestAnimationFrame(press)
    return () => cancelAnimationFrame(frame)
  }, [])
  return null
}

export const states: ComponentStates = {
  component: 'Board',

  entries: [
    {
      name: 'default — a kanban board of four columns',
      render: () => <Board label="Sprint 14" columns={SPRINT} />,
    },
    {
      name: 'cards with more — a description, a meta, a leading Avatar and a trailing Badge',
      render: () => <Board label="Support rota" columns={RICH} />,
    },
    {
      name: 'cards that open — each title opens the card, with its Badge and its Menu at the end',
      // The router takes the links, so a press in the gallery or a law stays on the page.
      render: () => <Board label="Issues by status" columns={ISSUES} onNavigate={() => {}} />,
    },
    {
      name: 'an empty column — it shows where a card can land',
      render: () => (
        <Board
          label="Launch checklist"
          columns={[
            { id: 'open', title: 'Open', items: SPRINT[1]?.items ?? [] },
            { id: 'review', title: 'In review', items: [] },
            { id: 'closed', title: 'Closed', items: SPRINT[3]?.items ?? [] },
          ]}
        />
      ),
    },
    {
      name: 'a column with an action — an add Button at each header’s end',
      render: () => (
        <Board
          label="Team board"
          columns={SPRINT.slice(1).map((column) => ({
            ...column,
            trailing: (
              <Button
                variant="ghost"
                tone="neutral"
                size="sm"
                iconOnly
                icon="add"
                label={`Add a card to ${column.title}`}
              />
            ),
          }))}
        />
      ),
    },
    {
      name: 'vertical — two lists stacked, a list to another list',
      render: () => <Board label="Trip plan" columns={TRIP} orientation="vertical" />,
      expect: { 'data-orientation': 'vertical' },
    },
    {
      name: 'a fixed card and a closed column — one card cannot move and no card enters Done',
      render: () => (
        <Board
          label="Sprint 14, Done closed"
          columns={SPRINT.map((column) =>
            column.id === 'done'
              ? { ...column, disabled: true }
              : column.id === 'todo'
                ? {
                    ...column,
                    items: column.items.map((item, index) =>
                      index === 0 ? { ...item, disabled: true } : item,
                    ),
                  }
                : column,
          )}
        />
      ),
    },
    {
      name: 'disabled — no card moves',
      render: () => <Board label="Sprint 14" columns={SPRINT} disabled />,
      expect: { 'data-disabled': '' },
    },
    {
      name: 'controlled — the application holds where each card is',
      render: () => (
        <Board
          label="Sprint 14"
          columns={SPRINT}
          value={{ todo: ['copy', 'login'], doing: ['invoice', 'billing'] }}
          onChange={() => {}}
        />
      ),
    },
    {
      name: 'lifted — a card held, with its Move Buttons',
      render: () => (
        // Keyed, because the conformance adapter passes these on as an array when it sets the
        // member's props.
        <>
          <Board key="board" label="Release board" columns={SPRINT} />
          <LiftOnce key="press" />
        </>
      ),
    },
    {
      name: 'a long title — it wraps, so the board does not widen the page',
      render: () => (
        <Board
          label="Exports"
          columns={[
            {
              id: 'queued',
              title: 'Queued',
              items: [
                { id: 'long', title: LONG_TITLE, meta: '4.2 GB' },
                { id: 'short', title: 'Summary', meta: '12 KB' },
              ],
            },
            { id: 'sent', title: 'Sent', items: [] },
          ]}
        />
      ),
    },
    {
      name: 'empty — an EmptyState stands in its place',
      render: () => <Board label="Sprint 14" columns={[]} />,
      rendersNothing: true,
    },
  ],

  /*
   * The states a prop cannot reach: the pointer over a handle or a card that opens, keyboard
   * focus on a handle or a card's title, a card a
   * pointer drags, the column a card would land in from another, a card springing to its place
   * after a drop, and the slot drawn under a drag. The held card is reached by the lifted
   * entry's press.
   */
  requiredSelectors: [
    ':hover',
    ':focus-visible',
    '[data-lifted]',
    '[data-dragging]',
    '[data-receiving]',
    "[data-settling='held']",
    '[data-visible]',
  ],
}
