import { type ComponentStates } from '@polymorph/react'
import styles from '@polymorph/recipes/controls/transfer-list.module.css'
import { FormField } from './FormField'
import { type ListboxOption, type ListboxOptionGroup } from './Listbox'
import { TransferList } from './TransferList'

/** States fixture, from `design/components/transfer-list.md`'s States table. */

const COLUMNS: ListboxOption[] = [
  { value: 'id', label: 'Ticket number' },
  { value: 'subject', label: 'Subject' },
  { value: 'status', label: 'Status' },
  { value: 'priority', label: 'Priority' },
  { value: 'requester', label: 'Requester' },
  { value: 'assignee', label: 'Assignee' },
  { value: 'created', label: 'Created' },
  { value: 'updated', label: 'Last updated' },
]

const GROUPED: (ListboxOption | ListboxOptionGroup)[] = [
  {
    label: 'Ticket',
    options: [
      { value: 'id', label: 'Ticket number' },
      { value: 'subject', label: 'Subject' },
      { value: 'status', label: 'Status' },
      { value: 'priority', label: 'Priority' },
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

// The ticket number is always shown, so it is chosen and cannot be removed.
const FIXED: ListboxOption[] = COLUMNS.map((option) =>
  option.value === 'id' ? { ...option, disabled: true } : option,
)

const LONG: ListboxOption[] = [
  {
    value: 'programme',
    label: 'Customer support operations for Europe, the Middle East and Africa',
  },
  { value: 'archive', label: 'ticket-export-eu-west-1-production-customer-support-archive' },
  { value: 'subject', label: 'Subject' },
]

const ALL = COLUMNS.map((option) => option.value)

export const states: ComponentStates = {
  component: 'TransferList',
  entries: [
    {
      name: 'nothing chosen',
      render: () => <TransferList options={COLUMNS} aria-label="Columns" />,
    },
    {
      name: 'three chosen',
      render: () => (
        <TransferList
          options={COLUMNS}
          defaultValue={['id', 'subject', 'status']}
          aria-label="Columns"
        />
      ),
    },
    {
      name: 'everything chosen',
      render: () => <TransferList options={COLUMNS} defaultValue={ALL} aria-label="Columns" />,
    },
    {
      name: 'groups',
      render: () => (
        <TransferList
          options={GROUPED}
          defaultValue={['subject', 'assignee']}
          aria-label="Columns"
        />
      ),
    },
    {
      name: 'a disabled option stays chosen',
      render: () => (
        <TransferList options={FIXED} defaultValue={['id', 'subject']} aria-label="Columns" />
      ),
    },
    {
      name: 'own words',
      render: () => (
        <TransferList
          options={COLUMNS}
          defaultValue={['id', 'subject']}
          aria-label="Columns"
          messages={{
            available: 'Hidden columns',
            chosen: 'Shown columns',
            add: 'Show',
            addAll: 'Show all',
            remove: 'Hide',
            removeAll: 'Hide all',
            chosenEmpty: 'No columns shown',
          }}
        />
      ),
    },
    {
      name: 'invalid',
      render: () => <TransferList options={COLUMNS} invalid aria-label="Columns" />,
      expect: { 'data-invalid': '' },
    },
    {
      name: 'disabled',
      render: () => (
        <TransferList options={COLUMNS} defaultValue={['subject']} disabled aria-label="Columns" />
      ),
      expect: { 'data-disabled': '' },
    },
    {
      name: 'via FormField — the field label names the group',
      render: () => (
        <FormField
          label="Columns to export"
          description="The file has one column for each chosen one."
          required
        >
          <TransferList options={COLUMNS} defaultValue={['id']} />
        </FormField>
      ),
      expect: { 'data-kind': 'group' },
    },
    {
      name: 'long labels at a narrow width',
      render: () => (
        <div className={styles.harness}>
          <TransferList options={LONG} defaultValue={['archive']} aria-label="Units" />
        </div>
      ),
    },
  ],

  // Every state a pointer or focus reaches is a Listbox's or a Button's, in their own recipes.
  requiredSelectors: [],
}
