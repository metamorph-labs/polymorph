import { useMemo, useRef, useState } from 'react'

import {
  Badge,
  Button,
  Card,
  ConfirmDialog,
  Dialog,
  EmptyState,
  FormField,
  Inline,
  Input,
  Menu,
  Select,
  SettingsPage,
  Stack,
  Table,
  Text,
  toast,
  type MenuEntry,
} from '@polymorph/react-ui'

import type { Label, LabelTone } from '../data/types'
import { countText } from '../format'
import { useMail } from '../state/store'
import { SETTINGS } from '../words/settings'
import { SettingsNav } from './SettingsNav'

/**
 * The labels: each in its colour with how many conversations carry it, renamed, recoloured or
 * deleted from its menu, and a new one made in a dialog. Each change says what it did.
 */

const TONES: readonly LabelTone[] = ['neutral', 'accent', 'info', 'success', 'warning', 'danger']

/** A name with its spacing tidied, compared without case. */
const sameName = (a: string, b: string): boolean =>
  a.trim().toLowerCase() === b.trim().toLowerCase()

export function SettingsLabelsPage() {
  const { state, dispatch } = useMail()
  const words = SETTINGS.labels
  const [dialog, setDialog] = useState<{ open: boolean; session: number; label: Label | null }>({
    open: false,
    session: 0,
    label: null,
  })
  // The label stays named while the dialog plays its exit, so its title does not change as it goes.
  const [deleting, setDeleting] = useState<{ open: boolean; label: Label | null }>({
    open: false,
    label: null,
  })

  const counts = useMemo(() => {
    const held = new Map<string, number>()
    for (const conversation of state.conversations) {
      if (conversation.place === 'trash') continue
      for (const id of conversation.labels) held.set(id, (held.get(id) ?? 0) + 1)
    }
    return held
  }, [state.conversations])
  const countOf = (label: Label) => counts.get(label.id) ?? 0
  const filtersOf = (label: Label) =>
    state.filters.filter((filter) => filter.labelId === label.id).length

  const open = (label: Label | null) =>
    setDialog((held) => ({ open: true, session: held.session + 1, label }))

  const recolour = (label: Label, tone: LabelTone) => {
    if (label.tone === tone) return
    dispatch({ type: 'saveLabel', label: { ...label, tone } })
    toast({ id: 'label-tone', title: words.done.recoloured(label.name, words.tones[tone]) })
  }

  const menu = (label: Label): MenuEntry[] => [
    { label: words.rename, icon: 'edit', onSelect: () => open(label) },
    {
      kind: 'submenu',
      label: words.colour,
      icon: 'droplet',
      items: TONES.map((tone) => ({
        kind: 'checkbox' as const,
        label: words.tones[tone],
        checked: label.tone === tone,
        onCheckedChange: (checked: boolean) => {
          if (checked) recolour(label, tone)
        },
      })),
    },
    { kind: 'separator' },
    {
      label: words.remove,
      icon: 'delete',
      tone: 'danger',
      onSelect: () => setDeleting({ open: true, label }),
    },
  ]

  const target = deleting.label

  return (
    <SettingsPage title={words.title} description={words.description}>
      <SettingsNav section="labels" />
      <Card title={words.list}>
        <Stack gap={5}>
          {state.labels.length === 0 ? (
            <EmptyState
              icon="tag"
              headingLevel={3}
              title={words.empty.title}
              description={words.empty.description}
            />
          ) : (
            <Table label={words.table.label} caption={words.table.label}>
              <Table.Head>
                <Table.Row>
                  <Table.Header>{words.table.name}</Table.Header>
                  <Table.Header numeric>{words.table.count}</Table.Header>
                  <Table.Header>{words.table.manage}</Table.Header>
                </Table.Row>
              </Table.Head>
              <Table.Body>
                {state.labels.map((label) => (
                  <Table.Row key={label.id}>
                    <Table.Cell>
                      <Badge tone={label.tone}>{label.name}</Badge>
                    </Table.Cell>
                    <Table.Cell numeric>{countText(countOf(label))}</Table.Cell>
                    <Table.Cell>
                      <Menu
                        align="end"
                        trigger={
                          <Button
                            variant="ghost"
                            tone="neutral"
                            size="sm"
                            iconOnly
                            icon="overflow"
                            label={words.menu(label.name)}
                          />
                        }
                        items={menu(label)}
                      />
                    </Table.Cell>
                  </Table.Row>
                ))}
              </Table.Body>
            </Table>
          )}
          <Inline>
            <Button icon="add" label={words.add} onClick={() => open(null)} />
          </Inline>
        </Stack>
      </Card>
      <LabelDialog
        key={dialog.session}
        label={dialog.label}
        open={dialog.open}
        onOpenChange={(next) => setDialog((held) => ({ ...held, open: next }))}
      />
      <ConfirmDialog
        open={deleting.open}
        onOpenChange={(next) => setDeleting((held) => ({ ...held, open: next }))}
        title={words.deleting.title(target?.name ?? '')}
        description={
          target === null ? undefined : words.deleting.body(countOf(target), filtersOf(target))
        }
        confirmLabel={words.deleting.confirm}
        cancelLabel={words.deleting.cancel}
        closeLabel={words.dialog.close}
        tone="danger"
        onConfirm={() => {
          if (target === null) return
          dispatch({ type: 'deleteLabel', id: target.id })
          toast({ id: 'label-deleted', title: words.done.deleted(target.name) })
        }}
      />
    </SettingsPage>
  )
}

