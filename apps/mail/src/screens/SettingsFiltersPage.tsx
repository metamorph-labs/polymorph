import { useRef, useState } from 'react'

import {
  Button,
  Card,
  ConfirmDialog,
  Drawer,
  EmptyState,
  FormField,
  Inline,
  Input,
  Select,
  SettingsPage,
  Stack,
  Switch,
  Table,
  Text,
  toast,
} from '@polymorph/react-ui'

import type { Filter, FilterAction, FilterField, Label } from '../data/types'
import { applyFilters } from '../logic/mailbox'
import { useMail } from '../state/store'
import { SETTINGS } from '../words/settings'
import { SettingsNav } from './SettingsNav'

/**
 * The filters: what each looks for and what it does, switched on and off in its row, made and
 * edited in a drawer, deleted after asking, and run on the inbox at once with an Undo.
 */

const FIELDS: readonly FilterField[] = ['from', 'subject', 'body']
const ACTIONS: readonly FilterAction[] = ['label', 'star', 'archive', 'read']

/** What a filter does, in the words the table writes it. */
function thenText(filter: Filter, labels: readonly Label[]): string {
  const words = SETTINGS.filters.then
  if (filter.action !== 'label') return words[filter.action]
  const label = labels.find((held) => held.id === filter.labelId)
  return label === undefined ? words.noLabel : words.label(label.name)
}

export function SettingsFiltersPage() {
  const { state, dispatch } = useMail()
  const words = SETTINGS.filters
  const [drawer, setDrawer] = useState<{ open: boolean; session: number; filter: Filter | null }>({
    open: false,
    session: 0,
    filter: null,
  })
  // The filter stays named while the dialog plays its exit, so its title does not change as it goes.
  const [deleting, setDeleting] = useState<{ open: boolean; filter: Filter | null }>({
    open: false,
    filter: null,
  })

  const edit = (filter: Filter | null) =>
    setDrawer((held) => ({ open: true, session: held.session + 1, filter }))

  const toggle = (filter: Filter, enabled: boolean) => {
    dispatch({ type: 'saveFilter', filter: { ...filter, enabled } })
    toast({
      id: 'filter-enabled',
      title: enabled ? words.done.on(filter.name) : words.done.off(filter.name),
      durationMs: 3000,
    })
  }

  // The count is the reducer's own test, read before it runs, so the toast says what it did.
  const run = () => {
    const changed = state.conversations.filter(
      (conversation) =>
        conversation.place === 'inbox' &&
        JSON.stringify(applyFilters(conversation, state.filters)) !== JSON.stringify(conversation),
    ).length
    dispatch({ type: 'runFilters' })
    if (changed === 0) {
      toast({ id: 'filters-ran', title: words.done.nothing, durationMs: 4000 })
      return
    }
    toast({
      id: 'filters-ran',
      title: words.done.ran(changed),
      action: {
        label: words.done.undo,
        onClick: () => {
          dispatch({ type: 'undo' })
          toast({ id: 'filters-ran', title: words.done.undone, durationMs: 3000 })
        },
      },
      durationMs: 8000,
    })
  }

  const target = deleting.filter

  return (
    <SettingsPage title={words.title} description={words.description}>
      <SettingsNav section="filters" />
      <Card title={words.list}>
        <Stack gap={5}>
          {state.filters.length === 0 ? (
            <EmptyState
              icon="filter"
              headingLevel={3}
              title={words.empty.title}
              description={words.empty.description}
            />
          ) : (
            <Table label={words.table.label} caption={words.table.label}>
              <Table.Head>
                <Table.Row>
                  <Table.Header>{words.table.name}</Table.Header>
                  <Table.Header>{words.table.when}</Table.Header>
                  <Table.Header>{words.table.then}</Table.Header>
                  <Table.Header>{words.table.enabled}</Table.Header>
                  <Table.Header>{words.table.manage}</Table.Header>
                </Table.Row>
              </Table.Head>
              <Table.Body>
                {state.filters.map((filter) => (
                  <Table.Row key={filter.id}>
                    <Table.Cell>{filter.name}</Table.Cell>
                    <Table.Cell>
                      {words.when(words.fields[filter.field], filter.contains)}
                    </Table.Cell>
                    <Table.Cell>{thenText(filter, state.labels)}</Table.Cell>
                    <Table.Cell>
                      <Switch
                        aria-label={words.enabled(filter.name)}
                        checked={filter.enabled}
                        onCheckedChange={(enabled) => toggle(filter, enabled)}
                      />
                    </Table.Cell>
                    <Table.Cell>
                      <Inline gap={1}>
                        <Button
                          variant="ghost"
                          tone="neutral"
                          size="sm"
                          iconOnly
                          icon="edit"
                          label={words.edit(filter.name)}
                          onClick={() => edit(filter)}
                        />
                        <Button
                          variant="ghost"
                          tone="danger"
                          size="sm"
                          iconOnly
                          icon="delete"
                          label={words.remove(filter.name)}
                          onClick={() => setDeleting({ open: true, filter })}
                        />
                      </Inline>
                    </Table.Cell>
                  </Table.Row>
                ))}
              </Table.Body>
            </Table>
          )}
          <Inline gap={3} wrap>
            <Button icon="add" label={words.add} onClick={() => edit(null)} />
            {state.filters.length === 0 ? null : (
              <Button variant="outline" tone="neutral" icon="run" label={words.run} onClick={run} />
            )}
          </Inline>
        </Stack>
      </Card>
      <FilterDrawer
        key={drawer.session}
        filter={drawer.filter}
        open={drawer.open}
        onOpenChange={(next) => setDrawer((held) => ({ ...held, open: next }))}
      />
      <ConfirmDialog
        open={deleting.open}
        onOpenChange={(next) => setDeleting((held) => ({ ...held, open: next }))}
        title={words.deleting.title(target?.name ?? '')}
        description={words.deleting.body}
        confirmLabel={words.deleting.confirm}
        cancelLabel={words.deleting.cancel}
        closeLabel={words.drawer.close}
        tone="danger"
        onConfirm={() => {
          if (target === null) return
          dispatch({ type: 'deleteFilter', id: target.id })
          toast({ id: 'filter-deleted', title: words.done.deleted(target.name) })
        }}
      />
    </SettingsPage>
  )
}

