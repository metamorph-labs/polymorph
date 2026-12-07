'use client'

import { useEffect } from 'react'

import { type ComponentStates } from '@polymorph/react'
import { Avatar } from '../structure/Avatar'
import { Badge } from '../structure/Badge'
import { SortableList, type SortableListItem } from './SortableList'
import { Switch } from './Switch'

/** States fixture, from `design/components/sortable-list.md`'s States table. */

const COLUMNS: SortableListItem[] = [
  { id: 'name', title: 'Name' },
  { id: 'status', title: 'Status' },
  { id: 'owner', title: 'Owner' },
  { id: 'priority', title: 'Priority' },
  { id: 'updated', title: 'Last updated' },
]

const TRACKS: SortableListItem[] = [
  { id: 'harbour', title: 'Harbour Lights', description: 'Mara Quinn', meta: '3:41' },
  { id: 'paper', title: 'Paper Moons', description: 'The Lowlands', meta: '4:12' },
  { id: 'slow', title: 'Slow Weather', description: 'Ines Achebe', meta: '5:03' },
  { id: 'tidal', title: 'Tidal', description: 'Mara Quinn', meta: '2:58' },
]

const STEPS: SortableListItem[] = [
  { id: 'brief', title: 'Read the brief' },
  { id: 'draft', title: 'Write a first draft' },
  { id: 'review', title: 'Ask for a review' },
  { id: 'ship', title: 'Publish' },
]

const PEOPLE = ['Ada Okafor', 'Bao Tran', 'Carmen Ruiz']

const LONG_TITLE =
  'quarterly-revenue-report-2026-eu-west-1-production-finance-archive-part-0001-of-0042'

/**
 * The handle of the lifted entry's second row. No prop holds a row, because a person does, so
 * the entry presses the handle once it is drawn, as a reader presses it. The label is this
 * entry's alone, so a gallery page with every entry presses no other.
 */
const LIFT = 'ul[aria-label="Checklist steps"] > li:nth-child(2) [data-sortable-list-part="handle"]'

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
  component: 'SortableList',

  entries: [
    {
      name: 'default — the columns of a table, in the order a person set',
      render: () => <SortableList label="Column order" items={COLUMNS} />,
    },
    {
      name: 'a playlist — a description and a meta on each row',
      render: () => <SortableList label="Up next" items={TRACKS} />,
    },
    {
      name: 'a rota — a leading Avatar and a trailing Switch on each row',
      render: () => (
        <SortableList
          label="On-call order"
          items={PEOPLE.map((person, index) => ({
            id: person,
            title: person,
            leading: <Avatar name={person} size="sm" />,
            trailing: <Switch aria-label={`${person} is available`} defaultChecked={index !== 1} />,
          }))}
        />
      ),
    },
    {
      name: 'rows of different heights — a long description wraps to two lines',
      render: () => (
        <SortableList
          label="Priorities"
          items={[
            { id: 'a', title: 'Fix the sign-in loop' },
            {
              id: 'b',
              title: 'Move the billing export',
              description:
                'The export runs at night and times out for the largest accounts, so it moves to the queue that already runs the invoices, with a retry for each account.',
              trailing: <Badge tone="warning">Blocked</Badge>,
            },
            { id: 'c', title: 'Answer the survey' },
          ]}
        />
      ),
    },
    {
      name: 'a fixed row — the first column cannot move',
      render: () => (
        <SortableList
          label="Columns, the first fixed"
          items={COLUMNS.map((column, index) =>
            index === 0 ? { ...column, disabled: true } : column,
          )}
        />
      ),
    },
    {
      name: 'disabled — no row moves',
      render: () => <SortableList label="Column order" items={COLUMNS} disabled />,
      expect: { 'data-disabled': '' },
    },
    {
      name: 'controlled — the application holds the order',
      render: () => (
        <SortableList
          label="Column order"
          items={COLUMNS}
          value={['updated', 'name', 'status', 'owner', 'priority']}
          onChange={() => {}}
        />
      ),
    },
    {
      name: 'lifted — a row held, with its Move up and Move down',
      render: () => (
        // Keyed, because the conformance adapter passes these on as an array when it sets the
        // member's props.
        <>
          <SortableList key="list" label="Checklist steps" items={STEPS} />
          <LiftOnce key="press" />
        </>
      ),
    },
    {
      name: 'a long title — it wraps, so the list does not widen the page',
      render: () => (
        <SortableList
          label="Exports"
          items={[
            { id: 'long', title: LONG_TITLE, meta: '4.2 GB' },
            { id: 'short', title: 'Summary', meta: '12 KB' },
          ]}
        />
      ),
    },
    {
      name: 'empty — an EmptyState stands in its place',
      render: () => <SortableList label="Column order" items={[]} />,
      rendersNothing: true,
    },
  ],

  /*
   * The states a prop cannot reach: the pointer over a handle, keyboard focus on it, a row a
   * pointer drags, a row springing to its place after a drop, and the slot drawn under a drag.
   * The held row is reached by the lifted entry's press.
   */
  requiredSelectors: [
    ':hover',
    ':focus-visible',
    '[data-lifted]',
    '[data-dragging]',
    "[data-settling='held']",
    '[data-visible]',
  ],
}