interface LabelDialogProps {
  /** The label being renamed, or null for a new one. */
  label: Label | null
  open: boolean
  onOpenChange: (open: boolean) => void
}

/**
 * A new label's name and colour, or another name for a label. A name another label has is
 * refused in the field as it is typed, and an empty one when it is saved.
 */
function LabelDialog({ label, open, onOpenChange }: LabelDialogProps) {
  const { state, dispatch, newId } = useMail()
  const words = SETTINGS.labels.dialog
  const tones = SETTINGS.labels.tones
  const [name, setName] = useState(label?.name ?? '')
  const [tone, setTone] = useState<LabelTone>(label?.tone ?? 'info')
  const [empty, setEmpty] = useState(false)
  const field = useRef<HTMLInputElement>(null)

  const clash = state.labels.find((held) => held.id !== label?.id && sameName(held.name, name))
  const error =
    clash !== undefined ? words.errors.taken(clash.name) : empty ? words.errors.empty : undefined

  const save = () => {
    const clean = name.trim()
    if (clean === '' || clash !== undefined) {
      setEmpty(clean === '')
      field.current?.focus()
      return
    }
    if (label === null) {
      dispatch({ type: 'saveLabel', label: { id: newId('label'), name: clean, tone } })
      toast.success(SETTINGS.labels.done.created(clean))
    } else {
      dispatch({ type: 'saveLabel', label: { ...label, name: clean } })
      if (clean !== label.name) toast.success(SETTINGS.labels.done.renamed(clean))
    }
    onOpenChange(false)
  }

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title={label === null ? words.newTitle : words.renameTitle(label.name)}
      description={label === null ? words.newDescription : words.renameDescription}
      closeLabel={words.close}
      size="sm"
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
            label={label === null ? words.create : words.save}
            onClick={save}
          />
        </>
      }
    >
      <Stack gap={4}>
        <FormField label={words.name} error={error} required>
          <Input
            controlRef={field}
            value={name}
            maxLength={40}
            placeholder={words.namePlaceholder}
            autoComplete="off"
            onChange={(value) => {
              setName(value)
              setEmpty(false)
            }}
          />
        </FormField>
        {label === null ? (
          <FormField label={words.tone}>
            <Select
              value={tone}
              onChange={(value) => {
                if (value !== null) setTone(value as LabelTone)
              }}
              options={TONES.map((each) => ({ value: each, label: tones[each] }))}
            />
          </FormField>
        ) : null}
        <Inline gap={3} align="center">
          <Text size="sm" tone="secondary">
            {words.preview}
          </Text>
          <Badge tone={label?.tone ?? tone}>
            {name.trim() === '' ? words.previewFallback : name.trim()}
          </Badge>
        </Inline>
      </Stack>
    </Dialog>
  )
}
