import { useState } from 'react'

import {
  Button,
  Combobox,
  Dialog,
  FormField,
  Grid,
  Inline,
  Input,
  Select,
  Stack,
  toast,
} from '@polymorph/react-ui'

import { PRIORITY_LABEL, STATUS_LABEL } from '../data/labels'
import { PRIORITIES, STATUSES, type Priority, type Status } from '../data/types'
import { draftErrors, draftFor, type Template } from '../logic/templates'
import { navigate, paths } from '../router'
import type { IssueDraft } from '../state/reduce'
import { useApp } from '../state/store'
import { WORDS } from '../words'

export interface QuickCreateRequest {
  template: Template
  preset: Partial<IssueDraft>
}

export interface QuickCreateProps {
  /** What to start from, or `null` while the dialog is closed. */
  request: QuickCreateRequest | null
  onClose: () => void
}

/**
 * The short new-issue form, opened from anywhere. It holds the fields that matter on the first
 * day. The whole form takes over what has been typed.
 */
export function QuickCreate({ request, onClose }: QuickCreateProps) {
  const { data, state, dispatch, create } = useApp()
  const words = WORDS.create
  const [draft, setDraft] = useState<IssueDraft>(() => draftFor('blank', null))
  const [tried, setTried] = useState(false)

  // Each opening starts from its template, in the project the list is narrowed to.
  const [opened, setOpened] = useState<QuickCreateRequest | null>(null)
  if (request !== opened) {
    setOpened(request)
    if (request !== null) {
      setDraft({
        ...draftFor(request.template, state.filters.projectId ?? data.projects[0]?.id ?? null),
        ...request.preset,
      })
      setTried(false)
    }
  }

  const errors = tried ? draftErrors(draft, data.today) : []
  const errorFor = (field: string) => errors.find((error) => error.field === field)?.message
  const project = data.projects.find((candidate) => candidate.id === draft.projectId)
  const members = state.people.filter((person) => project?.memberIds.includes(person.id) ?? true)
  const set = (patch: Partial<IssueDraft>) => setDraft((held) => ({ ...held, ...patch }))

  const submit = () => {
    if (draftErrors(draft, data.today).length > 0) {
      setTried(true)
      return
    }
    const id = create(draft)
    onClose()
    toast({
      title: WORDS.said.created(id),
      tone: 'success',
      durationMs: 8000,
      action: { label: WORDS.said.openCreated, onClick: () => navigate(paths.issue(id)) },
    })
  }

  return (
    <Dialog
      open={request !== null}
      onOpenChange={(open) => {
        if (!open) onClose()
      }}
      title={
        request?.template === 'bug'
          ? words.bugTitle
          : request?.template === 'feature'
            ? words.featureTitle
            : words.title
      }
      description={words.description}
    >
      <form
        noValidate
        onSubmit={(event) => {
          event.preventDefault()
          submit()
        }}
      >
        <Stack gap={5}>
          <FormField label={words.fields.title} error={errorFor('title')} required>
            <Input
              value={draft.title}
              onChange={(title) => set({ title })}
              placeholder={words.fields.titlePlaceholder}
              autoFocus
            />
          </FormField>
          <Grid columns={2} gap={4}>
            <FormField label={words.fields.project} error={errorFor('project')} required>
              <Select
                options={data.projects.map((entry) => ({ value: entry.id, label: entry.name }))}
                value={draft.projectId}
                onChange={(projectId) =>
                  set({ projectId, assigneeId: null, componentId: null, parentId: null })
                }
              />
            </FormField>
            <FormField label={words.fields.assignee}>
              <Combobox
                options={members.map((person) => ({
                  value: person.id,
                  label: person.name,
                  description: person.role,
                }))}
                value={draft.assigneeId}
                onChange={(assigneeId) => set({ assigneeId })}
                placeholder={words.fields.assigneePlaceholder}
                emptyMessage={words.fields.noPeople}
                clearable
              />
            </FormField>
            <FormField label={words.fields.status}>
              <Select
                options={STATUSES.map((status) => ({ value: status, label: STATUS_LABEL[status] }))}
                value={draft.status}
                onChange={(status) => {
                  if (status !== null) set({ status: status as Status })
                }}
              />
            </FormField>
            <FormField label={words.fields.priority}>
              <Select
                options={PRIORITIES.map((priority) => ({
                  value: priority,
                  label: PRIORITY_LABEL[priority],
                }))}
                value={draft.priority}
                onChange={(priority) => {
                  if (priority !== null) set({ priority: priority as Priority })
                }}
              />
            </FormField>
          </Grid>
          <Inline gap={3} justify="between" align="center" wrap>
            <Button
              variant="ghost"
              tone="neutral"
              label={words.fullForm}
              trailingIcon="forward"
              onClick={() => {
                dispatch({ type: 'issueDraft', draft })
                onClose()
                navigate(paths.newIssue)
              }}
            />
            <Inline gap={3}>
              <Button variant="outline" tone="neutral" label={words.cancel} onClick={onClose} />
              <Button type="submit" label={words.submit} />
            </Inline>
          </Inline>
        </Stack>
      </form>
    </Dialog>
  )
}
