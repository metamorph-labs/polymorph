'use client'

import { type ComponentStates } from '@polymorph/react'
import { ToggleGroup, type ToggleGroupOption } from './ToggleGroup'

/**
 * States fixture, from `design/components/toggle-group.md`'s States table.
 *
 * `'use client'` because the controlled entry passes an inline `onChange`, which the
 * client-directive law treats as needing a browser, as in `segmented-control.states.tsx`.
 */

const FILTERS: ToggleGroupOption[] = [
  { value: 'open', label: 'Open' },
  { value: 'mine', label: 'Mine' },
  { value: 'overdue', label: 'Overdue' },
]

const CHANNELS: ToggleGroupOption[] = [
  { value: 'email', label: 'Email', icon: 'mail' },
  { value: 'comments', label: 'Comments', icon: 'comment' },
  { value: 'push', label: 'Push', icon: 'notification' },
]

const DAYS: ToggleGroupOption[] = [
  { value: 'mon', label: 'Mon' },
  { value: 'tue', label: 'Tue' },
  { value: 'wed', label: 'Wed' },
  { value: 'thu', label: 'Thu' },
  { value: 'fri', label: 'Fri' },
  { value: 'sat', label: 'Sat' },
  { value: 'sun', label: 'Sun' },
]

export const states: ComponentStates = {
  component: 'ToggleGroup',

  entries: [
    {
      name: 'none pressed — no filter is an answer',
      render: () => <ToggleGroup options={FILTERS} label="Filter tickets" />,
      expect: { role: 'group', 'data-size': 'md' },
    },
    {
      name: 'two pressed',
      render: () => (
        <ToggleGroup options={FILTERS} defaultValue={['open', 'overdue']} label="Filter tickets" />
      ),
    },
    {
      name: 'with icons — the check takes the icon’s place',
      render: () => (
        <ToggleGroup options={CHANNELS} defaultValue={['comments']} label="Notify me by" />
      ),
    },
    {
      name: 'days of the week — the chips wrap',
      render: () => (
        <ToggleGroup
          options={DAYS}
          defaultValue={['mon', 'tue', 'wed', 'thu', 'fri']}
          label="Repeat on"
        />
      ),
    },
    {
      name: 'a long label ends in an ellipsis',
      render: () => (
        <ToggleGroup
          options={[
            { value: 'open', label: 'Open' },
            {
              value: 'waiting',
              label: 'Waiting on a reply from the customer for more than three working days',
            },
          ]}
          defaultValue={['waiting']}
          label="Filter tickets"
        />
      ),
    },
    {
      name: 'one option disabled',
      render: () => (
        <ToggleGroup
          options={[
            { value: 'open', label: 'Open' },
            { value: 'mine', label: 'Mine' },
            { value: 'overdue', label: 'Overdue', disabled: true },
          ]}
          defaultValue={['open']}
          label="Filter tickets"
        />
      ),
    },
    {
      name: 'disabled',
      render: () => (
        <ToggleGroup options={FILTERS} defaultValue={['open']} disabled label="Filter tickets" />
      ),
      expect: { 'data-disabled': '' },
    },
    {
      name: 'sm',
      render: () => (
        <ToggleGroup options={FILTERS} defaultValue={['mine']} size="sm" label="Filter tickets" />
      ),
      expect: { 'data-size': 'sm' },
    },
    {
      name: 'controlled',
      render: () => (
        <ToggleGroup
          options={FILTERS}
          value={['mine']}
          onChange={() => {}}
          label="Filter tickets"
        />
      ),
    },
  ],

  /*
   * Hover, focus and press, which no prop can produce, and the two attribute states on the
   * toggles, which the fixture's `expect` does not see because it reads the root. The browser
   * test covers those two on the toggles themselves.
   */
  requiredSelectors: [
    ':hover',
    ':focus-visible',
    ':active',
    '[data-state="on"]',
    '[data-disabled]',
  ],
}
