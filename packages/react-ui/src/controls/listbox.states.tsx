import { type ComponentStates } from '@polymorph/react'
import styles from '@polymorph/recipes/controls/listbox.module.css'
import { FormField } from './FormField'
import { Listbox, type ListboxOption, type ListboxOptionGroup } from './Listbox'

/** States fixture, from `design/components/listbox.md`'s States table. */

const VIEWS: ListboxOption[] = [
  { value: 'open', label: 'Open tickets' },
  { value: 'mine', label: 'Assigned to me' },
  { value: 'waiting', label: 'Waiting on customer' },
  { value: 'solved', label: 'Solved this week' },
]

const COLUMNS: ListboxOption[] = [
  { value: 'id', label: 'Ticket number' },
  { value: 'subject', label: 'Subject' },
  { value: 'requester', label: 'Requester' },
  { value: 'assignee', label: 'Assignee' },
  { value: 'status', label: 'Status' },
  { value: 'updated', label: 'Last updated' },
]

const GROUPED: (ListboxOption | ListboxOptionGroup)[] = [
  {
    label: 'Ticket',
    options: [
      { value: 'id', label: 'Ticket number' },
      { value: 'subject', label: 'Subject' },
      { value: 'status', label: 'Status' },
    ],
  },
  {
    label: 'People',
    options: [
      { value: 'requester', label: 'Requester' },
      { value: 'assignee', label: 'Assignee' },
    ],
  },
]

const DESCRIBED: ListboxOption[] = [
  { value: 'csv', label: 'CSV', description: 'One row per ticket, for a spreadsheet.' },
  { value: 'json', label: 'JSON', description: 'Every field, for another program.' },
  { value: 'pdf', label: 'PDF', description: 'A printed report.', disabled: true },
]

const REGIONS: ListboxOption[] = [
  'Amsterdam',
  'Bangalore',
  'Cape Town',
  'Dublin',
  'Frankfurt',
  'Hong Kong',
  'Jakarta',
  'London',
  'Madrid',
  'Montreal',
  'Mumbai',
  'Oregon',
  'Paris',
  'São Paulo',
  'Seoul',
  'Singapore',
  'Stockholm',
  'Sydney',
  'Tokyo',
  'Zurich',
].map((label) => ({ value: label.toLowerCase().replace(/\W+/g, '-'), label }))

const LONG: ListboxOption[] = [
  {
    value: 'programme',
    label: 'Customer support operations for Europe, the Middle East and Africa',
  },
  {
    value: 'archive',
    label: 'ticket-export-eu-west-1-production-customer-support-archive',
    description: 'Holds the exports of the last twelve months, one unit for each region',
  },
]

export const states: ComponentStates = {
  component: 'Listbox',

  entries: [
    {
      name: 'one choice — nothing chosen',
      render: () => <Listbox options={VIEWS} aria-label="Saved view" />,
    },
    {
      name: 'one choice — an option chosen',
      render: () => <Listbox options={VIEWS} defaultValue="waiting" aria-label="Saved view" />,
    },
    {
      name: 'several choices — nothing chosen',
      render: () => <Listbox multiple options={COLUMNS} aria-label="Columns to export" />,
      expect: { 'data-size': 'md' },
    },
    {
      name: 'several choices — three chosen',
      render: () => (
        <Listbox
          multiple
          options={COLUMNS}
          defaultValue={['id', 'subject', 'status']}
          aria-label="Columns to export"
        />
      ),
    },
    {
      name: 'groups',
      render: () => (
        <Listbox
          multiple
          options={GROUPED}
          defaultValue={['subject']}
          aria-label="Columns to export"
        />
      ),
    },
    {
      name: 'descriptions and a disabled option',
      render: () => <Listbox options={DESCRIBED} aria-label="Format" />,
    },
    {
      name: 'a long list — the chosen option in view',
      render: () => <Listbox options={REGIONS} defaultValue="sydney" aria-label="Region" />,
    },
    {
      name: 'empty',
      render: () => (
        <Listbox
          multiple
          options={[]}
          messages={{ empty: 'No columns to add' }}
          aria-label="Columns to export"
        />
      ),
    },
    {
      name: 'small',
      render: () => (
        <Listbox size="sm" options={VIEWS} defaultValue="mine" aria-label="Saved view" />
      ),
      expect: { 'data-size': 'sm' },
    },
    {
      name: 'large',
      render: () => (
        <Listbox size="lg" options={VIEWS} defaultValue="mine" aria-label="Saved view" />
      ),
      expect: { 'data-size': 'lg' },
    },
    {
      name: 'invalid',
      render: () => <Listbox multiple invalid options={COLUMNS} aria-label="Columns to export" />,
      expect: { 'data-invalid': '' },
    },
    {
      name: 'disabled',
      render: () => (
        <Listbox
          multiple
          disabled
          options={COLUMNS}
          defaultValue={['subject']}
          aria-label="Columns to export"
        />
      ),
      expect: { 'data-disabled': '' },
    },
    {
      name: 'via FormField — the field label names the list',
      render: () => (
        <FormField
          label="Columns to export"
          description="The file has one column for each."
          required
        >
          <Listbox multiple options={COLUMNS} defaultValue={['id']} />
        </FormField>
      ),
      expect: { 'data-kind': 'group' },
    },
    {
      name: 'long labels at a narrow width',
      render: () => (
        <div className={styles.harness}>
          <Listbox options={LONG} defaultValue="archive" aria-label="Unit" />
        </div>
      ),
    },
  ],

  // A pointer's states, focus, and the box's focus mark when the empty list holds focus.
  requiredSelectors: [':hover', ':focus-visible', ':active'],
}