interface Draft {
  name: string
  field: FilterField
  contains: string
  action: FilterAction
  labelId: string | null
}

interface Faults {
  name?: string
  contains?: string
  labelId?: string
}

interface FilterDrawerProps {
  /** The filter being edited, or null for a new one. */
  filter: Filter | null
  open: boolean
  onOpenChange: (open: boolean) => void
}

/**
 * A filter's form. It refuses a filter with no name, nothing to look for, or no label to apply,
 * and says so under the field. Its parent gives it a new `key` each time it opens.
 */
function FilterDrawer({ filter, open, onOpenChange }: FilterDrawerProps) {
  const { state, dispatch, newId } = useMail()
  const words = SETTINGS.filters.drawer
  const [draft, setDraft] = useState<Draft>(() => ({
    name: filter?.name ?? '',
    field: filter?.field ?? 'from',
    contains: filter?.contains ?? '',
    action: filter?.action ?? 'label',
    labelId: filter?.labelId ?? null,
  }))
  const [faults, setFaults] = useState<Faults>({})
  const nameField = useRef<HTMLInputElement>(null)
  const textField = useRef<HTMLInputElement>(null)

  const set = <Key extends keyof Draft>(key: Key, value: Draft[Key]) => {
    setDraft((held) => ({ ...held, [key]: value }))
    setFaults((held) => ({ ...held, [key]: undefined }))
  }

  const labelled = draft.action === 'label'
  const labelKnown =
    draft.labelId !== null && state.labels.some((label) => label.id === draft.labelId)

  const save = () => {
    const found: Faults = {
      name: draft.name.trim() === '' ? words.errors.name : undefined,
      contains: draft.contains.trim() === '' ? words.errors.text : undefined,
      labelId: labelled && !labelKnown ? words.errors.label : undefined,
    }
    if (found.name !== undefined || found.contains !== undefined || found.labelId !== undefined) {
      setFaults(found)
      if (found.name !== undefined) nameField.current?.focus()
      else if (found.contains !== undefined) textField.current?.focus()
      return
    }
    const fields = {
      name: draft.name.trim(),
      field: draft.field,
      contains: draft.contains.trim(),
      action: draft.action,
      labelId: labelled ? (draft.labelId ?? undefined) : undefined,
    }
    const saved: Filter =
      filter === null ? { id: newId('filter'), enabled: true, ...fields } : { ...filter, ...fields }
    dispatch({ type: 'saveFilter', filter: saved })
    toast.success(
      filter === null
        ? SETTINGS.filters.done.created(saved.name)
        : SETTINGS.filters.done.saved(saved.name),
    )
    onOpenChange(false)
  }

  return (
    <Drawer
      open={open}
      onOpenChange={onOpenChange}
      title={filter === null ? words.newTitle : words.editTitle(filter.name)}
      description={filter === null ? words.newDescription : words.editDescription}
      closeLabel={words.close}
      footer={
        <>
          <Button
            variant="outline"
            tone="neutral"
            label={words.cancel}
            onClick={() => onOpenChange(false)}
          />
          <Button
            icon="confirm"
            label={filter === null ? words.create : words.save}
            onClick={save}
          />
        </>
      }
    >
      <Stack gap={4}>
        <FormField label={words.name} error={faults.name} required>
          <Input
            controlRef={nameField}
            value={draft.name}
            onChange={(value) => set('name', value)}
            placeholder={words.namePlaceholder}
            autoComplete="off"
          />
        </FormField>
        <FormField label={words.field}>
          <Select
            value={draft.field}
            onChange={(value) => {
              if (value !== null) set('field', value as FilterField)
            }}
            options={FIELDS.map((field) => ({
              value: field,
              label: SETTINGS.filters.fields[field],
            }))}
          />
        </FormField>
        <FormField label={words.text} description={words.textHelp} error={faults.contains} required>
          <Input
            controlRef={textField}
            value={draft.contains}
            onChange={(value) => set('contains', value)}
            placeholder={words.textPlaceholder}
            autoComplete="off"
          />
        </FormField>
        <FormField label={words.action}>
          <Select
            value={draft.action}
            onChange={(value) => {
              if (value !== null) set('action', value as FilterAction)
            }}
            options={ACTIONS.map((action) => ({
              value: action,
              label: SETTINGS.filters.actions[action],
            }))}
          />
        </FormField>
        {labelled ? (
          state.labels.length === 0 ? (
            <Text size="sm" tone="secondary">
              {words.noLabels}
            </Text>
          ) : (
            <FormField label={words.label} error={faults.labelId} required>
              <Select
                value={labelKnown ? draft.labelId : null}
                placeholder={words.labelPlaceholder}
                onChange={(value) => set('labelId', value)}
                options={state.labels.map((label) => ({ value: label.id, label: label.name }))}
              />
            </FormField>
          )
        ) : null}
      </Stack>
    </Drawer>
  )
}
